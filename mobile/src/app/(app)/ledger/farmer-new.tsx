// Register a farmer (prototype sFarmerNew, 1 Dec rules; reference s16): the
// mobile number is the farmer's ID; name, village, state, city (districts of
// the state); bank details optional, folded away. "Scan bank passbook" reads
// the passbook and fills the bank fields; its photo is kept with the farmer.
import { useState } from 'react';

import { CITIES } from '@/components/sup/cities';
import { Fold, FormPage } from '@/components/sup/parts';
import { OcrCheck, ScanBox } from '@/components/sup/scan';
import { Btn, ErrorBox, Field, FILLED, Select, T } from '@/components/ui';
import { C, MONO } from '@/constants/theme';
import { useI18n } from '@/lib/i18n';
import { filledCount, parsePass } from '@/lib/ocr-parse';
import { STATES, type SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { useSubmit } from '@/lib/use-submit';

type State = (typeof STATES)[number];

export default function NewFarmer() {
  const { t } = useI18n();
  const { submit, busy, error, setError } = useSubmit();
  const [v, setV] = useState({ mobile: '', name: '', village: '', state: 'Tamil Nadu' as State, city: '', bankName: '', bankAccount: '', bankIfsc: '', bankHolder: '' });
  const [pass, setPass] = useState<string | null>(null);
  const [filled, setFilled] = useState<Set<string>>(new Set()), [scanned, setScanned] = useState(false), [checked, setChecked] = useState(false);
  const fl = (k: string) => (filled.has(k) ? FILLED : undefined);
  // fill the bank fields from the passbook's text (web app fillFrom 'pass')
  const onRead = (text: string) => {
    const r = parsePass(text), map = { bank: 'bankName', acct: 'bankAccount', ifsc: 'bankIfsc', holder: 'bankHolder' } as const;
    const got = Object.fromEntries(Object.entries(r).map(([k, x]) => [map[k as keyof typeof map], x]));
    setV(p => ({ ...p, ...got }));
    setFilled(new Set(Object.keys(got)));
    const n = filledCount(r);
    if (n) { setScanned(true); setChecked(false); }
    return n;
  };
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
        <ScanBox kind="pass" uri={pass} onPicked={setPass} onRead={onRead} />
        <Field label={t('Bank name')} value={v.bankName} onChangeText={set('bankName')} style={fl('bankName')} />
        <Field label={t('Account number')} value={v.bankAccount} onChangeText={set('bankAccount')} keyboardType="number-pad" autoComplete="off" style={fl('bankAccount')} />
        <Field label="IFSC" value={v.bankIfsc} onChangeText={x => set('bankIfsc')(x.toUpperCase())} autoCapitalize="characters" maxLength={11} style={[{ fontFamily: MONO }, fl('bankIfsc')]} />
        <Field label={t('Account holder name')} value={v.bankHolder} onChangeText={set('bankHolder')} style={fl('bankHolder')} />
      </Fold>
      {scanned ? <OcrCheck checked={checked} onChange={v => { setChecked(v); setError(""); }} /> : null}
      <ErrorBox>{error}</ErrorBox>
      <Btn label={t('Register farmer')} busy={busy} onPress={() => {
        if (scanned && !checked) return setError(t('Tick the box to confirm you checked the details read from the document.'));
        submit('/farmers', body, { attach: { type: 'farmer', uri: pass } });
      }} />
    </FormPage>
  );
}
