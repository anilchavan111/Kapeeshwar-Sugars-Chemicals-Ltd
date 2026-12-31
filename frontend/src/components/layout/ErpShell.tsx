import React, { useState, useEffect, useMemo } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Droplets,
  Factory,
  FileText,
  Flame,
  FlaskConical,
  Globe,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  Scale,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Sprout,
  Truck,
  User as UserIcon,
  UserPlus,
  Users,
  Warehouse,
  Wrench,
  Zap,
} from 'lucide-react';
import { useAuth, type ErpModule } from '../../context/AuthContext';
import { api, getStoredOrgHeaders } from '../../lib/api';
import { KsclLogo } from '../KsclLogo';
import { UserProfileModal } from '../UserProfileModal';

const MODULE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  EXECUTIVE_DASHBOARD: LayoutDashboard,
  CANE_FARMER: Users,
  AGRICULTURE: Sprout,
  CANE_PROCUREMENT: ClipboardCheck,
  WEIGHBRIDGE: Scale,
  CANE_BILLING: Receipt,
  HARVESTING_TRANSPORT: Truck,
  PRODUCTION: Factory,
  LABORATORY: FlaskConical,
  BOILER_STEAM: Flame,
  COGEN_POWER: Zap,
  DISTILLERY: Droplets,
  BY_PRODUCTS: Package,
  FINISHED_GOODS: Warehouse,
  SALES_DISPATCH: ShoppingBag,
  PURCHASE: ShoppingCart,
  STORES_INVENTORY: Package,
  MECH_MAINTENANCE: Wrench,
  ELEC_MAINTENANCE: Zap,
  CIVIL_MAINTENANCE: Building2,
  FINANCE: Landmark,
  HR_PAYROLL: Users,
  COOPERATIVE: Award,
  FLEET: Truck,
  SAFETY_ENV: Shield,
  COMPLIANCE: FileText,
  ADMINISTRATION: FileText,
  REPORTS: BarChart3,
  APPROVALS: CheckSquare,
  SYSTEM_ADMIN: Settings,
};

const NAV_GROUPS: Array<{ id: string; label: string; labelMr: string; icon: React.ComponentType<{ className?: string }>; codes: string[] }> = [
  {
    id: 'cane',
    label: 'Cane Operations',
    labelMr: 'ऊस विभाग',
    icon: Sprout,
    codes: ['CANE_FARMER', 'AGRICULTURE', 'CANE_PROCUREMENT', 'WEIGHBRIDGE', 'CANE_BILLING', 'HARVESTING_TRANSPORT'],
  },
  {
    id: 'factory',
    label: 'Factory Operations',
    labelMr: 'कारखाना उत्पादन',
    icon: Factory,
    codes: ['PRODUCTION', 'LABORATORY', 'BOILER_STEAM', 'COGEN_POWER', 'DISTILLERY', 'BY_PRODUCTS', 'FINISHED_GOODS'],
  },
  {
    id: 'commercial',
    label: 'Commercial',
    labelMr: 'विक्री व खरेदी',
    icon: ShoppingCart,
    codes: ['SALES_DISPATCH', 'PURCHASE', 'STORES_INVENTORY'],
  },
  {
    id: 'finance_hr',
    label: 'Finance & HR',
    labelMr: 'वित्त व मानव संसाधन',
    icon: Landmark,
    codes: ['FINANCE', 'HR_PAYROLL', 'COOPERATIVE'],
  },
  {
    id: 'maint_safety',
    label: 'Maintenance & Safety',
    labelMr: 'देखभाल व सुरक्षा',
    icon: Wrench,
    codes: ['MECH_MAINTENANCE', 'ELEC_MAINTENANCE', 'CIVIL_MAINTENANCE', 'FLEET', 'SAFETY_ENV'],
  },
  {
    id: 'admin',
    label: 'Administration',
    labelMr: 'प्रशासन',
    icon: Settings,
    codes: ['REPORTS', 'APPROVALS', 'COMPLIANCE', 'ADMINISTRATION', 'SYSTEM_ADMIN'],
  },
];

interface SearchResults {
  modules: Array<{ code: string; name: string; nameMr: string; routePath: string; status: string }>;
  farmers: Array<{ id: string; farmerCode: string; fullName: string; village: string; status: string }>;
  approvals: Array<{ id: string; documentNumber: string; title: string; status: string }>;
}

