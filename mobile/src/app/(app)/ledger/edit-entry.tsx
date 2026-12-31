// Correct a wrong advance or payment (prototype sAdvEdit, 1 Dec), or a
// repayment (31 Dec): an edit, not a fake entry. Amount, date and mode; a reason is required and kept in
// the change log, shown under the form.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { DateField } from '@/components/date-field';
import { EditLog } from '@/components/sup/sheets';
import { FormPage, ModeSeg } from '@/components/sup/parts';
import { Btn, ErrorBox, Field, T } from '@/components/ui';
import { C } from '@/constants/theme';
import type { FarmerPage } from '@/lib/books';
import { num, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

const MODES = ['Cash', 'UPI', 'Others'];

export default function EditEntry() {
  const { t } = useI18n();
  const p = useLocalSearchParams<{ kind: 'advance' | 'payment' | 'repayment'; id: string; fid?: string; amount: string; date: string; mode?: string }>();
  const pay = p.kind === 'payment', rep = p.kind === 'repayment';
  const { data: d } = useLoad<FarmerPage>(p.fid ? `/farmers/${p.fid}` : null);
  const [amount, setAmount] = useState(p.amount ?? ''), [date, setDate] = useState(p.date ?? todayIST()), [mode, setMode] = useState(p.mode ?? 'UPI'), [why, setWhy] = useState('');
  const { submit, busy, error, setError } = useSubmit();
  const modes = MODES.includes(p.mode ?? '') || !p.mode ? MODES : [...MODES, p.mode];
  const x = d ? (pay ? d.payments : rep ? d.repayments : d.advances).find(e => String(e.id) === p.id) : null;
  return (
    <FormPage title={pay ? t('Edit payment') : rep ? t('Edit repayment') : t('Edit advance')}
      intro={d ? <T size={14} color={C.muted}>{d.farmer.name} · {d.farmer.code}{pay ? ' · ' + t('Paid to farmer') : rep ? ' · ' + t('Repaid by farmer') : ''}</T> : undefined}>
      <Field label={t('Amount')} prefix="₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <DateField label={t('Date')} value={date} onChange={setDate} max={todayIST()} />
      <ModeSeg value={mode} onChange={setMode} modes={modes} />
      <Field label={t('Reason for the change')} value={why} onChangeText={setWhy} placeholder={t('e.g. typed 1,00,000 instead of 10,000')} />
      <T size={14} color={C.muted}>{t('Required. Dodla sees this reason.')}</T>
      {x ? <EditLog edits={x.edits} /> : null}
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Save changes')} busy={busy} onPress={() => {
        if (!why.trim()) return setError(t('Write the reason for the change.'));
        submit(`/${pay ? 'payments' : rep ? 'repayments' : 'advances'}/${p.id}`, { amount: num(amount), date, mode, why: why.trim() }, { method: 'PATCH' });
      }} />
    </FormPage>
  );
}
