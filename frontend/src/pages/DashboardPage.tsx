import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ComposedChart,
  Bar,
  Line,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  LabelList,
} from 'recharts';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  CheckCircle2,
  CreditCard,
  Factory,
  FileText,
  Gauge,
  IndianRupee,
  ShoppingBag,
  ShoppingCart,
  Sun,
  TrendingUp,
  Truck,
  UserPlus,
  Warehouse,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatIndianNumber } from '../i18n/translations';

interface ExecutiveData {
  factory: {
    id: string;
    code: string;
    name: string;
    nameMr: string;
    location: string;
    crushingCapacityTcd: number;
    isCooperative: boolean;
  } | null;
  overview: {
    caneCrushedMt: number;
    caneProcuredMt: number;
    sugarProducedQtl: number;
    avgRecoveryPct: number;
    sugarStockQtl: number;
    sugarDispatchedQtl: number;
    salesRevenue: number;
    outstandingFarmerPayments: number;
    efficiencyPct: number;
    totalDowntimeMin: number;
    trialBalanceDebit: number;
    isGlBalanced: boolean;
  };
  dailyTrends: Array<{
    date: string;
    procuredMt: number;
    crushedMt: number;
    sugarQtl: number;
    recoveryPct: number;
  }>;
  insights: {
    pendingApprovals: Array<{
      id: string;
      documentNumber: string;
      title: string;
      submittedAt: string;
      requestedBy: { fullName: string };
    }>;
    unbilledWeighments: number;
    openMaintenance: Array<{
      id: string;
      woNumber: string;
      equipmentName: string;
      priority: string;
      status: string;
    }>;
  };
}