interface NotificationData {
  items: Array<{
    id: string;
    title: string;
    titleMr: string | null;
    message: string;
    linkPath: string | null;
    isRead: boolean;
    createdAt: string;
  }>;
  unreadCount: number;
}

export const ErpShell: React.FC = () => {
  const { user, org, language, t, logout, setLanguage, switchFactory, switchSeason } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [profileModalTab, setProfileModalTab] = useState<'profile' | 'create-user' | null>(null);

  const storedOrg = getStoredOrgHeaders();
  const activeFactory = org?.factories.find((f) => f.id === storedOrg.factoryId) ?? org?.factories[0];
  const activeSeasonId = storedOrg.seasonId ?? org?.activeSeasonId ?? '';

  const dashboardMod = org?.modules.find((m) => m.code === 'EXECUTIVE_DASHBOARD');

  const groupedModules = useMemo(() => {
    const mods = org?.modules ?? [];
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: g.codes
        .map((c) => mods.find((m) => m.code === c))
        .filter((m): m is ErpModule => Boolean(m)),
    })).filter((g) => g.items.length > 0);
  }, [org?.modules]);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    cane: true,
    factory: false,
    commercial: false,
    finance_hr: false,
    maint_safety: false,
    admin: false,
  });

  useEffect(() => {
    const activeGroup = groupedModules.find((g) => g.items.some((m) => m.routePath === location.pathname));
    if (activeGroup) {
      setOpenGroups((prev) => (prev[activeGroup.id] ? prev : { ...prev, [activeGroup.id]: true }));
    }
  }, [location.pathname, groupedModules]);

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<NotificationData>('/notifications'),
    refetchInterval: 30_000,
  });

  const { data: searchData } = useQuery({
    queryKey: ['global-search', searchTerm],
    queryFn: () => api.get<SearchResults>(`/search?q=${encodeURIComponent(searchTerm)}`),
    enabled: searchTerm.trim().length >= 2,
  });

  const markReadAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSearch(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#ECF4F0] text-slate-900">
      {/* FULL-WIDTH TOP HEADER */}
      <header className="h-16 bg-[#F7FBF9] border-b border-[#D8E6DF] px-4 flex items-center justify-between gap-3 sticky top-0 z-30 print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600"
            title="Toggle Sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <KsclLogo className="w-9 h-9 shrink-0" />
            <div className="leading-tight min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                {language === 'mr' ? org?.company?.nameMr ?? t.appName : org?.company?.name ?? t.appName}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 truncate">
                {t.appSubtitle}
              </div>
            </div>
          </Link>
        </div>

        {/* CENTER CONTEXT PILLS + GLOBAL SEARCH */}
        <div className="hidden xl:flex items-center gap-2 flex-1 max-w-3xl justify-center">
          <div className="flex items-center gap-1.5 bg-white border border-[#D8E6DF] rounded-lg px-2.5 py-1.5 text-xs shadow-2xs">
            <Factory className="w-3.5 h-3.5 text-[#0E5943] shrink-0" />
            <select
              aria-label={t.factory}
              value={activeFactory?.id ?? ''}
              onChange={(e) => switchFactory(e.target.value)}
              className="bg-transparent text-slate-800 font-medium focus:outline-none max-w-[180px] truncate cursor-pointer"
            >
              {org?.factories.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.code} - {f.location}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-white border border-[#D8E6DF] rounded-lg px-2.5 py-1.5 text-xs shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-[#0E5943] shrink-0" />
            <select
              aria-label={t.season}
              value={activeSeasonId}
              onChange={(e) => switchSeason(e.target.value)}
              className="bg-transparent text-slate-800 font-medium focus:outline-none cursor-pointer"
            >
              {activeFactory?.seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  Season {s.seasonCode}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden 2xl:flex items-center gap-1.5 bg-white border border-[#D8E6DF] rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-medium shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>01 Nov - 31 Mar</span>
          </div>

          <div className="relative flex-1 max-w-xs">
            <div className="flex items-center bg-white border border-[#D8E6DF] rounded-lg px-3 py-1.5 text-xs shadow-2xs focus-within:border-[#10B981]">
              <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onFocus={() => setShowSearch(true)}
                onBlur={() => setTimeout(() => setShowSearch(false), 180)}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setShowSearch(true);
                }}
                placeholder="Search metrics, reports, farmers... (Ctrl + K)"
                className="bg-transparent text-slate-800 placeholder-slate-400 focus:outline-none w-full"
              />
            </div>

            {showSearch && searchTerm.trim().length >= 2 && searchData && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white text-slate-900 rounded-lg shadow-lg border border-slate-200 max-h-80 overflow-y-auto z-50 text-xs">
                {searchData.modules.map((m) => (
                  <button
                    key={m.code}
                    type="button"
                    onMouseDown={() => navigate(m.routePath)}
                    className="w-full text-left px-3 py-2 hover:bg-emerald-50 flex items-center justify-between border-b border-slate-100 last:border-none"
                  >
                    <span className="font-medium">{language === 'mr' ? m.nameMr : m.name}</span>
                    <span className="text-[11px] text-slate-400">{m.routePath}</span>
                  </button>
                ))}
                {searchData.farmers.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onMouseDown={() => navigate('/farmers')}
                    className="w-full text-left px-3 py-2 hover:bg-emerald-50 flex items-center justify-between border-b border-slate-100"
                  >
                    <span>{f.farmerCode} — {f.fullName}</span>
                    <span className="text-[11px] text-slate-500">{f.village}</span>
                  </button>
                ))}
                {searchData.modules.length === 0 && searchData.farmers.length === 0 && searchData.approvals.length === 0 && (
                  <div className="p-4 text-slate-500 text-center">{t.noRecords}</div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT CONTROLS */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications((v) => !v)}
              className="relative p-2 rounded-lg hover:bg-slate-100 text-slate-600"
              title={t.notifications}
            >
              <Bell className="w-4 h-4" />
              {(notifData?.unreadCount ?? 0) > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-slate-200 z-50 overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                  <span className="text-xs font-semibold">{t.notifications}</span>
                  <button type="button" onClick={() => markReadAll.mutate()} className="text-xs text-emerald-700 hover:underline">
                    {t.markAllRead}
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifData?.items.length ? (
                    notifData.items.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          setShowNotifications(false);
                          if (n.linkPath) navigate(n.linkPath);
                        }}
                        className={`p-3 text-xs cursor-pointer hover:bg-slate-50 ${!n.isRead ? 'bg-emerald-50/40' : ''}`}
                      >
                        <div className="font-medium text-slate-900">{language === 'mr' && n.titleMr ? n.titleMr : n.title}</div>
                        <div className="text-slate-500 mt-0.5">{n.message}</div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-xs text-slate-500 text-center">{t.noNotifications}</div>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'mr' : 'en')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <span>मराठी | EN</span>
          </button>

          <div className="relative pl-2 border-l border-slate-200">
            <button
              type="button"
              onClick={() => setShowUserMenu((v) => !v)}
              className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <div className="w-8 h-8 rounded-full overflow-hidden bg-emerald-100 border border-emerald-300 text-emerald-800 flex items-center justify-center text-xs font-bold shrink-0">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                ) : (
                  (user?.fullName ?? 'U').slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-semibold text-slate-800">
                  {(user?.fullName ?? 'User').split(' ')[0]}
                </div>
                <div className="text-[10px] text-emerald-700 font-medium">{user?.roles[0]}</div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden text-xs">
                <div className="p-3.5 bg-gradient-to-r from-[#0C5A45] to-[#083B33] text-white">
                  <div className="font-bold truncate">{user?.fullName}</div>
                  <div className="text-[11px] text-emerald-200 mt-0.5">
                    {user?.employeeCode} · {user?.roles.join(', ')}
                  </div>
                </div>
                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      setProfileModalTab('profile');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 text-slate-700 font-medium text-left"
                  >
                    <UserIcon className="w-4 h-4 text-emerald-700" />
                    <span>My Profile & Change Photo</span>
                  </button>

                  {user?.permissions.includes('admin:users') && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        setProfileModalTab('create-user');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 text-slate-700 font-medium text-left"
                    >
                      <UserPlus className="w-4 h-4 text-emerald-700" />
                      <span>Create Account & Grant Access</span>
                    </button>
                  )}

                  {user?.permissions.includes('admin:users') && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        navigate('/admin');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 text-slate-700 font-medium text-left"
                    >
                      <Settings className="w-4 h-4 text-slate-500" />
                      <span>User & Role Administration</span>
                    </button>
                  )}

                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-rose-50 text-rose-600 font-semibold text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t.logout}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* BODY: RICH GRADIENT EMERALD-TEAL SIDEBAR + WORKSPACE */}
      <div className="flex flex-1 min-h-0">
        <aside
          className={`${
            sidebarCollapsed ? 'w-16' : 'w-68'
          } relative bg-gradient-to-b from-[#0C5A45] via-[#083B33] to-[#041F21] text-emerald-50 shrink-0 transition-all duration-200 flex flex-col justify-between shadow-xl border-r border-emerald-950/60 overflow-hidden print:hidden`}
        >
          {/* Subtle ambient top radial glow */}
          <div className="pointer-events-none absolute -top-16 -left-16 w-56 h-56 rounded-full bg-emerald-400/15 blur-2xl" />

          <nav className="relative z-10 flex-1 overflow-y-auto py-3.5 px-3 space-y-2.5">
            {/* Top Dashboard Item */}
            {dashboardMod && (
              <Link
                to={dashboardMod.routePath}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  location.pathname === '/dashboard'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-[0_4px_16px_rgba(16,185,129,0.35)] border border-emerald-300/40'
                    : 'bg-white/[0.06] text-emerald-100 hover:bg-white/[0.12] border border-white/[0.08]'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span>{language === 'mr' ? dashboardMod.nameMr : 'Executive Dashboard'}</span>}
              </Link>
            )}

            {/* Collapsible Category Groups */}
            {groupedModules.map((group) => {
              const isOpen = openGroups[group.id] ?? false;
              const GroupIcon = group.icon;
              return (
                <div
                  key={group.id}
                  className={`rounded-xl transition-colors ${
                    !sidebarCollapsed && isOpen ? 'bg-white/[0.04] border border-white/[0.07] p-1.5' : ''
                  }`}
                >
                  {!sidebarCollapsed && (
                    <button
                      type="button"
                      onClick={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))}
                      className="w-full flex items-center justify-between px-2 py-2 text-xs font-semibold text-white/95 hover:bg-white/[0.06] rounded-lg transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-emerald-400/25 to-teal-500/15 border border-emerald-300/20 flex items-center justify-center">
                          <GroupIcon className="w-3.5 h-3.5 text-emerald-300" />
                        </span>
                        <span>{language === 'mr' ? group.labelMr : group.label}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono text-emerald-300/70">{group.items.length}</span>
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5 text-emerald-300/80" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-emerald-300/80" />
                        )}
                      </span>
                    </button>
                  )}

                  {(sidebarCollapsed || isOpen) && (
                    <div className={sidebarCollapsed ? 'space-y-1' : 'mt-1 space-y-0.5 pl-1'}>
                      {group.items.map((mod) => {
                        const active = location.pathname === mod.routePath;
                        const label = language === 'mr' ? mod.nameMr : mod.name;
                        const Icon = MODULE_ICONS[mod.code] ?? Activity;
                        return (
                          <Link
                            key={mod.code}
                            to={mod.routePath}
                            title={label}
                            className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-all ${
                              active
                                ? 'bg-gradient-to-r from-emerald-500/90 to-teal-500/80 text-white font-semibold shadow-[0_2px_10px_rgba(16,185,129,0.3)] border border-emerald-300/30'
                                : 'text-emerald-100/80 hover:bg-white/[0.08] hover:text-white hover:translate-x-0.5'
                            }`}
                          >
                            <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-white' : 'text-emerald-300/75'}`} />
                            {!sidebarCollapsed && <span className="truncate">{label}</span>}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {!sidebarCollapsed && (
            <div className="relative z-10 p-3 border-t border-white/10">
              <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-500/15 to-teal-600/5 border border-emerald-400/20">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Growing Together...</span>
                </div>
                <div className="text-[10px] text-emerald-200/75 mt-0.5">Towards a Greater Tomorrow</div>
              </div>
            </div>
          )}
        </aside>

        <main className="flex-1 min-w-0 p-5 lg:p-6 overflow-y-auto">
          <div className="max-w-[1480px] mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      {profileModalTab && (
        <UserProfileModal initialTab={profileModalTab} onClose={() => setProfileModalTab(null)} />
      )}
    </div>
  );
};
