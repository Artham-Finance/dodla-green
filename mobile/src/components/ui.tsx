// Small shared building blocks, styled with the Dodla palette.
import type { PropsWithChildren, ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import type { SupplierStatus } from '@/lib/types';
import { usePalette } from '@/lib/use-palette';

export function Screen({ children, onRefresh, refreshing = false }: PropsWithChildren<{ onRefresh?: () => void; refreshing?: boolean }>) {
  const c = usePalette();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.screen} refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}>
      {children}
    </ScrollView>
  );
}

export function Card({ children, title, style }: PropsWithChildren<{ title?: string; style?: ViewStyle }>) {
  const c = usePalette();
  return (
    <View style={[s.card, { backgroundColor: c.card, borderColor: c.line }, style]}>
      {title ? <Text style={[s.h3, { color: c.ink }]}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function H1({ children }: PropsWithChildren) {
  const c = usePalette();
  return <Text style={[s.h1, { color: c.ink }]} accessibilityRole="header">{children}</Text>;
}

export function Muted({ children, small }: PropsWithChildren<{ small?: boolean }>) {
  const c = usePalette();
  return <Text style={{ color: c.muted, fontSize: small ? 13 : 15 }}>{children}</Text>;
}

export function Btn({ label, onPress, kind = 'pri', busy, disabled, small }: { label: string; onPress: () => void; kind?: 'pri' | 'ghost' | 'bad' | 'good'; busy?: boolean; disabled?: boolean; small?: boolean }) {
  const c = usePalette();
  const bg = kind === 'pri' ? c.accent : kind === 'good' ? c.good : 'transparent';
  const fg = kind === 'pri' || kind === 'good' ? c.onAccent : kind === 'bad' ? c.bad : c.accent;
  const border = kind === 'bad' ? c.bad : kind === 'ghost' ? c.line : bg;
  return (
    <Pressable onPress={onPress} disabled={busy || disabled} accessibilityRole="button" accessibilityState={{ disabled: !!(busy || disabled), busy: !!busy }}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: bg, borderColor: border, opacity: pressed || busy || disabled ? 0.6 : 1 }]}>
      {busy ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 14 : 16 }}>{label}</Text>}
    </Pressable>
  );
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  const c = usePalette();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: c.ink, fontWeight: '600' }}>{label}{hint ? <Text style={{ color: c.muted, fontWeight: '400' }}>  {hint}</Text> : null}</Text>
      <TextInput placeholderTextColor={c.muted} {...props}
        style={[s.input, { borderColor: c.line, backgroundColor: c.card, color: c.ink }, props.multiline && { minHeight: 72, textAlignVertical: 'top' }]} />
    </View>
  );
}

export function Chips<T extends string>({ options, value, onChange, label }: { options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void; label?: string }) {
  const c = usePalette();
  return (
    <View style={{ gap: 4 }}>
      {label ? <Text style={{ color: c.ink, fontWeight: '600' }}>{label}</Text> : null}
      <View style={s.chips} accessibilityRole="radiogroup">
        {options.map(o => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={[s.chip, { borderColor: on ? c.accent : c.line, backgroundColor: on ? c.accentSoft : c.card }]}>
              <Text style={{ color: on ? c.accent : c.ink, fontWeight: on ? '700' : '500' }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function StatusBadge({ status }: { status: SupplierStatus }) {
  const c = usePalette();
  const [fg, bg] = status === 'Active' ? [c.good, c.goodSoft] : status === 'Pending' ? [c.amber, c.amberSoft] : [c.bad, c.badSoft];
  const label = status === 'Pending' ? 'Waiting for approval' : status;
  return <Text style={[s.badge, { color: fg, backgroundColor: bg }]}>{label}</Text>;
}

export function ErrorBox({ children }: PropsWithChildren) {
  const c = usePalette();
  if (!children) return null;
  return <Text style={[s.error, { color: c.bad, backgroundColor: c.badSoft }]} accessibilityRole="alert">{children}</Text>;
}

export function Note({ tone, title, children }: { tone: 'amber' | 'bad' | 'good'; title: string; children?: ReactNode }) {
  const c = usePalette();
  const [fg, bg] = tone === 'amber' ? [c.amber, c.amberSoft] : tone === 'good' ? [c.good, c.goodSoft] : [c.bad, c.badSoft];
  return (
    <View style={[s.card, { backgroundColor: bg, borderColor: bg }]}>
      <Text style={[s.h3, { color: fg }]}>{title}</Text>
      {typeof children === 'string' ? <Text style={{ color: c.ink }}>{children}</Text> : children}
    </View>
  );
}

export function KV({ k, v }: { k: string; v?: string | null }) {
  const c = usePalette();
  return (
    <View style={[s.kv, { borderColor: c.line }]}>
      <Text style={{ color: c.muted, flexShrink: 0 }}>{k}</Text>
      <Text style={{ color: c.ink, fontWeight: '600', flexShrink: 1, textAlign: 'right' }} selectable>{v || '—'}</Text>
    </View>
  );
}

// One line of a statement written as a sum: "− Items supplied   ₹1,20,000".
export function SumRow({ k, v, sign, strong, tone }: { k: string; v: number; sign?: string; strong?: boolean; tone?: string }) {
  const c = usePalette();
  const val = (v < 0 ? '−₹' : '₹') + Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: Math.abs(v) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderTopWidth: strong ? 1 : 0, borderColor: c.line }}>
      <Text style={{ color: tone ?? c.ink, fontWeight: strong ? '800' : '500', flexShrink: 1 }}>{sign ? `${sign} ` : ''}{k}</Text>
      <Text style={{ color: tone ?? c.ink, fontWeight: strong ? '800' : '600' }}>{val}</Text>
    </View>
  );
}

export function Loading() {
  const c = usePalette();
  return <View style={{ padding: 32 }}><ActivityIndicator color={c.accent} /></View>;
}

const s = StyleSheet.create({
  screen: { padding: 16, gap: 12, paddingBottom: 48, width: '100%', maxWidth: 760, alignSelf: 'center' },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  h1: { fontSize: 24, fontWeight: '700' },
  h3: { fontSize: 16, fontWeight: '700' },
  btn: { borderWidth: 1.5, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 12 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 14 },
  badge: { alignSelf: 'flex-start', fontSize: 12, fontWeight: '700', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, overflow: 'hidden' },
  error: { padding: 10, borderRadius: 8, overflow: 'hidden' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
