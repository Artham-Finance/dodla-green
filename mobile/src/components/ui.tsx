// Shared building blocks, drawn to match the web prototype's phone layout
// (dodla-farm-connect.html; class names in comments). Sizes and colours come
// from its CSS. Screens should be made of these, not ad-hoc styles.
import { Children, useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, fontFor, MONO, type Weight } from '@/constants/theme';
import { ICONS, type IconName } from '@/constants/icons';
import { useI18n } from '@/lib/i18n';
import type { SupplierStatus } from '@/lib/types';

// ── text ────────────────────────────────────────────────────────────────────
type TProps = PropsWithChildren<{ w?: Weight; size?: number; color?: string; display?: boolean; mono?: boolean; style?: StyleProp<TextStyle>; lines?: number; center?: boolean; right?: boolean; selectable?: boolean; role?: 'header' | 'alert' }>;
export function T({ children, w = 400, size = 15, color = C.ink, display, mono, style, lines, center, right, selectable, role }: TProps) {
  const { lang } = useI18n();
  const fontFamily = mono ? MONO : fontFor(w, { display, tamil: lang === 'ta' });
  return (
    <Text numberOfLines={lines} selectable={selectable} accessibilityRole={role}
      style={[{ fontFamily, fontSize: size, color, lineHeight: Math.round(size * (display ? 1.2 : 1.42)), letterSpacing: display ? -0.02 * size : 0 }, center && { textAlign: 'center' }, right && { textAlign: 'right' }, style]}>
      {children}
    </Text>
  );
}

// ── icons (prototype line icons) ───────────────────────────────────────────
export function Icon({ name, size = 20, color = C.ink, stroke = 2 }: { name: IconName; size?: number; color?: string; stroke?: number }) {
  const xml = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} />;
}
export const Chev = ({ color = C.muted, size = 18 }: { color?: string; size?: number }) => <Icon name="chevr" size={size} color={color} />;
// the small "›" after tappable figures and links (client, 1 Dec)
export const Gt = () => <T w={700} color={C.muted} style={{ marginLeft: 8 }}>›</T>;

// ── page ────────────────────────────────────────────────────────────────────
// .fscreen: 16px sides, 16px between blocks, room at the bottom for the + button
export function Screen({ children, onRefresh, refreshing = false, gap = 16 }: PropsWithChildren<{ onRefresh?: () => void; refreshing?: boolean; gap?: number }>) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[s.screen, { gap }]} refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} /> : undefined}>
      {children}
    </ScrollView>
  );
}

// .back: "‹ Back" in green, top left
export function Back({ label, onPress }: { label?: string; onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={10} style={({ pressed }) => [s.back, pressed && { opacity: 0.6 }]}>
      <Icon name="back" size={20} color={C.accent} />
      <T w={700} size={15} color={C.accent}>{label ?? t('Back')}</T>
    </Pressable>
  );
}

// .fhead: page title (Sora) with a muted line under it, optional link on the right
export function PageHead({ title, sub, right, big }: { title: string; sub?: string | null; right?: ReactNode; big?: boolean }) {
  return (
    <View style={s.fhead}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T display w={big ? 800 : 700} size={big ? 26 : 24} role="header">{title}</T>
        {sub ? <T size={14} color={C.muted} style={{ marginTop: 2 }}>{sub}</T> : null}
      </View>
      {right}
    </View>
  );
}

// .apprlink: "Approvals (3) ›", "KYC ›"
export function LinkArrow({ label, count, onPress }: { label: string; count?: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={8} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, marginTop: 6 }, pressed && { opacity: 0.6 }]}>
      <T w={700} size={15} color={C.accent}>{label}</T>
      {count ? <View style={s.countPill}><T w={700} size={12} color="#fff">{String(count)}</T></View> : null}
      <Gt />
    </Pressable>
  );
}

// .linkbtn: "Add an adjustment ›", "Try with a sample ›"
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={8} style={({ pressed }) => [{ alignSelf: 'flex-start', paddingVertical: 2 }, pressed && { opacity: 0.6 }]}>
      <T w={700} size={14.5} color={C.accent}>{label} ›</T>
    </Pressable>
  );
}

