import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ServiceUnreachable, Spinner } from '../components/ui';
import { useAuth } from './AuthProvider';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready, sessionError, refresh } = useAuth();
  const location = useLocation();

  if (!ready) return <Spinner label="Checking your session..." />;

  if (!user && sessionError?.kind === 'network') {
    return <ServiceUnreachable onRetry={() => void refresh()} />;
  }

  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  return children;
}

export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <Spinner label="Checking your session..." />;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}
