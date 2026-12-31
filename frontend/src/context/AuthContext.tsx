import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getStoredOrgHeaders, setAuthTokens, setOrgHeaders } from '../lib/api';
import { translations, type Language } from '../i18n/translations';

export interface AuthUser {
  id: string;
  username: string;
  employeeCode: string;
  fullName: string;
  fullNameMr: string | null;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  isSystemAdmin: boolean;
  preferredLanguage: Language;
  factoryId: string | null;
  seasonId: string | null;
  roles: string[];
  permissions: string[];
  isFinancialApprover: boolean;
}

export interface CrushingSeason {
  id: string;
  factoryId: string;
  seasonCode: string;
  name: string;
  status: string;
  isCurrent: boolean;
}

export interface FactoryUnit {
  id: string;
  code: string;
  name: string;
  nameMr: string;
  location: string;
  crushingCapacityTcd: number;
  hasDistillery: boolean;
  hasCogen: boolean;
  isCooperative: boolean;
  seasons: CrushingSeason[];
}

export interface ErpModule {
  number: number;
  code: string;
  name: string;
  nameMr: string;
  routePath: string;
  phase: number;
  status: 'ACTIVE' | 'IN_PROGRESS' | 'PLANNED';
  requiredPermission?: string;
}

export interface OrgContextData {
  company: {
    id: string;
    code: string;
    name: string;
    nameMr: string;
    factoryType: string;
    district: string;
    state: string;
  } | null;
  factories: FactoryUnit[];
  activeFactoryId: string | null;
  activeSeasonId: string | null;
  modules: ErpModule[];
}

interface AuthContextValue {
  user: AuthUser | null;
  org: OrgContextData | null;
  loading: boolean;
  language: Language;
  t: (typeof translations)['en'] | (typeof translations)['mr'];
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setLanguage: (lang: Language) => Promise<void>;
  switchFactory: (factoryId: string) => Promise<void>;
  switchSeason: (seasonId: string) => Promise<void>;
  hasPermission: (perm: string) => boolean;
  refreshContext: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [org, setOrg] = useState<OrgContextData | null>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLangState] = useState<Language>(
    (localStorage.getItem('kscl_lang') as Language) || 'en'
  );

  const loadSession = useCallback(async () => {
    try {
      const me = await api.get<AuthUser>('/auth/me');
      setUser(me);
      if (me.preferredLanguage === 'en' || me.preferredLanguage === 'mr') {
        setLangState(me.preferredLanguage);
        localStorage.setItem('kscl_lang', me.preferredLanguage);
      }

      const orgData = await api.get<OrgContextData>('/org/context');
      setOrg(orgData);

      const stored = getStoredOrgHeaders();
      const validFactory = orgData.factories.find((f) => f.id === stored.factoryId) ?? orgData.factories[0];
      const validSeason =
        validFactory?.seasons.find((s) => s.id === stored.seasonId) ??
        validFactory?.seasons.find((s) => s.isCurrent) ??
        validFactory?.seasons[0];

      setOrgHeaders(validFactory?.id ?? null, validSeason?.id ?? null);
    } catch {
      setUser(null);
      setOrg(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (username: string, password: string) => {
    const res = await api.post<{ accessToken: string; user: AuthUser }>('/auth/login', {
      username,
      password,
    });
    setAuthTokens(res.accessToken);
    setOrgHeaders(res.user.factoryId, res.user.seasonId);
    setUser(res.user);
    const orgData = await api.get<OrgContextData>('/org/context');
    setOrg(orgData);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAuthTokens(null);
      setOrgHeaders(null, null);
      setUser(null);
      setOrg(null);
    }
  };

  const setLanguage = async (lang: Language) => {
    setLangState(lang);
    localStorage.setItem('kscl_lang', lang);
    if (user) {
      await api.patch('/auth/preferences', { preferredLanguage: lang });
    }
  };

  const switchFactory = async (factoryId: string) => {
    const targetFactory = org?.factories.find((f) => f.id === factoryId);
    const defaultSeason =
      targetFactory?.seasons.find((s) => s.isCurrent) ?? targetFactory?.seasons[0] ?? null;
    setOrgHeaders(factoryId, defaultSeason?.id ?? null);
    await loadSession();
  };

  const switchSeason = async (seasonId: string) => {
    const stored = getStoredOrgHeaders();
    setOrgHeaders(stored.factoryId, seasonId);
    await loadSession();
  };

  const hasPermission = (perm: string) => Boolean(user?.permissions.includes(perm));

  return (
    <AuthContext.Provider
      value={{
        user,
        org,
        loading,
        language,
        t: translations[language],
        login,
        logout,
        setLanguage,
        switchFactory,
        switchSeason,
        hasPermission,
        refreshContext: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
