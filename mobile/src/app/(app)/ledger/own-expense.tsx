import { useState } from 'react';
import { Btn, Card, Chips, ErrorBox, Field, Loading, Muted, Screen } from '@/components/ui';
import { ModeChips } from '@/components/farmer-picker';
import { PhotoSlot } from '@/components/photo-picker';
import { FARMER_MODES } from '@/lib/books';
import { num, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

// Own expense (1 Dec): recorded, no Dodla approval. It reduces the Dodla funds
// with the supplier, never what the supplier owes Dodla.
export default function OwnExpense() {
  const { t } = useI18n();
  const { data: m } = useLoad<Masters>('/masters');
  const [cat, setCat] = useState(''), [amount, setAmount] = useState(''), [date, setDate] = useState(todayIST());
  const [mode, setMode] = useState('Cash'), [remarks, setRemarks] = useState(''), [bill, setBill] = useState<string | null>(null);
  const { submit, busy, error } = useSubmit();
  if (!m) return <Screen><Loading /></Screen>;
  const cats = m.supplierCategories.filter(x => x.active);
  return (
    <Screen>
      <Card>
        <Chips label={t('Category')} options={cats.map(x => ({ value: x.id, label: t(x.en) }))} value={cat} onChange={setCat} />
        <Field label={t('Amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Field label={t('Date')} hint="YYYY-MM-DD" value={date} onChangeText={setDate} />
        <ModeChips value={mode} onChange={setMode} modes={FARMER_MODES} />
        <Field label={t('Remarks')} value={remarks} onChangeText={setRemarks} />
      </Card>
      <PhotoSlot title={t('Scan your bill')} uri={bill} onPicked={setBill} />
      <Muted small>{t('Own expenses')}: {t('Dodla funds still with you')} ↓</Muted>
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Save expense')} busy={busy} disabled={!cat || !num(amount)} onPress={() => submit('/own-expenses', { categoryId: cat, amount: num(amount), date, mode, remarks: remarks || undefined }, { attach: { type: 'own_expense', uri: bill } })} />
    </Screen>
  );
}
