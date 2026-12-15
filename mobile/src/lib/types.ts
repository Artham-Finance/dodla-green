// Shapes returned by the backend (backend/src/routes/*.ts).
export type SupplierStatus = 'Pending' | 'Active' | 'Rejected' | 'Suspended';
export type Role = 'admin' | 'management' | 'accounts';

export const DOC_TYPES = ['GST certificate', 'PAN card', 'Cancelled cheque or ID proof', 'Bank proof'] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const STATES = ['Tamil Nadu', 'Telangana', 'Andhra Pradesh', 'Karnataka', 'Kerala'] as const;

export interface SupplierSummary {
  id: number; code: string; name: string; tradeName: string | null; contact: string | null; mobile: string;
  address: string | null; city: string | null; district: string | null; state: string | null;
  gstin: string | null; pan: string | null; status: SupplierStatus; login: string | null; canSignIn: boolean;
  bank: { name: string | null; acctLast4: string | null; ifsc: string | null; holder: string | null };
  selfRegistered: boolean; joinedAt: string;
  // audit trail: who registered the supplier and who approved it, with when
  createdBy?: { kind: string; login: string | null; at: string } | null;
  approvedBy?: { kind: string; login: string; at: string } | null;
}
export interface SupplierDetail extends SupplierSummary {
  history: { status: string; by: string; note: string | null; at: string }[];
  documents: { id: number; type: DocType; mime: string; sizeBytes: number; uploadedAt: string }[] | null;
}

export interface StaffUser { id: number; name: string; login: string; role: Role; active: boolean }

export interface Masters {
  materials: { id: string; en: string; hsn: string; gstPct: number; rateMin: number; rateMax: number; active: boolean }[];
  farmCategories: { id: string; en: string; active: boolean }[];
  supplierCategories: { id: string; en: string; active: boolean }[];
  bankAccounts?: { id: number; label: string; active: boolean }[];
}

export const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', management: 'Management', accounts: 'Accounts' };

export const mobileText = (m: string) => (m?.length === 10 ? `${m.slice(0, 5)} ${m.slice(5)}` : m);
export const dateText = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTimeText = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

// A master supplier's team: the main login plus up to three sub-users.
export interface TeamUser { id: number; name: string; job: string | null; login: string; mobile: string | null; active: boolean; createdAt: string; lastSeenAt: string | null }
export interface Team { max: number; owner?: { name: string; login: string; mobile: string }; users: TeamUser[] }
