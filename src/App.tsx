import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { LoginPage } from '@/auth/LoginPage';
import { RequireErp, RequireHisabix } from '@/auth/RequireProduct';
import { Layout } from '@/components/Layout';
import { Loading } from '@/components/ui';
import { OverviewPage } from '@/pages/OverviewPage';
import { AuditPage } from '@/pages/AuditPage';
import { ShopsPage } from '@/products/hisabix/ShopsPage';
import { NewShopPage } from '@/products/hisabix/NewShopPage';
import { ShopDetailPage } from '@/products/hisabix/ShopDetailPage';
import { ShopBillsPage } from '@/products/hisabix/ShopBillsPage';
import { ShopKhataPage } from '@/products/hisabix/ShopKhataPage';
import { ShopItemsPage } from '@/products/hisabix/ShopItemsPage';
import { ShopVoicePage } from '@/products/hisabix/ShopVoicePage';
import { ShopReportPage } from '@/products/hisabix/ShopReportPage';
import { AdminUsersPage } from '@/products/hisabix/AdminUsersPage';
import { AppSettingsPage } from '@/products/hisabix/AppSettingsPage';
import { ErpOverviewPage } from '@/products/erp/ErpOverviewPage';
import { WorkspacesPage } from '@/products/erp/WorkspacesPage';
import { NewWorkspacePage } from '@/products/erp/NewWorkspacePage';
import { WorkspaceDetailPage } from '@/products/erp/WorkspaceDetailPage';
import { UpgradeRequestsPage } from '@/products/erp/UpgradeRequestsPage';
import { SignupRequestsPage } from '@/products/erp/SignupRequestsPage';
import { ErpAuditPage } from '@/products/erp/ErpAuditPage';
import { OperatorsPage } from '@/products/erp/OperatorsPage';
import { SecurityPage } from '@/products/erp/SecurityPage';
import { SignupsPage } from '@/products/erp/SignupsPage';
import { BillingPage } from '@/products/erp/BillingPage';
import { NewInvoicePage } from '@/products/erp/NewInvoicePage';
import { InvoiceDetailPage } from '@/products/erp/InvoiceDetailPage';

export function App() {
  const { loading, operator, hisabixOperator, signingIn, erpCodeNeeded } = useAuth();
  if (loading) return <Loading />;
  if (!operator || signingIn || erpCodeNeeded) return <LoginPage />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<OverviewPage />} />
        <Route element={<RequireHisabix />}>
          <Route path="hisabix/shops" element={<ShopsPage />} />
          {hisabixOperator?.role === 'owner' && <Route path="hisabix/shops/new" element={<NewShopPage />} />}
          <Route path="hisabix/shops/:id" element={<ShopDetailPage />} />
          <Route path="hisabix/shops/:id/bills" element={<ShopBillsPage />} />
          <Route path="hisabix/shops/:id/khata" element={<ShopKhataPage />} />
          <Route path="hisabix/shops/:id/items" element={<ShopItemsPage />} />
          <Route path="hisabix/shops/:id/voice" element={<ShopVoicePage />} />
          <Route path="hisabix/shops/:id/reports" element={<ShopReportPage />} />
          {hisabixOperator?.role === 'owner' && <Route path="hisabix/admin-users" element={<AdminUsersPage />} />}
          <Route path="hisabix/app-settings" element={<AppSettingsPage />} />
          <Route path="audit" element={<AuditPage />} />
        </Route>
        <Route path="erp" element={<RequireErp />}>
          <Route index element={<ErpOverviewPage />} />
          <Route path="workspaces" element={<WorkspacesPage />} />
          <Route path="workspaces/new" element={<NewWorkspacePage />} />
          <Route path="workspaces/:id" element={<WorkspaceDetailPage />} />
          <Route path="signup-requests" element={<SignupRequestsPage />} />
          <Route path="upgrade-requests" element={<UpgradeRequestsPage />} />
          <Route path="audit" element={<ErpAuditPage />} />
          <Route path="operators" element={<OperatorsPage />} />
          <Route path="billing" element={<BillingPage />} />
          <Route path="billing/new" element={<NewInvoicePage />} />
          <Route path="billing/:id" element={<InvoiceDetailPage />} />
          <Route path="security" element={<SecurityPage />} />
          <Route path="signups" element={<SignupsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
