// Pieces of the master supplier screens that the shared ui.tsx does not have,
// drawn from the web prototype's CSS (class names in comments).
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState, type PropsWithChildren, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { pickPhoto } from '@/components/sup/pick';
import { Back, Chips, Icon, Label, Screen, Sheet, T } from '@/components/ui';
import { C, fontFor } from '@/constants/theme';
import type { IconName } from '@/constants/icons';
import type { FarmerRow } from '@/lib/books';
import { useI18n } from '@/lib/i18n';

// ── page head of a form or list page: ‹ Back, the title, an optional muted line ──
export function FormPage({ title, intro, children, back = () => router.back(), gap = 14 }: PropsWithChildren<{ title: string; intro?: ReactNode; back?: () => void; gap?: number }>) {
  return (
    <Screen gap={gap}>
      <Back onPress={back} />
      <T display w={700} size={24} role="header" style={{ marginTop: 2 }}>{title}</T>
      {typeof intro === 'string' ? <T size={15} color={C.muted}>{intro}</T> : intro}
      {children}
    </Screen>
  );
}

// ── .kv: label / value boxes, two to a row ──
export type KvRow = [string, ReactNode] | [string, ReactNode, 'mono'] | null | false | undefined;
export function KvGrid({ rows }: { rows: KvRow[] }) {
  const list = rows.filter(Boolean) as ([string, ReactNode] | [string, ReactNode, 'mono'])[];
  const pairs: (typeof list)[] = [];
  for (let i = 0; i < list.length; i += 2) pairs.push(list.slice(i, i + 2));
  return (
    <View style={{ gap: 10 }}>
      {pairs.map((p, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
          {p.map(([k, v, mono]) => (
            <View key={k} style={s.kvBox}>
              <T w={600} size={13} color={C.muted}>{k}</T>
              {typeof v === 'string' ? <T w={mono ? 400 : 700} mono={!!mono} size={mono ? 14 : 16} selectable>{v}</T> : v}
            </View>
          ))}
          {p.length === 1 ? <View style={{ flex: 1, flexBasis: 0 }} /> : null}
        </View>
      ))}
    </View>
  );
}

// ── .timeline: approval history ──
export function Timeline({ items }: { items: { title: string; by: string; note?: string | null; at: string }[] }) {
  return (
    <View>
      {items.map((x, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, paddingBottom: 12 }}>
          <View style={{ width: 14, alignItems: 'center' }}>
            <View style={s.dot} />
            {i < items.length - 1 ? <View style={s.tline} /> : null}
          </View>
          <View style={{ flex: 1 }}>
            <T size={14}><T w={700} size={14}>{x.title}</T> · {x.by}</T>
            {x.note ? <T size={14}>{x.note}</T> : null}
            <T size={12.5} color={C.muted}>{x.at}</T>
          </View>
        </View>
      ))}
    </View>
  );
}

// ── .scanstat: a small status line (ok green, warn amber, bad orange) ──
export function ScanStat({ tone, children }: PropsWithChildren<{ tone?: 'ok' | 'warn' | 'bad' }>) {
  const [fg, bg] = tone === 'ok' ? [C.good, C.goodSoft] : tone === 'warn' ? [C.amber, C.amberSoft] : tone === 'bad' ? [C.warn, C.warnSoft] : [C.muted, C.sunk];
  return <View style={[s.scanstat, { backgroundColor: bg }]}><T w={600} size={13.5} color={fg}>{children}</T></View>;
}

// ── Payment mode as pills (.seg), UPI chosen by default ──
export function ModeSeg({ value, onChange, modes = ['Cash', 'UPI', 'Others'] }: { value: string; onChange: (m: string) => void; modes?: readonly string[] }) {
  const { t } = useI18n();
  return <Chips label={t('Payment mode')} options={modes.map(m => ({ value: m, label: t(m) }))} value={value} onChange={onChange} />;
}

