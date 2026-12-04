// Small pieces of the prototype's staff phone layout (src/d_dodla.js and the
// .m* classes in its CSS) that ui.tsx does not have: .mrow with a rich
// sub-line, .mgh group heading, .mic icon square, .kv tile grid, .timeline,
// the .st status pill, a checkbox, and the prototype's number and date formats.
import { router, type Href } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Chev, Icon, T } from '@/components/ui';
import { C } from '@/constants/theme';
import type { IconName } from '@/constants/icons';

// ── formats (src/a_core.js) ────────────────────────────────────────────────
const grp = (n: number, d = 0) => n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
/** ₹2,39,811 (paise only when there are any) */
export const inr = (n: number) => { const v = Math.abs(n || 0); return (n < 0 ? '−₹' : '₹') + v.toLocaleString('en-IN', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
/** inrL: ₹2.03 L */
export const inrL = (n: number) => `${n < 0 ? '−' : ''}₹${grp(Math.abs(n || 0) / 1e5, 2)} L`;
/** qty: 8.29 MT */
export const qty = (kg: number) => `${grp((kg || 0) / 1000, 2)} MT`;
/** rateMT: ₹28,900/MT */
export const rateMT = (value: number, kg: number) => (value && kg ? `₹${grp(Math.round((value / kg) * 1000))}/MT` : '—');
const MMM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (d: string) => new Date(d.slice(0, 10) + 'T00:00:00');
export const monthOf = (d: string) => d.slice(0, 7);
export const addMonths = (m: string, n: number) => { const y = Number(m.slice(0, 4)), mo = Number(m.slice(5, 7)) - 1 + n; const d = new Date(y, mo, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
/** mmy: Dec-26 */
export const mmy = (m: string) => `${MMM[Number(m.slice(5, 7)) - 1]}-${m.slice(2, 4)}`;
/** fd: 2 Dec (year added when it is not this year) */
export const fd = (d: string) => { const x = day(d); return x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(x.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }); };
/** fdY: 07-Nov-2026 */
export const fdY = (d: string) => { const x = day(d); return `${String(x.getDate()).padStart(2, '0')}-${MMM[x.getMonth()]}-${x.getFullYear()}`; };
/** fdt: 13 Mar, 10:04 am */
export const fdt = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const curMonth = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 7);
export const posText = (n: number) => (Math.abs(n) < 1 ? 'Settled' : n > 0 ? 'Dodla owes ' + inr(n) : 'Advance with supplier ' + inr(-n));
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Go back, or to `fallback` when the page was opened directly (a link, a reload). */
export const goBack = (fallback: Href) => (router.canGoBack() ? router.back() : router.replace(fallback));

// ── .mrow: name + sub-line on the left, figure on the right, › ─────────────
export function MRow({ title, sub, fig, figColor, onPress, first, mono, left }: { title: string; sub?: ReactNode; fig?: string; figColor?: string; onPress?: () => void; first?: boolean; mono?: boolean; left?: ReactNode }) {
  const body = (
    <>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={15} mono={mono}>{title}</T>
        {sub ? (typeof sub === 'string' ? <T size={12.5} color={C.muted}>{sub}</T> : sub) : null}
      </View>
      {fig ? <T w={700} size={15} color={figColor}>{fig}</T> : null}
      {onPress ? <Chev size={16} /> : null}
    </>
  );
  const st = [s.mrow, first && { borderTopWidth: 0 }];
  return onPress
    ? <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [...st, pressed && { opacity: 0.6 }]}>{body}</Pressable>
    : <View style={st}>{body}</View>;
}
/** a sub-line made of parts, some of them bold or coloured */
export function Sub({ children }: PropsWithChildren) {
  return <T size={12.5} color={C.muted}>{children}</T>;
}

// .mcard: white list card; .mgh: its small bold heading
export function MCard({ children, title, style }: PropsWithChildren<{ title?: ReactNode; style?: StyleProp<ViewStyle> }>) {
  return (
    <View style={[s.mcard, style]}>
      {title ? (typeof title === 'string' ? <T w={700} size={13} color={C.muted} style={s.mgh}>{title}</T> : <View style={s.mgh}>{title}</View>) : null}
      {children}
    </View>
  );
}

// .mic: the small soft-green icon square on the Reports list
export function Mic({ name }: { name: IconName }) {
  return <View style={s.mic}><Icon name={name} size={18} color={C.good} stroke={1.8} /></View>;
}

// .kv: details as a grid of small tiles, two to a row
export function KVGrid({ rows }: { rows: ([string, ReactNode] | null | false | undefined)[] }) {
  const R = rows.filter(Boolean) as [string, ReactNode][];
  const pairs: [string, ReactNode][][] = [];
  for (let i = 0; i < R.length; i += 2) pairs.push(R.slice(i, i + 2));
  return (
    <View style={{ gap: 10 }}>
      {pairs.map((p, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
          {p.map(([k, v]) => (
            <View key={k} style={s.kv}>
              <T w={600} size={12} color={C.muted}>{k}</T>
              {typeof v === 'string' ? <T w={700} size={15}>{v}</T> : v}
            </View>
          ))}
          {p.length === 1 ? <View style={{ flex: 1, flexBasis: 0 }} /> : null}
        </View>
      ))}
    </View>
  );
}

// .timeline: a history with dots and a line
export function Timeline({ items }: { items: { status: string; by: string; note?: string | null; at: string }[] }) {
  return (
    <View>
      {items.map((h, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, paddingBottom: 12 }}>
          <View style={{ width: 14, alignItems: 'center' }}>
            <View style={s.dot} />
            {i < items.length - 1 ? <View style={s.tl} /> : null}
          </View>
          <View style={{ flex: 1 }}>
            <T size={13.5}><T w={700} size={13.5}>{h.status}</T> · {h.by}</T>
            {h.note ? <T size={13.5}>{h.note}</T> : null}
            <T size={12} color={C.muted}>{fdt(h.at)}</T>
          </View>
        </View>
      ))}
    </View>
  );
}

