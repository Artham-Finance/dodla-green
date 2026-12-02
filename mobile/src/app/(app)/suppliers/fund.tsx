import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Btn, Card, Chips, ErrorBox, Field, Loading, Muted, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { Books } from '@/lib/books';
import { inr, num, todayIST } from '@/lib/format';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

// Send funds (advance) or pay a settlement (web app mFund). A UTR is required;
// a settlement cannot be more than Dodla owes for accepted supply.
export default function SendFunds() {
  const { sid, kind: k0 } = useLocalSearchParams<{ sid: string; kind?: 'advance' | 'settlement' }>();
  const { token } = useSession();
  const { data: books } = useLoad<Books>(`/suppliers/${sid}/books`);
  const { data: masters } = useLoad<Masters>('/masters');
  const [kind, setKind] = useState<'advance' | 'settlement'>(k0 ?? 'advance');
  const [amount, setAmount] = useState(''), [utr, setUtr] = useState(''), [date, setDate] = useState(todayIST());
  const [acct, setAcct] = useState(''), [purpose, setPurpose] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  if (!books || !masters) return <Screen><Loading /></Screen>;
  const owed = Math.max(0, books.account.net), banks = (masters.bankAccounts ?? []).filter(b => b.active);

  async function send() {
    setBusy(true); setErr('');
    try {
      const r = await api<{ message: string }>('/funds', { body: { supplierId: Number(sid), kind, amount: num(amount), utr, date, bankAccount: acct || undefined, purpose: purpose || undefined }, token });
      Alert.alert('Saved', r.message); router.back();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Screen>
      <Chips options={[{ value: 'advance', label: 'Send funds' }, { value: 'settlement', label: 'Pay settlement' }] as const} value={kind} onChange={setKind} />
      <Muted>{kind === 'settlement' ? (owed ? `Dodla owes ${inr(owed)} for accepted supply.` : 'Dodla owes this supplier nothing right now. Use “Send funds” for an advance.') : `Position: ${books.account.position}`}</Muted>
      <Card>
        <Field label="Amount ₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={kind === 'settlement' && owed ? String(owed) : ''} />
        <Field label="UTR / bank reference" value={utr} onChangeText={x => setUtr(x.toUpperCase())} autoCapitalize="characters" />
        <Field label="Date" hint="YYYY-MM-DD" value={date} onChangeText={setDate} />
        {banks.length ? <Chips label="Paid from" options={banks.map(b => ({ value: b.label, label: b.label }))} value={acct} onChange={setAcct} />
          : <Muted small>No Dodla bank accounts yet. The Admin adds them under Account → Master lists.</Muted>}
        <Field label="Purpose" hint="optional" value={purpose} onChangeText={setPurpose} />
      </Card>
      <ErrorBox>{err}</ErrorBox>
      <Btn label={kind === 'advance' ? 'Send funds' : 'Pay settlement'} busy={busy} disabled={!num(amount) || !utr.trim()} onPress={send} />
    </Screen>
  );
}
