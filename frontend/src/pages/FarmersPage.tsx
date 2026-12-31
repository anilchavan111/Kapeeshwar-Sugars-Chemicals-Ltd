import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import { formatIndianNumber } from '../i18n/translations';
import { StatusBadge } from '../components/ui/StatusBadge';

interface Farmer {
  id: string;
  farmerCode: string;
  fullName: string;
  fullNameMr: string | null;
  mobile: string;
  village: string;
  taluka: string;
  district: string;
  landAreaAcres: number;
  cultivatedAcres: number;
  caneVariety: string | null;
  kycStatus: string;
  status: string;
}

const farmerFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  fullNameMr: z.string().trim().optional(),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile required'),
  village: z.string().trim().min(2, 'Village is required'),
  taluka: z.string().trim().min(2, 'Taluka is required'),
  district: z.string().trim().min(2, 'District is required'),
  bankName: z.string().trim().optional(),
  accountNumber: z.string().trim().optional(),
  ifscCode: z.string().trim().optional(),
  landAreaAcres: z.coerce.number().min(0),
  cultivatedAcres: z.coerce.number().min(0),
  caneVariety: z.string().trim().optional(),
});

type FarmerFormValues = z.infer<typeof farmerFormSchema>;

export const FarmersPage: React.FC = () => {
  const { t, hasPermission, org } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFarmer, setEditingFarmer] = useState<Farmer | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [tableError, setTableError] = useState<string | null>(null);

  const { data: farmers = [], isLoading } = useQuery({
    queryKey: ['farmers', org?.activeFactoryId, org?.activeSeasonId, search, statusFilter],
    queryFn: () =>
      api.get<Farmer[]>(
        `/farmers?search=${encodeURIComponent(search)}&status=${encodeURIComponent(statusFilter)}`
      ),
  });

  const form = useForm<FarmerFormValues>({
    resolver: zodResolver(farmerFormSchema),
    defaultValues: {
      district: 'Parbhani',
      taluka: 'Jawala Bajar',
      landAreaAcres: 2,
      cultivatedAcres: 2,
      caneVariety: 'CO-86032',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (values: FarmerFormValues) =>
      editingFarmer
        ? api.patch<Farmer>(`/farmers/${editingFarmer.id}`, values)
        : api.post<Farmer>('/farmers', values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['farmers'] });
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setModalOpen(false);
      setEditingFarmer(null);
      form.reset();
      setServerError(null);
    },
    onError: (err) => {
      setServerError(err instanceof ApiError ? err.message : 'Failed to save farmer');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/v1/farmers/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('kscl_access_token') ?? ''}`,
          ...(localStorage.getItem('kscl_factory_id') ? { 'x-factory-id': localStorage.getItem('kscl_factory_id')! } : {}),
        },
        credentials: 'include',
      }).then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new ApiError(j?.error?.message ?? 'Delete failed', r.status, j?.error?.code ?? 'ERROR');
        return j;
      }),
    onSuccess: () => {
      setTableError(null);
      queryClient.invalidateQueries({ queryKey: ['farmers'] });
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err) => {
      setTableError(err instanceof ApiError ? err.message : 'Failed to delete farmer');
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.farmers}</h1>
          <p className="text-xs text-slate-500">
            Factory & Season isolated farmer registry. New registrations automatically enter the Approval Workflow.
          </p>
        </div>
        {hasPermission('farmer:create') && (
          <button
            type="button"
            onClick={() => {
              setEditingFarmer(null);
              form.reset({
                fullName: '',
                mobile: '',
                village: '',
                district: 'Parbhani',
                taluka: 'Jawala Bajar',
                landAreaAcres: 2,
                cultivatedAcres: 2,
                caneVariety: 'CO-86032',
              });
              setServerError(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>{t.registerFarmer}</span>
          </button>
        )}
      </div>

      {tableError && (
        <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs">{tableError}</div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, name, village, mobile..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:border-teal-600"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-300 rounded bg-white"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING_APPROVAL">Pending Approval</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">{t.farmerCode}</th>
                <th className="px-4 py-2.5 font-semibold">{t.fullName}</th>
                <th className="px-4 py-2.5 font-semibold">{t.mobile}</th>
                <th className="px-4 py-2.5 font-semibold">{t.village}</th>
                <th className="px-4 py-2.5 font-semibold text-right">{t.landArea}</th>
                <th className="px-4 py-2.5 font-semibold text-right">{t.cultivated}</th>
                <th className="px-4 py-2.5 font-semibold">{t.variety}</th>
                <th className="px-4 py-2.5 font-semibold">{t.status}</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-slate-500">
                    {t.loading}
                  </td>
                </tr>
              ) : farmers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-slate-500">
                    {t.noRecords}
                  </td>
                </tr>
              ) : (
                farmers.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-medium text-teal-800">{f.farmerCode}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{f.fullName}</td>
                    <td className="px-4 py-2.5 tabular-nums text-slate-700">{f.mobile}</td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {f.village}, {f.taluka}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatIndianNumber(f.landAreaAcres)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatIndianNumber(f.cultivatedAcres)}</td>
                    <td className="px-4 py-2.5 text-slate-600">{f.caneVariety ?? '-'}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={f.status} />
                        {f.status === 'PENDING_APPROVAL' && hasPermission('approval:approve') && (
                          <button
                            type="button"
                            onClick={() => navigate('/approvals')}
                            className="text-[11px] font-semibold text-emerald-700 hover:underline"
                          >
                            Approve →
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {hasPermission('farmer:edit') && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFarmer(f);
                              form.reset({
                                fullName: f.fullName,
                                fullNameMr: f.fullNameMr ?? '',
                                mobile: f.mobile,
                                village: f.village,
                                taluka: f.taluka,
                                district: f.district,
                                landAreaAcres: f.landAreaAcres,
                                cultivatedAcres: f.cultivatedAcres,
                                caneVariety: f.caneVariety ?? 'CO-86032',
                              });
                              setServerError(null);
                              setModalOpen(true);
                            }}
                            className="p-1 rounded hover:bg-slate-100 text-slate-600 hover:text-teal-700"
                            title="Edit Farmer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete farmer ${f.farmerCode} (${f.fullName})?`)) {
                                deleteMutation.mutate(f.id);
                              }
                            }}
                            className="p-1 rounded hover:bg-rose-50 text-slate-500 hover:text-rose-600"
                            title="Delete Farmer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Registration Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-950/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-md shadow-xl border border-slate-200 w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                {editingFarmer ? `Edit Farmer — ${editingFarmer.farmerCode}` : t.registerFarmer}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
              className="p-5 space-y-4 text-xs"
            >
              {serverError && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700">{serverError}</div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">{t.fullName} *</label>
                  <input
                    {...form.register('fullName')}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                  {form.formState.errors.fullName && (
                    <p className="text-rose-600 mt-0.5">{form.formState.errors.fullName.message}</p>
                  )}
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">{t.mobile} *</label>
                  <input
                    {...form.register('mobile')}
                    placeholder="10-digit mobile"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                  {form.formState.errors.mobile && (
                    <p className="text-rose-600 mt-0.5">{form.formState.errors.mobile.message}</p>
                  )}
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">{t.village} *</label>
                  <input {...form.register('village')} className="w-full px-2.5 py-1.5 border border-slate-300 rounded" />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">{t.taluka} *</label>
                  <input {...form.register('taluka')} className="w-full px-2.5 py-1.5 border border-slate-300 rounded" />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">{t.district} *</label>
                  <input {...form.register('district')} className="w-full px-2.5 py-1.5 border border-slate-300 rounded" />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">{t.variety}</label>
                  <input {...form.register('caneVariety')} className="w-full px-2.5 py-1.5 border border-slate-300 rounded" />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">{t.landArea}</label>
                  <input
                    type="number"
                    step="0.01"
                    {...form.register('landAreaAcres')}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">{t.cultivated}</label>
                  <input
                    type="number"
                    step="0.01"
                    {...form.register('cultivatedAcres')}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3.5 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-4 py-1.5 rounded bg-teal-700 hover:bg-teal-800 text-white font-medium disabled:opacity-50"
                >
                  {saveMutation.isPending ? t.loading : t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
