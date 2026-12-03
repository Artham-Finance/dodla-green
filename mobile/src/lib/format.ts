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
