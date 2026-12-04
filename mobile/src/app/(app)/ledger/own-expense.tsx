// Own expense (prototype sOwnForm, 1 Dec; reference s18): recorded, no Dodla
// approval. It reduces the Dodla funds with the supplier, never what the
// supplier owes Dodla.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { DateField } from '@/components/date-field';
import { FormPage, ModeSeg, PhotoField } from '@/components/sup/parts';
import { Btn, ErrorBox, Field, Loading, Select } from '@/components/ui';
import { num, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

export default function OwnExpense() {
  const { t } = useI18n();
  const p = useLocalSearchParams<{ cat?: string }>();
  const { data: m } = useLoad<Masters>('/masters');
  const [cat, setCat] = useState(p.cat ?? ''), [amount, setAmount] = useState(''), [date, setDate] = useState(todayIST());
  const [mode, setMode] = useState('UPI'), [remarks, setRemarks] = useState(''), [bill, setBill] = useState<string | null>(null);
  const { submit, busy, error, setError } = useSubmit();
  const intro = t('Your own costs such as JCB, lorry and labour. Shown under Ledger → Own account, apart from the account with Dodla.');
  if (!m) return <FormPage title={t('Own expense')} intro={intro}><Loading /></FormPage>;
  const cats = m.supplierCategories.filter(x => x.active);
  const c = cats.some(x => x.id === cat) ? cat : cats[0]?.id ?? '';
  return (
    <FormPage title={t('Own expense')} intro={intro}>
      <Select label={t('Category')} value={c} onChange={setCat} options={cats.map(x => ({ value: x.id, label: t(x.en) }))} />
      <Field label={t('Amount')} prefix="₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <DateField label={t('Date')} value={date} onChange={setDate} max={todayIST()} />
      <ModeSeg value={mode} onChange={setMode} />
      <Field label={t('Remarks')} optional={t('optional')} value={remarks} onChangeText={setRemarks} />
      <PhotoField title={t('Bill')} sub={t('Optional · photo of the bill')} uri={bill} onPicked={setBill} />
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Save expense')} busy={busy} onPress={() => {
        if (!num(amount)) return setError(t('Enter the amount.'));
        submit('/own-expenses', { categoryId: c, amount: num(amount), date, mode, remarks: remarks || undefined }, { attach: { type: 'own_expense', uri: bill } });
      }} />
    </FormPage>
  );
}