// Opens the camera or the gallery. On the website the browser's own file
// chooser does both, so it opens straight away.
function usePicker(onPicked: (uri: string) => void) {
  const [ask, setAsk] = useState(false);
  const open = async () => {
    if (Platform.OS === 'web') { const u = await pickPhoto('library'); if (u) onPicked(u); return; }
    setAsk(true);
  };
  const choose = async (src: 'camera' | 'library') => { setAsk(false); const u = await pickPhoto(src); if (u) onPicked(u); };
  const sheet = (
    <Sheet visible={ask} onClose={() => setAsk(false)}>
      <PickRow icon="camera" label="Take a photo" onPress={() => choose('camera')} />
      <PickRow icon="doc" label="Choose from gallery" onPress={() => choose('library')} />
    </Sheet>
  );
  return { open, sheet };
}
function PickRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.pickRow, pressed && { backgroundColor: C.sunk }]}>
      <View style={s.cam}><Icon name={icon} size={22} color={C.accent} /></View>
      <T w={600} size={16}>{label}</T>
    </Pressable>
  );
}

// ── .photo: dashed box with a camera tile; the picture shows once chosen ──
export function PhotoField({ title, sub, uri, onPicked, done, busy }: { title: string; sub?: string; uri?: string | null; onPicked: (uri: string) => void; done?: boolean; busy?: boolean }) {
  const { t } = useI18n();
  const p = usePicker(onPicked);
  const has = !!uri || !!done;
  return (
    <>
      <Pressable onPress={p.open} disabled={busy} accessibilityRole="button" accessibilityLabel={title}
        style={({ pressed }) => [s.photo, has && { borderStyle: 'solid', borderColor: C.good }, pressed && { opacity: 0.75 }]}>
        <View style={s.cam}>
          {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name={has ? 'check' : 'camera'} size={24} color={C.accent} />}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w={700} size={16}>{uri ? t('Photo attached') : title}</T>
          {sub ? <T size={13} color={C.muted}>{uri ? title : sub}</T> : null}
        </View>
      </Pressable>
      {p.sheet}
    </>
  );
}

// ── .scan .scanbtn: "Attach supply bill" / "Attach invoice" (green edged box
//    with the scan tile). The app keeps the picture with the record; it does
//    not read the document. ──
const GRAD = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.accentSoft}"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/></svg>`;
export function AttachBox({ title, sub, uri, onPicked }: { title: string; sub: string; uri: string | null; onPicked: (uri: string) => void }) {
  const { t } = useI18n();
  const p = usePicker(onPicked);
  return (
    <>
      <Pressable onPress={p.open} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [s.scanbtn, pressed && { opacity: 0.8 }]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none"><SvgXml xml={GRAD} width="100%" height="100%" /></View>
        <View style={s.spark}>
          {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name="scan" size={22} color="#fff" />}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w={700} size={16}>{title}</T>
          <T size={13} color={C.muted}>{uri ? t('Photo attached') : sub}</T>
        </View>
      </Pressable>
      {p.sheet}
    </>
  );
}

// ── details.fold: "Bank details optional ›", opens in place ──
export function Fold({ title, optional, children }: PropsWithChildren<{ title: string; optional?: string }>) {
  const [open, setOpen] = useState(false);
  return (
    <View style={s.fold}>
      <Pressable onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={s.foldHead}>
        <T w={700} size={16} style={{ flex: 1 }}>{title}{optional ? <T w={500} size={14} color={C.muted}> {optional}</T> : null}</T>
        <View style={open ? { transform: [{ rotate: '90deg' }] } : undefined}><Icon name="chevr" size={18} color={C.muted} /></View>
      </Pressable>
      {open ? <View style={{ gap: 12, paddingBottom: 14 }}>{children}</View> : null}
    </View>
  );
}

// ── .chipbtn: small round buttons in sheets (Document, Details) ──
export function ChipBtn({ icon, label, onPress, on }: { icon: IconName; label: string; onPress: () => void; on?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.chipbtn, on && { backgroundColor: C.goodSoft, borderColor: C.good }, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={16} color={C.accent} />
      <T w={600} size={15} color={C.accent}>{label}</T>
    </Pressable>
  );
}