// ── cards ───────────────────────────────────────────────────────────────────
// .fcard: white, 18 radius; an optional small capital heading (STATEMENT),
// which can itself be a link (.cardlink: "YOUR FARMERS ›")
export function Card({ children, title, onTitle, style, plainTitle }: PropsWithChildren<{ title?: string; onTitle?: () => void; style?: StyleProp<ViewStyle>; plainTitle?: boolean }>) {
  const head = title ? (plainTitle
    ? <T w={700} size={14} color={C.muted}>{title}</T>
    : <T w={700} size={12.5} color={C.muted} style={{ letterSpacing: 1.2, textTransform: 'uppercase' }}>{title}</T>) : null;
  return (
    <View style={[s.card, style]}>
      {head ? (onTitle
        ? <Pressable onPress={onTitle} accessibilityRole="link" style={s.cardlink}>{head}<Chev /></Pressable>
        : head) : null}
      {children}
    </View>
  );
}

// .mcard: a list or table card (tighter padding)
export function ListCard({ children, title, style }: PropsWithChildren<{ title?: string; style?: StyleProp<ViewStyle> }>) {
  return (
    <View style={[s.mcard, style]}>
      {title ? <T display w={800} size={17} style={{ marginTop: 10, marginBottom: 8 }}>{title}</T> : null}
      {children}
    </View>
  );
}

// .mtiles / .mtile: two (or three) small figure tiles
export function Tiles({ children, three }: PropsWithChildren<{ three?: boolean }>) {
  return <View style={s.tiles}>{Children.map(children, ch => ch ? <View style={{ flex: 1, minWidth: three ? 0 : undefined }}>{ch}</View> : null)}</View>;
}
export function Tile({ label, value, sub, hl, neg, onPress }: { label: string; value: string; sub?: string; hl?: boolean; neg?: boolean; onPress?: () => void }) {
  const body = (
    <>
      <T size={13} color={C.muted}>{label}</T>
      <T w={700} size={19} color={hl && neg ? C.bad : C.ink}>{value}</T>
      {sub ? <T size={12} color={C.muted}>{sub}</T> : null}
    </>
  );
  const st = [s.tile, hl && { borderColor: C.good, backgroundColor: C.goodSoft }];
  return onPress
    ? <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [...st, pressed && { opacity: 0.7 }]}>{body}</Pressable>
    : <View style={st}>{body}</View>;
}

// .bal: the green "Dodla funds still with you" card with its split figures
export function Hero({ label, value, split }: { label: string; value: string; split: { k: string; v: string }[] }) {
  return (
    <View style={s.hero}>
      <View style={s.heroArt} pointerEvents="none"><Leaf /></View>
      <T w={600} size={14} color={C.onAccent} style={{ opacity: 0.9 }}>{label}</T>
      <T display w={800} size={38} color={C.onAccent} style={{ marginTop: 4, letterSpacing: -1.1 }}>{value}</T>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {split.map(x => (
          <View key={x.k} style={s.heroSplit}>
            <T size={split.length > 2 ? 12 : 12} color={C.onAccent} style={{ opacity: 0.88 }}>{x.k}</T>
            <T w={700} size={split.length > 2 ? 14.5 : 16} color={C.onAccent}>{x.v}</T>
          </View>
        ))}
      </View>
    </View>
  );
}
function Leaf() {
  // the faint turmeric-leaf drawing in the corner of .bal (.balart)
  const xml = `<svg viewBox="0 0 118 140" width="118" height="140" fill="#fff"><path d="M60 138c-8-30-10-62 6-104 8 30 10 64-6 104z" opacity=".9"/><path d="M58 138C40 110 30 84 34 52c16 22 26 50 24 86z" opacity=".75"/><path d="M62 138c14-24 30-44 52-56-6 26-24 46-52 56z" opacity=".75"/><ellipse cx="62" cy="138" rx="56" ry="12" opacity=".6"/></svg>`;
  return <SvgXml xml={xml} width={118} height={140} />;
}

