// Material lines for Buy from farmer and invoices (prototype .mlines/.mline):
// each line on a sunk panel with the material and a × to remove it, then
// Quantity · Unit · Rate per unit · Value ₹. The value follows quantity × rate
// until the user types their own value. "Add another material" and a total
// row follow the lines.
import { useEffect } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Lbl } from '@/components/sup/parts';
import { Btn, FILLED, Icon, Select, T } from '@/components/ui';
import { C, fontFor } from '@/constants/theme';
import { inr, num, qty } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters } from '@/lib/types';

export interface LineDraft { materialId: string; qty: string; unit: 'kg' | 'quintal' | 'MT'; rate: string; value: string; manual: boolean }
export const blankLine = (materialId = ''): LineDraft => ({ materialId, qty: '', unit: 'kg', rate: '', value: '', manual: false });
const toKg = (q: number, u: LineDraft['unit']) => (u === 'MT' ? q * 1000 : u === 'quintal' ? q * 100 : q);
export const lineTotals = (ls: LineDraft[]) => ({ kg: ls.reduce((a, l) => a + toKg(num(l.qty), l.unit), 0), value: ls.reduce((a, l) => a + num(l.value), 0) });
export const linesBody = (ls: LineDraft[]) => ls.filter(l => num(l.qty) || num(l.value)).map(l => ({ materialId: l.materialId, qty: num(l.qty), unit: l.unit, rate: num(l.rate), value: num(l.value) }));

// `filled`: fields of the first line filled from a scanned document (highlighted)
export type LineField = 'materialId' | 'qty' | 'unit' | 'rate' | 'value';
export function LinesEditor({ lines, onChange, materials, filled }: { lines: LineDraft[]; onChange: (l: LineDraft[]) => void; materials: Masters['materials']; filled?: ReadonlySet<LineField> }) {
  const { t, lang } = useI18n();
  const mats = materials.filter(m => m.active || lines.some(l => l.materialId === m.id));
  const first = mats.find(m => m.active)?.id ?? '';
  // a line always has a material: the first one in use until the user picks
  const missing = lines.some(l => !mats.some(m => m.id === l.materialId));
  useEffect(() => {
    if (missing && first) onChange(lines.map(l => (mats.some(m => m.id === l.materialId) ? l : { ...l, materialId: first })));
  }, [missing, first]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (i: number, patch: Partial<LineDraft>) => onChange(lines.map((l, j) => {
    if (j !== i) return l;
    const n = { ...l, ...patch };
    if ('value' in patch) n.manual = !!patch.value;
    if (!n.manual && ('qty' in patch || 'rate' in patch)) { const q = num(n.qty), r = num(n.rate); n.value = q && r ? String(Math.round(q * r * 100) / 100) : ''; }
    return n;
  }));
  const remove = (i: number) => onChange(lines.length > 1 ? lines.filter((_, j) => j !== i) : [blankLine(lines[0].materialId || first)]);
  const tot = lineTotals(lines);
  const font = { fontFamily: fontFor(700, { tamil: lang === 'ta' }) };
  const hl = (i: number, k: LineField) => i === 0 && !!filled?.has(k);
  const box = (i: number, k: 'qty' | 'rate' | 'value', label: string) => (
    <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
      <T w={600} size={13.5} color={C.muted}>{label}</T>
      <TextInput value={lines[i][k]} onChangeText={v => set(i, { [k]: v })} keyboardType="decimal-pad" accessibilityLabel={label} style={[s.inp, font, hl(i, k) && FILLED]} />
    </View>
  );
  return (
    <View style={{ gap: 10 }}>
      <Lbl>{t('Materials')}</Lbl>
      {lines.map((l, i) => (
        <View key={i} style={s.mline}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ flex: 1 }}>
              <Select filled={hl(i, 'materialId')} value={l.materialId || first} onChange={v => set(i, { materialId: v })} placeholder={t('Raw material')} options={mats.map(m => ({ value: m.id, label: t(m.en) }))} />
            </View>
            <Pressable onPress={() => remove(i)} accessibilityRole="button" accessibilityLabel={t('Remove')} hitSlop={4} style={s.del}><Icon name="x" size={20} color={C.muted} /></Pressable>
          </View>
          <View style={s.grid}>
            {box(i, 'qty', t('Quantity'))}
            <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
              <T w={600} size={13.5} color={C.muted}>{t('Unit')}</T>
              <Select filled={hl(i, 'unit')} value={l.unit} onChange={u => set(i, { unit: u })} placeholder={t('Unit')} options={(['kg', 'quintal', 'MT'] as const).map(u => ({ value: u, label: t(u) }))} />
            </View>
          </View>
          <View style={s.grid}>
            {box(i, 'rate', t('Rate per unit'))}
            {box(i, 'value', t('Value ₹'))}
          </View>
        </View>
      ))}
      <Btn kind="plain" icon="plus" label={t('Add another material')} onPress={() => onChange([...lines, blankLine(lines[0]?.materialId || first)])} />
      {lines.length > 1 || tot.value ? (
        <View style={s.tot}>
          <T size={15}>{t('Total')}</T>
          <T w={700} size={16}>{qty(tot.kg)}{tot.value ? ` · ${inr(tot.value)}` : ''}</T>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  mline: { backgroundColor: C.sunk, borderRadius: 14, padding: 10, gap: 8 },
  del: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  grid: { flexDirection: 'row', gap: 8 },
  inp: { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 12, fontSize: 16, color: C.ink, minHeight: 46 },
  tot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4, paddingTop: 4 },
});
