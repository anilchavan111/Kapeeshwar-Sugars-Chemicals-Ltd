import { z } from 'zod';
import { prisma } from '../../core/prisma.js';
import { auditService } from '../../core/audit.service.js';
import { AppError, ForbiddenError, NotFoundError } from '../../core/errors.js';
import type { AuthUserContext } from '../../core/auth.middleware.js';

export const actOnApprovalSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'RETURN']),
  comments: z.string().trim().max(500).optional(),
});

export const workflowService = {
  async listRequests(user: AuthUserContext, status?: string) {
    return prisma.approvalRequest.findMany({
      where: {
        ...(user.factoryId ? { factoryId: user.factoryId } : {}),
        ...(status && status !== 'ALL' ? { status } : {}),
      },
      orderBy: { submittedAt: 'desc' },
      include: {
        workflow: {
          include: { steps: { orderBy: { stepOrder: 'asc' } } },
        },
        requestedBy: {
          select: { id: true, fullName: true, username: true, employeeCode: true },
        },
        actions: {
          orderBy: { actedAt: 'asc' },
          include: {
            actor: { select: { id: true, fullName: true, username: true } },
          },
        },
      },
    });
  },

  async submitRequest(params: {
    workflowCode: string;
    factoryId: string;
    seasonId?: string | null;
    entityType: string;
    entityId: string;
    documentNumber: string;
    title: string;
    summary?: string;
    amount?: number;
    requestedBy: AuthUserContext;
  }) {
    const workflow = await prisma.workflowDefinition.findUnique({
      where: { code: params.workflowCode },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });

    if (!workflow || !workflow.isActive || workflow.steps.length === 0) {
      throw new NotFoundError(`Active workflow definition ${params.workflowCode} not found`);
    }

    const request = await prisma.approvalRequest.create({
      data: {
        workflowId: workflow.id,
        factoryId: params.factoryId,
        seasonId: params.seasonId ?? null,
        entityType: params.entityType,
        entityId: params.entityId,
        documentNumber: params.documentNumber,
        title: params.title,
        summary: params.summary ?? null,
        amount: params.amount ?? null,
        requestedById: params.requestedBy.id,
        currentStepOrder: workflow.steps[0]!.stepOrder,
        status: 'PENDING',
        actions: {
          create: {
            stepOrder: 0,
            action: 'SUBMIT',
            actorId: params.requestedBy.id,
            comments: 'Submitted for approval',
          },
        },
      },
    });

    // Notify users holding the first step's approver role
    const firstStep = workflow.steps[0]!;
    const approvers = await prisma.userRole.findMany({
      where: {
        role: { code: firstStep.approverRoleCode },
        OR: [{ factoryId: params.factoryId }, { factoryId: null }],
      },
      select: { userId: true },
    });

    for (const a of approvers) {
      if (a.userId !== params.requestedBy.id) {
        await prisma.notification.create({
          data: {
            userId: a.userId,
            factoryId: params.factoryId,
            title: `Approval Required: ${params.documentNumber}`,
            titleMr: `मान्यता आवश्यक: ${params.documentNumber}`,
            message: params.title,
            category: 'APPROVAL',
            linkPath: '/approvals',
          },
        });
      }
    }

    return request;
  },

  async actOnRequest(requestId: string, input: z.infer<typeof actOnApprovalSchema>, actor: AuthUserContext) {
    const req = await prisma.approvalRequest.findUnique({
      where: { id: requestId },
      include: {
        workflow: {
          include: { steps: { orderBy: { stepOrder: 'asc' } } },
        },
      },
    });

    if (!req) throw new NotFoundError('Approval request not found');
    if (req.status !== 'PENDING') {
      throw new AppError(`Cannot act on a request with status ${req.status}`, 400, 'INVALID_WORKFLOW_STATE');
    }

    const currentStep = req.workflow.steps.find((s) => s.stepOrder === req.currentStepOrder);
    if (!currentStep) {
      throw new AppError('Current workflow step configuration is missing', 500, 'WORKFLOW_CONFIG_ERROR');
    }

    const isExecutiveAuthority =
      actor.roles.includes('CHAIRMAN') || actor.roles.includes('MANAGING_DIRECTOR');

    // Enforce segregation of duties: prevent self-approval unless explicitly allowed or Chairman executive override
    if (!currentStep.allowSelfApproval && req.requestedById === actor.id && !actor.roles.includes('CHAIRMAN')) {
      throw new ForbiddenError('Segregation of duties violation: you cannot approve or act on your own request');
    }

    // Enforce role matching (Chairman & MD have top-level approval authority across all steps)
    const hasStepRole = actor.roles.includes(currentStep.approverRoleCode) || isExecutiveAuthority;
    if (!hasStepRole) {
      throw new ForbiddenError(`This step requires role ${currentStep.approverRoleCode}`);
    }

    if ((input.action === 'REJECT' || input.action === 'RETURN') && (!input.comments || input.comments.length < 3)) {
      throw new AppError('A reason/comment is required when rejecting or returning a request', 400, 'COMMENT_REQUIRED');
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.approvalAction.create({
        data: {
          requestId: req.id,
          stepOrder: currentStep.stepOrder,
          action: input.action,
          actorId: actor.id,
          comments: input.comments ?? null,
        },
      });

      let nextStatus = req.status;
      let nextStepOrder = req.currentStepOrder;
      let completedAt: Date | null = null;

      if (input.action === 'REJECT') {
        nextStatus = 'REJECTED';
        completedAt = new Date();
      } else if (input.action === 'RETURN') {
        nextStatus = 'RETURNED';
        completedAt = new Date();
      } else if (input.action === 'APPROVE') {
        const nextStep = req.workflow.steps.find((s) => s.stepOrder > currentStep.stepOrder);
        if (nextStep && (!nextStep.minAmount || (req.amount ?? 0) >= nextStep.minAmount)) {
          nextStepOrder = nextStep.stepOrder;
        } else {
          nextStatus = 'APPROVED';
          completedAt = new Date();
        }
      }

      const saved = await tx.approvalRequest.update({
        where: { id: req.id },
        data: {
          status: nextStatus,
          currentStepOrder: nextStepOrder,
          completedAt,
        },
      });

      // Sync target entity status when workflow completes
      if (req.entityType === 'FARMER') {
        if (nextStatus === 'APPROVED') {
          await tx.farmer.update({
            where: { id: req.entityId },
            data: { status: 'ACTIVE', kycStatus: 'VERIFIED', approvedById: actor.id },
          });
        } else if (nextStatus === 'REJECTED') {
          await tx.farmer.update({
            where: { id: req.entityId },
            data: { status: 'SUSPENDED', kycStatus: 'REJECTED' },
          });
        }
      }

      return saved;
    });

    await auditService.record({
      factoryId: req.factoryId,
      seasonId: req.seasonId,
      userId: actor.id,
      username: actor.username,
      action: input.action,
      moduleCode: req.workflow.moduleCode,
      entityType: req.entityType,
      entityId: req.entityId,
      documentNumber: req.documentNumber,
      newValues: { status: updated.status, comments: input.comments },
    });

    await prisma.notification.create({
      data: {
        userId: req.requestedById,
        factoryId: req.factoryId,
        title: `Request ${updated.status}: ${req.documentNumber}`,
        titleMr: `विनंती ${updated.status}: ${req.documentNumber}`,
        message: input.comments ? `${req.title} — ${input.comments}` : req.title,
        category: 'APPROVAL',
        linkPath: '/approvals',
      },
    });

    return updated;
  },
};
