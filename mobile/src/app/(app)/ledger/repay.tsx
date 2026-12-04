// Repayment by a farmer (prototype sRepForm; reference s15): pre-filled with
// what is outstanding, and never more than that.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { DateField } from '@/components/date-field';
import { FarmerSelect, FormPage, ModeSeg, ScanStat } from '@/components/sup/parts';
import { Btn, ErrorBox, Field, Loading } from '@/components/ui';
import type { FarmerRow } from '@/lib/books';
import { inr, num, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

export default function Repay() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ fid?: string }>();
  const { data: farmers } = useLoad<FarmerRow[]>('/farmers');
  const [fid, setFid] = useState<number | null>(params.fid ? Number(params.fid) : null);
  const [amount, setAmount] = useState<string | null>(null), [date, setDate] = useState(todayIST()), [mode, setMode] = useState('UPI'), [remarks, setRemarks] = useState('');
  const { submit, busy, error, setError } = useSubmit();
  const intro = t('Money the farmer pays back against the advance. It reduces what the farmer owes and goes back into your Dodla funds.');
  if (!farmers) return <FormPage title={t('Repayment')} intro={intro}><Loading /></FormPage>;
  const f = farmers.find(x => x.id === fid);
  const amtText = amount ?? (f?.outstanding ? String(f.outstanding) : ''), amt = num(amtText);
  return (
    <FormPage title={t('Repayment')} intro={intro}>
      <FarmerSelect farmers={farmers.filter(x => x.outstanding > 0 || x.id === fid)} value={fid} onChange={id => { setFid(id); setAmount(null); }} />
      {f ? <ScanStat>{t('Advance outstanding: {a}', { a: inr(f.outstanding) })}</ScanStat> : null}
      <Field label={t('Amount')} prefix="₹" value={amtText} onChangeText={setAmount} keyboardType="decimal-pad" />
      <DateField label={t('Date')} value={date} onChange={setDate} max={todayIST()} />
      <ModeSeg value={mode} onChange={setMode} />
      <Field label={t('Remarks')} optional={t('optional')} value={remarks} onChangeText={setRemarks} />
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Save repayment')} busy={busy} onPress={() => {
        if (!f) return setError(t('Choose the farmer.'));
        if (!amt) return setError(t('Enter the amount.'));
        submit(`/farmers/${f.id}/repayments`, { amount: amt, date, mode, remarks: remarks || undefined });
      }} />
    </FormPage>
  );
}
