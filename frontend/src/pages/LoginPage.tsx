import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Factory, Globe, Lock, ShieldCheck, User, Zap, Droplets, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { KsclLogo } from '../components/KsclLogo';

const DEV_ACCOUNTS = [
  { username: 'chairman', role: 'Chairman', label: 'Atish Jayprakash Salunke' },
  { username: 'md', role: 'MD', label: 'Vikramaditya Deshmukh' },
  { username: 'cane.mgr', role: 'Cane Mgr', label: 'Santosh Patil' },
  { username: 'cane.off', role: 'Cane Officer', label: 'Ganesh Deshmukh' },
  { username: 'prod.mgr', role: 'Prod Mgr', label: 'Suhas More' },
  { username: 'cfo', role: 'CFO', label: 'Anjali Joshi' },
  { username: 'wb.op', role: 'WB Operator', label: 'Mahesh Shinde' },
  { username: 'admin', role: 'SysAdmin', label: 'Rajesh Kulkarni' },
];

export const LoginPage: React.FC = () => {
  const { login, language, setLanguage, t } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-stretch relative overflow-hidden">
      {/* Left Industrial Brand & Capabilities Panel with Background Image */}
      <div className="hidden lg:flex lg:w-1/2 relative text-white p-12 flex-col justify-between border-r border-slate-800 overflow-hidden">
        <img
          src="/images/login-bg.jpg"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-slate-900/80 to-teal-950/85" />

        <div className="relative z-10">
          <div className="flex items-center gap-3.5">
            <KsclLogo className="w-11 h-11 shadow-lg" />
            <div>
              <div className="text-lg font-bold tracking-tight">{t.appName}</div>
              <div className="text-xs text-teal-300 font-medium">{t.appSubtitle}</div>
            </div>
          </div>

          <div className="mt-14 space-y-6 max-w-lg">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-950/80 border border-teal-700/60 text-teal-200 text-xs font-medium backdrop-blur-xs">
              <ShieldCheck className="w-3.5 h-3.5" /> Enterprise Sugar, Co-Gen & Distillery Suite · Maharashtra
            </div>
            <h1 className="text-3xl font-bold tracking-tight leading-snug text-white">
              Unified Factory Operations, Cane Procurement & Double-Entry Finance.
            </h1>
            <p className="text-sm text-slate-200/90 leading-relaxed">
              Built for both Private and Cooperative sugar complexes with real-time factory & crushing-season isolation,
              multi-level approval workflows, and full Marathi/English operational support.
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2">
              {[
                { icon: Factory, title: '5,000 + 3,500 TCD', desc: 'Multi-unit Private & Cooperative' },
                { icon: Zap, title: 'Co-Generation & Steam', desc: 'Gross vs. Net Grid Export' },
                { icon: Droplets, title: 'Distillery & Ethanol', desc: 'Molasses & Syrup Batches' },
                { icon: CheckCircle2, title: 'Double-Entry GL', desc: 'Automated Billing & Tax Posting' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="p-3.5 rounded-lg bg-slate-900/70 backdrop-blur-sm border border-slate-700/70">
                    <Icon className="w-4 h-4 text-teal-400 mb-1.5" />
                    <div className="text-xs font-semibold text-white">{item.title}</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">{item.desc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-300 flex items-center justify-between border-t border-slate-800/80 pt-5">
          <span>30 Integrated ERP Modules · RBAC & Audit Trail</span>
          <span>Jawala Bajar</span>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 relative bg-slate-900 lg:bg-slate-50">
        <div className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between lg:justify-end">
            <div className="flex items-center gap-2.5 lg:hidden">
              <KsclLogo className="w-8 h-8" />
              <span className="text-sm font-semibold">{t.appName}</span>
            </div>
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'mr' : 'en')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200"
            >
              <Globe className="w-3.5 h-3.5 text-teal-400" />
              <span>{language === 'en' ? 'English' : 'मराठी'}</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-7 space-y-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{t.loginTitle}</h2>
              <p className="text-xs text-slate-500 mt-1">{t.loginSubtitle}</p>
            </div>

            {error && (
              <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.username}</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  placeholder="Enter employee username"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.password}</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold rounded-md shadow-sm transition-colors"
            >
              {submitting ? t.signingIn : t.signIn}
            </button>

            <div className="pt-4 border-t border-slate-200">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Development Seed Quick-Fill (Password: Password@123)
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {DEV_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => {
                      setUsername(acc.username);
                      setPassword('Password@123');
                    }}
                    className="text-left text-xs px-3 py-1.5 rounded-md bg-slate-50 hover:bg-teal-50/60 border border-slate-200 hover:border-teal-300 text-slate-700 flex items-center justify-between transition-colors"
                  >
                    <span className="font-medium">{acc.label}</span>
                    <span className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-[10px] font-semibold text-slate-700">
                        {acc.role}
                      </span>
                      <span className="font-mono text-[11px] text-teal-700">{acc.username}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
