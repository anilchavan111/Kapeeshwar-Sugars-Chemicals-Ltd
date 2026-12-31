import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatIndianDate } from '../i18n/translations';
import { StatusBadge } from '../components/ui/StatusBadge';

interface AdminUser {
  id: string;
  employeeCode: string;
  username: string;
  email: string;
  fullName: string;
  isActive: boolean;
  isSystemAdmin: boolean;
  roles: Array<{ role: { code: string; name: string } }>;
}

interface AdminRole {
  id: string;
  code: string;
  name: string;
  isFinancialApprover: boolean;
  isTechnicalAdmin: boolean;
  permissions: Array<{ permission: { code: string } }>;
}

interface AuditLogItem {
  id: string;
  username: string | null;
  action: string;
  moduleCode: string;
  entityType: string;
  documentNumber: string | null;
  createdAt: string;
}

export const AdminPage: React.FC = () => {
  const { t, org, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'users' | 'roles' | 'factories' | 'audit'>('users');

  const { data: users = [] } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => api.get<AdminUser[]>('/admin/users'),
    enabled: tab === 'users' && hasPermission('admin:users'),
  });

  const { data: roles = [] } = useQuery({
    queryKey: ['admin-roles'],
    queryFn: () => api.get<AdminRole[]>('/admin/roles'),
    enabled: tab === 'roles' && hasPermission('admin:roles'),
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['admin-audit'],
    queryFn: () => api.get<AuditLogItem[]>('/admin/audit-logs?limit=100'),
    enabled: tab === 'audit' && hasPermission('admin:audit'),
  });

  const toggleUser = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/users/${id}/toggle-active`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{t.admin}</h1>
        <p className="text-xs text-slate-500">
          Manage users, RBAC permissions, factory units, crushing seasons, and immutable audit logs.
        </p>
      </div>

      <div className="flex items-center gap-1 border-b border-slate-200 text-xs">
        {[
          { id: 'users', label: t.users },
          { id: 'roles', label: t.roles },
          { id: 'factories', label: t.factoriesSeasons },
          { id: 'audit', label: t.auditLogs },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-4 py-2 font-medium border-b-2 -mb-px ${
              tab === item.id
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Emp Code</th>
                <th className="px-4 py-2.5 font-semibold">Username</th>
                <th className="px-4 py-2.5 font-semibold">Full Name</th>
                <th className="px-4 py-2.5 font-semibold">Roles</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono">{u.employeeCode}</td>
                  <td className="px-4 py-2.5 font-medium">{u.username}</td>
                  <td className="px-4 py-2.5">{u.fullName}</td>
                  <td className="px-4 py-2.5">{u.roles.map((r) => r.role.code).join(', ')}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={u.isActive ? 'ACTIVE' : 'SUSPENDED'} />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleUser.mutate(u.id)}
                      className="text-teal-700 hover:underline font-medium"
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'roles' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roles.map((r) => (
            <div key={r.id} className="bg-white border border-slate-200 rounded-md p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-sm text-slate-900">{r.name}</div>
                <span className="font-mono text-[11px] text-slate-500">{r.code}</span>
              </div>
              <div className="flex gap-2 text-[11px]">
                {r.isFinancialApprover && <StatusBadge status="ACTIVE" />}
                {r.isTechnicalAdmin && (
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                    Technical Admin (Non-Financial)
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {r.permissions.map((p) => (
                  <span key={p.permission.code} className="px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded text-[10px] font-mono text-slate-600">
                    {p.permission.code}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'factories' && (
        <div className="space-y-4">
          {org?.factories.map((f) => (
            <div key={f.id} className="bg-white border border-slate-200 rounded-md p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {f.code} — {f.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {f.location} | Capacity: {f.crushingCapacityTcd} TCD |{' '}
                    {f.isCooperative ? 'Cooperative' : 'Private'} | Co-Gen: {f.hasCogen ? 'Yes' : 'No'} | Distillery:{' '}
                    {f.hasDistillery ? 'Yes' : 'No'}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {f.seasons.map((s) => (
                  <div key={s.id} className="px-3 py-1.5 rounded border border-slate-200 bg-slate-50 text-xs flex items-center gap-2">
                    <span className="font-mono font-semibold">{s.seasonCode}</span>
                    <StatusBadge status={s.status} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Date</th>
                <th className="px-4 py-2.5 font-semibold">User</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
                <th className="px-4 py-2.5 font-semibold">Module</th>
                <th className="px-4 py-2.5 font-semibold">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 tabular-nums text-slate-500">{formatIndianDate(log.createdAt)}</td>
                  <td className="px-4 py-2.5 font-medium">{log.username ?? 'SYSTEM'}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={log.action} /></td>
                  <td className="px-4 py-2.5">{log.moduleCode}</td>
                  <td className="px-4 py-2.5 font-mono">{log.entityType} {log.documentNumber ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
