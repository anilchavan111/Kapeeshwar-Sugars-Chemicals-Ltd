import { z } from 'zod';
import { prisma } from '../../core/prisma.js';
import { auditService } from '../../core/audit.service.js';
import { AppError, NotFoundError } from '../../core/errors.js';
import type { AuthUserContext } from '../../core/auth.middleware.js';

export const createJournalSchema = z.object({
  narration: z.string().trim().min(3).max(300),
  sourceModule: z.string().default('FINANCE'),
  sourceEntityId: z.string().optional(),
  lines: z
    .array(
      z.object({
        accountCode: z.string().trim().min(2),
        accountName: z.string().trim().min(2),
        debit: z.coerce.number().min(0).default(0),
        credit: z.coerce.number().min(0).default(0),
        costCentre: z.string().optional(),
      })
    )
    .min(2),
});

export const financeService = {
  async listAccounts() {
    return prisma.chartOfAccount.findMany({
      where: { isActive: true },
      orderBy: { accountCode: 'asc' },
    });
  },

  async listJournalEntries(factoryId: string) {
    return prisma.journalEntry.findMany({
      where: { factoryId },
      orderBy: { voucherDate: 'desc' },
      take: 100,
      include: { lines: true },
    });
  },

  async postJournalEntry(
    input: z.infer<typeof createJournalSchema>,
    actor: AuthUserContext
  ) {
    if (!actor.factoryId) throw new AppError('Factory context required', 400, 'FACTORY_REQUIRED');

    const totalDebit = Number(input.lines.reduce((s, l) => s + l.debit, 0).toFixed(2));
    const totalCredit = Number(input.lines.reduce((s, l) => s + l.credit, 0).toFixed(2));

    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new AppError(
        `Unbalanced journal entry: Debit (${totalDebit}) must equal Credit (${totalCredit})`,
        400,
        'UNBALANCED_JOURNAL'
      );
    }

    const count = await prisma.journalEntry.count({ where: { factoryId: actor.factoryId } });
    const voucherNumber = `JV-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

    const entry = await prisma.journalEntry.create({
      data: {
        factoryId: actor.factoryId,
        seasonId: actor.seasonId ?? null,
        voucherNumber,
        narration: input.narration,
        sourceModule: input.sourceModule,
        sourceEntityId: input.sourceEntityId ?? null,
        totalDebit,
        totalCredit,
        status: 'POSTED',
        createdById: actor.id,
        lines: {
          create: input.lines.map((l) => ({
            accountCode: l.accountCode,
            accountName: l.accountName,
            debit: Number(l.debit.toFixed(2)),
            credit: Number(l.credit.toFixed(2)),
            costCentre: l.costCentre ?? null,
          })),
        },
      },
      include: { lines: true },
    });

    await auditService.record({
      factoryId: actor.factoryId,
      seasonId: actor.seasonId,
      userId: actor.id,
      username: actor.username,
      action: 'POST_JOURNAL',
      moduleCode: 'FINANCE',
      entityType: 'JOURNAL_ENTRY',
      entityId: entry.id,
      documentNumber: entry.voucherNumber,
      newValues: { totalDebit, totalCredit, sourceModule: input.sourceModule },
    });

    return entry;
  },

  async reverseJournalEntry(entryId: string, reason: string, actor: AuthUserContext) {
    const original = await prisma.journalEntry.findUnique({
      where: { id: entryId },
      include: { lines: true },
    });
    if (!original) throw new NotFoundError('Journal entry not found');
    if (original.status === 'REVERSED') {
      throw new AppError('Journal entry is already reversed', 400, 'ALREADY_REVERSED');
    }

    const reversal = await this.postJournalEntry(
      {
        narration: `REVERSAL of ${original.voucherNumber}: ${reason}`,
        sourceModule: 'FINANCE_REVERSAL',
        sourceEntityId: original.id,
        lines: original.lines.map((l) => ({
          accountCode: l.accountCode,
          accountName: l.accountName,
          debit: l.credit,
          credit: l.debit,
          costCentre: l.costCentre ?? undefined,
        })),
      },
      actor
    );

    await prisma.journalEntry.update({
      where: { id: original.id },
      data: { status: 'REVERSED', reversedById: reversal.id },
    });

    return reversal;
  },

  async getTrialBalance(factoryId: string) {
    const accounts = await prisma.chartOfAccount.findMany({ orderBy: { accountCode: 'asc' } });
    const lines = await prisma.journalLine.findMany({
      where: { entry: { factoryId } },
    });

    const map = new Map<string, { accountCode: string; accountName: string; accountType: string; debit: number; credit: number }>();
    for (const acc of accounts) {
      map.set(acc.accountCode, {
        accountCode: acc.accountCode,
        accountName: acc.name,
        accountType: acc.accountType,
        debit: 0,
        credit: 0,
      });
    }
    for (const l of lines) {
      const existing = map.get(l.accountCode) ?? {
        accountCode: l.accountCode,
        accountName: l.accountName,
        accountType: 'OTHER',
        debit: 0,
        credit: 0,
      };
      existing.debit = Number((existing.debit + l.debit).toFixed(2));
      existing.credit = Number((existing.credit + l.credit).toFixed(2));
      map.set(l.accountCode, existing);
    }

    const rows = Array.from(map.values()).filter((r) => r.debit > 0 || r.credit > 0);
    const totalDebit = Number(rows.reduce((s, r) => s + r.debit, 0).toFixed(2));
    const totalCredit = Number(rows.reduce((s, r) => s + r.credit, 0).toFixed(2));
    return { rows, totalDebit, totalCredit, isBalanced: Math.abs(totalDebit - totalCredit) < 0.01 };
  },
};
