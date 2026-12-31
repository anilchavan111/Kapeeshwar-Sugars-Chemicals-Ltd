import { z } from 'zod';
import { prisma } from '../../core/prisma.js';
import { AppError } from '../../core/errors.js';
import type { AuthUserContext } from '../../core/auth.middleware.js';
import { financeService } from '../finance/finance.service.js';

export const createEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(2),
  fullName: z.string().trim().min(2),
  department: z.string().trim().min(2),
  designation: z.string().trim().min(2),
  employmentType: z.enum(['PERMANENT', 'SEASONAL', 'CONTRACT']).default('PERMANENT'),
  basicSalary: z.coerce.number().positive(),
  hra: z.coerce.number().min(0).default(0),
  pfApplicable: z.boolean().default(true),
});

export const createWorkOrderSchema = z.object({
  discipline: z.enum(['MECHANICAL', 'ELECTRICAL', 'CIVIL']),
  equipmentName: z.string().trim().min(2),
  woType: z.enum(['PREVENTIVE', 'BREAKDOWN', 'PREDICTIVE']).default('PREVENTIVE'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  description: z.string().trim().min(3),
  costEstimate: z.coerce.number().min(0).default(0),
  assignedTo: z.string().optional(),
});

export const createCoopMemberSchema = z.object({
  memberNumber: z.string().trim().min(2),
  fullName: z.string().trim().min(2),
  village: z.string().trim().min(2),
  shareClass: z.enum(['CLASS_A', 'CLASS_B']).default('CLASS_A'),
  sharesHeld: z.coerce.number().int().positive().default(1),
  shareCapital: z.coerce.number().positive().default(1000),
});

export const createSafetyRecordSchema = z.object({
  recordType: z.enum(['INCIDENT', 'LICENCE', 'ENV_MONITORING', 'CORRESPONDENCE']),
  title: z.string().trim().min(3),
  category: z.string().trim().min(2),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('LOW'),
  details: z.string().optional(),
});

export const enterpriseOpsService = {
  async listEmployees(factoryId: string) {
    return prisma.employee.findMany({ where: { factoryId }, orderBy: { employeeCode: 'asc' } });
  },
  async createEmployee(input: z.infer<typeof createEmployeeSchema>, actor: AuthUserContext) {
    return prisma.employee.create({ data: { factoryId: actor.factoryId!, ...input } });
  },

  async listPayrollRuns(factoryId: string) {
    return prisma.payrollRun.findMany({ where: { factoryId }, orderBy: { runAt: 'desc' } });
  },
  async runMonthlyPayroll(monthYear: string, actor: AuthUserContext) {
    const existing = await prisma.payrollRun.findUnique({
      where: { factoryId_monthYear: { factoryId: actor.factoryId!, monthYear } },
    });
    if (existing) throw new AppError(`Payroll for ${monthYear} is already posted`, 400, 'PAYROLL_EXISTS');

    const employees = await prisma.employee.findMany({ where: { factoryId: actor.factoryId!, isActive: true } });
    if (employees.length === 0) throw new AppError('No active employees found', 400, 'NO_EMPLOYEES');

    let totalGross = 0;
    let totalPf = 0;
    let totalPt = 0;

    for (const emp of employees) {
      const gross = emp.basicSalary + emp.hra;
      const pf = emp.pfApplicable ? Number((emp.basicSalary * 0.12).toFixed(2)) : 0;
      const pt = gross > 10000 ? 200 : 0;
      totalGross += gross;
      totalPf += pf;
      totalPt += pt;
    }
    totalGross = Number(totalGross.toFixed(2));
    totalPf = Number(totalPf.toFixed(2));
    totalPt = Number(totalPt.toFixed(2));
    const totalNetPaid = Number((totalGross - totalPf - totalPt).toFixed(2));

    const journal = await financeService.postJournalEntry(
      {
        narration: `Monthly Payroll ${monthYear} (${employees.length} employees)`,
        sourceModule: 'HR_PAYROLL',
        sourceEntityId: monthYear,
        lines: [
          { accountCode: '5110', accountName: 'Salaries & Wages Expense', debit: totalGross, credit: 0 },
          { accountCode: '2310', accountName: 'Provident Fund Payable', debit: 0, credit: totalPf },
          { accountCode: '2320', accountName: 'Professional Tax Payable', debit: 0, credit: totalPt },
          { accountCode: '2300', accountName: 'Salary Payable', debit: 0, credit: totalNetPaid },
        ],
      },
      actor
    );

    return prisma.payrollRun.create({
      data: {
        factoryId: actor.factoryId!,
        monthYear,
        employeeCount: employees.length,
        totalGross,
        totalPf,
        totalPt,
        totalNetPaid,
        journalEntryId: journal.id,
      },
    });
  },

  async listWorkOrders(factoryId: string) {
    return prisma.maintenanceWorkOrder.findMany({ where: { factoryId }, orderBy: { createdAt: 'desc' } });
  },
  async createWorkOrder(input: z.infer<typeof createWorkOrderSchema>, actor: AuthUserContext) {
    const count = await prisma.maintenanceWorkOrder.count({ where: { factoryId: actor.factoryId! } });
    const woNumber = `WO-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    return prisma.maintenanceWorkOrder.create({
      data: { factoryId: actor.factoryId!, woNumber, ...input },
    });
  },

  async listCoopMembers(factoryId: string) {
    return prisma.coopMember.findMany({ where: { factoryId }, orderBy: { memberNumber: 'asc' } });
  },
  async createCoopMember(input: z.infer<typeof createCoopMemberSchema>, actor: AuthUserContext) {
    return prisma.coopMember.create({ data: { factoryId: actor.factoryId!, ...input } });
  },

  async listFleet(factoryId: string) {
    return prisma.fleetVehicle.findMany({ where: { factoryId }, orderBy: { vehicleNumber: 'asc' } });
  },

  async listSafetyRecords(factoryId: string) {
    return prisma.safetyComplianceRecord.findMany({ where: { factoryId }, orderBy: { createdAt: 'desc' } });
  },
  async createSafetyRecord(input: z.infer<typeof createSafetyRecordSchema>, actor: AuthUserContext) {
    const count = await prisma.safetyComplianceRecord.count({ where: { factoryId: actor.factoryId! } });
    const referenceNo = `SEC-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    return prisma.safetyComplianceRecord.create({
      data: { factoryId: actor.factoryId!, referenceNo, ...input },
    });
  },
};
