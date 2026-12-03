// Field rules shared with the web app (src/e_events.js).
import { z } from 'zod';

export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/;
export const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const LOGIN_RE = /^[a-z0-9._-]{4,40}$/;
export const STATES = ['Tamil Nadu', 'Telangana', 'Andhra Pradesh', 'Karnataka', 'Kerala'] as const;
export const MIN_PASSWORD = 8;

// "98765 43210", "+91 98765 43210" → "9876543210"; null when not a valid Indian mobile.
export function mobile10(s: string): string | null {
  const d = s.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

const opt = z.string().trim().max(200).optional().transform(v => v || undefined);
const upper = z.string().trim().toUpperCase().optional().transform(v => v || undefined);

// The registration form (self-registration and "registered by Dodla").
export const SupplierForm = z.object({
  name: z.string().trim().min(1, 'Enter the supplier name.').max(200),
  tradeName: opt,
  contact: z.string().trim().min(1, 'Enter the contact person.').max(200),
  mobile: z.string().trim().transform((v, ctx) => mobile10(v) ?? (ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit mobile number.' }), z.NEVER)),
  address: opt,
  city: opt,
  district: opt,
  state: z.enum(STATES, { message: 'Choose the state.' }),
  gstin: upper.refine(v => !v || GSTIN_RE.test(v), 'GSTIN should be 15 characters, like 33ABCPM4821K1Z5.'),
  pan: upper.refine(v => !v || PAN_RE.test(v), 'PAN should be 10 characters, like ABCPM4821K.'),
  bankName: opt,
  bankAccount: z.string().trim().optional().transform(v => (v ? v.replace(/\s/g, '') : undefined))
    .refine(v => !v || /^\d{6,18}$/.test(v), 'The account number should be 6 to 18 digits.'),
  bankIfsc: upper.refine(v => !v || IFSC_RE.test(v), 'IFSC should be 11 characters, like SBIN0020417.'),
  bankHolder: opt,
  login: z.string().trim().toLowerCase().refine(v => LOGIN_RE.test(v), 'Choose a user ID of at least 4 letters or numbers (a-z, 0-9, . _ -).'),
  password: z.string().min(MIN_PASSWORD, `Set a password of at least ${MIN_PASSWORD} characters.`).max(200),
});
export type SupplierFormT = z.infer<typeof SupplierForm>;

export const Password = z.object({ password: z.string().min(MIN_PASSWORD, `At least ${MIN_PASSWORD} characters.`).max(200) });

// First validation message, for the app to show as-is.
export const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? 'Please check the form.';
