import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErpShell } from './components/layout/ErpShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { FarmersPage } from './pages/FarmersPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { AdminPage } from './pages/AdminPage';
import { WeighbridgeBillingPage } from './pages/WeighbridgeBillingPage';
import { ManufacturingPage } from './pages/ManufacturingPage';
import { FinanceSupplyChainPage } from './pages/FinanceSupplyChainPage';
import { EnterpriseOpsPage } from './pages/EnterpriseOpsPage';
import { ReportsPage } from './pages/ReportsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
    },
  },
});

const ProtectedRoutes: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading Kapeeshwar Sugars & Chemicals Ltd. ERP...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <ErpShell />;
};

const RequirePerm: React.FC<{ perm: string; children: React.ReactNode }> = ({ perm, children }) => {
  const { hasPermission, org } = useAuth();
  if (!hasPermission(perm)) {
    const fallback = org?.modules[0]?.routePath ?? '/login';
    return <Navigate to={fallback} replace />;
  }
  return <>{children}</>;
};

const DefaultRedirect: React.FC = () => {
  const { org } = useAuth();
  const firstRoute = org?.modules[0]?.routePath ?? '/dashboard';
  return <Navigate to={firstRoute} replace />;
};

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoutes />}>
              <Route path="/dashboard" element={<RequirePerm perm="dashboard:view"><DashboardPage /></RequirePerm>} />
              <Route path="/farmers" element={<RequirePerm perm="farmer:view"><FarmersPage /></RequirePerm>} />
              <Route path="/approvals" element={<RequirePerm perm="approval:view"><ApprovalsPage /></RequirePerm>} />
              <Route path="/admin" element={<RequirePerm perm="admin:users"><AdminPage /></RequirePerm>} />
              <Route path="/agriculture" element={<RequirePerm perm="agri:view"><WeighbridgeBillingPage /></RequirePerm>} />
              <Route path="/procurement" element={<RequirePerm perm="procurement:view"><WeighbridgeBillingPage /></RequirePerm>} />
              <Route path="/weighbridge" element={<RequirePerm perm="weighbridge:operate"><WeighbridgeBillingPage /></RequirePerm>} />
              <Route path="/cane-billing" element={<RequirePerm perm="billing:view"><WeighbridgeBillingPage /></RequirePerm>} />
              <Route path="/harvesting" element={<RequirePerm perm="harvesting:view"><WeighbridgeBillingPage /></RequirePerm>} />
              <Route path="/production" element={<RequirePerm perm="production:view"><ManufacturingPage /></RequirePerm>} />
              <Route path="/laboratory" element={<RequirePerm perm="lab:view"><ManufacturingPage /></RequirePerm>} />
              <Route path="/boiler-power" element={<RequirePerm perm="boiler:view"><ManufacturingPage /></RequirePerm>} />
              <Route path="/distillery" element={<RequirePerm perm="distillery:view"><ManufacturingPage /></RequirePerm>} />
              <Route path="/godown" element={<RequirePerm perm="godown:view"><ManufacturingPage /></RequirePerm>} />
              <Route path="/sales" element={<RequirePerm perm="sales:view"><FinanceSupplyChainPage /></RequirePerm>} />
              <Route path="/purchase-stores" element={<RequirePerm perm="purchase:view"><FinanceSupplyChainPage /></RequirePerm>} />
              <Route path="/finance" element={<RequirePerm perm="finance:view"><FinanceSupplyChainPage /></RequirePerm>} />
              <Route path="/maintenance" element={<RequirePerm perm="maintenance:view"><EnterpriseOpsPage /></RequirePerm>} />
              <Route path="/hr-payroll" element={<RequirePerm perm="hr:view"><EnterpriseOpsPage /></RequirePerm>} />
              <Route path="/cooperative" element={<RequirePerm perm="cooperative:view"><EnterpriseOpsPage /></RequirePerm>} />
              <Route path="/fleet" element={<RequirePerm perm="fleet:view"><EnterpriseOpsPage /></RequirePerm>} />
              <Route path="/safety-compliance" element={<RequirePerm perm="safety:view"><EnterpriseOpsPage /></RequirePerm>} />
              <Route path="/reports" element={<RequirePerm perm="reports:view"><ReportsPage /></RequirePerm>} />
              <Route path="*" element={<DefaultRedirect />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
