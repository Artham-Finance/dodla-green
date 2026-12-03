import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Btn, Card, ErrorBox, Field, Loading, Muted, Screen } from '@/components/ui';
import { FarmerPicker, ModeChips } from '@/components/farmer-picker';
import { FARMER_MODES, type FarmerRow } from '@/lib/books';
import { inr, num, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

// Repayment by a farmer (28 Nov): pre-filled with what is outstanding, and
// never more than that.
export default function Repay() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ fid?: string }>();
  const { data: farmers } = useLoad<FarmerRow[]>('/farmers');
  const [fid, setFid] = useState<number | null>(params.fid ? Number(params.fid) : null);
  const [amount, setAmount] = useState(''), [date, setDate] = useState(todayIST()), [mode, setMode] = useState('Cash'), [remarks, setRemarks] = useState('');
  const { submit, busy, error } = useSubmit();
  if (!farmers) return <Screen><Loading /></Screen>;
  const f = farmers.find(x => x.id === fid);
  const amt = num(amount) || f?.outstanding || 0;
  return (
    <Screen>
      <FarmerPicker farmers={farmers.filter(x => x.outstanding > 0 || x.id === fid)} value={fid} onChange={id => setFid(id || null)} />
      {f ? (
        <>
          <Muted>{t('Outstanding')}: {inr(f.outstanding)}</Muted>
          <Card>
            <Field label={t('Amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={String(f.outstanding)} />
            <Field label={t('Date')} hint="YYYY-MM-DD" value={date} onChangeText={setDate} />
            <ModeChips value={mode} onChange={setMode} modes={FARMER_MODES} />
            <Field label={t('Remarks')} value={remarks} onChangeText={setRemarks} />
          </Card>
          <ErrorBox>{error}</ErrorBox>
          <Btn label={t('Repayment')} busy={busy} disabled={!amt} onPress={() => submit(`/farmers/${f.id}/repayments`, { amount: amt, date, mode, remarks: remarks || undefined })} />
        </>
      ) : <Muted>{t('Choose the farmer.')}</Muted>}
    </Screen>
  );
}
