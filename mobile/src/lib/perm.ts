import type { Me } from '@/lib/api';

// Same matrix as the backend (backend/src/perm.ts). The server enforces it;
// the app only uses it to hide buttons a role cannot use.
export type Perm = 'master' | 'decide' | 'pay' | 'docs';
const MATRIX: Record<Perm, string[]> = {
  master: ['admin'],
  decide: ['admin', 'management'],
  pay: ['admin', 'accounts'],
  docs: ['admin', 'management'],
};
export const can = (me: Me | null, p: Perm) => !!me && me.kind === 'staff' && !!me.role && MATRIX[p].includes(me.role);
