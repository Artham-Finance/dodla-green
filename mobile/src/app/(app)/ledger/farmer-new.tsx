// Register a farmer (prototype sFarmerNew, 1 Dec rules; reference s16): the
// mobile number is the farmer's ID; name, village, state, city (districts of
// the state); bank details optional, folded away, with the passbook photo.
import { useState } from 'react';

import { CITIES } from '@/components/sup/cities';
import { Fold, FormPage, PhotoField } from '@/components/sup/parts';
import { Btn, ErrorBox, Field, Select, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useI18n } from '@/lib/i18n';
import { STATES, type SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

type State = (typeof STATES)[number];

export default function NewFarmer() {
  const { t } = useI18n();
  const { submit, busy, error } = useSubmit();
  const [v, setV] = useState({ mobile: '', name: '', village: '', state: 'Tamil Nadu' as State, city: '', bankName: '', bankAccount: '', bankIfsc: '', bankHolder: '' });
  const [pass, setPass] = useState<string | null>(null);
  const set = (k: keyof typeof v) => (x: string) => setV(p => ({ ...p, [k]: x }));
  // the city starts as the supplier's own district, as in the web app
  const { data: me } = useLoad<SupplierDetail>('/me/supplier');
  const city = v.city || (me?.district && (CITIES[v.state] ?? []).includes(me.district) ? me.district : '');
  const body = Object.fromEntries(Object.entries({ ...v, city }).filter(([, x]) => x.trim()));
  return (
    <FormPage title={t('Register a farmer')}>
      <Field label={t('Mobile number')} value={v.mobile} onChangeText={set('mobile')} keyboardType="phone-pad" maxLength={14} placeholder="98765 43210" autoComplete="off" />
      <T size={14} color={C.muted} style={{ marginTop: -6 }}>{t('The mobile number is the farmer’s ID, so each farmer needs a different number.')}</T>
      <Field label={t('Farmer name')} value={v.name} onChangeText={set('name')} autoComplete="off" />
      <Field label={t('Village')} value={v.village} onChangeText={set('village')} autoComplete="off" />
      <Select label={t('State')} value={v.state} onChange={s => setV(p => ({ ...p, state: s, city: '' }))} options={STATES.map(s => ({ value: s, label: t(s) }))} />
      <Select label={t('City')} value={city} onChange={set('city')} placeholder={t('Choose')} options={(CITIES[v.state] ?? []).map(c => ({ value: c, label: c }))} />
      <Fold title={t('Bank details')} optional={t('optional')}>
        <PhotoField title={t('Scan bank passbook')} sub={t('Photo or scan')} uri={pass} onPicked={setPass} />
        <Field label={t('Bank name')} value={v.bankName} onChangeText={set('bankName')} />
        <Field label={t('Account number')} value={v.bankAccount} onChangeText={set('bankAccount')} keyboardType="number-pad" autoComplete="off" />
        <Field label="IFSC" value={v.bankIfsc} onChangeText={x => set('bankIfsc')(x.toUpperCase())} autoCapitalize="characters" maxLength={11} />
        <Field label={t('Account holder name')} value={v.bankHolder} onChangeText={set('bankHolder')} />
      </Fold>
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Register farmer')} busy={busy} onPress={() => submit('/farmers', body, { attach: { type: 'farmer', uri: pass } })} />
    </FormPage>
  );
}
