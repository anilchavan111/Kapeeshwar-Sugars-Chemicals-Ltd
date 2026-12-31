import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';

interface RoleOption {
  id: string;
  code: string;
  name: string;
}

export const UserProfileModal: React.FC<{
  initialTab: 'profile' | 'create-user';
  onClose: () => void;
}> = ({ initialTab, onClose }) => {
  const { user, org, hasPermission, refreshContext } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'profile' | 'create-user'>(initialTab);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Profile form state
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [fullNameMr, setFullNameMr] = useState(user?.fullNameMr ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);

  // Create account & grant access state
  const [newUser, setNewUser] = useState({
    employeeCode: '',
    username: '',
    email: '',
    fullName: '',
    password: 'Password@123',
    defaultFactoryId: org?.activeFactoryId ?? org?.factories[0]?.id ?? '',
    roleId: '',
  });

  const { data: roles = [] } = useQuery({
    queryKey: ['admin-roles-modal'],
    queryFn: () => api.get<RoleOption[]>('/admin/roles'),
    enabled: hasPermission('admin:roles') || hasPermission('admin:users'),
  });

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = useMutation({
    mutationFn: () =>
      api.patch('/auth/profile', {
        fullName,
        fullNameMr,
        phone,
        avatarUrl,
      }),
    onSuccess: async () => {
      setError(null);
      setSuccessMsg('Profile & photo updated successfully.');
      await refreshContext();
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Failed to update profile'),
  });

  const createAccount = useMutation({
    mutationFn: () =>
      api.post('/admin/users', {
        employeeCode: newUser.employeeCode,
        username: newUser.username,
        email: newUser.email,
        fullName: newUser.fullName,
        password: newUser.password,
        defaultFactoryId: newUser.defaultFactoryId,
        roleIds: [newUser.roleId || roles[0]?.id],
      }),
    onSuccess: () => {
      setError(null);
      setSuccessMsg(`Account "${newUser.username}" created & access granted.`);
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      setNewUser((u) => ({ ...u, employeeCode: '', username: '', email: '', fullName: '' }));
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Failed to create account'),
  });

  return (
    <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-2xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#0C5A45] to-[#083B33] text-white flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold">Account, Profile & Access Control</h2>
            <p className="text-[11px] text-emerald-200">
              {user?.employeeCode} · {user?.roles.join(', ')}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/10 text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 px-5 text-xs bg-slate-50">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setSuccessMsg(null);
              setTab('profile');
            }}
            className={`px-3 py-2.5 font-semibold border-b-2 -mb-px ${
              tab === 'profile' ? 'border-emerald-700 text-emerald-800' : 'border-transparent text-slate-500'
            }`}
          >
            My Profile & Photo
          </button>
          {hasPermission('admin:users') && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setSuccessMsg(null);
                setTab('create-user');
              }}
              className={`px-3 py-2.5 font-semibold border-b-2 -mb-px flex items-center gap-1.5 ${
                tab === 'create-user' ? 'border-emerald-700 text-emerald-800' : 'border-transparent text-slate-500'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Create Account & Grant Access
            </button>
          )}
        </div>

        <div className="p-5 space-y-4 text-xs">
          {error && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">{error}</div>}
          {successMsg && <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">{successMsg}</div>}

          {tab === 'profile' ? (
            <div className="space-y-4">
              {/* Avatar Upload */}
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 rounded-full overflow-hidden bg-emerald-100 border-2 border-emerald-600 flex items-center justify-center text-lg font-bold text-emerald-800 shrink-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    (user?.fullName ?? 'U').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Upload New Photo</span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setAvatarUrl(null)}
                      className="block text-[11px] text-rose-600 hover:underline"
                    >
                      Remove photo
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Full Name</label>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Name (Marathi)</label>
                  <input
                    value={fullNameMr}
                    onChange={(e) => setFullNameMr(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Email</label>
                  <input
                    readOnly
                    value={user?.email ?? ''}
                    className="w-full px-3 py-1.5 border border-slate-200 bg-slate-50 rounded-lg text-slate-500"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Phone</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91-98..."
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200/70 flex items-center gap-2 text-[11px] text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Assigned Roles: <strong>{user?.roles.join(', ')}</strong> · {user?.permissions.length ?? 0} active permissions
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700">
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => saveProfile.mutate()}
                  disabled={saveProfile.isPending}
                  className="px-4 py-1.5 rounded-lg bg-[#0E5943] hover:bg-[#0B4635] text-white font-semibold"
                >
                  {saveProfile.isPending ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Employee Code *</label>
                  <input
                    value={newUser.employeeCode}
                    onChange={(e) => setNewUser({ ...newUser, employeeCode: e.target.value })}
                    placeholder="EMP-0010"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Username *</label>
                  <input
                    value={newUser.username}
                    onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                    placeholder="e.g. sales.mgr"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Full Name *</label>
                  <input
                    value={newUser.fullName}
                    onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Email *</label>
                  <input
                    type="email"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Factory Unit *</label>
                  <select
                    value={newUser.defaultFactoryId}
                    onChange={(e) => setNewUser({ ...newUser, defaultFactoryId: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  >
                    {org?.factories.map((f) => (
                      <option key={f.id} value={f.id}>{f.code} — {f.location}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Assign Role & Access *</label>
                  <select
                    value={newUser.roleId || roles[0]?.id || ''}
                    onChange={(e) => setNewUser({ ...newUser, roleId: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>{r.name} ({r.code})</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-600 mb-1">Initial Password *</label>
                  <input
                    type="text"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700">
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => createAccount.mutate()}
                  disabled={createAccount.isPending}
                  className="px-4 py-1.5 rounded-lg bg-[#0E5943] hover:bg-[#0B4635] text-white font-semibold"
                >
                  {createAccount.isPending ? 'Creating...' : 'Create Account & Grant Access'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
