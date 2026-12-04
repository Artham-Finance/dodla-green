// Pay farmer (prototype sPayForm, 30 Nov; reference s13): the supplier never
// chooses "advance" or "against supply". The amount first clears what the
// farmer is owed for items supplied; the rest becomes an advance, which only
// Dodla funds may cover (1 Dec). A live preview shows the split.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { FarmerSelect, FormPage, ModeSeg, PhotoField, ScanStat } from '@/components/sup/parts';
import { Btn, ErrorBox, Field, Loading, Select, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api, upload } from '@/lib/api';
import type { Books, FarmerRow } from '@/lib/books';
import { inr, num, todayIST } from '@/lib/format';
import { errText, useI18n } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import { useLoad } from '@/lib/use-load';

const PURPOSES = ['Seeds and planting', 'Fertilizer and pesticide', 'Labour', 'Irrigation', 'Harvest', 'Equipment', 'Other'];

export default function Pay() {
  const { t } = useI18n();
  const { token } = useSession();
  const params = useLocalSearchParams<{ fid?: string }>();
  const { data: farmers } = useLoad<FarmerRow[]>('/farmers');
  const { data: books } = useLoad<Books>('/me/books');
  const [fid, setFid] = useState<number | null>(params.fid ? Number(params.fid) : null);
  const [amount, setAmount] = useState<string | null>(null), [date, setDate] = useState(todayIST()), [mode, setMode] = useState('UPI');
  const [purpose, setPurpose] = useState(PURPOSES[0]), [remarks, setRemarks] = useState(''), [proof, setProof] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (!farmers || !books) return <FormPage title={t('Pay farmer')}><Loading /></FormPage>;
  const f = farmers.find(x => x.id === fid);
  const owed = f?.payable ?? 0;
  const amtText = amount ?? (owed ? String(owed) : ''); // opens with what is owed filled in
  const amt = num(amtText), sup = Math.min(owed, amt), adv = amt - sup;
  const fundsIn = Math.max(0, books.fundsInHand.available), tooMuch = adv > fundsIn + 0.5;

  async function save() {
    if (!f) return setError(t('Choose the farmer.'));
    if (!amt) return setError(t('Enter the amount.'));
    setBusy(true); setError('');
    try {
      const r = await api<{ againstSupply: { id: number } | null; advance: { id: number } | null; message: { code: string; params: Record<string, string> } }>(
        `/farmers/${f.id}/pay`, { body: { amount: amt, date, mode, purpose: adv > 0 ? purpose : undefined, remarks: remarks || undefined }, token });
      // the proof goes with each record the payment made
      if (proof) {
        const ups = [r.againstSupply && upload(`/attachments/payment/${r.againstSupply.id}`, proof, token!), r.advance && upload(`/attachments/advance/${r.advance.id}`, proof, token!)].filter(Boolean);
        await Promise.all(ups).catch(() => notify(t('Saved'), t('The photo could not be uploaded. Add it again from the record.')));
      }
      notify(t(r.message.code, r.message.params));
      router.back();
    } catch (e) { setError(errText(e, t)); } finally { setBusy(false); }
  }

  return (
    <FormPage title={t('Pay farmer')}>
      <FarmerSelect farmers={farmers} value={fid} onChange={id => { setFid(id); setAmount(null); }} />
      {f ? <ScanStat tone={owed ? 'warn' : undefined}>{owed ? t('Owed to farmer for items supplied: {a}', { a: inr(owed) }) : t('Nothing is owed to this farmer for supply. The payment will be an advance.')}</ScanStat> : null}
      <Field label={t('Amount')} prefix="₹" value={amtText} onChangeText={setAmount} keyboardType="decimal-pad" />
      <DateField label={t('Date')} value={date} onChange={setDate} max={todayIST()} />
      <ModeSeg value={mode} onChange={setMode} />
      {f && amt ? (
        <View style={{ backgroundColor: C.goodSoft, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 5 }}>
          <T size={13.5} color={C.good}>{t('This payment will be recorded as')}</T>
          {sup ? <PvRow k={t('Against items supplied')} v={inr(sup)} color={C.good} /> : null}
          {adv ? <PvRow k={t('New advance (from Dodla funds)')} v={inr(adv)} color={C.ink} /> : null}
          {sup && owed - sup >= 1 ? <PvRow k={t('Still owed to farmer after this')} v={inr(owed - sup)} color={C.ink} /> : null}
          {adv ? <PvRow k={t('Dodla funds with you')} v={inr(fundsIn)} color={tooMuch ? C.bad : C.ink} /> : null}
          {adv && tooMuch ? <T w={600} size={14.5} color={C.bad}>{fundsIn < 1 ? t('No Dodla funds are with you, so you cannot give an advance. Ask Dodla to send funds first.') : t('Only {a} of Dodla funds is with you. The advance part cannot be more than that.', { a: inr(fundsIn) })}</T> : null}
        </View>
      ) : null}
      {f && adv > 0 ? <Select label={t('Purpose of advance')} optional={t('optional')} value={purpose} onChange={setPurpose} options={PURPOSES.map(x => ({ value: x, label: t(x) }))} /> : null}
      <Field label={t('Remarks')} optional={t('optional')} value={remarks} onChangeText={setRemarks} />
      <PhotoField title={t('Payment proof')} sub={t('Optional')} uri={proof} onPicked={setProof} />
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Save payment')} busy={busy} disabled={tooMuch} onPress={save} />
    </FormPage>
  );
}

function PvRow({ k, v, color }: { k: string; v: string; color: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
      <T size={14.5} color={color} style={{ flex: 1 }}>{k}</T>
      <T w={700} size={14.5} color={color}>{v}</T>
    </View>
  );
}
