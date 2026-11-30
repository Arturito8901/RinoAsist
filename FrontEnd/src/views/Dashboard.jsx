import { Suspense, lazy, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import PageLoader from '../components/PageLoader';

// Cada rol descarga únicamente su propio panel.
const AdminDashboard = lazy(() => import('../components/dashboards/AdminDashboard'));
const TeacherDashboard = lazy(() => import('../components/dashboards/TeacherDashboard'));
const StudentDashboard = lazy(() => import('../components/dashboards/StudentDashboard'));

const DASHBOARDS = {
  admin: AdminDashboard,
  docente: TeacherDashboard,
  alumno: StudentDashboard,
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [user] = useState(() => api.getCurrentUser());
  const mustScan = user?.rol === 'alumno' && Boolean(localStorage.getItem('pending_scan_token'));

  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }

    // Check if there is a pending scan token and the user is a student
    if (mustScan) {
      navigate('/scan', { replace: true });
      return;
    }

    // Fetch active period from database asynchronously to cache in localStorage
    api.getActivePeriod().catch(err => {
      console.warn("Could not load active school cycle from server, using local fallback:", err);
    });
  }, [navigate, user, mustScan]);

  if (!user || mustScan) {
    return <PageLoader label="Cargando panel de control..." />;
  }

  const RoleDashboard = DASHBOARDS[user.rol];

  if (!RoleDashboard) {
    return (
      <div className="min-h-screen bg-bg-base text-txt-base flex items-center justify-center flex-col gap-4 p-6 text-center">
        <span className="font-semibold text-rose-500">Rol no reconocido: {user.rol}</span>
        <button
          type="button"
          onClick={() => {
            api.logout();
            navigate('/login', { replace: true });
          }}
          className="bg-brand-primary hover:bg-brand-hover text-white font-semibold px-5 py-2.5 rounded-xl cursor-pointer"
        >
          Volver a iniciar sesión
        </button>
      </div>
    );
  }

  return (
    <Suspense fallback={<PageLoader label="Cargando panel de control..." />}>
      <RoleDashboard user={user} />
    </Suspense>
  );
}
