import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Contexts
import { useAuth } from './context/AuthContext';
import { GeolocationProvider } from './context/GeolocationContext';
import { SocketProvider } from './context/SocketContext';

// Layouts
import { AdminLayout } from './layouts/AdminLayout';
import { CitizenLayout } from './layouts/CitizenLayout';

// Auth pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { AdminLoginPage } from './pages/auth/AdminLoginPage';

// Citizen pages
import { CitizenHomePage } from './pages/citizen/CitizenHomePage';
import { CitizenNotificationsPage } from './pages/citizen/CitizenNotificationsPage';
import { MyReportsPage } from './pages/citizen/MyReportsPage';
import { ReportDetailPage } from './pages/citizen/ReportDetailPage';
import { ReportWizardPage } from './pages/citizen/ReportWizardPage';

// Admin pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { LocationDiagnosticsPage } from './pages/admin/LocationDiagnosticsPage';
import { DatabaseMediaVaultPage } from './pages/admin/DatabaseMediaVaultPage';

// Simple loading placeholder
const Loading = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: 'var(--color-bg-page)' }}>
    <div style={{ padding: 'var(--space-6)', textAlign: 'center', fontWeight: 600, color: 'var(--color-primary-navy)' }}>
      Inapakia mfumo wa MTAAFIX...
    </div>
  </div>
);

/**
 * Protect routes based on authentication state.
 * - If still loading auth state, show a loading placeholder.
 * - If not authenticated, redirect to the login page.
 * - If adminOnly is true, also ensure the user has the ADMIN role.
 */
const ProtectedRoute = ({ adminOnly = false, children }) => {
  const { loading, isAuthenticated, isAdmin } = useAuth();

  if (loading) return <Loading />;
  if (!isAuthenticated) return <Navigate to={adminOnly ? "/admin/login" : "/login"} replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/admin/login" replace />;
  return children;
};

export function App() {
  return (
    <BrowserRouter>
      {/* Global providers that need to be available for the whole app */}
      <GeolocationProvider>
        <SocketProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Admin protected area */}
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute adminOnly>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminDashboardPage />} />
              <Route path="overview" element={<AdminDashboardPage />} />
              <Route path="incidents" element={<AdminDashboardPage />} />
              <Route path="incidents/:trackingNumber" element={<AdminDashboardPage />} />
              <Route path="live-map" element={<Navigate to="/admin" replace />} />
              <Route path="departments" element={<AdminDashboardPage />} />
              <Route path="service-centers" element={<AdminDashboardPage />} />
              <Route path="audit-logs" element={<AdminDashboardPage />} />
              <Route path="location-diagnostics" element={<Navigate to="/admin" replace />} />
              <Route path="database-media" element={<DatabaseMediaVaultPage />} />
              <Route path="notifications" element={<CitizenNotificationsPage />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>

            {/* Citizen protected area */}
            <Route
              path="/app/*"
              element={
                <ProtectedRoute>
                  <CitizenLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<CitizenHomePage />} />
              <Route path="notifications" element={<CitizenNotificationsPage />} />
              <Route path="my-reports" element={<MyReportsPage />} />
              <Route path="reports" element={<MyReportsPage />} />
              <Route path="report/new" element={<ReportWizardPage />} />
              <Route path="report" element={<ReportWizardPage />} />
              <Route path="reports/:trackingNumber" element={<ReportDetailPage />} />
              <Route path="report/:trackingNumber" element={<ReportDetailPage />} />
              <Route path="*" element={<Navigate to="/app" replace />} />
            </Route>

            {/* Fallback for unknown routes */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </SocketProvider>
      </GeolocationProvider>
    </BrowserRouter>
  );
}
