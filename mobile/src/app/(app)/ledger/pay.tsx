import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Btn, Card, ErrorBox, Field, Loading, Muted, Note, Screen } from '@/components/ui';
import { FarmerPicker, ModeChips } from '@/components/farmer-picker';
import { FARMER_MODES, type Books, type FarmerRow } from '@/lib/books';
import { inr, num, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

// Pay farmer (30 Nov): the supplier never chooses "advance" or "against
// supply". The amount first clears what the farmer is owed for items
// supplied; the rest becomes an advance, which only Dodla funds may cover.
export default function Pay() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ fid?: string }>();
  const { data: farmers } = useLoad<FarmerRow[]>('/farmers');
  const { data: books } = useLoad<Books>('/me/books');
  const [fid, setFid] = useState<number | null>(params.fid ? Number(params.fid) : null);
  const [amount, setAmount] = useState(''), [date, setDate] = useState(todayIST()), [mode, setMode] = useState('UPI');
  const [purpose, setPurpose] = useState(''), [remarks, setRemarks] = useState('');
  const { submit, busy, error } = useSubmit();
  if (!farmers || !books) return <Screen><Loading /></Screen>;
  const f = farmers.find(x => x.id === fid);
  const owed = f?.payable ?? 0, amt = num(amount), sup = Math.min(owed, amt), adv = amt - sup;
  const fundsIn = Math.max(0, books.fundsInHand.available), tooMuch = adv > fundsIn + 0.5;
  return (
    <Screen>
      <FarmerPicker farmers={farmers} value={fid} onChange={id => setFid(id || null)} />
      {f ? (
        <>
          <Muted>{owed > 0 ? t('Payable to {f}: {a}', { f: f.name, a: inr(owed) }) : t('Payable to farmer') + ': ₹0'}</Muted>
          <Card>
            <Field label={t('Amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={owed ? String(owed) : ''} />
            <Field label={t('Date')} hint="YYYY-MM-DD" value={date} onChangeText={setDate} />
            <ModeChips value={mode} onChange={setMode} modes={FARMER_MODES} />
            {adv > 0 ? <Field label={t('Purpose of advance')} value={purpose} onChangeText={setPurpose} /> : null}
            <Field label={t('Remarks')} value={remarks} onChangeText={setRemarks} />
          </Card>
          {amt > 0 ? (
            <Note tone={tooMuch ? 'bad' : 'good'} title={t('Payment to farmer')}>
              {[sup ? `${inr(sup)} · ${t('Paid to farmer')}` : '', adv ? `${inr(adv)} · ${t('recorded as an advance')}` : '', `${t('Dodla funds with you')}: ${inr(fundsIn)}`,
                tooMuch ? (fundsIn < 1 ? t('No Dodla funds are with you, so you cannot give an advance. Ask Dodla to send funds first.') : t('Only {a} of Dodla funds is with you. The advance part cannot be more than that.', { a: inr(fundsIn) })) : '']
                .filter(Boolean).join('\n')}
            </Note>
          ) : null}
          <ErrorBox>{error}</ErrorBox>
          <Btn label={t('Save payment')} busy={busy} disabled={!amt || tooMuch} onPress={() => submit(`/farmers/${f.id}/pay`, { amount: amt, date, mode, purpose: purpose || undefined, remarks: remarks || undefined })} />
        </>
      ) : <Muted>{t('Choose the farmer.')}</Muted>}
    </Screen>
  );
}
