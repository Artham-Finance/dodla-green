import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/ctx';

// Loads `path` with the session token, again whenever the screen comes back
// into focus (so a list shows the change made on a detail screen).
export function useLoad<T>(path: string | null) {
  const { token, signOut } = useSession();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return;
    const n = ++seq.current;
    setLoading(true);
    try {
      const d = await api<T>(path, { token });
      if (n === seq.current) { setData(d); setError(''); }
    } catch (e) {
      if ((e as { status?: number }).status === 401) { await signOut(); return; }
      if (n === seq.current) setError((e as Error).message);
    } finally {
      if (n === seq.current) setLoading(false);
    }
  }, [path, token, signOut]);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));
  return { data, error, loading, reload, setData };
}
