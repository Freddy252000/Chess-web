import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import * as api from './api';
import type { User } from './types';

interface AuthState {
  user: User | null;
  ready: boolean;
  signIn: (username: string, password: string) => Promise<User>;
  signOut: () => void;
}
const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!api.getToken());

  const signOut = useCallback(() => { api.setToken(null); setUser(null); }, []);

  useEffect(() => {
    api.setUnauthorizedHandler(signOut);
    if (api.getToken()) {
      api.me().then(setUser).catch(() => api.setToken(null)).finally(() => setReady(true));
    }
    return () => api.setUnauthorizedHandler(null);
  }, [signOut]);

  const signIn = async (username: string, password: string) => {
    const r = await api.login(username, password);
    api.setToken(r.token);
    setUser(r.user);
    return r.user;
  };

  return <Ctx.Provider value={{ user, ready, signIn, signOut }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}
