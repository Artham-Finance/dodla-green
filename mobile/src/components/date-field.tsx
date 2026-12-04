// A date field like the prototype's <input type="date">: dd/mm/yyyy with a
// calendar icon. Phones use the system date picker; the website uses the
// browser's own date input. The value is always YYYY-MM-DD.
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { createElement, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { C } from '@/constants/theme';
import { FILLED, Icon, Label, T } from '@/components/ui';

const show = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : d);
const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const box = { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 12, minHeight: 46 } as const;

// filled: set from a scanned document (.inp.filled)
export function DateField({ label, value, onChange, max, filled }: { label: string; value: string; onChange: (v: string) => void; max?: string; filled?: boolean }) {
  const [open, setOpen] = useState(false);
  if (Platform.OS === 'web') {
    return (
      <View style={{ gap: 6 }}>
        <Label>{label}</Label>
        {createElement('input', {
          type: 'date', value, max, 'aria-label': label,
          onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
          style: { ...box, paddingTop: 11, paddingBottom: 11, paddingLeft: 12, paddingRight: 12, borderStyle: 'solid', fontSize: 16, fontFamily: 'NotoSans_400Regular', color: C.ink, width: '100%', boxSizing: 'border-box', height: 48, ...(filled ? { borderWidth: 2, borderColor: C.good, backgroundColor: C.goodSoft } : null) },
        })}
      </View>
    );
  }
  const d = new Date(value + 'T00:00:00');
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label}: ${show(value)}`}
        style={({ pressed }) => [box, { flexDirection: 'row', alignItems: 'center' }, filled && FILLED, pressed && { backgroundColor: C.sunk }]}>
        <T size={16} style={{ flex: 1 }}>{show(value)}</T>
        <Icon name="calendar" size={20} color={C.ink} />
      </Pressable>
      {open ? (
        <DateTimePicker value={Number.isNaN(d.getTime()) ? new Date() : d} mode="date" maximumDate={max ? new Date(max + 'T00:00:00') : undefined}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(e: DateTimePickerEvent, x?: Date) => { if (Platform.OS !== 'ios' || e.type !== 'set') setOpen(false); if (x && e.type !== 'dismissed') { onChange(iso(x)); if (Platform.OS === 'ios') setOpen(false); } }} />
      ) : null}
    </View>
  );
}