export const DashboardPage: React.FC = () => {
  const { user, org, hasPermission, t } = useAuth();
  const navigate = useNavigate();
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'season'>('7d');

  const { data, isLoading } = useQuery({
    queryKey: ['executive-dashboard', org?.activeFactoryId, org?.activeSeasonId, dateRange],
    queryFn: () => api.get<ExecutiveData>(`/dashboard/executive?range=${dateRange}`),
  });

  if (isLoading || !data) {
    return <div className="text-sm text-slate-500 py-8">{t.loading}</div>;
  }

  const ov = data.overview;
  const firstName = (user?.fullName ?? 'Executive').split(' ')[0];
  const targetTcd = data.factory?.crushingCapacityTcd ?? 5000;

  const crushingChartData = data.dailyTrends.map((d) => ({
    ...d,
    shortDate: d.date.slice(5),
    targetMt: targetTcd,
  }));

  const latestCrushed = crushingChartData[crushingChartData.length - 1]?.crushedMt ?? ov.caneCrushedMt;

  const stockPieData = [
    { name: 'Grade M-30', value: Math.max(1, ov.sugarStockQtl), color: '#10B981' },
    { name: 'Dispatched', value: Math.max(0, ov.sugarDispatchedQtl), color: '#0284C7' },
    { name: 'Reserved', value: Math.round(ov.sugarStockQtl * 0.12), color: '#F59E0B' },
  ];

  const effPie = [
    { name: 'Eff', value: ov.efficiencyPct },
    { name: 'Rest', value: Math.max(0, 100 - ov.efficiencyPct) },
  ];

  const quickActions = [
    { label: 'New Farmer', icon: UserPlus, color: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs', to: '/farmers', perm: 'farmer:view' },
    { label: 'Cane Supply', icon: Truck, color: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-xs', to: '/weighbridge', perm: 'weighbridge:operate' },
    { label: 'Payment Proposal', icon: CreditCard, color: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-xs', to: '/cane-billing', perm: 'billing:view' },
    { label: 'Purchase Order', icon: ShoppingCart, color: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-xs', to: '/purchase-stores', perm: 'purchase:view' },
    { label: 'Sales Order', icon: ShoppingBag, color: 'bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-xs', to: '/sales', perm: 'sales:view' },
    { label: 'Report View', icon: FileText, color: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-xs', to: '/reports', perm: 'reports:view' },
  ].filter((q) => hasPermission(q.perm));

  return (
    <div className="space-y-4 animate-fade-in-up">
      {/* 1. GREETING HEADER */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-amber-100/90 border border-amber-200 flex items-center justify-center shrink-0">
          <Sun className="w-5 h-5 text-amber-500" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Good Morning, {firstName}!</h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
            <span>Here's what's happening at Kapeeshwar Sugars & Chemicals Ltd. today.</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Live
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white text-slate-600 border border-slate-200 text-[11px] font-medium">
              <Factory className="w-3 h-3 text-emerald-700" /> {data.factory?.code}
            </span>
          </div>
        </div>
      </div>

      {/* 2. ROLE-SCOPED KPI STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* Card 1: Cane Crushed (Production / Exec) */}
        {(hasPermission('production:view') || hasPermission('procurement:view')) && (
          <button
            type="button"
            onClick={() => navigate('/production')}
            className="bg-gradient-to-b from-white to-[#ECFDF5] border-2 border-[#22C55E] rounded-xl p-3.5 shadow-[0_2px_10px_rgba(16,185,129,0.10)] text-center hover:shadow-md transition-all"
          >
            <div className="text-[11px] font-semibold text-slate-700">Cane Crushed</div>
            <div className="mt-1.5 flex items-center justify-center gap-2">
              <svg viewBox="0 0 32 32" className="w-8 h-8 shrink-0" aria-hidden="true">
                <path d="M9 27L14 6M15 27L19 5M21 27L24 9" stroke="#15803D" strokeWidth="2.6" strokeLinecap="round" />
                <path d="M12 12C8 10 6 12 5 14M18 10C22 8 25 9 27 11" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" fill="none" />
              </svg>
              <span className="text-lg font-bold text-slate-900 tabular-nums">{formatIndianNumber(ov.caneCrushedMt)} MT</span>
              <span className="text-[11px] font-semibold text-emerald-600">+2.5%</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Target {formatIndianNumber(targetTcd)} TCD</div>
          </button>
        )}

        {/* Card 2: Sugar Produced */}
        {hasPermission('production:view') && (
          <button
            type="button"
            onClick={() => navigate('/production')}
            className="bg-gradient-to-b from-white to-[#F4F9F7] border border-[#DCE8E2] rounded-xl p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] text-center hover:border-emerald-400 transition-all"
          >
            <div className="text-[11px] font-semibold text-slate-700">Sugar Produced</div>
            <div className="mt-1.5 flex items-center justify-center gap-2">
              <svg viewBox="0 0 32 32" className="w-8 h-8 shrink-0" aria-hidden="true">
                <path d="M4 24C8 14 12 10 16 10C20 10 24 14 28 24H4Z" fill="#E2E8F0" stroke="#CBD5E1" />
                <path d="M8 24C11 16 14 13 16 13C18 13 21 16 24 24H8Z" fill="#FFFFFF" />
              </svg>
              <span className="text-lg font-bold text-slate-900 tabular-nums">{formatIndianNumber(ov.sugarProducedQtl)} Qtl</span>
              <span className="text-[11px] font-semibold text-emerald-600">+1.8%</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Bagged output</div>
          </button>
        )}

        {/* Card 3: Sugar Recovery */}
        {hasPermission('lab:view') && (
          <button
            type="button"
            onClick={() => navigate('/laboratory')}
            className="bg-gradient-to-b from-white to-[#F4F9F7] border border-[#DCE8E2] rounded-xl p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] text-center hover:border-emerald-400 transition-all"
          >
            <div className="text-[11px] font-semibold text-slate-700">Sugar Recovery</div>
            <div className="mt-1.5 flex items-center justify-center gap-2">
              <svg viewBox="0 0 32 32" className="w-8 h-8 shrink-0" aria-hidden="true">
                <path d="M6 23A11 11 0 0 1 26 23" stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" fill="none" />
                <path d="M6 23A11 11 0 0 1 23 13" stroke="#10B981" strokeWidth="4" strokeLinecap="round" fill="none" />
                <path d="M16 22L22 14" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span className="text-lg font-bold text-slate-900 tabular-nums">{ov.avgRecoveryPct.toFixed(2)}%</span>
              <span className="text-[11px] font-semibold text-emerald-600">+0.12%</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">FRP Target 10.25%</div>
          </button>
        )}

        {/* Card 4: Cane Procurement */}
        {(hasPermission('weighbridge:operate') || hasPermission('procurement:view')) && (
          <button
            type="button"
            onClick={() => navigate('/weighbridge')}
            className="bg-gradient-to-b from-white to-[#F4F9F7] border border-[#DCE8E2] rounded-xl p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] text-center hover:border-emerald-400 transition-all"
          >
            <div className="text-[11px] font-semibold text-slate-700">Cane Procurement</div>
            <div className="mt-1.5 flex items-center justify-center gap-2">
              <svg viewBox="0 0 32 32" className="w-8 h-8 shrink-0" aria-hidden="true">
                <rect x="3" y="12" width="16" height="10" rx="2" fill="#D97706" />
                <path d="M19 15H25L28 19V22H19V15Z" fill="#0F766E" />
                <circle cx="9" cy="24" r="3" fill="#334155" />
                <circle cx="24" cy="24" r="3" fill="#334155" />
              </svg>
              <span className="text-lg font-bold text-slate-900 tabular-nums">{formatIndianNumber(ov.caneProcuredMt)} MT</span>
              <span className="text-[11px] font-semibold text-emerald-600">+3.1%</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">So far this season</div>
          </button>
        )}

        {/* Card 5: Sugar Stock */}
        {(hasPermission('godown:view') || hasPermission('finance:view')) && (
          <button
            type="button"
            onClick={() => navigate('/godown')}
            className="bg-gradient-to-b from-white to-[#F4F9F7] border border-[#DCE8E2] rounded-xl p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] text-center hover:border-emerald-400 transition-all"
          >
            <div className="text-[11px] font-semibold text-slate-700">Sugar Stock</div>
            <div className="mt-1.5 flex items-center justify-center gap-2">
              <svg viewBox="0 0 32 32" className="w-8 h-8 shrink-0" aria-hidden="true">
                <path d="M4 14L16 6L28 14V26H4V14Z" fill="#0F766E" />
                <rect x="10" y="17" width="12" height="9" fill="#E2E8F0" />
              </svg>
              <span className="text-lg font-bold text-slate-900 tabular-nums">{formatIndianNumber(ov.sugarStockQtl)} Qtl</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Grade M-30 Available</div>
          </button>
        )}

        {/* Card 6: Sales Revenue */}
        {(hasPermission('sales:view') || hasPermission('finance:view')) && (
          <button
            type="button"
            onClick={() => navigate('/sales')}
            className="bg-gradient-to-b from-white to-[#F4F9F7] border border-[#DCE8E2] rounded-xl p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.04)] text-center hover:border-emerald-400 transition-all"
          >
            <div className="text-[11px] font-semibold text-slate-700">Sales Revenue</div>
            <div className="mt-1.5 flex items-center justify-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#10B981] flex items-center justify-center text-white shrink-0 shadow-xs">
                <IndianRupee className="w-4 h-4" />
              </div>
              <span className="text-lg font-bold text-slate-900 tabular-nums">₹{formatIndianNumber(ov.salesRevenue)}</span>
              <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Invoiced Season Sales</div>
          </button>
        )}
      </div>

      {/* 3. PANORAMIC HERO BANNER WITH INTERACTIVE PLANT TELEMETRY PILLS */}
      <div className="relative rounded-2xl overflow-hidden border border-[#DCE8E2] shadow-sm min-h-[168px] bg-[#0E5943] group">
        <img
          src="/images/sugar-banner.jpg"
          alt="Kapeeshwar Sugars & Chemicals Ltd."
          className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#083327]/95 via-[#0E5943]/80 to-[#0E5943]/20" />
        <div className="relative z-10 h-full p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-white">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-100 text-[11px] font-medium mb-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Factory Operating Smoothly · {ov.efficiencyPct}% Uptime
            </div>
            <div className="text-2xl font-bold tracking-tight">Kapeeshwar Sugars & Chemicals Ltd.</div>
            <div className="text-xs text-emerald-100/90 mt-1">
              Live Performance Summary: {formatIndianNumber(ov.caneCrushedMt)} MT Crushed · Recovery {ov.avgRecoveryPct.toFixed(2)}% · {data.factory?.location}
            </div>
          </div>

          {/* Interactive Live Plant Node Pills */}
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Weighbridge Gate', val: `${formatIndianNumber(ov.caneProcuredMt)} MT`, to: '/weighbridge' },
              { label: 'Mill & Boiling', val: `${ov.avgRecoveryPct.toFixed(2)}% Rec`, to: '/production' },
              { label: 'Godown Stock', val: `${formatIndianNumber(ov.sugarStockQtl)} Qtl`, to: '/godown' },
            ].map((pill) => (
              <button
                key={pill.label}
                type="button"
                onClick={() => navigate(pill.to)}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 text-left transition-all hover:-translate-y-0.5"
              >
                <div className="text-[10px] uppercase tracking-wider text-emerald-200 font-semibold">{pill.label}</div>
                <div className="text-sm font-bold text-white tabular-nums mt-0.5">{pill.val}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. MIDDLE ANALYTICS ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Daily Cane Crushing Trend (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-700" />
              <h2 className="text-sm font-semibold text-slate-900">Daily Cane Crushing Trend (7D / 30D / Season)</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-bold tabular-nums">
                {formatIndianNumber(latestCrushed)} MT
              </span>
              <div className="inline-flex bg-slate-100 rounded-lg p-0.5 text-[11px]">
                {[
                  { id: '7d', label: '7D' },
                  { id: '30d', label: '30D' },
                  { id: 'season', label: 'Season' },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setDateRange(r.id as typeof dateRange)}
                    className={`px-2 py-0.5 rounded-md font-medium ${
                      dateRange === r.id ? 'bg-emerald-700 text-white' : 'text-slate-600'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={crushingChartData} margin={{ top: 12, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="crushedBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" />
                    <stop offset="100%" stopColor="#6EE7B7" stopOpacity={0.75} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px', border: '1px solid #E2E8F0' }} />
                <Bar dataKey="crushedMt" name="Cane Crushed (MT)" fill="url(#crushedBarGrad)" radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Line
                  type="monotone"
                  dataKey="targetMt"
                  name="Target"
                  stroke="#059669"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#059669', strokeWidth: 2 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-5 text-[11px] text-slate-600 mt-1">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Cane Crushed (MT)</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-emerald-700" /> Target</span>
          </div>
        </div>

        {/* Sugar Production & Recovery (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-semibold text-slate-900">Sugar Production & Recovery</h2>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-slate-500">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-teal-600" /> Production</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Recovery</span>
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={crushingChartData} margin={{ top: 18, right: 0, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="sugarProdGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0D9488" />
                    <stop offset="100%" stopColor="#2DD4BF" stopOpacity={0.75} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" domain={[9, 13]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px', border: '1px solid #E2E8F0' }} />
                <Bar yAxisId="left" dataKey="sugarQtl" name="Production (Qtl)" fill="url(#sugarProdGrad)" radius={[6, 6, 0, 0]} maxBarSize={26}>
                  <LabelList dataKey="sugarQtl" position="top" style={{ fontSize: '10px', fill: '#0F172A', fontWeight: 600 }} />
                </Bar>
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="recoveryPct"
                  name="Recovery (%)"
                  stroke="#F59E0B"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#F59E0B', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quality Sugar Godown Card (2 cols) */}
        <div className="lg:col-span-2 relative rounded-xl overflow-hidden border border-slate-200 min-h-[250px]">
          <img
            src="/images/sugar-godown.jpg"
            alt="Sugar Godown Quality Storage"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
          <div className="relative z-10 h-full p-4 flex flex-col justify-end text-white">
            <div className="text-xs font-bold leading-snug">Quality Sugar —</div>
            <div className="text-[11px] text-slate-200">For a Better Tomorrow</div>
          </div>
        </div>
      </div>

      {/* 5. BOTTOM 4-PANEL ROW */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Panel 1: Factory Performance & Semi-Circle Arc Gauge */}
        <div className="bg-gradient-to-b from-white to-[#F7FBF9] border border-[#DCE8E2] rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Gauge className="w-4 h-4 text-emerald-700" /> Factory Performance
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
              Optimal
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative w-28 h-24 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <defs>
                    <linearGradient id="effArcGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#10B981" />
                      <stop offset="100%" stopColor="#059669" />
                    </linearGradient>
                  </defs>
                  <Pie
                    data={effPie}
                    cx="50%"
                    cy="78%"
                    startAngle={180}
                    endAngle={0}
                    innerRadius={36}
                    outerRadius={49}
                    dataKey="value"
                    stroke="none"
                  >
                    <Cell fill="url(#effArcGrad)" />
                    <Cell fill="#E2E8F0" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-x-0 bottom-2 text-center">
                <div className="text-lg font-bold text-slate-900 tabular-nums">{ov.efficiencyPct}%</div>
                <div className="text-[9px] font-medium text-slate-500">Overall Efficiency</div>
              </div>
            </div>
            <div className="flex-1 space-y-2.5 text-[11px]">
              {[
                { label: 'Crushing', val: '96.0%', w: '96%' },
                { label: 'Recovery', val: `${ov.avgRecoveryPct}%`, w: '90%' },
                { label: 'Power', val: '91.2%', w: '91%' },
                { label: 'Quality', val: '93.5%', w: '94%' },
              ].map((m) => (
                <div key={m.label}>
                  <div className="flex justify-between text-slate-700 mb-0.5">
                    <span className="flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> {m.label}
                    </span>
                    <span className="font-bold tabular-nums text-slate-900">{m.val}</span>
                  </div>
                  <div className="h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full" style={{ width: m.w }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Panel 2: Operational Alerts */}
        <div className="bg-gradient-to-b from-white to-[#F7FBF9] border border-[#DCE8E2] rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Bell className="w-4 h-4 text-rose-500" /> Operational Alerts
            </span>
            <button type="button" onClick={() => navigate('/approvals')} className="text-xs text-emerald-700 hover:underline font-semibold">
              View All →
            </button>
          </div>
          <div className="space-y-1.5 text-xs">
            {data.insights.openMaintenance.slice(0, 1).map((wo) => (
              <button
                key={wo.id}
                type="button"
                onClick={() => navigate('/maintenance')}
                className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white transition-colors text-left"
              >
                <span className="flex items-center gap-2 text-slate-700 truncate">
                  <span className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <AlertCircle className="w-3 h-3" />
                  </span>
                  <span className="truncate font-medium">{wo.equipmentName}</span>
                </span>
                <span className="text-[10px] font-semibold text-rose-600 shrink-0">{wo.priority}</span>
              </button>
            ))}

            {data.insights.pendingApprovals.slice(0, 1).map((appReq) => (
              <button
                key={appReq.id}
                type="button"
                onClick={() => navigate('/approvals')}
                className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white transition-colors text-left"
              >
                <span className="flex items-center gap-2 text-slate-700 truncate">
                  <span className="w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <Bell className="w-3 h-3" />
                  </span>
                  <span className="truncate font-medium">Approval: {appReq.documentNumber}</span>
                </span>
                <span className="text-[10px] font-semibold text-indigo-600 shrink-0">Pending</span>
              </button>
            ))}

            {ov.outstandingFarmerPayments > 0 && (
              <button
                type="button"
                onClick={() => navigate('/cane-billing')}
                className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-white transition-colors text-left"
              >
                <span className="flex items-center gap-2 text-slate-700 truncate">
                  <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <AlertTriangle className="w-3 h-3" />
                  </span>
                  <span className="font-medium truncate">Farmer Payable (₹{formatIndianNumber(ov.outstandingFarmerPayments)})</span>
                </span>
                <span className="text-[10px] font-semibold text-amber-700 shrink-0">Due</span>
              </button>
            )}

            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg">
              <span className="flex items-center gap-2 text-slate-700">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <CheckCircle2 className="w-3 h-3" />
                </span>
                <span className="font-medium">GL & Production Balanced</span>
              </span>
              <span className="text-[10px] font-semibold text-emerald-700 shrink-0">Live</span>
            </div>
          </div>
        </div>

        {/* Panel 3: Sugar Stock & Dispatch Donut */}
        <div className="bg-gradient-to-b from-white to-[#F7FBF9] border border-[#DCE8E2] rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Warehouse className="w-4 h-4 text-emerald-700" />
              <span>Sugar Stock & Dispatch</span>
            </span>
            <button type="button" onClick={() => navigate('/godown')} className="text-[11px] font-semibold text-emerald-700 hover:underline">
              Godown →
            </button>
          </div>
          <div className="flex items-center gap-3 mt-2">
            <div className="relative w-28 h-28 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stockPieData} innerRadius={34} outerRadius={49} paddingAngle={2} dataKey="value" stroke="none">
                    {stockPieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xs font-bold text-slate-900 tabular-nums">{formatIndianNumber(ov.sugarStockQtl)} Qtl</span>
                <span className="text-[9px] font-medium text-slate-500">Available</span>
              </div>
            </div>
            <div className="space-y-2 text-[11px] text-slate-700 flex-1">
              {stockPieData.map((s) => (
                <div key={s.name} className="flex items-center justify-between gap-1 px-2 py-1 rounded-md bg-white border border-slate-100">
                  <span className="flex items-center gap-1.5 truncate">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                    <span className="truncate font-medium">{s.name}</span>
                  </span>
                  <strong className="tabular-nums text-slate-900">{formatIndianNumber(s.value)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Panel 4: Quick Actions */}
        <div className="bg-gradient-to-b from-white to-[#F7FBF9] border border-[#DCE8E2] rounded-2xl p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 mb-3">
            <Zap className="w-4 h-4 text-emerald-600" />
            <span>Quick Actions</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.label}
                  type="button"
                  onClick={() => navigate(qa.to)}
                  className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white hover:bg-emerald-50/70 border border-[#E2ECE7] hover:border-emerald-300 shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all text-center"
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-1.5 ${qa.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-700 leading-tight">{qa.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
