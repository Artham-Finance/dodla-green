import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Btn, Card, Chips, ErrorBox, Field, Muted, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { num, todayIST } from '@/lib/format';

// Credit or debit on the settlement, with the reason and approval reference
// (web app mAdj; Admin and Management).
export default function Adjust() {
  const { sid } = useLocalSearchParams<{ sid: string }>();
  const { token } = useSession();
  const [dir, setDir] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState(''), [reason, setReason] = useState(''), [date, setDate] = useState(todayIST());
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  async function save() {
    setBusy(true); setErr('');
    try {
      const r = await api<{ message: string }>('/adjustments', { body: { supplierId: Number(sid), dir, amount: num(amount), reason, date }, token });
      Alert.alert('Saved', r.message); router.back();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Screen>
      <Chips options={[{ value: 'credit', label: 'Credit (Dodla owes more)' }, { value: 'debit', label: 'Debit (supplier owes more)' }] as const} value={dir} onChange={setDir} />
      <Card>
        <Field label="Amount ₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Field label="Date" hint="YYYY-MM-DD" value={date} onChangeText={setDate} />
        <Field label="Reason and approval reference" value={reason} onChangeText={setReason} multiline />
      </Card>
      <Muted small>The master supplier sees adjustments in their account with Dodla.</Muted>
      <ErrorBox>{err}</ErrorBox>
      <Btn label="Save adjustment" busy={busy} disabled={!num(amount) || !reason.trim()} onPress={save} />
    </Screen>
  );
}
