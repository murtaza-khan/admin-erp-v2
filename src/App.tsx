import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { LoginPage } from '@/auth/LoginPage';
import { Layout } from '@/components/Layout';
import { Loading } from '@/components/ui';
import { OverviewPage } from '@/pages/OverviewPage';
import { AuditPage } from '@/pages/AuditPage';
import { ShopsPage } from '@/products/hisabix/ShopsPage';
import { NewShopPage } from '@/products/hisabix/NewShopPage';
import { ShopDetailPage } from '@/products/hisabix/ShopDetailPage';
import { ErpPage } from '@/products/erp/ErpPage';

export function App() {
  const { loading, operator } = useAuth();
  if (loading) return <Loading />;
  if (!operator) return <LoginPage />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<OverviewPage />} />
        <Route path="hisabix/shops" element={<ShopsPage />} />
        {operator.role === 'owner' && <Route path="hisabix/shops/new" element={<NewShopPage />} />}
        <Route path="hisabix/shops/:id" element={<ShopDetailPage />} />
        <Route path="erp" element={<ErpPage />} />
        <Route path="audit" element={<AuditPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
