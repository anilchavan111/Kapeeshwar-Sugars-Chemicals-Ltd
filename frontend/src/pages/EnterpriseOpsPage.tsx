import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { formatIndianNumber } from '../i18n/translations';

export const EnterpriseOpsPage: React.FC = () => {
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [monthYear, setMonthYear] = useState('2025-12');

  const { data: employees = [] } = useQuery({ queryKey: ['employees'], queryFn: () => api.get<any[]>('/enterprise/employees') });
  const { data: payrolls = [] } = useQuery({ queryKey: ['payroll'], queryFn: () => api.get<any[]>('/enterprise/payroll') });
  const { data: workOrders = [] } = useQuery({ queryKey: ['maintenance'], queryFn: () => api.get<any[]>('/enterprise/maintenance') });
  const { data: coopMembers = [] } = useQuery({ queryKey: ['coop'], queryFn: () => api.get<any[]>('/enterprise/cooperative') });
  const { data: fleet = [] } = useQuery({ queryKey: ['fleet'], queryFn: () => api.get<any[]>('/enterprise/fleet') });
  const { data: safety = [] } = useQuery({ queryKey: ['safety'], queryFn: () => api.get<any[]>('/enterprise/safety-compliance') });
  const { data: summary } = useQuery({ queryKey: ['season-summary'], queryFn: () => api.get<any>('/reports/season-summary') });

  const runPayroll = useMutation({
    mutationFn: () => api.post('/enterprise/payroll/run', { monthYear }),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['payroll'] });
      qc.invalidateQueries({ queryKey: ['journals'] });
      qc.invalidateQueries({ queryKey: ['trial-balance'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Payroll failed'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Phase 5–6: HR/Payroll, Maintenance, Cooperative, Fleet, Safety & Reports</h1>
        <p className="text-xs text-slate-500">Route: {pathname} · Live operational & statutory management.</p>
      </div>

      {error && <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}

      {/* Season Summary Report Card */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-md p-4">
            <div className="text-xs text-slate-500">Cane Procured</div>
            <div className="text-lg font-semibold tabular-nums mt-1">{formatIndianNumber(summary.caneProcurement.totalAcceptedMt)} MT</div>
            <div className="text-[11px] text-slate-400">{summary.caneProcurement.weighmentCount} slips</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-md p-4">
            <div className="text-xs text-slate-500">Sugar Production</div>
            <div className="text-lg font-semibold tabular-nums mt-1">{formatIndianNumber(summary.production.totalSugarQtl)} Qtl</div>
            <div className="text-[11px] text-slate-400">Avg Recovery: {summary.production.avgRecoveryPct}%</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-md p-4">
            <div className="text-xs text-slate-500">Godown Stock & Sales</div>
            <div className="text-lg font-semibold tabular-nums mt-1">{formatIndianNumber(summary.inventoryAndSales.availableStockQtl)} Qtl</div>
            <div className="text-[11px] text-slate-400">Sales: ₹{formatIndianNumber(summary.inventoryAndSales.totalSalesAmount)}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-md p-4">
            <div className="text-xs text-slate-500">Trial Balance</div>
            <div className="text-lg font-semibold tabular-nums mt-1">₹{formatIndianNumber(summary.finance.trialBalanceDebit)}</div>
            <div className="text-[11px] text-emerald-700">{summary.finance.isBalanced ? 'Balanced (Dr = Cr)' : 'Unbalanced'}</div>
          </div>
        </div>
      )}

      {/* HR & Payroll */}
      <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">HR & Monthly Payroll ({employees.length} Employees · {payrolls.length} Posted Runs)</h2>
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={monthYear}
              onChange={(e) => setMonthYear(e.target.value)}
              className="px-2 py-1 border border-slate-300 rounded"
            />
            <button
              type="button"
              onClick={() => runPayroll.mutate()}
              disabled={employees.length === 0}
              className="px-3 py-1.5 rounded bg-teal-700 hover:bg-teal-800 text-white font-medium disabled:opacity-50"
            >
              Run & Post Payroll
            </button>
          </div>
        </div>
        <div className="text-slate-600">
          Maintenance Work Orders: <strong>{workOrders.length}</strong> · Cooperative Members (Unit 2): <strong>{coopMembers.length}</strong> · Fleet Vehicles: <strong>{fleet.length}</strong> · Safety/Compliance Records: <strong>{safety.length}</strong>
        </div>
      </div>
    </div>
  );
};
