import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import KpiPage from './pages/KpiEntryPage';
import { Spinner } from './components/ui';

function RequireAuth() {
  const { user, token, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <Spinner className="h-7 w-7 text-brand-600" />
      </div>
    );
  }
  if (!token || !user) return <Navigate to="/login" replace />;
  return <Layout />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route path="/kpi" element={<KpiPage />} />
        <Route index element={<Navigate to="/kpi" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/kpi" replace />} />
    </Routes>
  );
}
