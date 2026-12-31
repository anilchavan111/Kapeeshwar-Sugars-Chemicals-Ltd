import React, { useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, getStoredOrgHeaders } from '../lib/api';

const REPORT_CATALOG = [
  { id: 'farmers', title: 'Farmers & Land Registry', desc: 'Complete registered farmers, village, land area & KYC status.' },
  { id: 'weighments', title: 'Weighbridge & Cane Procurement', desc: 'Gate weighment slips, gross/tare/net MT and entry source.' },
  { id: 'cane-bills', title: 'Cane Billing & Farmer Payments', desc: 'Posted farmer cane bills, FRP rates, deductions and net payable.' },
  { id: 'crushing', title: 'Daily Crushing & Recovery', desc: 'Shift-wise cane crushed, sugar bagged (Qtl), recovery % & downtime.' },
  { id: 'godown', title: 'Finished Goods Godown Stock', desc: 'Lot-wise sugar stock, dispatched quantities and valuation.' },
  { id: 'sales', title: 'Sugar Sales & Dispatch Register', desc: 'Sales invoices, taxable value, GST and dispatch vehicles.' },
  { id: 'trial-balance', title: 'General Ledger Trial Balance', desc: 'Account-wise Debit & Credit totals reconciled with GL.' },
  { id: 'audit-logs', title: 'System Audit Trail', desc: 'Immutable log of logins, approvals, and financial postings.' },
];

export const ReportsPage: React.FC = () => {
  const { org } = useAuth();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ title: string; headers: string[]; rows: Array<Array<string | number>> } | null>(null);

  const downloadCsv = async (reportId: string) => {
    setDownloading(reportId);
    try {
      const token = localStorage.getItem('kscl_access_token');
      const { factoryId, seasonId } = getStoredOrgHeaders();
      const res = await fetch(`/api/v1/reports/export/${reportId}?format=csv`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(factoryId ? { 'x-factory-id': factoryId } : {}),
          ...(seasonId ? { 'x-season-id': seasonId } : {}),
        },
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kscl-${reportId}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(null);
    }
  };

  const openPrintPreview = async (reportId: string) => {
    const data = await api.get<{ title: string; headers: string[]; rows: Array<Array<string | number>> }>(
      `/reports/export/${reportId}?format=json`
    );
    setPreview(data);
  };

  const activeFactory = org?.factories.find((f) => f.id === org.activeFactoryId) ?? org?.factories[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Reports & Download Center</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Generate and download live database reports in Excel-compatible CSV or Printable PDF format for {activeFactory?.name}.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {REPORT_CATALOG.map((rep) => (
          <div
            key={rep.id}
            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between shadow-2xs hover:border-emerald-400 transition-colors"
          >
            <div>
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-semibold text-slate-900">{rep.title}</h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">{rep.desc}</p>
            </div>

            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => downloadCsv(rep.id)}
                disabled={downloading === rep.id}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0E5943] hover:bg-[#0B4635] text-white text-xs font-semibold disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading === rep.id ? 'Exporting...' : 'Download CSV'}</span>
              </button>
              <button
                type="button"
                onClick={() => openPrintPreview(rep.id)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                title="Print / Save PDF"
              >
                <Printer className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Printable Preview Modal */}
      {preview && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-md space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Kapeeshwar Sugars & Chemicals Ltd. · {activeFactory?.code}
              </div>
              <h3 className="text-lg font-bold text-slate-900">{preview.title}</h3>
              <div className="text-xs text-slate-500">Generated on {new Date().toLocaleString('en-IN')}</div>
            </div>
            <div className="flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0E5943] text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600"
              >
                Close
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  {preview.headers.map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.rows.length === 0 ? (
                  <tr>
                    <td colSpan={preview.headers.length} className="px-3 py-6 text-center text-slate-400">
                      No records found for the selected factory and season.
                    </td>
                  </tr>
                ) : (
                  preview.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 tabular-nums text-slate-700">
                          {String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
