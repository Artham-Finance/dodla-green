// Material lines for Buy from farmer and invoices (web app .mline): material,
// quantity + unit, rate, value. The value follows quantity × rate until the
// user types their own value.
import { Pressable, Text, TextInput, View } from 'react-native';
import { Chips, Muted } from '@/components/ui';
import { inr, mt, num } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters } from '@/lib/types';
import { usePalette } from '@/lib/use-palette';

export interface LineDraft { materialId: string; qty: string; unit: 'kg' | 'quintal' | 'MT'; rate: string; value: string; manual: boolean }
export const blankLine = (materialId = ''): LineDraft => ({ materialId, qty: '', unit: 'kg', rate: '', value: '', manual: false });
const toKg = (q: number, u: LineDraft['unit']) => (u === 'MT' ? q * 1000 : u === 'quintal' ? q * 100 : q);
export const lineTotals = (ls: LineDraft[]) => ({ kg: ls.reduce((a, l) => a + toKg(num(l.qty), l.unit), 0), value: ls.reduce((a, l) => a + num(l.value), 0) });
export const linesBody = (ls: LineDraft[]) => ls.filter(l => num(l.qty) || num(l.value)).map(l => ({ materialId: l.materialId, qty: num(l.qty), unit: l.unit, rate: num(l.rate), value: num(l.value) }));

export function LinesEditor({ lines, onChange, materials }: { lines: LineDraft[]; onChange: (l: LineDraft[]) => void; materials: Masters['materials'] }) {
  const c = usePalette();
  const { t } = useI18n();
  const mats = materials.filter(m => m.active || lines.some(l => l.materialId === m.id));
  const set = (i: number, patch: Partial<LineDraft>) => onChange(lines.map((l, j) => {
    if (j !== i) return l;
    const n = { ...l, ...patch };
    if ('value' in patch) n.manual = !!patch.value;
    if (!n.manual && ('qty' in patch || 'rate' in patch)) { const q = num(n.qty), r = num(n.rate); n.value = q && r ? String(Math.round(q * r * 100) / 100) : ''; }
    return n;
  }));
  const input = { flex: 1, borderWidth: 1, borderColor: c.line, borderRadius: 8, padding: 10, color: c.ink, backgroundColor: c.card, fontSize: 16 } as const;
  const tot = lineTotals(lines);
  return (
    <View style={{ gap: 10 }}>
      {lines.map((l, i) => (
        <View key={i} style={{ gap: 8, padding: 10, borderRadius: 12, backgroundColor: c.sunk }}>
          <Chips label={t('Material')} options={mats.map(m => ({ value: m.id, label: t(m.en) }))} value={l.materialId} onChange={v => set(i, { materialId: v })} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput style={input} value={l.qty} onChangeText={v => set(i, { qty: v })} placeholder={t('Quantity')} placeholderTextColor={c.muted} keyboardType="decimal-pad" accessibilityLabel={t('Quantity')} />
            <TextInput style={input} value={l.rate} onChangeText={v => set(i, { rate: v })} placeholder={`${t('Rate')} ₹/${l.unit}`} placeholderTextColor={c.muted} keyboardType="decimal-pad" accessibilityLabel={t('Rate')} />
          </View>
          <Chips options={(['kg', 'quintal', 'MT'] as const).map(u => ({ value: u, label: u }))} value={l.unit} onChange={u => set(i, { unit: u })} />
          <TextInput style={input} value={l.value} onChangeText={v => set(i, { value: v })} placeholder={`${t('Value')} ₹`} placeholderTextColor={c.muted} keyboardType="decimal-pad" accessibilityLabel={t('Value')} />
          {lines.length > 1 ? <Pressable onPress={() => onChange(lines.filter((_, j) => j !== i))} accessibilityRole="button"><Text style={{ color: c.bad, fontWeight: '600' }}>✕ {t('Remove')}</Text></Pressable> : null}
        </View>
      ))}
      <Pressable onPress={() => onChange([...lines, blankLine(lines[0]?.materialId)])} accessibilityRole="button">
        <Text style={{ color: c.accent, fontWeight: '700' }}>+ {t('Add another material')}</Text>
      </Pressable>
      {tot.kg || tot.value ? <Muted>{t('Total')}: {mt(tot.kg)}{tot.value ? ` · ${inr(tot.value)}` : ''}</Muted> : null}
    </View>
  );
}
