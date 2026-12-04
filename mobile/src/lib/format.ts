// Money and quantity formats from the web app: Indian grouping (₹1,00,000),
// summary amounts in lakhs (30 Nov), quantities in MT (30 Nov), months MMM-YY.
export function inr(n: number): string {
  const v = Math.abs(n), s = v.toLocaleString('en-IN', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return (n < 0 ? '−₹' : '₹') + s;
}
export const lakhs = (n: number) => `${n < 0 ? '−' : ''}₹${(Math.abs(n) / 1e5).toFixed(2)} L`;
export const mt = (kg: number) => `${(kg / 1000).toLocaleString('en-IN', { maximumFractionDigits: 3 })} MT`;
export const num = (s: string) => Number(String(s).replace(/[^\d.]/g, '')) || 0;
export const todayIST = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
export const dayText = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });

// ── the web app's own formats (src/a_core.js), added for the supplier screens ──
const MMM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (d: string) => new Date(d.slice(0, 10) + 'T00:00:00');
// English months are always three letters; Tamil uses the phone's short month name
const monShort = (x: Date, lang = 'en') => {
  if (lang === 'en') return MMM[x.getMonth()];
  try { return x.toLocaleDateString('ta-IN', { month: 'short' }).replace(/\.$/, ''); } catch { return MMM[x.getMonth()]; }
};
/** 54.82 MT (quantities always in MT with two decimals, 30 Nov) */
export const qty = (kg: number) => ((kg || 0) / 1000).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' MT';
/** 07-Nov-2026 (fdY) */
export const fdY = (d: string, lang = 'en') => { const x = day(d); return String(x.getDate()).padStart(2, '0') + '-' + monShort(x, lang) + '-' + x.getFullYear(); };
/** Nov-26 for a month key YYYY-MM (mmy) */
export const mmy = (m: string, lang = 'en') => { const x = day(m + '-01'); return monShort(x, lang) + '-' + String(x.getFullYear()).slice(2); };
/** ₹30,000/MT (rateMT) */
export const rateMT = (value: number, kg: number) => (value && kg ? '₹' + Math.round((value / kg) * 1000).toLocaleString('en-IN') + '/MT' : '—');
/** 10 May, or 10 May 2025 in another year (fd) */
export const fdShort = (d: string, lang = 'en') => {
  const x = day(d), y = x.getFullYear() !== new Date().getFullYear();
  return `${x.getDate()} ${monShort(x, lang)}${y ? ' ' + x.getFullYear() : ''}`;
};
/** 13 Mar, 10:04 am (fdt) */
export const fdTime = (ts: string, lang = 'en') => {
  const x = new Date(ts), h = x.getHours() % 12 || 12;
  return `${x.getDate()} ${monShort(x, lang)}, ${h}:${String(x.getMinutes()).padStart(2, '0')} ${x.getHours() < 12 ? 'am' : 'pm'}`;
};
/** YYYY-MM of a date, and month arithmetic on such keys */
export const monthOf = (d: string) => d.slice(0, 7);
export const addMonths = (m: string, n: number) => { const [y, mo] = m.split('-').map(Number), t = y * 12 + (mo - 1) + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
