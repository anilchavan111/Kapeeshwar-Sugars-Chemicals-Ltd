import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import { formatIndianDate, formatIndianNumber } from '../i18n/translations';
import { StatusBadge } from '../components/ui/StatusBadge';

export const FinanceSupplyChainPage: React.FC = () => {
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data: journals = [] } = useQuery({ queryKey: ['journals'], queryFn: () => api.get<any[]>('/finance/journals') });
  const { data: tb } = useQuery({ queryKey: ['trial-balance'], queryFn: () => api.get<any>('/finance/trial-balance') });
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: () => api.get<any[]>('/supply-chain/customers') });
  const { data: lots = [] } = useQuery({ queryKey: ['godown'], queryFn: () => api.get<any[]>('/manufacturing/godown') });
  const { data: invoices = [] } = useQuery({ queryKey: ['sales-invoices'], queryFn: () => api.get<any[]>('/supply-chain/sales-invoices') });
  const { data: vendors = [] } = useQuery({ queryKey: ['vendors'], queryFn: () => api.get<any[]>('/supply-chain/vendors') });
  const { data: items = [] } = useQuery({ queryKey: ['store-items'], queryFn: () => api.get<any[]>('/supply-chain/items') });
  const { data: pos = [] } = useQuery({ queryKey: ['purchase-orders'], queryFn: () => api.get<any[]>('/supply-chain/purchase-orders') });

  const [saleQty, setSaleQty] = useState(50);
  const [poQty, setPoQty] = useState(5);

  const createSale = useMutation({
    mutationFn: () =>
      api.post('/supply-chain/sales-invoices', {
        customerId: customers[0]?.id,
        lotId: lots.find((l) => l.availableQty >= saleQty)?.id ?? lots[0]?.id,
        quantity: saleQty,
        ratePerUnit: 3750,
        gstPct: 5,
        vehicleNumber: 'MH-12-TR-8899',
      }),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['sales-invoices'] });
      qc.invalidateQueries({ queryKey: ['godown'] });
      qc.invalidateQueries({ queryKey: ['journals'] });
      qc.invalidateQueries({ queryKey: ['trial-balance'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Sales dispatch failed'),
  });

  const createPo = useMutation({
    mutationFn: () =>
      api.post('/supply-chain/purchase-orders', {
        vendorId: vendors[0]?.id,
        itemId: items[0]?.id,
        quantity: poQty,
        unitRate: 14500,
        gstPct: 18,
      }),
    onSuccess: () => {
      setError(null);
      qc.invalidateQueries({ queryKey: ['purchase-orders'] });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'PO creation failed'),
  });

  const receiveGrn = useMutation({
    mutationFn: (id: string) => api.post(`/supply-chain/purchase-orders/${id}/grn`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchase-orders'] });
      qc.invalidateQueries({ queryKey: ['store-items'] });
      qc.invalidateQueries({ queryKey: ['journals'] });
      qc.invalidateQueries({ queryKey: ['trial-balance'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Phase 4: Purchase, Stores, Sales & Double-Entry Finance</h1>
        <p className="text-xs text-slate-500">
          Route: {pathname} · Every GRN, Sales Invoice, Cane Bill, and Payroll Run posts balanced Double-Entry Journal Vouchers.
        </p>
      </div>

      {error && <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3 text-xs">
          <h2 className="text-sm font-semibold">Sugar Sales & Dispatch (Deducts Godown + Posts GL)</h2>
          <div className="flex items-center gap-2">
            <label className="text-slate-600">Qty (Qtl):</label>
            <input
              type="number"
              value={saleQty}
              onChange={(e) => setSaleQty(Number(e.target.value))}
              className="w-24 px-2 py-1 border border-slate-300 rounded"
            />
            <button
              type="button"
              onClick={() => createSale.mutate()}
              disabled={lots.length === 0 || customers.length === 0}
              className="px-3 py-1.5 rounded bg-teal-700 hover:bg-teal-800 text-white font-medium disabled:opacity-50"
            >
              Dispatch & Invoice ({invoices.length})
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3 text-xs">
          <h2 className="text-sm font-semibold">Purchase Order & GRN (Updates Stores + Posts GL)</h2>
          <div className="flex items-center gap-2">
            <label className="text-slate-600">Bearing Qty:</label>
            <input
              type="number"
              value={poQty}
              onChange={(e) => setPoQty(Number(e.target.value))}
              className="w-24 px-2 py-1 border border-slate-300 rounded"
            />
            <button
              type="button"
              onClick={() => createPo.mutate()}
              disabled={vendors.length === 0 || items.length === 0}
              className="px-3 py-1.5 rounded bg-teal-700 hover:bg-teal-800 text-white font-medium disabled:opacity-50"
            >
              Issue PO ({pos.length})
            </button>
          </div>
          {pos.filter((p) => p.status === 'ISSUED').map((p) => (
            <div key={p.id} className="flex items-center justify-between bg-slate-50 p-2 rounded border border-slate-200">
              <span className="font-mono">{p.poNumber} · ₹{formatIndianNumber(p.totalAmount)}</span>
              <button
                type="button"
                onClick={() => receiveGrn.mutate(p.id)}
                className="px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px]"
              >
                Receive GRN
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Trial Balance */}
      {tb && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs font-semibold">
            <span>General Ledger Trial Balance</span>
            <StatusBadge status={tb.isBalanced ? 'ACTIVE' : 'REJECTED'} />
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2 font-semibold">Code</th>
                <th className="px-4 py-2 font-semibold">Account Name</th>
                <th className="px-4 py-2 font-semibold">Type</th>
                <th className="px-4 py-2 font-semibold text-right">Debit (₹)</th>
                <th className="px-4 py-2 font-semibold text-right">Credit (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tb.rows.map((r: any) => (
                <tr key={r.accountCode}>
                  <td className="px-4 py-2 font-mono">{r.accountCode}</td>
                  <td className="px-4 py-2">{r.accountName}</td>
                  <td className="px-4 py-2 text-slate-500">{r.accountType}</td>
                  <td className="px-4 py-2 text-right tabular-nums">₹{formatIndianNumber(r.debit)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">₹{formatIndianNumber(r.credit)}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-semibold">
                <td colSpan={3} className="px-4 py-2">TOTAL</td>
                <td className="px-4 py-2 text-right tabular-nums">₹{formatIndianNumber(tb.totalDebit)}</td>
                <td className="px-4 py-2 text-right tabular-nums">₹{formatIndianNumber(tb.totalCredit)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Journal Vouchers */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 text-xs font-semibold">
          Posted Journal Vouchers ({journals.length})
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="px-4 py-2 font-semibold">Voucher</th>
              <th className="px-4 py-2 font-semibold">Date</th>
              <th className="px-4 py-2 font-semibold">Source</th>
              <th className="px-4 py-2 font-semibold">Narration</th>
              <th className="px-4 py-2 font-semibold text-right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {journals.map((j) => (
              <tr key={j.id}>
                <td className="px-4 py-2 font-mono text-teal-800">{j.voucherNumber}</td>
                <td className="px-4 py-2 tabular-nums">{formatIndianDate(j.voucherDate)}</td>
                <td className="px-4 py-2">{j.sourceModule}</td>
                <td className="px-4 py-2">{j.narration}</td>
                <td className="px-4 py-2 text-right tabular-nums font-semibold">₹{formatIndianNumber(j.totalDebit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
