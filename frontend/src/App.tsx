import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { AuthProvider } from './contexts/AuthContext';
import { LocationProvider } from './contexts/LocationContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { PreferencesProvider, usePreferences } from './contexts/PreferencesContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminReportsPage } from './pages/AdminReportsPage';
import { AssistantPage } from './pages/AssistantPage';
import { AuthPage } from './pages/AuthPage';
import { CameraPage } from './pages/CameraPage';
import { DashboardPage } from './pages/DashboardPage';
import { DetectionConfirmPage } from './pages/DetectionConfirmPage';
import { LanguageSetupPage } from './pages/LanguageSetupPage';
import { MapPage } from './pages/MapPage';
import { NearbyReportsPage } from './pages/NearbyReportsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProfileSelectPage } from './pages/ProfileSelectPage';
import { ReportDetailPage } from './pages/ReportDetailPage';
import { ReportObstaclePage } from './pages/ReportObstaclePage';
import { RouteComparisonPage } from './pages/RouteComparisonPage';
import { SettingsPage } from './pages/SettingsPage';
import { WelcomePage } from './pages/WelcomePage';

function RootRedirect() {
  const { hasOnboarded } = usePreferences();
  return <Navigate to={hasOnboarded ? '/dashboard' : '/onboarding'} replace />;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <PreferencesProvider>
          <LocationProvider>
            <NotificationProvider>
              <BrowserRouter>
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/onboarding" element={<WelcomePage />} />
              <Route path="/onboarding/profile" element={<ProfileSelectPage />} />
              <Route path="/onboarding/preferences" element={<LanguageSetupPage />} />
              <Route path="/auth" element={<AuthPage />} />

              <Route
                path="/dashboard"
                element={
                  <AppLayout>
                    <DashboardPage />
                  </AppLayout>
                }
              />
              <Route
                path="/assistant"
                element={
                  <AppLayout>
                    <AssistantPage />
                  </AppLayout>
                }
              />
              <Route
                path="/camera"
                element={
                  <AppLayout>
                    <CameraPage />
                  </AppLayout>
                }
              />
              <Route
                path="/camera/confirm"
                element={
                  <AppLayout>
                    <DetectionConfirmPage />
                  </AppLayout>
                }
              />
              <Route
                path="/map"
                element={
                  <AppLayout>
                    <MapPage />
                  </AppLayout>
                }
              />
              <Route
                path="/reports/nearby"
                element={
                  <AppLayout>
                    <NearbyReportsPage />
                  </AppLayout>
                }
              />
              <Route
                path="/reports/new"
                element={
                  <AppLayout>
                    <ReportObstaclePage />
                  </AppLayout>
                }
              />
              <Route
                path="/reports/:reportId"
                element={
                  <AppLayout>
                    <ReportDetailPage />
                  </AppLayout>
                }
              />
              <Route
                path="/routes"
                element={
                  <AppLayout>
                    <RouteComparisonPage />
                  </AppLayout>
                }
              />
              <Route
                path="/notifications"
                element={
                  <AppLayout>
                    <NotificationsPage />
                  </AppLayout>
                }
              />
              <Route
                path="/profile"
                element={
                  <AppLayout>
                    <ProfilePage />
                  </AppLayout>
                }
              />
              <Route
                path="/settings"
                element={
                  <AppLayout>
                    <SettingsPage />
                  </AppLayout>
                }
              />
              <Route
                path="/admin"
                element={
                  <AppLayout>
                    <AdminDashboardPage />
                  </AppLayout>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <AppLayout>
                    <AdminReportsPage />
                  </AppLayout>
                }
              />
              <Route path="/vox-ai" element={<Navigate to="/assistant" replace />} />
              <Route path="/report" element={<Navigate to="/reports/new" replace />} />
              <Route path="/nearby" element={<Navigate to="/reports/nearby" replace />} />
              <Route path="/alerts" element={<Navigate to="/notifications" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </NotificationProvider>
      </LocationProvider>
    </PreferencesProvider>
  </AuthProvider>
  </ThemeProvider>
  );
}

export default App;
