import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Where the backend is.
// 1. EXPO_PUBLIC_API_URL (set in .env.local, or .env.production for builds).
// 2. In development, the laptop running `expo start`: Expo Go loads the app
//    from that machine, so its address (hostUri, e.g. "192.168.1.20:8081") is
//    also where `npm run dev` in backend/ listens, on port 4000.
function apiBase(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host || 'localhost'}:4000`;
}
export const API_BASE = apiBase();

// `code` / `params`: the English template and its values, for translation
// (see lib/i18n.tsx errText).
export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public params?: Record<string, string>) { super(message); }
}

export type Kind = 'staff' | 'supplier';
export type Role = 'admin' | 'management' | 'accounts';
export type SupplierStatus = 'Pending' | 'Active' | 'Rejected' | 'Suspended';
export interface Me {
  kind: Kind;
  id: number;
  name: string;
  login: string;
  role?: Role;
  status?: SupplierStatus;
  // master suppliers: the main login (owner) or one of up to three sub-users.
  // `id` is always the master supplier's.
  owner?: boolean;
  userId?: number;
  userName?: string;
  job?: string | null;
}

// Uploads a photo or PDF picked on the phone (multipart, one file). Uses
// expo/fetch with a File from expo-file-system, the documented way to send a
// local file in SDK 58.
export async function upload<T>(path: string, uri: string, token: string): Promise<T> {
  const body = new FormData();
  let res;
  try {
    if (Platform.OS === 'web') {
      // in a browser the picked image is a blob: or data: URL
      body.append('file', await (await fetch(uri)).blob(), 'upload');
      res = await fetch(API_BASE + path, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body });
    } else {
      const { fetch: expoFetch } = await import('expo/fetch');
      const { File } = await import('expo-file-system');
      body.append('file', new File(uri));
      res = await expoFetch(API_BASE + path, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body });
    }
  } catch {
    throw new ApiError(0, 'Upload failed. Check your internet connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const d = data as { error?: string; code?: string; params?: Record<string, string> }; throw new ApiError(res.status, d.error || 'Upload failed. Please try again.', d.code, d.params); }
  return data as T;
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown; token?: string | null } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_BASE + path, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: {
        ...(opts.body ? { 'content-type': 'application/json' } : {}),
        ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the Dodla server. Check your internet connection.');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = data as { error?: string; code?: string; params?: Record<string, string> };
    const msg = res.status === 429 ? 'Too many attempts. Wait a minute and try again.' : d.error;
    throw new ApiError(res.status, msg || 'Something went wrong. Please try again.', res.status === 429 ? undefined : d.code, d.params);
  }
  return data as T;
}
