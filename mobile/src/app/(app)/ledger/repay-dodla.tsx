// Repay Dodla (prototype sSrepForm, 30 Nov; reference s19): up to what is
// owed; counts once Dodla approves it.
import { useState } from 'react';

import { DateField } from '@/components/date-field';
import { FormPage, ModeSeg, PhotoField } from '@/components/sup/parts';
import { Btn, ErrorBox, Field, Loading, Note, T } from '@/components/ui';
import { C } from '@/constants/theme';
import type { Books } from '@/lib/books';
import { inr, num, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

export default function RepayDodla() {
  const { t } = useI18n();
  const { data: b } = useLoad<Books>('/me/books');
  const [amount, setAmount] = useState<string | null>(null), [date, setDate] = useState(todayIST()), [mode, setMode] = useState('UPI');
  const [utr, setUtr] = useState(''), [proof, setProof] = useState<string | null>(null);
  const { submit, busy, error, setError } = useSubmit();
  if (!b) return <FormPage title={t('Repay Dodla')}><Loading /></FormPage>;
  const owed = Math.max(0, -b.account.net);
  if (owed < 1) return <FormPage title={t('Repay Dodla')}><Note tone="good" title={t('Nothing is owed to Dodla right now.')} /></FormPage>;
  const amtText = amount ?? String(owed), amt = num(amtText);
  return (
    <FormPage title={t('Repay Dodla')} intro={<T size={14} color={C.muted}>{t('Outstanding to Dodla')}: <T w={700} size={14}>{inr(owed)}</T></T>}>
      <Field label={t('Amount')} prefix="₹" value={amtText} onChangeText={setAmount} keyboardType="decimal-pad" />
      <DateField label={t('Date')} value={date} onChange={setDate} max={todayIST()} />
      <ModeSeg value={mode} onChange={setMode} />
      <Field label={t('Bank reference / UTR')} optional={t('optional')} value={utr} onChangeText={x => setUtr(x.toUpperCase())} autoCapitalize="characters" autoCorrect={false} />
      <PhotoField title={t('Payment proof')} sub={t('Optional · screenshot or receipt')} uri={proof} onPicked={setProof} />
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Send to Dodla for approval')} busy={busy} onPress={() => {
        if (!amt) return setError(t('Enter the amount.'));
        submit('/dodla-repayments', { amount: amt, date, mode, utr: utr || undefined }, { attach: { type: 'supplier_repayment', uri: proof } });
      }} />
      <T size={14} color={C.muted}>{t('Counts against the outstanding only after Dodla approves it.')}</T>
    </FormPage>
  );
}
