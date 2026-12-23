import { lazy, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorState, Loading } from './components/common/States';
import { useSession } from './features/auth/useAuth';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { NotFoundPage } from './pages/NotFoundPage';

const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const MapPage = lazy(() => import('./pages/MapPage'));
const TimelinePage = lazy(() => import('./pages/TimelinePage'));
const PhotosPage = lazy(() => import('./pages/PhotosPage'));
const MemoriesPage = lazy(() => import('./pages/MemoriesPage'));
const MemoryPage = lazy(() => import('./pages/MemoryPage'));
const ReviewPage = lazy(() => import('./pages/ReviewPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

/** Convenience for the interface. The API enforces the session on every request. */
function SessionGate({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  const { data: user, error, refetch } = useSession();
  const location = useLocation();
  if (error && user === undefined) {
    return (
      <div className="mx-auto max-w-md p-8">
        <ErrorState error={error} onRetry={() => void refetch()} />
      </div>
    );
  }
  if (user === undefined) return <Loading label="Opening MemoryMap" />;
  if (signedIn && !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (!signedIn && user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? '/'} replace />;
  }
  return children;
}

export function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <SessionGate signedIn={false}>
            <LoginPage />
          </SessionGate>
        }
      />
      <Route
        path="/register"
        element={
          <SessionGate signedIn={false}>
            <RegisterPage />
          </SessionGate>
        }
      />
      <Route
        element={
          <SessionGate signedIn>
            <AppLayout />
          </SessionGate>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route path="map" element={<MapPage />} />
        <Route path="timeline" element={<TimelinePage />} />
        <Route path="photos" element={<PhotosPage />} />
        <Route path="memories" element={<MemoriesPage />} />
        <Route path="memories/:id" element={<MemoryPage />} />
        <Route path="review" element={<ReviewPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