// ── statements written as a sum (.opst): op · label · amount · › ───────────
export function Stmt({ children }: PropsWithChildren) {
  return <View>{children}</View>;
}
export function StmtRow({ op = '', label, value, onPress, eq, amber, first }: { op?: '' | '+' | '−' | '='; label: string; value: string; onPress?: () => void; eq?: boolean; amber?: boolean; first?: boolean }) {
  const color = amber ? C.amber : C.ink;
  const body = (
    <>
      <T w={700} size={15} color={C.muted} style={{ width: 18 }}>{op}</T>
      <T w={eq ? 800 : 400} size={eq ? 16 : 15} color={color} style={{ flex: 1, minWidth: 0 }}>{label}</T>
      <T w={eq ? 800 : 700} size={eq ? 16 : 15} color={color}>{value}</T>
      <View style={{ width: 22, alignItems: 'flex-end' }}>{onPress ? <T w={700} color={C.muted}>›</T> : null}</View>
    </>
  );
  const st = [s.opRow, eq ? s.opEq : null, first ? { borderTopWidth: 0 } : null];
  return onPress
    ? <Pressable onPress={onPress} accessibilityRole="link" style={({ pressed }) => [...st, pressed && { backgroundColor: C.sunk }]}>{body}</Pressable>
    : <View style={st}>{body}</View>;
}

// One line of a statement: "− Items supplied   ₹1,20,000" (older screens).
export function SumRow({ k, v, sign, strong, tone, onPress }: { k: string; v: number; sign?: string; strong?: boolean; tone?: string; onPress?: () => void }) {
  const val = (v < 0 ? '−₹' : '₹') + Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: Math.abs(v) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return <StmtRow op={(strong ? '=' : sign === '−' || sign === '-' ? '−' : sign === '+' ? '+' : '') as '' | '+' | '−' | '='} label={k} value={val} eq={strong} amber={tone === C.amber} onPress={onPress} />;
}

// ── tables (table.ltab: shaded header and total, › on tappable rows) ───────
export interface Col { label: string; right?: boolean; flex?: number }
export interface TRow { key: string; cells: (string | ReactNode)[]; sub?: (string | null)[]; onPress?: () => void; onInfo?: () => void; tone?: string }
export function Table({ cols, rows, total, empty }: { cols: Col[]; rows: TRow[]; total?: (string | ReactNode)[]; empty?: string }) {
  // table.ltab: a tappable row shows › right after its last figure (tr.click
  // td:last-child::after), so no column is kept for it; ⓘ has its own column.
  // The last row has no line under it unless a total follows.
  const info = rows.some(r => r.onInfo), tail = info ? 40 : 0, last = cols.length - 1;
  const cell = (v: string | ReactNode, i: number, bold: boolean, tone?: string, sub?: string | null, chev?: boolean) => {
    const text = typeof v === 'string' || typeof v === 'number' ? <T w={bold ? 700 : 400} size={14.5} color={tone ?? C.ink} right={cols[i]?.right}>{v}</T> : v;
    return (
      <View key={i} style={{ flex: cols[i]?.flex ?? 1, alignItems: cols[i]?.right ? 'flex-end' : 'flex-start', minWidth: 0 }}>
        {chev && i === last ? <View style={{ flexDirection: 'row', alignItems: 'center' }}>{text}<T w={700} color={C.muted} style={{ marginLeft: 8 }}>›</T></View> : text}
        {sub ? <T size={12.5} color={C.muted}>{sub}</T> : null}
      </View>
    );
  };
  return (
    <View>
      <View style={[s.tr, s.th]}>
        {cols.map((c, i) => cell(c.label, i, true))}
        {tail ? <View style={{ width: tail }} /> : null}
      </View>
      {rows.length === 0 && empty ? <T color={C.muted} style={{ paddingVertical: 16, paddingHorizontal: 8 }}>{empty}</T> : null}
      {rows.map((r, n) => {
        const body = (
          <>
            {r.cells.map((v, i) => cell(v, i, false, r.tone, r.sub?.[i], !!r.onPress))}
            {r.onInfo ? <Pressable onPress={r.onInfo} accessibilityRole="button" accessibilityLabel="Details" hitSlop={6} style={s.infoBtn}><Icon name="info" size={20} color={C.accent} /></Pressable>
              : info ? <View style={{ width: tail }} /> : null}
          </>
        );
        const st = [s.tr, s.td, n === rows.length - 1 && !total ? { borderBottomWidth: 0 } : null];
        return r.onPress
          ? <Pressable key={r.key} onPress={r.onPress} accessibilityRole="button" style={({ pressed }) => [...st, pressed && { backgroundColor: C.sunk }]}>{body}</Pressable>
          : <View key={r.key} style={st}>{body}</View>;
      })}
      {total ? (
        <View style={[s.tr, s.th]}>
          {total.map((v, i) => cell(v, i, true))}
          {tail ? <View style={{ width: tail }} /> : null}
        </View>
      ) : null}
    </View>
  );
}

