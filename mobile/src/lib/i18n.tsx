// English + Tamil for the supplier side (client, 1 Dec 2026). The Dodla staff
// side stays English, as on the web app. Tamil strings come from the web
// app's reviewed dictionary (scripts/gen-ta.js); a string with no Tamil yet
// shows in English.
import * as SecureStore from 'expo-secure-store';
import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import ta from '@/i18n/ta.json';

export type Lang = 'en' | 'ta';
const TA = ta as Record<string, string>;
const KEY = 'dodla.lang';

const fill = (s: string, p?: Record<string, string | number>) => (p ? s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? `{${k}}`)) : s);

interface I18n { lang: Lang; setLang(l: Lang): void; t(key: string, params?: Record<string, string | number>): string }
const Ctx = createContext<I18n>({ lang: 'en', setLang() {}, t: (k, p) => fill(k, p) });

export function LangProvider({ children }: PropsWithChildren) {
  const [lang, setLangState] = useState<Lang>('en');
  useEffect(() => {
    const get = Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.getItem(KEY) ?? null) : SecureStore.getItemAsync(KEY);
    get.then(v => { if (v === 'ta') setLangState('ta'); }).catch(() => {});
  }, []);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, l); else SecureStore.setItemAsync(KEY, l).catch(() => {});
  }, []);
  const value = useMemo<I18n>(() => ({ lang, setLang, t: (k, p) => fill(lang === 'ta' ? TA[k] ?? k : k, p) }), [lang, setLang]);
  return <Ctx value={value}>{children}</Ctx>;
}

export const useI18n = () => use(Ctx);

// An API error in the user's language: the server sends the English template
// as `code` and its values as `params` (backend/src/http.ts).
export function errText(e: unknown, t: I18n['t']): string {
  const x = e as { code?: string; params?: Record<string, string>; message?: string };
  return x.code ? t(x.code, x.params) : x.message ?? String(e);
}
