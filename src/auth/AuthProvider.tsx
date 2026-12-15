import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useApi } from '../lib/api/context';
import type { ApiError } from '../lib/result';
import type { SessionUser } from '../lib/api/types';

interface AuthValue {
  user: SessionUser | null;
  ready: boolean;
  sessionError: ApiError | null;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  const [sessionError, setSessionError] = useState<ApiError | null>(null);

  useEffect(() => {
    let active = true;
    api.auth.getSession().then((result) => {
      if (!active) return;
      if (result.ok) {
        setUser(result.data?.user ?? null);
        setSessionError(null);
      } else {
        setUser(null);
        setSessionError(result.error);
      }
      setReady(true);
    });

    const unsubscribe = api.auth.onAuthStateChange((event, session) => {
      if (!active || event === 'INITIAL_SESSION') return;
      setUser(session?.user ?? null);
      setSessionError(null);
      setReady(true);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [api]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      ready,
      sessionError,
      refresh: async () => {
        const result = await api.auth.getSession();
        if (result.ok) {
          setUser(result.data?.user ?? null);
          setSessionError(null);
        } else {
          setUser(null);
          setSessionError(result.error);
        }
        setReady(true);
      },
    }),
    [api, ready, sessionError, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
