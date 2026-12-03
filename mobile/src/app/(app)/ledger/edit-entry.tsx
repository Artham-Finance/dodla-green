import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Btn, Card, ErrorBox, Field, Muted, Screen } from '@/components/ui';
import { ModeChips } from '@/components/farmer-picker';
import { FARMER_MODES } from '@/lib/books';
import { num } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useSubmit } from '@/lib/use-submit';

// Correct a wrong advance or payment (1 Dec): an edit, not a fake repayment.
// Amount, date and mode; a reason is required and kept in the change log.
export default function EditEntry() {
  const { t } = useI18n();
  const p = useLocalSearchParams<{ kind: 'advance' | 'payment'; id: string; amount: string; date: string; mode?: string }>();
  const [amount, setAmount] = useState(p.amount ?? ''), [date, setDate] = useState(p.date ?? ''), [mode, setMode] = useState(p.mode ?? 'UPI'), [why, setWhy] = useState('');
  const { submit, busy, error } = useSubmit();
  const modes = FARMER_MODES.includes(mode as never) ? FARMER_MODES : [...FARMER_MODES, mode];
  return (
    <Screen>
      <Muted>{p.kind === 'advance' ? t('Edit advance') : t('Edit payment')}</Muted>
      <Card>
        <Field label={t('Amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Field label={t('Date')} hint="YYYY-MM-DD" value={date} onChangeText={setDate} />
        <ModeChips value={mode} onChange={setMode} modes={modes} />
        <Field label={t('Reason for the change')} value={why} onChangeText={setWhy} multiline />
      </Card>
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Save changes')} busy={busy} onPress={() => submit(`/${p.kind === 'advance' ? 'advances' : 'payments'}/${p.id}`, { amount: num(amount), date, mode, why }, { method: 'PATCH' })} />
    </Screen>
  );
}
