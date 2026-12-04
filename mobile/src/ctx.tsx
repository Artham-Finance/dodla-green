import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { api, ApiError, type Kind, type Me } from '@/lib/api';
import { tokenStore } from '@/lib/token-store';

interface Session {
  token: string | null;
  me: Me | null;
  isLoading: boolean;
  /** A saved session that could not be checked yet (no network) and has no saved account details. */
  unreachable: boolean;
  signIn(kind: Kind, login: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  refresh(): Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = use(SessionContext);
  if (!s) throw new Error('useSession must be used inside <SessionProvider>');
  return s;
}

// Signed in on this device until Sign out. The server keeps phone sessions
// with no end date; the app keeps the token and the last /me answer, opens
// straight into the app with them, and re-checks /me in the background.
// It signs out only when the server answers 401 (Sign out elsewhere, password
// reset, account deactivated), never because the network or the server was
// unavailable for a moment.
export function SessionProvider({ children }: PropsWithChildren) {
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [unreachable, setUnreachable] = useState(false);

  const forget = useCallback(async () => {
    await tokenStore.clear();
    setToken(null);
    setMe(null);
    setUnreachable(false);
  }, []);

  // Checks the token with the server. 401 signs out; anything else (offline,
  // server restarting) keeps the session and the saved details.
  const load = useCallback(async (t: string) => {
    try {
      const m = await api<Me>('/me', { token: t });
      setMe(m); setToken(t); setUnreachable(false);
      await tokenStore.setMe(m);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { await forget(); return; }
      setToken(t);
      throw e;
    }
  }, [forget]);

  useEffect(() => {
    (async () => {
      const t = await tokenStore.get();
      if (!t) return;
      const saved = await tokenStore.getMe<Me>();
      if (saved) {
        // open at once with the saved details; refresh quietly
        setToken(t); setMe(saved); setLoading(false);
        load(t).catch(() => {});
        return;
      }
      try { await load(t); } catch { setUnreachable(true); }
    })().catch(() => {}).finally(() => setLoading(false));
  }, [load]);

  const value = useMemo<Session>(() => ({
    token, me, isLoading, unreachable,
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
  }), [token, me, isLoading, unreachable, load, forget]);

  return <SessionContext value={value}>{children}</SessionContext>;
}
