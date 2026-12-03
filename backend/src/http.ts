// Errors a route can throw from anywhere (including inside a transaction).
// The body carries the English text and, for supplier-facing messages, the
// template and its values, so the phone app can show it in Tamil with the
// same wording the web app uses (src/f_i18n.js).
export class HttpError extends Error {
  constructor(public status: number, public code: string, public params: Record<string, string> = {}) {
    super(fill(code, params));
  }
}

export const fill = (tpl: string, p: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (_, k) => p[k] ?? `{${k}}`);

export function fail(status: number, code: string, params: Record<string, string> = {}): never {
  throw new HttpError(status, code, params);
}

// ₹1,00,000 / ₹1,234.50 — Indian grouping, as on the web app.
export function inr(n: number): string {
  const neg = n < 0, v = Math.abs(n);
  const s = v.toLocaleString('en-IN', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return (neg ? '−₹' : '₹') + s;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const round3 = (n: number) => Math.round(n * 1000) / 1000;

// Today in India, as YYYY-MM-DD.
export function todayIST(now = new Date()): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}
