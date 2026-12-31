import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Cpu, Droplets, Factory, FlaskConical, Package, Zap } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { formatIndianNumber } from '../i18n/translations';
import { StatusBadge } from '../components/ui/StatusBadge';

export const ManufacturingPage: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data: runs = [] } = useQuery({ queryKey: ['crushing'], queryFn: () => api.get<any[]>('/manufacturing/crushing') });
  const { data: labs = [] } = useQuery({ queryKey: ['lab'], queryFn: () => api.get<any[]>('/manufacturing/lab') });
  const { data: powerLogs = [] } = useQuery({ queryKey: ['boiler-power'], queryFn: () => api.get<any[]>('/manufacturing/boiler-power') });
  const { data: distillery = [] } = useQuery({ queryKey: ['distillery'], queryFn: () => api.get<any[]>('/manufacturing/distillery') });
  const { data: godown = [] } = useQuery({ queryKey: ['godown'], queryFn: () => api.get<any[]>('/manufacturing/godown') });

  const [crushForm, setCrushForm] = useState({
    shift: 'A',
    caneCrushedMt: 1650,
    sugarProducedQtl: 1848,
    molassesMt: 68,
    bagasseMt: 460,
    sugarGrade: 'M-30',
  });

  const [powerForm, setPowerForm] = useState({
    shift: 'A',
    steamGenMt: 95,
    bagasseUsedMt: 45,
    steamPressureBar: 67,
    grossGenKwh: 19500,
    auxConsumedKwh: 2700,
    source: 'MANUAL' as 'MANUAL' | 'METER_SIMULATED',
  });

  const createCrush = useMutation({
    mutationFn: () => api.post('/manufacturing/crushing', crushForm),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['crushing'] });
      qc.invalidateQueries({ queryKey: ['godown'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Failed'),
  });

  const createPower = useMutation({
    mutationFn: () => api.post('/manufacturing/boiler-power', powerForm),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['boiler-power'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Failed'),
  });

  const simulateMeter = async () => {
    const sim = await api.get<{ grossGenKwh: number; auxConsumedKwh: number }>('/integrations/energy-meter/simulate-reading');
    setPowerForm((p) => ({ ...p, grossGenKwh: sim.grossGenKwh, auxConsumedKwh: sim.auxConsumedKwh, source: 'METER_SIMULATED' }));
  };

  const totalCrushed = runs.reduce((s, r) => s + (r.caneCrushedMt ?? 0), 0);
  const totalSugar = runs.reduce((s, r) => s + (r.sugarProducedQtl ?? 0), 0);
  const avgRecovery = runs.length ? (runs.reduce((s, r) => s + (r.recoveryPct ?? 0), 0) / runs.length).toFixed(2) : '0.00';
  const totalGodownAvail = godown.reduce((s, g) => s + (g.availableQty ?? 0), 0);

  const tabs = [
    { path: '/production', label: 'Crushing & Production', icon: Factory },
    { path: '/laboratory', label: 'Laboratory & QC', icon: FlaskConical },
    { path: '/boiler-power', label: 'Boiler & Co-Gen Power', icon: Zap },
    { path: '/distillery', label: 'Distillery & Ethanol', icon: Droplets },
    { path: '/godown', label: 'Godown & By-Products', icon: Package },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Manufacturing, Energy, Distillery & Godown</h1>
        <p className="text-xs text-slate-500">
          Crushing runs automatically compute Sugar Recovery % and create traceable Finished Goods Godown lots.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Total Cane Crushed</div>
          <div className="text-lg font-bold tabular-nums text-slate-900 mt-0.5">{formatIndianNumber(totalCrushed)} MT</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Sugar Bagged</div>
          <div className="text-lg font-bold tabular-nums text-teal-700 mt-0.5">{formatIndianNumber(totalSugar)} Qtl</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Average Recovery</div>
          <div className="text-lg font-bold tabular-nums text-emerald-700 mt-0.5">{avgRecovery}%</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Available Godown Stock</div>
          <div className="text-lg font-bold tabular-nums text-indigo-700 mt-0.5">{formatIndianNumber(totalGodownAvail)} Qtl</div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.path;
          return (
            <button
              key={tab.path}
              type="button"
              onClick={() => navigate(tab.path)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border-b-2 -mb-px transition-colors ${
                active ? 'border-teal-700 text-teal-800 bg-teal-50/40' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {error && <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-1.5">
            <Factory className="w-4 h-4 text-teal-700" /> Record Shift Crushing Run
          </h2>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">Shift</label>
              <select
                value={crushForm.shift}
                onChange={(e) => setCrushForm({ ...crushForm, shift: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              >
                <option value="A">Shift A</option>
                <option value="B">Shift B</option>
                <option value="C">Shift C</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Sugar Grade</label>
              <select
                value={crushForm.sugarGrade}
                onChange={(e) => setCrushForm({ ...crushForm, sugarGrade: e.target.value })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              >
                <option value="S-30">S-30</option>
                <option value="M-30">M-30</option>
                <option value="L-30">L-30</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Cane Crushed (MT)</label>
              <input
                type="number"
                value={crushForm.caneCrushedMt}
                onChange={(e) => setCrushForm({ ...crushForm, caneCrushedMt: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Sugar Bagged (Qtl)</label>
              <input
                type="number"
                value={crushForm.sugarProducedQtl}
                onChange={(e) => setCrushForm({ ...crushForm, sugarProducedQtl: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-xs">
            <span>Est. Recovery: <strong className="text-emerald-700">{(((crushForm.sugarProducedQtl * 0.1) / crushForm.caneCrushedMt) * 100).toFixed(2)}%</strong></span>
            <button
              type="button"
              onClick={() => createCrush.mutate()}
              className="px-4 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white font-semibold"
            >
              Record Production & Lot
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-amber-600" /> Boiler & Co-Gen Power Log
            </h2>
            <button
              type="button"
              onClick={simulateMeter}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium hover:bg-amber-100"
            >
              <Cpu className="w-3.5 h-3.5" /> Read Simulated Meter
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">Gross Gen (kWh)</label>
              <input
                type="number"
                value={powerForm.grossGenKwh}
                onChange={(e) => setPowerForm({ ...powerForm, grossGenKwh: Number(e.target.value), source: 'MANUAL' })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Aux Consumed (kWh)</label>
              <input
                type="number"
                value={powerForm.auxConsumedKwh}
                onChange={(e) => setPowerForm({ ...powerForm, auxConsumedKwh: Number(e.target.value), source: 'MANUAL' })}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-xs">
            <span>Net Export: <strong className="tabular-nums">{formatIndianNumber(powerForm.grossGenKwh - powerForm.auxConsumedKwh)} kWh</strong></span>
            <button
              type="button"
              onClick={() => createPower.mutate()}
              className="px-4 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white font-semibold"
            >
              Save Power Log
            </button>
          </div>
        </div>
      </div>

      {/* Godown Lots Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 text-xs font-semibold text-slate-800">
          Finished Goods Godown Lots ({godown.length}) · Crushing Runs ({runs.length}) · Lab Samples ({labs.length}) · Power Logs ({powerLogs.length}) · Distillery ({distillery.length})
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Lot No.</th>
              <th className="px-4 py-2.5 font-semibold">Godown</th>
              <th className="px-4 py-2.5 font-semibold">Grade</th>
              <th className="px-4 py-2.5 font-semibold text-right">Produced (Qtl)</th>
              <th className="px-4 py-2.5 font-semibold text-right">Available (Qtl)</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {godown.map((lot) => (
              <tr key={lot.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono text-teal-800">{lot.lotNumber}</td>
                <td className="px-4 py-2.5">{lot.godownName}</td>
                <td className="px-4 py-2.5">{lot.sugarGrade}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatIndianNumber(lot.producedQty)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{formatIndianNumber(lot.availableQty)}</td>
                <td className="px-4 py-2.5"><StatusBadge status={lot.availableQty > 0 ? 'ACTIVE' : 'CLOSED'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
