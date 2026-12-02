import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Muted } from '@/components/ui';
import type { FarmerRow } from '@/lib/books';
import { inr } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { usePalette } from '@/lib/use-palette';

// Choose a farmer: search by name, code or mobile; shows each one's balance.
export function FarmerPicker({ farmers, value, onChange }: { farmers: FarmerRow[]; value: number | null; onChange: (id: number) => void }) {
  const c = usePalette();
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const chosen = farmers.find(f => f.id === value);
  if (chosen) {
    return (
      <Pressable onPress={() => onChange(0)} accessibilityRole="button" accessibilityHint={t('Choose the farmer.')}
        style={{ padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: c.accent, backgroundColor: c.accentSoft }}>
        <Text style={{ color: c.ink, fontWeight: '700', fontSize: 16 }}>{chosen.name}</Text>
        <Text style={{ color: c.muted }}>{chosen.code} · {chosen.village} · {t('Change')} ›</Text>
      </Pressable>
    );
  }
  const s = q.trim().toLowerCase();
  const list = farmers.filter(f => f.active && (!s || f.name.toLowerCase().includes(s) || f.code.toLowerCase().includes(s) || f.mobile.includes(s.replace(/\D/g, '') || '~')));
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: c.ink, fontWeight: '600' }}>{t('Farmer')}</Text>
      <TextInput value={q} onChangeText={setQ} placeholder={t('Search')} placeholderTextColor={c.muted}
        style={{ borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 10, color: c.ink, backgroundColor: c.card, fontSize: 16 }} accessibilityLabel={t('Search')} />
      {list.length === 0 ? <Muted small>{t('No farmers yet.')}</Muted> : list.slice(0, 30).map(f => (
        <Pressable key={f.id} onPress={() => onChange(f.id)} accessibilityRole="button"
          style={({ pressed }) => ({ padding: 10, borderRadius: 10, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ color: c.ink, fontWeight: '600' }}>{f.name} <Text style={{ color: c.muted, fontWeight: '400' }}>· {f.code}</Text></Text>
          {f.outstanding ? <Text style={{ color: c.muted }}>{t('Outstanding')} {inr(f.outstanding)}</Text> : f.payable ? <Text style={{ color: c.amber }}>{t('Payable to farmer')} {inr(f.payable)}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

export function ModeChips({ value, onChange, modes }: { value: string; onChange: (m: string) => void; modes: readonly string[] }) {
  const c = usePalette();
  const { t } = useI18n();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: c.ink, fontWeight: '600' }}>{t('Payment mode')}</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {modes.map(m => (
          <Pressable key={m} onPress={() => onChange(m)} accessibilityRole="radio" accessibilityState={{ selected: m === value }}
            style={{ paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5, borderColor: m === value ? c.accent : c.line, backgroundColor: m === value ? c.accentSoft : c.card }}>
            <Text style={{ color: m === value ? c.accent : c.ink, fontWeight: '600' }}>{t(m)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
