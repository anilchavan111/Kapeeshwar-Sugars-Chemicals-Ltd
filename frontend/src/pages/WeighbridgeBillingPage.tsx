import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Scale, Receipt, Cpu, Sprout, Truck, IndianRupee, Printer, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import { formatIndianDate, formatIndianNumber } from '../i18n/translations';
import { StatusBadge } from '../components/ui/StatusBadge';

export const WeighbridgeBillingPage: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { hasPermission, org } = useAuth();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [selectedBill, setSelectedBill] = useState<any | null>(null);

  const { data: farmers = [] } = useQuery({
    queryKey: ['farmers-mini'],
    queryFn: () =>
      api.get<Array<{ id: string; farmerCode: string; fullName: string; village: string; taluka: string; district: string; mobile: string }>>('/farmers'),
  });
  const { data: weighments = [] } = useQuery({
    queryKey: ['weighments'],
    queryFn: () => api.get<Array<any>>('/cane/weighments'),
  });
  const { data: frpRules = [] } = useQuery({
    queryKey: ['frp-rules'],
    queryFn: () => api.get<Array<any>>('/cane/frp-rules'),
  });
  const { data: bills = [] } = useQuery({
    queryKey: ['cane-bills'],
    queryFn: () => api.get<Array<any>>('/cane/bills'),
  });
  const { data: contractors = [] } = useQuery({
    queryKey: ['contractors'],
    queryFn: () => api.get<Array<any>>('/cane/contractors'),
  });
  const { data: plots = [] } = useQuery({
    queryKey: ['plots'],
    queryFn: () => api.get<Array<any>>('/cane/plots'),
  });
  const { data: vehicleRates = [] } = useQuery({
    queryKey: ['vehicle-rates'],
    queryFn: () => api.get<Array<{ id: string; vehicleType: string; label: string; transportRatePerMt: number; harvestRatePerMt: number }>>('/cane/vehicle-rates'),
  });

  const [wbForm, setWbForm] = useState({
    farmerId: '',
    vehicleType: 'TRACTOR_TROLLEY' as 'BULLOCK_CART' | 'TRACTOR_TROLLEY' | 'TRUCK' | 'SELF_FARMER',
    vehicleNumber: 'MH-11-AB-1234',
    grossWeightMt: 22.5,
    tareWeightMt: 6.5,
    deductionPct: 1,
    entrySource: 'MANUAL' as 'MANUAL' | 'HARDWARE_SIMULATED',
  });

  const [rateForm, setRateForm] = useState({
    vehicleType: 'TRACTOR_TROLLEY' as 'BULLOCK_CART' | 'TRACTOR_TROLLEY' | 'TRUCK' | 'SELF_FARMER',
    label: 'Tractor Trolley (ट्रॅक्टर ट्रॉली)',
    transportRatePerMt: 180,
    harvestRatePerMt: 220,
  });

  const saveVehicleRate = useMutation({
    mutationFn: () => api.post('/cane/vehicle-rates', rateForm),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['vehicle-rates'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Failed to update vehicle rate'),
  });

  const [billFarmerId, setBillFarmerId] = useState('');

  const [frpForm, setFrpForm] = useState({
    ruleName: 'FRP 2025-26 Revised',
    effectiveFrom: new Date().toISOString().slice(0, 10),
    baseRecoveryPct: 10.25,
    baseRatePerMt: 3400,
    transportDedPerMt: 180,
    harvestDedPerMt: 220,
  });

  const [contractorForm, setContractorForm] = useState({
    contractorCode: '',
    name: '',
    type: 'BOTH' as 'HARVESTING' | 'TRANSPORT' | 'BOTH',
    mobile: '',
    vehicleNumber: '',
    gangSize: 15,
    ratePerMt: 400,
  });

  const createFrpRule = useMutation({
    mutationFn: () => api.post('/cane/frp-rules', frpForm),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['frp-rules'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Failed to save FRP rule'),
  });

  const createContractor = useMutation({
    mutationFn: () => api.post('/cane/contractors', contractorForm),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['contractors'] });
      setContractorForm({
        contractorCode: '',
        name: '',
        type: 'BOTH',
        mobile: '',
        vehicleNumber: '',
        gangSize: 15,
        ratePerMt: 400,
      });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Failed to add contractor'),
  });

  const simulateHw = async () => {
    const sim = await api.get<{ grossWeightMt: number; tareWeightMt: number; entrySource: 'HARDWARE_SIMULATED' }>(
      '/integrations/weighbridge/simulate-reading'
    );
    setWbForm((f) => ({
      ...f,
      grossWeightMt: sim.grossWeightMt,
      tareWeightMt: sim.tareWeightMt,
      entrySource: 'HARDWARE_SIMULATED',
    }));
  };

  const createWeighment = useMutation({
    mutationFn: () =>
      api.post('/cane/weighments', {
        ...wbForm,
        farmerId: wbForm.farmerId || farmers[0]?.id,
      }),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['weighments'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Weighment failed'),
  });

  const generateBill = useMutation({
    mutationFn: () =>
      api.post('/cane/bills/generate', {
        farmerId: billFarmerId || farmers[0]?.id,
      }),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['cane-bills'] });
      qc.invalidateQueries({ queryKey: ['weighments'] });
      qc.invalidateQueries({ queryKey: ['journals'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Billing failed'),
  });

  const totalNetMt = weighments.reduce((s, w) => s + (w.acceptedWeightMt ?? 0), 0);
  const totalBilled = bills.reduce((s, b) => s + (b.netPayable ?? 0), 0);

  const tabs = [
    { path: '/weighbridge', label: 'Weighbridge & Gate', icon: Scale, perm: 'weighbridge:operate' },
    { path: '/cane-billing', label: 'Cane Billing & Payments', icon: Receipt, perm: 'billing:view' },
    { path: '/procurement', label: 'FRP & Procurement', icon: IndianRupee, perm: 'procurement:view' },
    { path: '/agriculture', label: 'Agriculture & Plots', icon: Sprout, perm: 'agri:view' },
    { path: '/harvesting', label: 'Harvesting & Transport', icon: Truck, perm: 'harvesting:view' },
  ].filter((t) => hasPermission(t.perm));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Cane Procurement, Weighbridge & Billing</h1>
          <p className="text-xs text-slate-500">
            End-to-end cane flow: Gate Weighment → Effective-Dated FRP Rate → Cane Bill → Double-Entry GL.
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Accepted Cane Weight</div>
          <div className="text-lg font-bold tabular-nums text-slate-900 mt-0.5">{formatIndianNumber(totalNetMt)} MT</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Total Weighment Slips</div>
          <div className="text-lg font-bold tabular-nums text-slate-900 mt-0.5">{weighments.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Active FRP Base Rate</div>
          <div className="text-lg font-bold tabular-nums text-teal-700 mt-0.5">
            ₹{formatIndianNumber(frpRules[0]?.baseRatePerMt ?? 0)}/MT
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">Net Cane Billed</div>
          <div className="text-lg font-bold tabular-nums text-emerald-700 mt-0.5">₹{formatIndianNumber(totalBilled)}</div>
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

      {/* TAB 1: WEIGHBRIDGE & GATE */}
      {pathname === '/weighbridge' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 max-w-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-teal-700" /> Record Weighment Slip
              </h2>
              <button
                type="button"
                onClick={simulateHw}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium hover:bg-amber-100"
              >
                <Cpu className="w-3.5 h-3.5" /> Read Simulated WB-01
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="col-span-2">
                <label className="block font-medium text-slate-600 mb-1">Farmer</label>
                <select
                  value={wbForm.farmerId || farmers[0]?.id || ''}
                  onChange={(e) => setWbForm({ ...wbForm, farmerId: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                >
                  {farmers.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.farmerCode} — {f.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Vehicle Type (Auto-applies Rate)</label>
                <select
                  value={wbForm.vehicleType}
                  onChange={(e) => setWbForm({ ...wbForm, vehicleType: e.target.value as typeof wbForm.vehicleType })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                >
                  {(vehicleRates.length > 0
                    ? vehicleRates
                    : [
                        { vehicleType: 'BULLOCK_CART', label: 'Bullock Cart', transportRatePerMt: 120, harvestRatePerMt: 220 },
                        { vehicleType: 'TRACTOR_TROLLEY', label: 'Tractor Trolley', transportRatePerMt: 180, harvestRatePerMt: 220 },
                        { vehicleType: 'TRUCK', label: 'Truck', transportRatePerMt: 240, harvestRatePerMt: 220 },
                        { vehicleType: 'SELF_FARMER', label: 'Farmer Self-Transport', transportRatePerMt: 0, harvestRatePerMt: 0 },
                      ]
                  ).map((vr) => (
                    <option key={vr.vehicleType} value={vr.vehicleType}>
                      {vr.label} (Trans: ₹{vr.transportRatePerMt} + Harv: ₹{vr.harvestRatePerMt}/MT)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Vehicle No.</label>
                <input
                  value={wbForm.vehicleNumber}
                  onChange={(e) => setWbForm({ ...wbForm, vehicleNumber: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Gross (MT)</label>
                <input
                  type="number"
                  step="0.01"
                  value={wbForm.grossWeightMt}
                  onChange={(e) => setWbForm({ ...wbForm, grossWeightMt: Number(e.target.value), entrySource: 'MANUAL' })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Tare (MT)</label>
                <input
                  type="number"
                  step="0.01"
                  value={wbForm.tareWeightMt}
                  onChange={(e) => setWbForm({ ...wbForm, tareWeightMt: Number(e.target.value), entrySource: 'MANUAL' })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-600">
                Net Weight: <strong className="tabular-nums text-slate-900">{(wbForm.grossWeightMt - wbForm.tareWeightMt).toFixed(2)} MT</strong>
              </span>
              <button
                type="button"
                onClick={() => createWeighment.mutate()}
                disabled={createWeighment.isPending || farmers.length === 0}
                className="px-4 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 text-white font-semibold disabled:opacity-50"
              >
                Save Weighment
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 text-xs font-semibold text-slate-800">
              Weighment Register ({weighments.length})
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Slip No.</th>
                  <th className="px-4 py-2.5 font-semibold">Vehicle Type</th>
                  <th className="px-4 py-2.5 font-semibold">Vehicle No.</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Gross (MT)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Tare (MT)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Accepted (MT)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">H&T Rate (₹/MT)</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {weighments.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-teal-800">{w.slipNumber}</td>
                    <td className="px-4 py-2.5 text-[11px] font-medium">{w.vehicleType ?? 'TRACTOR_TROLLEY'}</td>
                    <td className="px-4 py-2.5">{w.vehicleNumber}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{w.grossWeightMt}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{w.tareWeightMt}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{w.acceptedWeightMt}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">₹{(w.transportRatePerMt ?? 0) + (w.harvestRatePerMt ?? 0)}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={w.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CANE BILLING & PAYMENTS */}
      {pathname === '/cane-billing' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 max-w-2xl">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-teal-700" /> Generate Farmer Cane Bill (Auto-Posts GL)
            </h2>
            <p className="text-xs text-slate-500">
              Aggregates unbilled accepted weighments using the active effective-dated FRP rule and posts a balanced Journal Entry.
            </p>
            <div className="text-xs space-y-2.5">
              <label className="block font-medium text-slate-600">Select Farmer</label>
              <select
                value={billFarmerId || farmers[0]?.id || ''}
                onChange={(e) => setBillFarmerId(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
              >
                {farmers.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.farmerCode} — {f.fullName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => generateBill.mutate()}
                disabled={generateBill.isPending || farmers.length === 0}
                className="px-4 py-2 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
              >
                Generate & Post Cane Bill
              </button>
            </div>
            {frpRules[0] && (
              <div className="p-2.5 rounded-md bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                Active Rule: <strong>{frpRules[0].ruleName}</strong> · Base ₹{formatIndianNumber(frpRules[0].baseRatePerMt)}/MT
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 text-xs font-semibold text-slate-800">
              Posted Cane Bills ({bills.length})
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Bill No.</th>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Weight (MT)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Rate (₹)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Net Payable (₹)</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">PDF / Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bills.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-teal-800">{b.billNumber}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatIndianDate(b.billedAt)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{b.totalWeightMt}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">₹{formatIndianNumber(b.ratePerMt)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold">₹{formatIndianNumber(b.netPayable)}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={b.status} /></td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedBill(b)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-semibold"
                      >
                        <Printer className="w-3 h-3" /> View / PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Printable Official Cane Bill PDF Modal */}
          {selectedBill && (() => {
            const billFarmer = farmers.find((f) => f.id === selectedBill.farmerId);
            const activeFactory = org?.factories.find((f) => f.id === org.activeFactoryId) ?? org?.factories[0];
            return (
              <div className="fixed inset-0 bg-slate-950/60 flex items-center justify-center p-4 z-50 print:static print:bg-white print:p-0">
                <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden print:shadow-none print:border-slate-300 print:max-w-none">
                  <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between print:hidden">
                    <span className="text-xs font-semibold text-slate-700">Official Cane Bill — Print / Save as PDF</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0E5943] hover:bg-[#0B4635] text-white text-xs font-semibold"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                      </button>
                      <button type="button" onClick={() => setSelectedBill(null)} className="p-1 rounded hover:bg-slate-200 text-slate-500">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-7 space-y-5 text-xs text-slate-800">
                    {/* Company Header */}
                    <div className="text-center border-b-2 border-slate-800 pb-4">
                      <div className="text-lg font-bold uppercase tracking-wide text-slate-900">
                        Kapeeshwar Sugars & Chemicals Ltd.
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        {activeFactory?.code} — {activeFactory?.name} · {activeFactory?.location}
                      </div>
                      <div className="mt-2 inline-block px-3 py-1 bg-slate-100 border border-slate-300 rounded font-bold uppercase tracking-wider text-[11px]">
                        Farmer Cane Bill & Payment Statement
                      </div>
                    </div>

                    {/* Bill & Farmer Metadata */}
                    <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
                      <div className="space-y-1">
                        <div><span className="text-slate-500">Bill Number:</span> <strong className="font-mono">{selectedBill.billNumber}</strong></div>
                        <div><span className="text-slate-500">Bill Date:</span> <strong className="tabular-nums">{formatIndianDate(selectedBill.billedAt)}</strong></div>
                        <div><span className="text-slate-500">Status:</span> <strong>{selectedBill.status}</strong></div>
                      </div>
                      <div className="space-y-1">
                        <div><span className="text-slate-500">Farmer:</span> <strong>{billFarmer?.fullName ?? selectedBill.farmerId}</strong></div>
                        <div><span className="text-slate-500">Farmer Code:</span> <strong className="font-mono">{billFarmer?.farmerCode ?? '-'}</strong></div>
                        <div><span className="text-slate-500">Village:</span> <strong>{billFarmer ? `${billFarmer.village}, ${billFarmer.taluka}` : '-'}</strong></div>
                      </div>
                    </div>

                    {/* Calculation Table */}
                    <table className="w-full border border-slate-300">
                      <thead className="bg-slate-100 border-b border-slate-300">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold">Description</th>
                          <th className="px-3 py-2 text-right font-semibold">Quantity / Rate</th>
                          <th className="px-3 py-2 text-right font-semibold">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        <tr>
                          <td className="px-3 py-2.5">Accepted Sugarcane Supplied</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{selectedBill.totalWeightMt} MT × ₹{formatIndianNumber(selectedBill.ratePerMt)}/MT</td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-medium">₹{formatIndianNumber(selectedBill.grossAmount)}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-2.5">Less: Harvesting & Transport / Recoveries</td>
                          <td className="px-3 py-2.5 text-right text-slate-500">Season FRP Deductions</td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-rose-700">- ₹{formatIndianNumber(selectedBill.deductions)}</td>
                        </tr>
                        <tr className="bg-emerald-50/70 font-bold text-sm">
                          <td className="px-3 py-3" colSpan={2}>Net Payable to Farmer</td>
                          <td className="px-3 py-3 text-right tabular-nums text-emerald-900">₹{formatIndianNumber(selectedBill.netPayable)}</td>
                        </tr>
                      </tbody>
                    </table>

                    {/* Signatures */}
                    <div className="grid grid-cols-3 gap-6 pt-10 text-center text-[11px] text-slate-600">
                      <div className="border-t border-slate-400 pt-1.5">Billing Officer</div>
                      <div className="border-t border-slate-400 pt-1.5">Cane Manager</div>
                      <div className="border-t border-slate-400 pt-1.5">Chief Accountant / CFO</div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 3: FRP & PROCUREMENT */}
      {pathname === '/procurement' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 max-w-3xl">
            <h2 className="text-sm font-semibold text-slate-900">
              Configure FRP, Vehicle (Transport) & Harvesting Rates (₹/MT)
            </h2>
            <p className="text-xs text-slate-500">
              Setting a new active rule supersedes the previous rule and applies to all future Cane Bills.
              Net Payable = (Weight × Base Rate) − (Weight × [Vehicle + Harvesting Charges]).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 mb-1">Rule Name</label>
                <input
                  value={frpForm.ruleName}
                  onChange={(e) => setFrpForm({ ...frpForm, ruleName: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Effective From</label>
                <input
                  type="date"
                  value={frpForm.effectiveFrom}
                  onChange={(e) => setFrpForm({ ...frpForm, effectiveFrom: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Base FRP Rate (₹/MT)</label>
                <input
                  type="number"
                  value={frpForm.baseRatePerMt}
                  onChange={(e) => setFrpForm({ ...frpForm, baseRatePerMt: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Vehicle / Transport Charge (₹/MT)</label>
                <input
                  type="number"
                  value={frpForm.transportDedPerMt}
                  onChange={(e) => setFrpForm({ ...frpForm, transportDedPerMt: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Harvesting Charge (₹/MT)</label>
                <input
                  type="number"
                  value={frpForm.harvestDedPerMt}
                  onChange={(e) => setFrpForm({ ...frpForm, harvestDedPerMt: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-600">
                Net Farmer Rate: <strong>₹{formatIndianNumber(frpForm.baseRatePerMt - frpForm.transportDedPerMt - frpForm.harvestDedPerMt)}/MT</strong>
              </span>
              <button
                type="button"
                onClick={() => createFrpRule.mutate()}
                disabled={createFrpRule.isPending}
                className="px-4 py-1.5 rounded-md bg-[#0E5943] hover:bg-[#0B4635] text-white font-semibold"
              >
                Save & Activate Rule
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-800">
              Effective-Dated FRP Pricing Rules ({frpRules.length})
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Rule Name</th>
                  <th className="px-4 py-2.5 font-semibold">Effective From</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Base Rate (₹/MT)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Vehicle Ded (₹/MT)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Harvest Ded (₹/MT)</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {frpRules.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{r.ruleName}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatIndianDate(r.effectiveFrom)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold">₹{formatIndianNumber(r.baseRatePerMt)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">₹{formatIndianNumber(r.transportDedPerMt ?? 0)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">₹{formatIndianNumber(r.harvestDedPerMt ?? 0)}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: AGRICULTURE & PLOTS */}
      {pathname === '/agriculture' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-800">
            Registered Cane Land Plots ({plots.length})
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Survey No.</th>
                <th className="px-4 py-2.5 font-semibold">Village</th>
                <th className="px-4 py-2.5 font-semibold">Variety</th>
                <th className="px-4 py-2.5 font-semibold">Irrigation</th>
                <th className="px-4 py-2.5 font-semibold text-right">Cultivated (Acres)</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {plots.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">No land plots registered yet.</td></tr>
              ) : (
                plots.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-mono">{p.surveyNumber}</td>
                    <td className="px-4 py-2.5">{p.village}</td>
                    <td className="px-4 py-2.5">{p.caneVariety}</td>
                    <td className="px-4 py-2.5">{p.irrigationType}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{p.cultivatedAcres}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={p.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: HARVESTING & TRANSPORT */}
      {pathname === '/harvesting' && (
        <div className="space-y-4">
          {/* Vehicle Type Rate Master (Pre-configured before vehicles arrive) */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 max-w-3xl">
            <h2 className="text-sm font-semibold text-slate-900">
              Vehicle Type Transport & Harvesting Rates (Pre-Configured for Weighbridge)
            </h2>
            <p className="text-xs text-slate-500">
              Configure rates per vehicle type beforehand. When a vehicle arrives at the weighbridge, selecting its type automatically applies these ₹/MT charges.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Vehicle Type</label>
                <select
                  value={rateForm.vehicleType}
                  onChange={(e) => {
                    const vt = e.target.value as typeof rateForm.vehicleType;
                    const found = vehicleRates.find((r) => r.vehicleType === vt);
                    setRateForm({
                      vehicleType: vt,
                      label: found?.label ?? vt,
                      transportRatePerMt: found?.transportRatePerMt ?? 0,
                      harvestRatePerMt: found?.harvestRatePerMt ?? 0,
                    });
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                >
                  <option value="BULLOCK_CART">Bullock Cart</option>
                  <option value="TRACTOR_TROLLEY">Tractor Trolley</option>
                  <option value="TRUCK">Truck</option>
                  <option value="SELF_FARMER">Farmer Self-Transport</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Display Label</label>
                <input
                  value={rateForm.label}
                  onChange={(e) => setRateForm({ ...rateForm, label: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Transport Rate (₹/MT)</label>
                <input
                  type="number"
                  value={rateForm.transportRatePerMt}
                  onChange={(e) => setRateForm({ ...rateForm, transportRatePerMt: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Harvesting Rate (₹/MT)</label>
                <input
                  type="number"
                  value={rateForm.harvestRatePerMt}
                  onChange={(e) => setRateForm({ ...rateForm, harvestRatePerMt: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => saveVehicleRate.mutate()}
                disabled={saveVehicleRate.isPending}
                className="px-4 py-1.5 rounded-md bg-[#0E5943] hover:bg-[#0B4635] text-white text-xs font-semibold"
              >
                Save Vehicle Type Rate
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
              {vehicleRates.map((vr) => (
                <div key={vr.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="font-semibold text-slate-800 truncate">{vr.label}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Trans: ₹{vr.transportRatePerMt} · Harv: ₹{vr.harvestRatePerMt}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 max-w-3xl">
            <h2 className="text-sm font-semibold text-slate-900">Register Harvesting / Vehicle Transport Contractor</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Contractor Code *</label>
                <input
                  value={contractorForm.contractorCode}
                  onChange={(e) => setContractorForm({ ...contractorForm, contractorCode: e.target.value })}
                  placeholder="HT-002"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Name *</label>
                <input
                  value={contractorForm.name}
                  onChange={(e) => setContractorForm({ ...contractorForm, name: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Type</label>
                <select
                  value={contractorForm.type}
                  onChange={(e) => setContractorForm({ ...contractorForm, type: e.target.value as 'HARVESTING' | 'TRANSPORT' | 'BOTH' })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                >
                  <option value="BOTH">Harvesting & Transport</option>
                  <option value="HARVESTING">Harvesting Only</option>
                  <option value="TRANSPORT">Vehicle Transport Only</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Mobile *</label>
                <input
                  value={contractorForm.mobile}
                  onChange={(e) => setContractorForm({ ...contractorForm, mobile: e.target.value })}
                  placeholder="10-digit mobile"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Vehicle Number</label>
                <input
                  value={contractorForm.vehicleNumber}
                  onChange={(e) => setContractorForm({ ...contractorForm, vehicleNumber: e.target.value })}
                  placeholder="MH-22-AB-1234"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Rate (₹/MT)</label>
                <input
                  type="number"
                  value={contractorForm.ratePerMt}
                  onChange={(e) => setContractorForm({ ...contractorForm, ratePerMt: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => createContractor.mutate()}
                disabled={createContractor.isPending}
                className="px-4 py-1.5 rounded-md bg-[#0E5943] hover:bg-[#0B4635] text-white text-xs font-semibold"
              >
                Add Contractor
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-800">
              Harvesting & Transport Contractors ({contractors.length})
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Code</th>
                  <th className="px-4 py-2.5 font-semibold">Contractor Name</th>
                  <th className="px-4 py-2.5 font-semibold">Type</th>
                  <th className="px-4 py-2.5 font-semibold">Vehicle</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Gang Size</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Rate (₹/MT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contractors.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-teal-800">{c.contractorCode}</td>
                    <td className="px-4 py-2.5 font-medium">{c.name}</td>
                    <td className="px-4 py-2.5">{c.type}</td>
                    <td className="px-4 py-2.5">{c.vehicleNumber ?? '-'}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{c.gangSize}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">₹{formatIndianNumber(c.ratePerMt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