// .st: a status pill with a dot
export function Pill({ status, label }: { status: string; label?: string }) {
  const [fg, bg] = /^(Active|Accepted|Approved|Submitted)$/.test(status) ? [C.good, C.goodSoft]
    : /^(Pending|Clarification needed|Waiting)/.test(status) ? [C.amber, C.amberSoft]
    : /^(Inactive|Settled)$/.test(status) ? [C.muted, C.greySoft] : [C.bad, C.badSoft];
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <View style={[s.pdot, { backgroundColor: fg }]} />
      <T w={700} size={11.5} color={fg}>{label ?? status}</T>
    </View>
  );
}

// a checkbox (input type=checkbox, accent colour)
export function Check({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Pressable onPress={() => onChange(!value)} disabled={disabled} accessibilityRole="checkbox" accessibilityState={{ checked: value, disabled }} accessibilityLabel={label} hitSlop={8}
      style={[s.check, value && { backgroundColor: C.accent, borderColor: C.accent }, disabled && { opacity: 0.5 }]}>
      {value ? <Icon name="check" size={16} color="#fff" stroke={3} /> : null}
    </Pressable>
  );
}

// .linkbtn: a plain green text button ("Rename", "‹ Nov-26")
export function LinkBtn({ label, onPress, size = 14 }: { label: string; onPress: () => void; size?: number }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [{ paddingVertical: 2 }, pressed && { opacity: 0.6 }]}>
      <T w={700} size={size} color={C.accent}>{label}</T>
    </Pressable>
  );
}

// .scanstat: the grey information strip in a form
export function InfoStrip({ children }: PropsWithChildren) {
  return <View style={s.strip}><T w={600} size={13.5} color={C.muted}>{children}</T></View>;
}

export const Empty = ({ children }: PropsWithChildren) => <T size={14} color={C.muted} center style={{ paddingVertical: 18 }}>{children}</T>;

const s = StyleSheet.create({
  mrow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderColor: C.line },
  mcard: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 14 },
  mgh: { paddingTop: 8, paddingBottom: 4 },
  mic: { width: 32, height: 32, borderRadius: 9, backgroundColor: C.goodSoft, alignItems: 'center', justifyContent: 'center' },
  kv: { flex: 1, flexBasis: 0, minWidth: 0, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent, marginTop: 5 },
  tl: { position: 'absolute', top: 17, bottom: -12, width: 1, backgroundColor: C.line },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9, alignSelf: 'flex-start' },
  pdot: { width: 6, height: 6, borderRadius: 3 },
  check: { width: 22, height: 22, borderRadius: 4, borderWidth: 1.5, borderColor: C.muted, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  strip: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 10, backgroundColor: C.sunk },
});
