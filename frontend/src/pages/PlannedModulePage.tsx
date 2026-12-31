import React from 'react';
import { useLocation } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const PlannedModulePage: React.FC = () => {
  const { org, language, t } = useAuth();
  const location = useLocation();
  const mod = org?.modules.find((m) => m.routePath === location.pathname);

  return (
    <div className="bg-white border border-slate-200 rounded-md p-8 max-w-2xl">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded bg-amber-50 border border-amber-200 text-amber-700">
          <Clock className="w-5 h-5" />
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-700">
            Phase {mod?.phase ?? '2–6'} · {mod?.status ?? 'PLANNED'}
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mt-1">
            {mod ? (language === 'mr' ? mod.nameMr : mod.name) : 'Module'}
          </h1>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            {t.phaseStatusNote}. In accordance with the Kapeeshwar Sugars & Chemicals Ltd. ERP engineering standards,
            this module will only be marked active once its database schema, backend services, RBAC permissions,
            approval workflows, and automated tests are fully implemented.
          </p>
        </div>
      </div>
    </div>
  );
};
