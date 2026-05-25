import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import MainLayout from '@/renderer/layout/MainLayout';
import { ProtectedRoute } from '@/renderer/components/ProtectedRoute';
import Login from '@/renderer/pages/Login';
import Dashboard from '@/renderer/pages/Dashboard';
import Personas from '@/renderer/pages/Personas';
import Personal from '@/renderer/pages/Personal';
import Insumos from '@/renderer/pages/Insumos';
import Atenciones from '@/renderer/pages/Atenciones';
import Ventas from '@/renderer/pages/Ventas';
import Reportes from '@/renderer/pages/Reportes';
import Ajustes from '@/renderer/pages/Ajustes';
import Asistencia from '@/renderer/pages/Asistencia';

export default function AppRoutes() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/personas" element={<Personas />} />
            <Route path="/personal" element={<Personal />} />
            <Route path="/insumos" element={<Insumos />} />
            <Route path="/atenciones" element={<Atenciones />} />
            <Route path="/ventas" element={<Ventas />} />
            <Route path="/reportes" element={<Reportes />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="/asistencia" element={<Asistencia />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </HashRouter>
  );
}