// ── .btn with an icon (KYC documents, "Edit advance") ──
export function IconBtn({ icon, label, onPress, block, tone }: { icon?: IconName; label: string; onPress: () => void; block?: boolean; tone?: 'bad' }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.ibtn, block && { alignSelf: 'stretch', paddingVertical: 13 }, pressed && { opacity: 0.7 }]}>
      {icon ? <Icon name={icon} size={17} color={tone === 'bad' ? C.bad : C.ink} /> : null}
      <T w={600} size={16} color={tone === 'bad' ? C.bad : C.ink}>{label}</T>
    </Pressable>
  );
}

// ── the farmer picker (.fpick): looks like a select; opens a searchable list ──
export function FarmerSelect({ farmers, value, onChange, label }: { farmers: FarmerRow[]; value: number | null; onChange: (id: number) => void; label?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const opts = farmers.filter(f => f.active || f.id === value);
  const cur = opts.find(f => f.id === value);
  const k = q.trim().toLowerCase(), list = opts.filter(f => !k || `${f.name} ${f.village} ${f.code} ${f.mobile}`.toLowerCase().includes(k));
  return (
    <View style={{ gap: 6 }}>
      <Label>{label ?? t('Farmer')}</Label>
      <Pressable onPress={() => { setQ(''); setOpen(true); }} accessibilityRole="button" accessibilityLabel={label ?? t('Farmer')}
        style={({ pressed }) => [s.select, pressed && { backgroundColor: C.sunk }]}>
        <T size={16} color={C.ink} lines={1} style={{ flex: 1 }}>{cur ? `${cur.name} · ${cur.village}` : t('Choose a farmer')}</T>
        <Icon name="caret" size={18} color={C.ink} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('Choose a farmer')}>
        <TextInput value={q} onChangeText={setQ} placeholder={t('Search name, village, code or mobile')} placeholderTextColor={C.muted}
          accessibilityLabel={t('Search farmers')} autoCorrect={false} style={[s.search, { fontFamily: fontFor(400) }]} />
        <View style={{ gap: 2 }}>
          {list.map(f => (
            <Pressable key={f.id} onPress={() => { onChange(f.id); setOpen(false); }} accessibilityRole="radio" accessibilityState={{ selected: f.id === value }}
              style={({ pressed }) => [s.opt, (f.id === value || pressed) && { backgroundColor: C.accentSoft }]}>
              <T w={700} size={15.5}>{f.name}</T>
              <T size={12.5} color={C.muted}>{f.code} · {f.village}</T>
            </Pressable>
          ))}
          {list.length === 0 ? <T color={C.muted} center style={{ paddingVertical: 18 }}>{t('No farmer matches.')}</T> : null}
        </View>
      </Sheet>
    </View>
  );
}

// a section heading inside a form that is not a field label ("Materials")
export const Lbl = ({ children }: PropsWithChildren) => <T size={16}>{children}</T>;

const s = StyleSheet.create({
  kvBox: { flex: 1, flexBasis: 0, minWidth: 0, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 1 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent, marginTop: 6 },
  tline: { position: 'absolute', top: 17, bottom: -12, width: 1, backgroundColor: C.line },
  scanstat: { borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12 },
  photo: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, backgroundColor: C.card, borderRadius: 14, padding: 12 },
  cam: { width: 52, height: 52, borderRadius: 12, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 8, borderRadius: 12 },
  scanbtn: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: C.accent, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, overflow: 'hidden', backgroundColor: C.card },
  spark: { width: 46, height: 46, borderRadius: 13, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fold: { backgroundColor: C.sunk, borderRadius: 14, paddingHorizontal: 14 },
  foldHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14 },
  chipbtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 14 },
  ibtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16 },
  select: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 12, minHeight: 46 },
  search: { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, fontSize: 16, color: C.ink },
  opt: { paddingVertical: 9, paddingHorizontal: 10, borderRadius: 9 },
});
