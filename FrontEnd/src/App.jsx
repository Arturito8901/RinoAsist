import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import PageLoader from './components/PageLoader';
import FeedbackHost from './components/Feedback';

// Cada vista se descarga sólo cuando se visita (antes todo iba en un único
// bundle de ~1.7 MB, incluido el panel de administración completo).
const Welcome = lazy(() => import('./views/Welcome'));
const Login = lazy(() => import('./views/Login'));
const Dashboard = lazy(() => import('./views/Dashboard'));
const ScanAttendance = lazy(() => import('./views/ScanAttendance'));
const ResetPassword = lazy(() => import('./views/ResetPassword'));
const Register = lazy(() => import('./views/Register'));

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Welcome Page */}
            <Route path="/" element={<Welcome />} />

            {/* Login Page */}
            <Route path="/login" element={<Login />} />

            {/* Register/Invite Completion Page */}
            <Route path="/register" element={<Register />} />

            {/* Dashboard Page */}
            <Route path="/dashboard" element={<Dashboard />} />

            {/* Scan Attendance Page */}
            <Route path="/scan" element={<ScanAttendance />} />

            {/* Reset Password Page */}
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Fallback redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <FeedbackHost />
    </ErrorBoundary>
  );
}

export default App;
