import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// The session token lives in the iOS Keychain / Android Keystore through
// expo-secure-store. SecureStore has no web implementation, so the web build
// (used only for quick checks in a browser) falls back to localStorage.
const KEY = 'dodla.session';

export const tokenStore = {
  async get(): Promise<string | null> {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(KEY) ?? null;
    return SecureStore.getItemAsync(KEY);
  },
  async set(token: string): Promise<void> {
    if (Platform.OS === 'web') { globalThis.localStorage?.setItem(KEY, token); return; }
    await SecureStore.setItemAsync(KEY, token);
  },
  async clear(): Promise<void> {
    if (Platform.OS === 'web') { globalThis.localStorage?.removeItem(KEY); return; }
    await SecureStore.deleteItemAsync(KEY);
  },
};
