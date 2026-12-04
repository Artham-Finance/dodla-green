// An invoice from a master supplier (the prototype's dwInv): the details as
// tiles, the material lines, the invoice copy, and for Admin / Management the
// "Accept into the settlement" form (accept, at a reduced quantity or value
// with a note; ask for details; reject), then the history.
import { useState } from 'react';
import { View } from 'react-native';

import { Attachments } from '@/components/doc-thumb';
import { DwSheet } from '@/components/staff/sheet';
import { fd, inr, KVGrid, Pill, qty, rateMT, Timeline } from '@/components/staff/kit';
import { Btn, BtnRow, Card, ErrorBox, Field, Loading, Note, T, Table } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { InvoiceDetail } from '@/lib/books';
import { num } from '@/lib/format';
import { notify } from '@/lib/notify';
import { can } from '@/lib/perm';
import { useLoad } from '@/lib/use-load';

export const invPill = (st: string) => <Pill status={st} />;

/** The invoice sheet; `id` null = closed. */
export function InvoiceSheet({ id, onClose, onDone }: { id: number | null; onClose: () => void; onDone?: () => void }) {
  return id ? <Open key={id} id={id} onClose={onClose} onDone={onDone} /> : null;
}
function Open({ id, onClose, onDone }: { id: number; onClose: () => void; onDone?: () => void }) {
  const { data: i, error } = useLoad<InvoiceDetail>(`/invoices/${id}`);
  return (
    <DwSheet visible onClose={onClose} title={i?.invNo ?? ' '} mono sub={i ? `${i.supplier} · ${fd(i.date)}` : undefined} right={i ? invPill(i.status) : null}>
      {i ? <InvoiceBody i={i} onDone={() => { onClose(); onDone?.(); }} /> : error ? <ErrorBox>{error}</ErrorBox> : <Loading />}
    </DwSheet>
  );
}

export function InvoiceBody({ i, onDone }: { i: InvoiceDetail; onDone: () => void }) {
  const { me, token } = useSession();
  const open = i.status === 'Submitted' || i.status === 'Clarification needed';
  const [kg, setKg] = useState(String(i.kg)), [val, setVal] = useState(String(i.total)), [note, setNote] = useState('');
  const [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const mats = [...new Set(i.lines.map(l => l.material).filter(Boolean))].join(', ');

  async function decide(decision: 'Accepted' | 'Rejected' | 'Clarification needed') {
    setBusy(decision); setErr('');
    const k = num(kg), v = num(val);
    try {
      const r = await api<{ position: string }>(`/invoices/${i.id}/review`, { body: decision === 'Accepted' ? { decision, kg: k, value: v, note } : { decision, note }, token });
      notify(`${i.invNo}: ${decision === 'Accepted' ? 'accepted ' + inr(v) : decision === 'Rejected' ? 'rejected' : 'asked the supplier for details'}`, r.position);
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  }

  return (
    <>
      <KVGrid rows={[
        ['Material', mats || '—'],
        ['Quantity', qty(i.kg)],
        ['Total invoice value', <T key="v" w={700} size={17}>{inr(i.total)}</T>],
        i.status === 'Accepted' ? ['Accepted', `${qty(i.acceptedKg)} · ${inr(i.acceptedValue)}`] : null,
        i.remarks ? ['Supplier’s remarks', i.remarks] : null,
        i.note && i.status !== 'Submitted' ? ['Dodla’s note', i.note] : null,
      ]} />
      {i.lines.length > 1 ? (
        <Card title="Materials">
          <Table cols={[{ label: 'Material', flex: 1.6 }, { label: 'Quantity', right: true }, { label: 'Rate', right: true, flex: 1.2 }, { label: 'Value', right: true, flex: 1.2 }]}
            rows={i.lines.map((l, n) => ({ key: String(n), cells: [l.material ?? l.materialId, qty(l.kg ?? 0), rateMT(l.value, l.kg ?? 0), l.value ? inr(l.value) : '—'] }))} />
        </Card>
      ) : null}
      <Attachments type="invoice" id={i.id} label="Invoice copy" />
      {can(me, 'decide') && open ? (
        <Card title="Accept into the settlement">
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field label="Accepted quantity (kg)" value={kg} onChangeText={setKg} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Accepted value ₹" value={val} onChangeText={setVal} keyboardType="decimal-pad" /></View>
          </View>
          <Field label="Note" optional="required if you change the value, ask for details or reject" value={note} onChangeText={setNote} multiline placeholder="e.g. weighbridge 8,140 kg, moisture 11%" />
          <BtnRow>
            <Btn small kind="good" label="Accept" busy={busy === 'Accepted'} disabled={!!busy} onPress={() => decide('Accepted')} />
            <Btn small kind="plain" label="Ask for details" busy={busy === 'Clarification needed'} disabled={!!busy} onPress={() => decide('Clarification needed')} />
            <Btn small kind="bad" label="Reject" busy={busy === 'Rejected'} disabled={!!busy} onPress={() => decide('Rejected')} />
          </BtnRow>
          <ErrorBox>{err}</ErrorBox>
        </Card>
      ) : open ? <Note>View only. Management accepts invoices.</Note> : null}
      <Card title="History">
        {i.history.length ? <Timeline items={i.history} /> : <T color={C.muted}>No history yet.</T>}
      </Card>
    </>
  );
}
