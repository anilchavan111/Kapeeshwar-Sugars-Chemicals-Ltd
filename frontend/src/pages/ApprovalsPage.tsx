import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Clock, RotateCcw, UserCheck, X, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import { formatIndianDate } from '../i18n/translations';
import { StatusBadge } from '../components/ui/StatusBadge';

interface ApprovalRequestItem {
  id: string;
  documentNumber: string;
  title: string;
  summary: string | null;
  entityType: string;
  status: string;
  currentStepOrder: number;
  submittedAt: string;
  requestedBy: { id: string; fullName: string; username: string; employeeCode: string };
  workflow: {
    name: string;
    steps: Array<{ stepOrder: number; name: string; approverRoleCode: string; allowSelfApproval: boolean }>;
  };
  actions: Array<{
    id: string;
    action: string;
    comments: string | null;
    actedAt: string;
    actor: { fullName: string; username: string };
  }>;
}

export const ApprovalsPage: React.FC = () => {
  const { t, user, hasPermission, org } = useAuth();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['approvals', statusFilter, org?.activeFactoryId],
    queryFn: () => api.get<ApprovalRequestItem[]>(`/workflows/requests?status=${statusFilter}`),
  });

  const actMutation = useMutation({
    mutationFn: ({ id, action, comments }: { id: string; action: 'APPROVE' | 'REJECT' | 'RETURN'; comments?: string }) =>
      api.post(`/workflows/requests/${id}/act`, { action, comments }),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      queryClient.invalidateQueries({ queryKey: ['farmers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'Approval action failed');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{t.approvals}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Visual multi-stage approval pipeline with segregation-of-duties and immutable audit trail.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 text-xs shadow-2xs">
          {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md font-semibold transition-all ${
                statusFilter === st ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          {actionError}
        </div>
      )}

      {isLoading ? (
        <div className="text-xs text-slate-500">{t.loading}</div>
      ) : requests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500 shadow-2xs">
          {t.noRecords}
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const currentStep = req.workflow.steps.find((s) => s.stepOrder === req.currentStepOrder);
            const isExecutive =
              user?.roles.includes('CHAIRMAN') || user?.roles.includes('MANAGING_DIRECTOR');
            const canAct =
              req.status === 'PENDING' &&
              hasPermission('approval:approve') &&
              currentStep &&
              (user?.roles.includes(currentStep.approverRoleCode) || isExecutive) &&
              (currentStep.allowSelfApproval || req.requestedBy.id !== user?.id || user?.roles.includes('CHAIRMAN'));

            return (
              <div
                key={req.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-2xs hover:shadow-md transition-shadow"
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-teal-50 border border-teal-200 font-mono text-xs font-bold text-teal-800">
                        {req.documentNumber}
                      </span>
                      <StatusBadge status={req.status} />
                      <span className="text-xs font-medium text-slate-400">{req.workflow.name}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1.5">{req.title}</h3>
                    {req.summary && <p className="text-xs text-slate-600 mt-0.5">{req.summary}</p>}
                  </div>
                  <div className="text-right text-xs text-slate-500 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200/70">
                    <div className="font-medium text-slate-800">Initiator: {req.requestedBy.fullName}</div>
                    <div className="mt-0.5">Submitted: {formatIndianDate(req.submittedAt)}</div>
                  </div>
                </div>

                {/* Visual Horizontal Step Pipeline */}
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Node 0: Submitted */}
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="font-semibold text-emerald-900">Submitted</div>
                        <div className="text-[10px] text-emerald-700">{req.requestedBy.username}</div>
                      </div>
                    </div>

                    {req.workflow.steps.map((step) => {
                      const isDone =
                        req.status === 'APPROVED' || (req.status === 'PENDING' && step.stepOrder < req.currentStepOrder);
                      const isCurrent = req.status === 'PENDING' && step.stepOrder === req.currentStepOrder;
                      const isRejected = req.status === 'REJECTED' && step.stepOrder === req.currentStepOrder;

                      return (
                        <React.Fragment key={step.stepOrder}>
                          <div className="h-0.5 w-6 bg-slate-300 hidden sm:block" />
                          <div
                            className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs ${
                              isDone
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                : isRejected
                                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                                  : isCurrent
                                    ? 'bg-amber-50 border-amber-300 text-amber-900 ring-2 ring-amber-400/20'
                                    : 'bg-white border-slate-200 text-slate-500'
                            }`}
                          >
                            {isDone ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : isRejected ? (
                              <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            ) : isCurrent ? (
                              <Clock className="w-4 h-4 text-amber-600 shrink-0 animate-pulse" />
                            ) : (
                              <UserCheck className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <div>
                              <div className="font-semibold">
                                Step {step.stepOrder}: {step.name}
                              </div>
                              <div className="text-[10px] font-mono opacity-80">Role: {step.approverRoleCode}</div>
                            </div>
                          </div>
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                {/* Action Audit Trail */}
                <div className="space-y-1 text-[11px] text-slate-600 px-1">
                  {req.actions.map((act) => (
                    <div key={act.id} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-none">
                      <span>
                        <strong className="text-slate-800">{act.action}</strong> by {act.actor.fullName}
                        {act.comments ? ` — "${act.comments}"` : ''}
                      </span>
                      <span className="text-slate-400 tabular-nums">{formatIndianDate(act.actedAt)}</span>
                    </div>
                  ))}
                </div>

                {canAct && (
                  <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-200">
                    <input
                      type="text"
                      value={commentMap[req.id] ?? ''}
                      onChange={(e) => setCommentMap((m) => ({ ...m, [req.id]: e.target.value }))}
                      placeholder={t.comments}
                      className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                    />
                    <button
                      type="button"
                      disabled={actMutation.isPending}
                      onClick={() =>
                        actMutation.mutate({ id: req.id, action: 'APPROVE', comments: commentMap[req.id] })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shadow-xs"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t.approve}</span>
                    </button>
                    <button
                      type="button"
                      disabled={actMutation.isPending}
                      onClick={() =>
                        actMutation.mutate({ id: req.id, action: 'RETURN', comments: commentMap[req.id] })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t.returnAction}</span>
                    </button>
                    <button
                      type="button"
                      disabled={actMutation.isPending}
                      onClick={() =>
                        actMutation.mutate({ id: req.id, action: 'REJECT', comments: commentMap[req.id] })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold shadow-xs"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{t.reject}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
