import { router, Stack, useLocalSearchParams } from 'expo-router';
import { notify } from '@/lib/notify';
import { useState } from 'react';
import {Text, View} from 'react-native';

import { Btn, Card, ErrorBox, Field, KV, Loading, Muted, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { InvoiceDetail } from '@/lib/books';
import { dayText, inr, mt, num } from '@/lib/format';
import { can } from '@/lib/perm';
import { useLoad } from '@/lib/use-load';
import { usePalette } from '@/lib/use-palette';

// Review an invoice (web app mInvRev): accept — prefilled with the full
// quantity and value; a different figure needs a note — ask for details, or
// reject (a note is needed for both).
export default function InvoiceReview() {
  const c = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, token } = useSession();
  const { data: i, error } = useLoad<InvoiceDetail>(`/invoices/${id}`);
  const [mtAcc, setMtAcc] = useState(''), [val, setVal] = useState(''), [note, setNote] = useState('');
  const [busy, setBusy] = useState(''), [err, setErr] = useState('');
  if (!i) return <Screen>{error ? <ErrorBox>{error}</ErrorBox> : <Loading />}</Screen>;
  const waiting = i.status === 'Submitted' || i.status === 'Clarification needed';
  const kg = mtAcc ? num(mtAcc) * 1000 : i.kg, value = val ? num(val) : i.total;

  async function decide(decision: 'Accepted' | 'Rejected' | 'Clarification needed') {
    setBusy(decision); setErr('');
    try {
      const r = await api<{ position: string }>(`/invoices/${i!.id}/review`, { body: decision === 'Accepted' ? { decision, kg, value, note } : { decision, note }, token });
      notify(`${i!.invNo}: ${decision === 'Accepted' ? 'accepted ' + inr(value) : decision.toLowerCase()}`, r.position);
      router.back();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: i.invNo }} />
      <Card title={i.supplier}>
        <KV k="Invoice" v={`${i.invNo} · ${dayText(i.date)}`} />
        <KV k="Status" v={i.status} />
        <KV k="Quantity" v={mt(i.kg)} />
        <KV k="Value" v={inr(i.total)} />
        {i.status === 'Accepted' ? <KV k="Accepted" v={`${mt(i.acceptedKg)} · ${inr(i.acceptedValue)}`} /> : null}
        {i.lines.map((l, n) => <Muted key={n} small>{l.material} · {l.qty} {l.unit}{l.rate ? ` @ ₹${l.rate}` : ''} · {inr(l.value)}</Muted>)}
        {i.remarks ? <Muted small>Supplier: {i.remarks}</Muted> : null}
      </Card>

      {waiting && can(me, 'decide') ? (
        <Card title="Decision">
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Field label="Accepted MT" value={mtAcc} onChangeText={setMtAcc} placeholder={String(i.kg / 1000)} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Accepted ₹" value={val} onChangeText={setVal} placeholder={String(i.total)} keyboardType="decimal-pad" /></View>
          </View>
          <Field label="Note" hint={Math.abs(value - i.total) > 0.5 || Math.abs(kg - i.kg) > 0.5 ? 'needed: figures differ from the invoice' : 'needed to reject or ask'} value={note} onChangeText={setNote} multiline />
          <Btn kind="good" label={`Accept ${inr(value)}`} busy={busy === 'Accepted'} disabled={!!busy} onPress={() => decide('Accepted')} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Btn small kind="ghost" label="Ask for details" busy={busy === 'Clarification needed'} disabled={!!busy} onPress={() => decide('Clarification needed')} /></View>
            <View style={{ flex: 1 }}><Btn small kind="bad" label="Reject" busy={busy === 'Rejected'} disabled={!!busy} onPress={() => decide('Rejected')} /></View>
          </View>
          <ErrorBox>{err}</ErrorBox>
        </Card>
      ) : waiting ? <Muted>Admin or Management decide invoices.</Muted> : null}

      <Card title="History">
        {i.history.slice().reverse().map((h, n) => (
          <View key={n} style={{ paddingVertical: 4 }}>
            <Text style={{ color: c.ink, fontWeight: '600' }}>{h.status} · {h.by}</Text>
            {h.note ? <Muted small>{h.note}</Muted> : null}
          </View>
        ))}
      </Card>
    </Screen>
  );
}
