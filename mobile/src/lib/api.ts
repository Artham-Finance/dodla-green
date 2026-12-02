import Constants from 'expo-constants';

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

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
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
    const msg = res.status === 429 ? 'Too many attempts. Wait a minute and try again.' : (data as { error?: string }).error;
    throw new ApiError(res.status, msg || 'Something went wrong. Please try again.');
  }
  return data as T;
}
