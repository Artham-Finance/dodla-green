// An invoice from a master supplier (the prototype's dwInv): the details as
// tiles, the material lines, the invoice copy, for Admin / Management the
// "Accept into the settlement" form (accept, at a reduced quantity or value
// with a note; ask for details; reject) and "Edit invoice" (dwInvEdit), then
// the history. After a decision the sheet stays open on the updated invoice,
// as in the prototype.
import { useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { Attachments } from '@/components/doc-thumb';
import { LinesEditor, linesBody, lineTotals, type LineDraft } from '@/components/lines-editor';
import { DwSheet } from '@/components/staff/sheet';
import { fd, inr, KVGrid, Pill, qty, rateMT, Timeline } from '@/components/staff/kit';
import { Btn, BtnRow, Card, ErrorBox, Field, Loading, Note, T, Table } from '@/components/ui';
import { C, MONO } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { InvoiceDetail } from '@/lib/books';
import { num, todayIST } from '@/lib/format';
import { notify } from '@/lib/notify';
import { can } from '@/lib/perm';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

type Inv = InvoiceDetail & { scanned?: boolean };
export const invPill = (st: string) => <Pill status={st} />;

/** The invoice sheet; `id` null = closed. `onChanged` reloads the page under it. */
export function InvoiceSheet({ id, onClose, onDone }: { id: number | null; onClose: () => void; onDone?: () => void }) {
  return id ? <Open key={id} id={id} onClose={onClose} onChanged={onDone} /> : null;
}
function Open({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged?: () => void }) {
  const { data: i, error, reload } = useLoad<Inv>(`/invoices/${id}`);
  const [edit, setEdit] = useState(false);
  const changed = () => { reload(); onChanged?.(); };
  if (i && edit) {
    return (
      <DwSheet visible onClose={onClose} title="Edit invoice" sub={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T size={14} color={C.muted}>{i.supplier} ·</T>{invPill(i.status)}</View>}>
        <InvoiceEdit i={i} onCancel={() => setEdit(false)} onSaved={() => { setEdit(false); changed(); }} />
      </DwSheet>
    );
  }
  return (
    <DwSheet visible onClose={onClose} title={i?.invNo ?? ' '} mono sub={i ? `${i.supplier} · ${fd(i.date)}` : undefined} right={i ? invPill(i.status) : null}>
      {i ? <InvoiceBody key={i.status + i.total} i={i} onDone={changed} onEdit={() => setEdit(true)} /> : error ? <ErrorBox>{error}</ErrorBox> : <Loading />}
    </DwSheet>
  );
}

export function InvoiceBody({ i, onDone, onEdit }: { i: Inv; onDone: () => void; onEdit?: () => void }) {
  const { me, token } = useSession();
  const open = i.status === 'Submitted' || i.status === 'Clarification needed';
  const [kg, setKg] = useState(String(i.kg)), [val, setVal] = useState(String(i.total)), [note, setNote] = useState('');
  const [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const mats = [...new Set(i.lines.map(l => l.material).filter(Boolean))].join(', ');

  async function decide(decision: 'Accepted' | 'Rejected' | 'Clarification needed') {
    const k = num(kg), v = num(val);
    if (decision === 'Accepted') {
      if (!k || !v) return setErr('Enter the accepted quantity and value.');
      if ((Math.abs(v - i.total) > 0.5 || Math.abs(k - i.kg) > 0.5) && !note.trim()) return setErr('Add a note explaining why the accepted quantity or value differs from the invoice.');
    } else if (!note.trim()) return setErr('Add a note so the master supplier knows what to fix.');
    setBusy(decision); setErr('');
    try {
      const r = await api<{ position: string }>(`/invoices/${i.id}/review`, { body: decision === 'Accepted' ? { decision, kg: k, value: v, note } : { decision, note }, token });
      notify(`${i.invNo}: ${decision === 'Accepted' ? `accepted ${inr(v)} · ${r.position}` : decision.toLowerCase()}`);
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  }

  return (
    <>
      <KVGrid rows={[
        ['Material', mats || '—'],
        ['Quantity', qty(i.kg)],
        ['Taxable value', inr(i.total)],
        ['GST', inr(0)],
        ['Total invoice value', <T key="v" w={700} size={17}>{inr(i.total)}</T>],
        i.status === 'Accepted' ? ['Accepted', `${qty(i.acceptedKg)} · ${inr(i.acceptedValue)}`] : null,
        i.scanned ? ['Entry', 'Read from the document, checked by the supplier'] : null,
      ]} />
      {i.lines.length > 1 ? (
        <Card title="Materials">
          <Table cols={[{ label: 'Material', flex: 1.6 }, { label: 'Quantity', right: true }, { label: 'Rate', right: true, flex: 1.2 }, { label: 'Value', right: true, flex: 1.2 }]}
            rows={i.lines.map((l, n) => ({ key: String(n), cells: [l.material ?? l.materialId, qty(l.kg ?? 0), rateMT(l.value, l.kg ?? 0), l.value ? inr(l.value) : '—'] }))} />
        </Card>
      ) : null}
      <Attachments type="invoice" id={i.id} label="Invoice document" />
      {can(me, 'decide') && open ? (
        <Card title="Accept into the settlement">
          <View style={{ gap: 12 }}>
            <View><Field label="Accepted quantity (kg)" value={kg} onChangeText={setKg} keyboardType="decimal-pad" /></View>
            <View><Field label="Accepted value ₹" value={val} onChangeText={setVal} keyboardType="decimal-pad" /></View>
          </View>
          <Field label="Note" optional="required if you change the value, ask for details or reject" value={note} onChangeText={setNote} multiline placeholder="e.g. weighbridge 8,140 kg, moisture 11%" />
          <BtnRow>
            <Btn small kind="good" label="Accept" busy={busy === 'Accepted'} disabled={!!busy} onPress={() => decide('Accepted')} />
            <Btn small kind="plain" label="Ask for details" busy={busy === 'Clarification needed'} disabled={!!busy} onPress={() => decide('Clarification needed')} />
            <Btn small kind="bad" label="Reject" busy={busy === 'Rejected'} disabled={!!busy} onPress={() => decide('Rejected')} />
          </BtnRow>
          <ErrorBox>{err}</ErrorBox>
        </Card>
      ) : !can(me, 'decide') && open ? <Note>View only. Management accepts invoices.</Note> : null}
      {can(me, 'decide') && i.status !== 'Rejected' && onEdit ? <Btn kind="plain" label="Edit invoice" onPress={onEdit} /> : null}
      <Card title="History">
        {i.history.length ? <Timeline items={i.history} /> : <T color={C.muted}>No history yet.</T>}
      </Card>
    </>
  );
}

// dwInvEdit / mInvEdit: invoice no., date, material lines; for an accepted
// invoice also the accepted quantity (MT) and value; a reason is required.
function InvoiceEdit({ i, onCancel, onSaved }: { i: Inv; onCancel: () => void; onSaved: () => void }) {
  const { token } = useSession();
  const { data: m } = useLoad<Masters>('/masters');
  const acc = i.status === 'Accepted';
  const aKg0 = String(Math.round(i.acceptedKg / 10) / 100), aVal0 = String(i.acceptedValue);
  const [no, setNo] = useState(i.invNo), [date, setDate] = useState(i.date.slice(0, 10));
  const [lines, setLines] = useState<LineDraft[]>(i.lines.map(l => ({ materialId: l.materialId, qty: String(l.qty), unit: l.unit, rate: l.rate ? String(l.rate) : '', value: String(l.value), manual: true })));
  const [aKg, setAKg] = useState(aKg0), [aVal, setAVal] = useState(aVal0), [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');

  async function save() {
    const body = linesBody(lines), tot = lineTotals(lines);
    if (!no.trim()) return setErr('Enter the invoice number.');
    if (!body.length || body.some(l => !l.qty)) return setErr('Enter the quantity.');
    if (body.some(l => !l.value)) return setErr('Enter the value.');
    if (!why.trim()) return setErr('Write the reason for the change. The master supplier sees it in the history.');
    // accepted figures left as they were: the server makes a fully accepted invoice follow the new totals
    const touched = acc && (aKg !== aKg0 || aVal !== aVal0);
    if (touched && (num(aVal) > tot.value + 0.5 || num(aKg) * 1000 > tot.kg + 0.5)) return setErr('The accepted quantity and value cannot be more than the invoice.');
    setBusy(true); setErr('');
    try {
      const r = await api<InvoiceDetail>(`/invoices/${i.id}`, { method: 'PATCH', token, body: { invNo: no.trim(), date, lines: body, why: why.trim(), ...(touched ? { acceptedKg: num(aKg) * 1000, acceptedValue: num(aVal) } : {}) } });
      notify(`${r.invNo} updated${r.status === 'Accepted' ? ' · accepted ' + inr(r.acceptedValue) : ''}`);
      onSaved();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  if (!m) return <Loading />;
  return (
    <>
      <View style={{ gap: 12 }}>
        <View><Field label="Invoice no." value={no} onChangeText={setNo} autoCapitalize="characters" autoCorrect={false} style={{ fontFamily: MONO }} /></View>
        <View><DateField label="Invoice date" value={date} onChange={setDate} max={todayIST()} /></View>
      </View>
      <LinesEditor lines={lines} onChange={setLines} materials={m.materials} />
      {acc ? (
        <>
          <View style={{ gap: 12 }}>
            <View><Field label="Accepted quantity (MT)" value={aKg} onChangeText={setAKg} keyboardType="decimal-pad" /></View>
            <View><Field label="Accepted value ₹" value={aVal} onChangeText={setAVal} keyboardType="decimal-pad" /></View>
          </View>
          <T size={13} color={C.muted}>If the whole invoice was accepted and you leave these as they are, they follow the new totals.</T>
        </>
      ) : null}
      <Field label="Reason for the change" value={why} onChangeText={setWhy} placeholder="e.g. quantity corrected after weighment" />
      <ErrorBox>{err}</ErrorBox>
      <BtnRow>
        <Btn small label="Save changes" busy={busy} disabled={busy} onPress={save} />
        <Btn small kind="plain" label="Cancel" onPress={onCancel} />
      </BtnRow>
    </>
  );
}
