import { useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Chips, ErrorBox, Field, Muted } from '@/components/ui';
import { PhotoSlot } from '@/components/photo-picker';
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
const DOC_LABEL: Record<DocType, string> = {
  'GST certificate': 'GST certificate', 'PAN card': 'PAN card', 'Cancelled cheque or ID proof': 'Cancelled cheque or ID proof', 'Bank proof': 'Bank passbook (first page)',
};

// The master supplier registration form, used for self-registration and for
// "register a supplier" by Dodla staff. The server validates everything; the
// form only checks the fields that must not be empty.
export function SupplierForm({ submitLabel, onSubmit, intro }: {
  submitLabel: string; intro?: string;
  onSubmit: (v: SupplierFormValues, docs: PickedDocs) => Promise<void>;
}) {
  const [v, setV] = useState(EMPTY);
  const [docs, setDocs] = useState<PickedDocs>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof SupplierFormValues>(k: K) => (x: SupplierFormValues[K]) => setV(p => ({ ...p, [k]: x }));

  async function submit() {
    if (!v.name.trim()) return setError('Enter the supplier name.');
    if (!v.contact.trim()) return setError('Enter the contact person.');
    if (v.mobile.replace(/\D/g, '').length < 10) return setError('Enter a valid 10-digit mobile number.');
    if (!v.login.trim()) return setError('Choose a user ID.');
    if (v.password.length < 8) return setError('Set a password of at least 8 characters.');
    setBusy(true); setError('');
    try { await onSubmit(v, docs); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <View style={{ gap: 12 }}>
      {intro ? <Muted>{intro}</Muted> : null}
      <Card title="Business">
        <Field label="Supplier name" hint="as on GST / PAN" value={v.name} onChangeText={set('name')} autoComplete="organization" />
        <Field label="Business / trade name" value={v.tradeName} onChangeText={set('tradeName')} />
        <Field label="Contact person" value={v.contact} onChangeText={set('contact')} autoComplete="name" />
        <Field label="Mobile number" value={v.mobile} onChangeText={set('mobile')} keyboardType="phone-pad" autoComplete="tel" maxLength={16} />
        <Field label="Address" value={v.address} onChangeText={set('address')} multiline autoComplete="street-address" />
        <Field label="Town / city" value={v.city} onChangeText={set('city')} />
        <Field label="District" value={v.district} onChangeText={set('district')} />
        <Chips label="State" options={STATES.map(x => ({ value: x, label: x }))} value={v.state} onChange={set('state')} />
        <Field label="GSTIN" hint="if registered" value={v.gstin} onChangeText={t => set('gstin')(t.toUpperCase())} autoCapitalize="characters" maxLength={15} />
        <Field label="PAN" hint="if available" value={v.pan} onChangeText={t => set('pan')(t.toUpperCase())} autoCapitalize="characters" maxLength={10} />
      </Card>
      <Card title="Bank account">
        <Field label="Bank name" value={v.bankName} onChangeText={set('bankName')} />
        <Field label="Account number" value={v.bankAccount} onChangeText={set('bankAccount')} keyboardType="number-pad" autoComplete="off" />
        <Field label="IFSC" value={v.bankIfsc} onChangeText={t => set('bankIfsc')(t.toUpperCase())} autoCapitalize="characters" maxLength={11} />
        <Field label="Account holder name" value={v.bankHolder} onChangeText={set('bankHolder')} />
        <Muted small>Only the last four digits of the account number are kept. Add a photo of the passbook below as proof.</Muted>
      </Card>
      <Card title="KYC documents">
        {DOC_TYPES.map(t => (
          <PhotoSlot key={t} title={DOC_LABEL[t]} uri={docs[t]} onPicked={u => setDocs(p => ({ ...p, [t]: u }))} busy={busy} />
        ))}
      </Card>
      <Card title="Sign-in details">
        <Field label="User ID" hint="letters, numbers, . _ -" value={v.login} onChangeText={t => set('login')(t.toLowerCase())} autoCapitalize="none" autoCorrect={false} autoComplete="username-new" />
        <Field label="Password" hint="at least 8 characters" value={v.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" />
      </Card>
      <ErrorBox>{error}</ErrorBox>
      <Btn label={submitLabel} onPress={submit} busy={busy} />
    </View>
  );
}

// The JSON body the backend expects (empty strings dropped).
export function toBody(v: SupplierFormValues) {
  return Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'string' && x.trim() !== '').map(([k, x]) => [k, (x as string).trim()]));
}
