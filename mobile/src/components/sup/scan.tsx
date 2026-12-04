// Scan to fill (web app scanBox / runScan / ocrCheck, src/b_ui.js): a green
// box that takes a photo of the document, reads its text on the device and
// fills the form. The photo is kept as the record's attachment. The web app's
// "Try with a sample" link is left out: it makes up a demo document.
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { ScanStat, usePicker } from '@/components/sup/parts';
import { Icon, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useI18n } from '@/lib/i18n';
import { readText } from '@/lib/ocr';

export type ScanKind = 'pass' | 'fewb' | 'inv';
const SCAN: Record<ScanKind, [string, string]> = {
  pass: ['Scan bank passbook', 'First page. Bank, account and IFSC fill in.'],
  fewb: ['Attach supply bill', 'Farmer, quantity and value fill in.'],
  inv: ['Attach invoice', 'Invoice no., quantity and values fill in.'],
};
const GRAD = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.accentSoft}"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/></svg>`;

/** onRead gets the document's text and returns how many fields it filled. */
export function ScanBox({ kind, uri, onPicked, onRead }: { kind: ScanKind; uri: string | null; onPicked: (uri: string) => void; onRead: (text: string) => number }) {
  const { t } = useI18n();
  const [stat, setStat] = useState<{ tone?: 'ok' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const p = usePicker(async u => {
    onPicked(u);
    setBusy(true); setStat({ text: t('Reading the document…') });
    const text = await readText(u, pct => setStat({ text: `${t('Reading the document…')} ${pct}%` }));
    const n = text.trim() ? onRead(text) : 0;
    setStat(n ? { tone: 'ok', text: t('Filled from the document. Check every field before saving.') } : { tone: 'bad', text: t('Could not read the document clearly. Please type the details.') });
    setBusy(false);
  });
  const [title, hint] = SCAN[kind];
  return (
    <View style={{ gap: 6 }}>
      <Pressable onPress={p.open} disabled={busy} accessibilityRole="button" accessibilityLabel={t(title)} style={({ pressed }) => [s.scanbtn, (pressed || busy) && { opacity: 0.6 }]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none"><SvgXml xml={GRAD} width="100%" height="100%" /></View>
        <View style={s.spark}><Icon name="scan" size={22} color="#fff" /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w={700} size={16}>{t(title)}</T>
          <T size={13} color={C.muted}>{t(hint)}</T>
        </View>
      </Pressable>
      {uri ? <View style={{ alignItems: 'flex-end' }}><Image source={{ uri }} style={s.thumb} contentFit="cover" accessibilityLabel={t('Document')} /></View> : null}
      {stat ? <ScanStat tone={stat.tone}>{stat.text}</ScanStat> : null}
      {p.sheet}
    </View>
  );
}

// .check.ocrchk: shown once a scan filled something; must be ticked before saving
export function OcrCheck({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const { t } = useI18n();
  return (
    <Pressable onPress={() => onChange(!checked)} accessibilityRole="checkbox" accessibilityState={{ checked }} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={[s.box, checked && { backgroundColor: C.accent, borderColor: C.accent }]}>{checked ? <Icon name="check" size={14} color="#fff" stroke={3} /> : null}</View>
      <T size={14} style={{ flex: 1 }}>{t('I have checked the details read from the document against the original.')}</T>
    </Pressable>
  );
}

const s = StyleSheet.create({
  scanbtn: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: C.accent, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, overflow: 'hidden', backgroundColor: C.card },
  spark: { width: 46, height: 46, borderRadius: 13, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  thumb: { height: 54, width: 72, borderRadius: 8, borderWidth: 1, borderColor: C.line },
  box: { width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: C.muted, marginTop: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
});