// ── list rows (.mrow): title + sub on the left, figure on the right, › ──────
export function Row({ title, sub, right, onPress, first, icon, chevron = true, titleWeight = 400 }: { title: string | ReactNode; sub?: string | null; right?: string | ReactNode; onPress?: () => void; first?: boolean; icon?: ReactNode; chevron?: boolean; titleWeight?: Weight }) {
  const body = (
    <>
      {icon}
      <View style={{ flex: 1, minWidth: 0 }}>
        {typeof title === 'string' ? <T w={titleWeight} size={15}>{title}</T> : title}
        {sub ? <T size={12.5} color={C.muted}>{sub}</T> : null}
      </View>
      {typeof right === 'string' ? <T w={700} size={15}>{right}</T> : right}
      {onPress && chevron ? <Chev /> : null}
    </>
  );
  const st = [s.mrow, first && { borderTopWidth: 0 }];
  return onPress
    ? <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [...st, pressed && { backgroundColor: C.sunk }]}>{body}</Pressable>
    : <View style={st}>{body}</View>;
}
// a menu row with a soft-green icon tile (Reports list, + sheet)
export function IconTile({ name, grey }: { name: IconName; grey?: boolean }) {
  return <View style={[s.icTile, grey && { backgroundColor: C.greySoft }]}><Icon name={name} size={20} color={grey ? C.ink : C.accent} /></View>;
}

