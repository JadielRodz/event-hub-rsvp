import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { RedirectIfAuthenticated, RequireAuth } from './auth/RequireAuth';
import { CreateEventPage } from './pages/CreateEventPage';
import { DashboardPage } from './pages/DashboardPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { ManageInvitationsPage } from './pages/ManageInvitationsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RsvpPage } from './pages/RsvpPage';
import { SignupPage } from './pages/SignupPage';
import { mapLegacyLocation } from './lib/routes';

function LegacyRedirect() {
  const location = useLocation();
  const target = mapLegacyLocation(location.pathname, location.search);
  if (!target) return <NotFoundPage />;
  return <Navigate to={target} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/login"
        element={
          <RedirectIfAuthenticated>
            <LoginPage />
          </RedirectIfAuthenticated>
        }
      />
      <Route
        path="/signup"
        element={
          <RedirectIfAuthenticated>
            <SignupPage />
          </RedirectIfAuthenticated>
        }
      />
      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <DashboardPage />
          </RequireAuth>
        }
      />
      <Route
        path="/events/new"
        element={
          <RequireAuth>
            <CreateEventPage />
          </RequireAuth>
        }
      />
      <Route
        path="/events/:id"
        element={
          <RequireAuth>
            <EventDetailPage />
          </RequireAuth>
        }
      />
      <Route
        path="/events/:id/invitations"
        element={
          <RequireAuth>
            <ManageInvitationsPage />
          </RequireAuth>
        }
      />
      <Route path="/rsvp.html" element={<RsvpPage />} />
      <Route path="/rsvp" element={<RsvpPage />} />
      <Route path="/index.html" element={<LegacyRedirect />} />
      <Route path="/signup.html" element={<LegacyRedirect />} />
      <Route path="/landing.html" element={<LegacyRedirect />} />
      <Route path="/dashboard.html" element={<LegacyRedirect />} />
      <Route path="/create-event.html" element={<LegacyRedirect />} />
      <Route path="/event-detail.html" element={<LegacyRedirect />} />
      <Route path="/manage-invitations.html" element={<LegacyRedirect />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
