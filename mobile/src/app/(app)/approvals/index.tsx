import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Btn, Card, Chips, ErrorBox, Field, Loading, Muted, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { dayText, inr, mt } from '@/lib/format';
import { can } from '@/lib/perm';
import { useLoad } from '@/lib/use-load';
import { usePalette } from '@/lib/use-palette';

interface InvRow { id: number; invNo: string; date: string; total: number; kg: number; status: string; supplierId: number; supplier: string }
interface RepRow { id: number; date: string; amount: number; mode: string; utr: string | null; status: string; supplierId: number; supplier: string }

// What waits for Dodla: invoices to accept (decide roles) and repayments to
// approve (pay roles) — web app Approvals.
export default function Approvals() {
  const [seg, setSeg] = useState<'inv' | 'rep'>('inv');
  return (
    <Screen>
      <Chips options={[{ value: 'inv', label: 'Invoices' }, { value: 'rep', label: 'Repayments' }] as const} value={seg} onChange={setSeg} />
      {seg === 'inv' ? <Invoices /> : <Repayments />}
    </Screen>
  );
}

function Invoices() {
  const c = usePalette();
  const sub = useLoad<InvRow[]>('/invoices?status=Submitted');
  const clar = useLoad<InvRow[]>('/invoices?status=Clarification%20needed');
  if (!sub.data || !clar.data) return sub.error ? <ErrorBox>{sub.error}</ErrorBox> : <Loading />;
  const rows = [...sub.data, ...clar.data];
  if (!rows.length) return <Muted>No invoices are waiting.</Muted>;
  return (
    <View style={{ gap: 10 }}>
      {rows.map(i => (
        <Pressable key={i.id} onPress={() => router.push(`/approvals/invoice/${i.id}`)} accessibilityRole="button"
          style={({ pressed }) => ({ padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, opacity: pressed ? 0.7 : 1, gap: 2 })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: c.ink, fontWeight: '700', fontSize: 16 }}>{i.supplier}</Text>
            <Text style={{ color: c.ink, fontWeight: '700' }}>{inr(i.total)}</Text>
          </View>
          <Text style={{ color: c.muted }}>{i.invNo} · {dayText(i.date)} · {mt(i.kg)}</Text>
          <Text style={{ color: i.status === 'Submitted' ? c.amber : c.muted }}>{i.status === 'Submitted' ? 'Waiting for Dodla' : 'Asked the supplier for details'} ›</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Repayments() {
  const { me, token } = useSession();
  const { data, error, reload } = useLoad<RepRow[]>('/dodla-repayments?status=Submitted');
  if (!data) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  if (!data.length) return <Muted>No repayments are waiting.</Muted>;
  return <View style={{ gap: 10 }}>{data.map(r => <RepCard key={r.id} r={r} canDecide={can(me, 'pay')} token={token!} onDone={reload} />)}</View>;
}

function RepCard({ r, canDecide, token, onDone }: { r: RepRow; canDecide: boolean; token: string; onDone: () => void }) {
  const [note, setNote] = useState(''), [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const decide = async (decision: 'Approved' | 'Rejected') => {
    setBusy(decision); setErr('');
    try { await api(`/dodla-repayments/${r.id}/review`, { body: { decision, note }, token }); onDone(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  };
  return (
    <Card title={`${r.supplier} · ${inr(r.amount)}`}>
      <Muted small>{dayText(r.date)} · {r.mode}{r.utr ? ` · UTR ${r.utr}` : ''}</Muted>
      {canDecide ? (
        <>
          <Field label="Note" hint="needed to reject" value={note} onChangeText={setNote} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Btn small kind="good" label="Approve" busy={busy === 'Approved'} disabled={!!busy} onPress={() => decide('Approved')} /></View>
            <View style={{ flex: 1 }}><Btn small kind="bad" label="Reject" busy={busy === 'Rejected'} disabled={!!busy} onPress={() => decide('Rejected')} /></View>
          </View>
          <ErrorBox>{err}</ErrorBox>
        </>
      ) : <Muted small>Admin or Accounts approve repayments.</Muted>}
    </Card>
  );
}
