// The master supplier registration form (prototype supFields), used for
// self-registration and for "register a supplier" by Dodla staff. The server
// validates everything; the form only checks the fields that must not be empty.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PhotoField } from '@/components/sup/parts';
import { ScanBox } from '@/components/sup/scan';
import { Btn, ErrorBox, Field, FILLED, Muted, Select, T } from '@/components/ui';
import { C, MONO } from '@/constants/theme';
import { useI18n } from '@/lib/i18n';
import { parsePass } from '@/lib/ocr-parse';
import { DOC_TYPES, STATES, type DocType } from '@/lib/types';

export interface SupplierFormValues {
  name: string; tradeName: string; contact: string; mobile: string; address: string; city: string; district: string;
  state: (typeof STATES)[number]; gstin: string; pan: string;
  bankName: string; bankAccount: string; bankIfsc: string; bankHolder: string;
  login: string; password: string;
}
export type PickedDocs = Partial<Record<DocType, string>>;

const EMPTY: SupplierFormValues = {
  name: '', tradeName: '', contact: '', mobile: '', address: '', city: '', district: '', state: 'Tamil Nadu',
  gstin: '', pan: '', bankName: '', bankAccount: '', bankIfsc: '', bankHolder: '', login: '', password: '',
};
const MIN_PASSWORD = 8; // backend/src/validate.ts

export function SupplierForm({ submitLabel, onSubmit, intro }: {
  submitLabel: string; intro?: string;
  onSubmit: (v: SupplierFormValues, docs: PickedDocs) => Promise<void>;
}) {
  const { t } = useI18n();
  const [v, setV] = useState(EMPTY);
  const [docs, setDocs] = useState<PickedDocs>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // "Scan bank passbook" fills the bank fields; the photo is sent as the bank proof
  const [filled, setFilled] = useState<Set<string>>(new Set());
  const fl = (k: string) => (filled.has(k) ? FILLED : undefined);
  const onRead = (text: string) => {
    const r = parsePass(text), map = { bank: 'bankName', acct: 'bankAccount', ifsc: 'bankIfsc', holder: 'bankHolder' } as const;
    const got = Object.fromEntries(Object.entries(r).map(([k, x]) => [map[k as keyof typeof map], x]));
    setV(p => ({ ...p, ...got }));
    setFilled(new Set(Object.keys(got)));
    return Object.keys(got).length;
  };
  const set = <K extends keyof SupplierFormValues>(k: K) => (x: SupplierFormValues[K]) => setV(p => ({ ...p, [k]: x }));
  const doc = (d: DocType, title: string) => <PhotoField key={d} title={title} sub={t('Photo or scan')} uri={docs[d]} onPicked={u => setDocs(p => ({ ...p, [d]: u }))} busy={busy} />;

  async function submit() {
    if (!v.name.trim()) return setError(t('Enter the supplier name.'));
    if (!v.contact.trim()) return setError(t('Enter the contact person.'));
    if (v.mobile.replace(/\D/g, '').length < 10) return setError(t('Enter a valid 10-digit mobile number.'));
    if (!v.login.trim()) return setError(t('Choose a user ID of at least 4 letters or numbers.'));
    if (v.password.length < MIN_PASSWORD) return setError(t('Set a password of at least 6 characters.').replace('6', String(MIN_PASSWORD)));
    setBusy(true); setError('');
    try { await onSubmit(v, docs); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <View style={{ gap: 14 }}>
      {intro ? <Muted>{intro}</Muted> : null}
      <Field label={t('Supplier name (as on GST / PAN)')} value={v.name} onChangeText={set('name')} autoComplete="organization" />
      <Field label={t('Business / trade name')} value={v.tradeName} onChangeText={set('tradeName')} />
      <Field label={t('Contact person')} value={v.contact} onChangeText={set('contact')} autoComplete="name" />
      <Field label={t('Mobile number')} value={v.mobile} onChangeText={set('mobile')} keyboardType="phone-pad" autoComplete="tel" maxLength={16} />
      <Field label={t('Address')} value={v.address} onChangeText={set('address')} multiline autoComplete="street-address" />
      <Field label={t('District')} value={v.district} onChangeText={set('district')} />
      <Select label={t('State')} value={v.state} onChange={set('state')} options={STATES.map(x => ({ value: x, label: t(x) }))} />
      <Field label="GSTIN" optional={t('if registered')} value={v.gstin} onChangeText={x => set('gstin')(x.toUpperCase())} autoCapitalize="characters" maxLength={15} style={{ fontFamily: MONO }} />
      <Field label="PAN" optional={t('if available')} value={v.pan} onChangeText={x => set('pan')(x.toUpperCase())} autoCapitalize="characters" maxLength={10} style={{ fontFamily: MONO }} />
      <View style={s.sunk}>
        <T w={700} size={12.5} color={C.muted} style={s.h3}>{t('Sign-in details')}</T>
        <Field label={t('User ID')} value={v.login} onChangeText={x => set('login')(x.toLowerCase())} autoCapitalize="none" autoCorrect={false} autoComplete="username-new" />
        <Field label={t('Password')} optional={t('at least 6 characters').replace('6', String(MIN_PASSWORD))} value={v.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" />
      </View>
      <View style={s.sunk}>
        <T w={700} size={12.5} color={C.muted} style={s.h3}>{t('Bank account')}</T>
        <ScanBox kind="pass" uri={docs['Bank proof'] ?? null} onPicked={u => setDocs(p => ({ ...p, 'Bank proof': u }))} onRead={onRead} />
        <Field label={t('Bank name')} value={v.bankName} onChangeText={set('bankName')} style={fl('bankName')} />
        <Field label={t('Account number')} value={v.bankAccount} onChangeText={set('bankAccount')} keyboardType="number-pad" autoComplete="off" style={fl('bankAccount')} />
        <Field label="IFSC" value={v.bankIfsc} onChangeText={x => set('bankIfsc')(x.toUpperCase())} autoCapitalize="characters" maxLength={11} style={[{ fontFamily: MONO }, fl('bankIfsc')]} />
        <Field label={t('Account holder name')} value={v.bankHolder} onChangeText={set('bankHolder')} style={fl('bankHolder')} />
      </View>
      <View style={s.sunk}>
        <T w={700} size={12.5} color={C.muted} style={s.h3}>{t('KYC documents')}</T>
        {DOC_TYPES.filter(d => d !== 'Bank proof').map(d => doc(d, t(d)))}
      </View>
      <ErrorBox>{error}</ErrorBox>
      <Btn label={submitLabel} onPress={submit} busy={busy} />
    </View>
  );
}

// The JSON body the backend expects (empty strings dropped).
export function toBody(v: SupplierFormValues) {
  return Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'string' && x.trim() !== '').map(([k, x]) => [k, (x as string).trim()]));
}

const s = StyleSheet.create({
  sunk: { backgroundColor: C.sunk, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, gap: 12 },
  h3: { letterSpacing: 1.2, textTransform: 'uppercase' },
});
