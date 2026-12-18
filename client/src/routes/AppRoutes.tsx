import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router";
import { LoadingState } from "../components/ui/DataState";
import { useAuth } from "../context/AuthContext";
import { AdminLayout } from "../layouts/AdminLayout";
import { AppPreviewPage } from "../pages/AppPreviewPage";
import { AuditLogsPage } from "../pages/AuditLogsPage";
import { CommissionsPage } from "../pages/CommissionsPage";
import { LedgerPage } from "../pages/LedgerPage";
import { LoginPage } from "../pages/LoginPage";
import { MerchantRegisterPage } from "../pages/MerchantRegisterPage";
import { MerchantsPage } from "../pages/MerchantsPage";
import { OrdersPage } from "../pages/OrdersPage";
import { OverviewPage } from "../pages/OverviewPage";
import { PaymentReturnPage } from "../pages/PaymentReturnPage";
import { ProvidersPage } from "../pages/ProvidersPage";
import { PublicSitePage } from "../pages/PublicSitePage";
import { ReportsPage } from "../pages/ReportsPage";
import { SettingsPage } from "../pages/SettingsPage";
import { SettlementsPage } from "../pages/SettlementsPage";
import { StaffPage } from "../pages/StaffPage";
import { TipsPage } from "../pages/TipsPage";
import { TransactionsPage } from "../pages/TransactionsPage";

function ProtectedAdminRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="w-full max-w-sm">
          <LoadingState message="Verifying Super Admin session..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  return <AdminLayout>{children}</AdminLayout>;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Website (English & Amharic) & Merchant Onboarding */}
      <Route path="/" element={<PublicSitePage />} />
      <Route path="/am" element={<PublicSitePage />} />
      <Route path="/register" element={<MerchantRegisterPage />} />
      <Route path="/payment/return" element={<PaymentReturnPage />} />
      <Route path="/app-preview/:screenId" element={<AppPreviewPage />} />

      {/* Super Admin Portal under /admin */}
      <Route path="/login" element={<Navigate to="/admin/login" replace />} />
      <Route path="/admin/login" element={<LoginPage />} />
      <Route
        path="/admin"
        element={
          <ProtectedAdminRoute>
            <OverviewPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/merchants"
        element={
          <ProtectedAdminRoute>
            <MerchantsPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/transactions"
        element={
          <ProtectedAdminRoute>
            <TransactionsPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/orders"
        element={
          <ProtectedAdminRoute>
            <OrdersPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/ledger"
        element={
          <ProtectedAdminRoute>
            <LedgerPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/commissions"
        element={
          <ProtectedAdminRoute>
            <CommissionsPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/settlements"
        element={
          <ProtectedAdminRoute>
            <SettlementsPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/tips"
        element={
          <ProtectedAdminRoute>
            <TipsPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/providers"
        element={
          <ProtectedAdminRoute>
            <ProvidersPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/staff"
        element={
          <ProtectedAdminRoute>
            <StaffPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/reports"
        element={
          <ProtectedAdminRoute>
            <ReportsPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/audit-logs"
        element={
          <ProtectedAdminRoute>
            <AuditLogsPage />
          </ProtectedAdminRoute>
        }
      />
      <Route
        path="/admin/settings"
        element={
          <ProtectedAdminRoute>
            <SettingsPage />
          </ProtectedAdminRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
