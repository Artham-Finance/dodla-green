import { useState } from 'react';
import { Btn, Card, ErrorBox, Field, Loading, Muted, Note, Screen } from '@/components/ui';
import { ModeChips } from '@/components/farmer-picker';
import { PhotoSlot } from '@/components/photo-picker';
import type { Books } from '@/lib/books';
import { inr, num, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

// Repay Dodla (30 Nov): up to what is owed; counts once Dodla approves it.
export default function RepayDodla() {
  const { t } = useI18n();
  const { data: b } = useLoad<Books>('/me/books');
  const [amount, setAmount] = useState(''), [date, setDate] = useState(todayIST()), [mode, setMode] = useState('UPI');
  const [utr, setUtr] = useState(''), [proof, setProof] = useState<string | null>(null);
  const { submit, busy, error } = useSubmit();
  if (!b) return <Screen><Loading /></Screen>;
  const owed = Math.max(0, -b.account.net);
  if (owed < 1) return <Screen><Note tone="good" title={t('Nothing is owed to Dodla right now.')} /></Screen>;
  const amt = num(amount) || owed;
  return (
    <Screen>
      <Muted>{t('Outstanding to Dodla')}: {inr(owed)}</Muted>
      <Card>
        <Field label={t('Amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={String(owed)} />
        <Field label={t('Date')} hint="YYYY-MM-DD" value={date} onChangeText={setDate} />
        <ModeChips value={mode} onChange={setMode} modes={['UPI', 'Bank transfer', 'Cheque', 'Cash']} />
        <Field label="UTR" hint="optional" value={utr} onChangeText={x => setUtr(x.toUpperCase())} autoCapitalize="characters" />
      </Card>
      <PhotoSlot title={t('Payment proof')} uri={proof} onPicked={setProof} />
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Send to Dodla for approval')} busy={busy} onPress={() => submit('/dodla-repayments', { amount: amt, date, mode, utr: utr || undefined }, { attach: { type: 'supplier_repayment', uri: proof } })} />
    </Screen>
  );
}