// ── segmented bar (.segbar): Farmer | Own account ──────────────────────────
export function Seg<V extends string>({ options, value, onChange }: { options: readonly { value: V; label: string }[]; value: V; onChange: (v: V) => void }) {
  return (
    <View style={s.segbar} accessibilityRole="tablist">
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[s.segBtn, on && s.segOn]}>
            <T w={on ? 600 : 600} size={15} color={on ? C.ink : C.muted} center lines={1}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

// ── form parts ─────────────────────────────────────────────────────────────
// .f > label: 13px bold label, "optional" in muted
export function Label({ children, optional, muted }: PropsWithChildren<{ optional?: string; muted?: boolean }>) {
  return <T w={700} size={13.5} color={muted ? C.muted : C.ink}>{children}{optional ? <T w={500} size={13.5} color={C.muted}> {optional}</T> : null}</T>;
}

// .inp: 12 radius, white, 1px line
export function Field({ label, hint, optional, prefix, style, ...props }: TextInputProps & { label?: string; hint?: string; optional?: string; prefix?: string }) {
  const { lang } = useI18n();
  return (
    <View style={{ gap: 6 }}>
      {label ? <Label optional={optional ?? hint}>{label}</Label> : null}
      <View>
        {prefix ? <T w={700} size={16} color={C.muted} style={s.prefix}>{prefix}</T> : null}
        <TextInput placeholderTextColor={C.muted} {...props}
          style={[s.input, { fontFamily: fontFor(prefix ? 700 : 400, { tamil: lang === 'ta' }) }, prefix ? { paddingLeft: 32 } : null, props.multiline && { minHeight: 70, textAlignVertical: 'top' }, style]} />
      </View>
    </View>
  );
}

// .inp.filled: a field filled from a scanned document (green edge and tint)
export const FILLED = { borderColor: C.good, borderWidth: 2, backgroundColor: C.goodSoft } as const;

// A select (native <select> in the prototype): looks like .inp with a ⌄,
// opens a sheet of options.
export function Select<V extends string>({ label, value, options, onChange, placeholder, optional, compact, filled }: { label?: string; value: V | ''; options: readonly { value: V; label: string; sub?: string }[]; onChange: (v: V) => void; placeholder?: string; optional?: string; compact?: boolean; filled?: boolean }) {
  const [open, setOpen] = useState(false);
  const cur = options.find(o => o.value === value);
  return (
    <View style={{ gap: 6 }}>
      {label ? <Label optional={optional}>{label}</Label> : null}
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={label ?? placeholder}
        style={({ pressed }) => [s.input, s.select, compact && { paddingVertical: 5, minHeight: 36 }, filled && FILLED, pressed && { backgroundColor: C.sunk }]}>
        <T size={16} color={cur ? C.ink : C.muted} lines={1} style={{ flex: 1 }}>{cur?.label ?? placeholder ?? ''}</T>
        <Icon name="caret" size={18} color={C.ink} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={label ?? placeholder}>
        <View style={{ gap: 2 }}>
          {options.map(o => (
            <Pressable key={o.value} onPress={() => { onChange(o.value); setOpen(false); }} accessibilityRole="radio" accessibilityState={{ selected: o.value === value }}
              style={({ pressed }) => [s.opt, (o.value === value || pressed) && { backgroundColor: C.accentSoft }]}>
              <T size={15.5} w={o.value === value ? 700 : 400}>{o.label}</T>
              {o.sub ? <T size={12} color={C.muted}>{o.sub}</T> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>
    </View>
  );
}

// .seg: payment modes as pills, the chosen one dark
export function Chips<V extends string>({ options, value, onChange, label }: { options: readonly { value: V; label: string }[]; value: V; onChange: (v: V) => void; label?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <Label>{label}</Label> : null}
      <View style={s.chips} accessibilityRole="radiogroup">
        {options.map(o => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={[s.chip, on && { backgroundColor: C.ink, borderColor: C.ink }]}>
              <T w={600} size={15} color={on ? C.bg : C.ink}>{o.label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// .btn: pri (green), plain (white with a line), good, bad; block = full width
export function Btn({ label, onPress, kind = 'pri', busy, disabled, small, block = !small, icon }: { label: string; onPress: () => void; kind?: 'pri' | 'ghost' | 'plain' | 'bad' | 'good'; busy?: boolean; disabled?: boolean; small?: boolean; block?: boolean; icon?: IconName }) {
  const bg = kind === 'pri' ? C.accent : kind === 'good' ? C.good : C.card;
  const fg = kind === 'pri' || kind === 'good' ? C.onAccent : kind === 'bad' ? C.bad : C.ink;
  const border = kind === 'pri' ? C.accent : kind === 'good' ? C.good : C.line;
  return (
    <Pressable onPress={onPress} disabled={busy || disabled} accessibilityRole="button" accessibilityState={{ disabled: !!(busy || disabled), busy: !!busy }}
      style={({ pressed }) => [s.btn, block ? s.btnBlock : s.btnInline, { backgroundColor: bg, borderColor: border, opacity: busy || disabled ? 0.45 : pressed ? 0.8 : 1 }]}>
      {busy ? <ActivityIndicator color={fg} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {icon ? <Icon name={icon} size={18} color={fg} /> : null}
          <T w={600} size={block ? 16 : 15.5} color={fg}>{label}</T>
        </View>
      )}
    </Pressable>
  );
}
export function BtnRow({ children }: PropsWithChildren) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

// .photo: dashed box with a camera tile; solid green once a photo is in
export function PhotoBox({ title, sub, done, onPress, busy }: { title: string; sub?: string; done?: boolean; onPress: () => void; busy?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={title}
      style={({ pressed }) => [s.photo, done && { borderStyle: 'solid', borderColor: C.good }, pressed && { opacity: 0.7 }]}>
      <View style={s.cam}>{busy ? <ActivityIndicator color={C.accent} /> : <Icon name={done ? 'check' : 'camera'} size={24} color={C.accent} />}</View>
      <View style={{ flex: 1 }}>
        <T w={700} size={15.5}>{title}</T>
        {sub ? <T size={13} color={C.muted}>{sub}</T> : null}
      </View>
    </Pressable>
  );
}

// ── notes, badges, key-values ──────────────────────────────────────────────
export function StatusBadge({ status }: { status: SupplierStatus | string }) {
  const { t } = useI18n();
  const [fg, bg] = status === 'Active' || status === 'Accepted' || status === 'Approved' ? [C.good, C.goodSoft]
    : status === 'Pending' || status === 'Submitted' || status === 'Clarification needed' ? [C.amber, C.amberSoft] : [C.bad, C.badSoft];
  const label = status === 'Pending' ? t('Waiting for approval') : status === 'Submitted' ? t('Waiting') : t(status);
  return <View style={[s.badge, { backgroundColor: bg }]}><T w={700} size={12} color={fg}>{label}</T></View>;
}

export function ErrorBox({ children }: PropsWithChildren) {
  if (!children) return null;
  return <View style={s.error} accessibilityRole="alert"><T size={14} color={C.bad}>{children}</T></View>;
}

// .note: amber box (or red / green)
export function Note({ tone = 'amber', title, children }: { tone?: 'amber' | 'bad' | 'good'; title?: string; children?: ReactNode }) {
  const [fg, bg] = tone === 'amber' ? [C.amber, C.amberSoft] : tone === 'good' ? [C.good, C.goodSoft] : [C.bad, C.badSoft];
  return (
    <View style={[s.note, { backgroundColor: bg }]}>
      {title ? <T w={700} size={14} color={fg}>{title}</T> : null}
      {typeof children === 'string' ? <T size={13.5}>{children}</T> : children}
    </View>
  );
}

// .shdt .kv: label left, value right, a line between
export function KV({ k, v, first }: { k: string; v?: string | null; first?: boolean }) {
  return (
    <View style={[s.kv, first && { borderTopWidth: 0 }]}>
      <T size={14} color={C.muted} style={{ flexShrink: 0 }}>{k}</T>
      <T w={700} size={14} style={{ flexShrink: 1 }} right selectable>{v || '—'}</T>
    </View>
  );
}

export function Muted({ children, small }: PropsWithChildren<{ small?: boolean }>) {
  return <T size={small ? 13 : 14} color={C.muted}>{children}</T>;
}
export function H1({ children }: PropsWithChildren) {
  return <T display w={700} size={24} role="header">{children}</T>;
}

export function Loading() {
  return <View style={{ padding: 32 }}><ActivityIndicator color={C.accent} /></View>;
}

// ── bottom sheet (.dw .panel on the phone: rises from the bottom) ──────────
export function Sheet({ visible, onClose, title, sub, children, footer }: PropsWithChildren<{ visible: boolean; onClose: () => void; title?: string; sub?: string | null; footer?: ReactNode }>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.sheetWrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[s.sheet, { paddingBottom: 18 + insets.bottom }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <View style={{ flex: 1 }}>{title ? <T display w={700} size={sub ? 21 : 19}>{title}</T> : null}{sub ? <T size={13.5} color={C.muted} style={{ marginTop: 3 }}>{sub}</T> : null}</View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} style={s.sheetX}><Icon name="x" size={20} color={C.muted} /></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>{children}</ScrollView>
          {footer ? <View style={{ gap: 8, marginTop: 12 }}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 120, width: '100%', maxWidth: 520, alignSelf: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  fhead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  countPill: { backgroundColor: C.bad, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1, minWidth: 22, alignItems: 'center' },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, gap: 8 },
  cardlink: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mcard: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 14 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 12, gap: 4 },
  hero: { backgroundColor: C.accent, borderRadius: 22, padding: 18, overflow: 'hidden' },
  heroArt: { position: 'absolute', right: -4, bottom: -16, opacity: 0.16 },
  heroSplit: { flex: 1, minWidth: 0, backgroundColor: 'rgba(255,255,255,0.13)', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 11 },
  opRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingVertical: 8, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.line },
  opEq: { borderTopWidth: 2, borderStyle: 'solid', borderColor: C.ink, marginTop: 2, paddingTop: 10 },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8 },
  th: { backgroundColor: C.sunk, paddingVertical: 10 },
  td: { paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line },
  infoBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 8, marginLeft: 8 },
  mrow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderColor: C.line },
  icTile: { width: 40, height: 40, borderRadius: 11, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' },
  segbar: { flexDirection: 'row', backgroundColor: C.sunk, borderRadius: 14, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 11 },
  segOn: { backgroundColor: C.card, shadowColor: '#14201A', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  input: { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 12, fontSize: 16, color: C.ink, minHeight: 46 },
  select: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  prefix: { position: 'absolute', left: 13, top: 12, zIndex: 1 },
  opt: { paddingVertical: 11, paddingHorizontal: 10, borderRadius: 9 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  btn: { borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnBlock: { alignSelf: 'stretch', paddingVertical: 13, paddingHorizontal: 14 },
  btnInline: { alignSelf: 'flex-start', paddingVertical: 10, paddingHorizontal: 14 },
  photo: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, backgroundColor: C.card, borderRadius: 14, padding: 12 },
  cam: { width: 52, height: 52, borderRadius: 12, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' },
  badge: { alignSelf: 'flex-start', paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999 },
  error: { padding: 10, borderRadius: 12, backgroundColor: C.badSoft },
  note: { borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 2 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderColor: C.line },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: C.backdrop },
  sheet: { width: '100%', maxWidth: 480, maxHeight: '94%', backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 18, paddingHorizontal: 16 },
  sheetX: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.sunk },
});
