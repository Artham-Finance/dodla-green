import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { api, ApiError, type Kind, type Me } from '@/lib/api';
import { tokenStore } from '@/lib/token-store';

interface Session {
  token: string | null;
  me: Me | null;
  isLoading: boolean;
  signIn(kind: Kind, login: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Sign in with a token the server just issued (e.g. after registration). */
  adopt(token: string): Promise<void>;
  refresh(): Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = use(SessionContext);
  if (!s) throw new Error('useSession must be used inside <SessionProvider>');
  return s;
}

// Phones stay signed in until Sign out (the web app's rule for phones), so the
// token is kept and re-checked against /me on every launch.
export function SessionProvider({ children }: PropsWithChildren) {
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [isLoading, setLoading] = useState(true);

  const forget = useCallback(async () => {
    await tokenStore.clear();
    setToken(null);
    setMe(null);
  }, []);

  const load = useCallback(async (t: string) => {
    try {
      setMe(await api<Me>('/me', { token: t }));
      setToken(t);
    } catch (e) {
      // 401: revoked, expired or account deactivated. Offline: keep the token
      // and let the user retry rather than signing them out.
      if (e instanceof ApiError && e.status === 401) await forget();
      else { setToken(t); throw e; }
    }
  }, [forget]);

  useEffect(() => {
    tokenStore.get()
      .then(t => (t ? load(t) : undefined))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [load]);

  const value = useMemo<Session>(() => ({
    token, me, isLoading,
    async signIn(kind, login, password) {
      const { token: t } = await api<{ token: string }>('/auth/login', { body: { kind, login, password, device: 'phone' } });
      await tokenStore.set(t);
      await load(t);
    },
    async signOut() {
      const t = token;
      await forget();
      if (t) api('/auth/logout', { method: 'POST', token: t }).catch(() => {});
    },
    async refresh() { if (token) await load(token); },
    async adopt(t) { await tokenStore.set(t); await load(t); },
  }), [token, me, isLoading, load, forget]);

  return <SessionContext value={value}>{children}</SessionContext>;
}
