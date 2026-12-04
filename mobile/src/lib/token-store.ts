import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// The session token lives in the iOS Keychain / Android Keystore through
// expo-secure-store. SecureStore has no web implementation, so the web build
// falls back to localStorage.
//
// Next to the token we keep the last /me answer (name, role, status), so the
// app opens signed in straight away, even with no network, and only asks to
// sign in again when the server says the session is gone (4 Dec 2026).
const KEY = 'dodla.session';
const ME_KEY = 'dodla.me';

const web = Platform.OS === 'web';
const read = (k: string) => (web ? Promise.resolve(globalThis.localStorage?.getItem(k) ?? null) : SecureStore.getItemAsync(k));
const write = (k: string, v: string) => (web ? Promise.resolve(globalThis.localStorage?.setItem(k, v)) : SecureStore.setItemAsync(k, v));
const remove = (k: string) => (web ? Promise.resolve(globalThis.localStorage?.removeItem(k)) : SecureStore.deleteItemAsync(k));

export const tokenStore = {
  get: () => read(KEY),
  set: (token: string) => write(KEY, token),
  async getMe<T>(): Promise<T | null> {
    try { const s = await read(ME_KEY); return s ? (JSON.parse(s) as T) : null; } catch { return null; }
  },
  setMe: (me: object) => write(ME_KEY, JSON.stringify(me)).catch(() => {}),
  async clear(): Promise<void> {
    await Promise.all([remove(KEY), remove(ME_KEY).catch(() => {})]);
  },
};
