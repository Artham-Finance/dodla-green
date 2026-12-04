// Dodla's forms as bottom sheets over the page they were opened from, as in
// the prototype (MFORMS in d_dodla.js; reference shot d18): Send funds,
// Record a settlement payment, Add a settlement adjustment, Register a master
// supplier. Validation and messages follow e_events.js (mFund, mAdj, mSupNew).
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { DateField } from '@/components/date-field';
import { pickPhoto } from '@/components/photo-picker';
import { DwSheet } from '@/components/staff/sheet';
import { inr, InfoStrip, posText } from '@/components/staff/kit';
import { SupplierForm, toBody, type PickedDocs, type SupplierFormValues } from '@/components/supplier-form';
import { Btn, ErrorBox, Field, Label, Loading, PhotoBox, Select, T } from '@/components/ui';
import { C, MONO } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api, upload } from '@/lib/api';
import type { Books } from '@/lib/books';
import { num, todayIST } from '@/lib/format';
import { notify } from '@/lib/notify';
import type { DocType, Masters, SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

interface Pos { suppliers: { id: number; code: string; name: string; status: string }[] }
const supLabel = (x: Pos['suppliers'][number]) => `${x.name} · ${x.code}${x.status !== 'Active' ? ` (${x.status.toLowerCase()})` : ''}`;

export type FormKind = 'advance' | 'settlement' | 'adj';

/** Opens the right form for `kind`; null = closed. `onSaved` reloads the page under it. */
export function MoneyForm({ kind, sid, onClose, onSaved }: { kind: FormKind | null; sid?: number; onClose: () => void; onSaved?: () => void }) {
  if (!kind) return null;
  const done = () => { onClose(); onSaved?.(); };
  return kind === 'adj' ? <AdjForm sid={sid} onClose={onClose} onDone={done} /> : <FundForm key={kind} kind={kind} sid={sid} onClose={onClose} onDone={done} />;
}

// ── MFORMS.fund ───────────────────────────────────────────────────────────
function FundForm({ kind, sid: sid0, onClose, onDone }: { kind: 'advance' | 'settlement'; sid?: number; onClose: () => void; onDone: () => void }) {
  const { token } = useSession();
  const pos = useLoad<Pos>('/funds-position');
  const { data: masters } = useLoad<Masters>('/masters');
  const list = (pos.data?.suppliers ?? []).filter(x => x.status === 'Active' || (kind === 'settlement' && x.status === 'Suspended'));
  const [sid, setSid] = useState(sid0 ? String(sid0) : '');
  const cur = list.find(x => String(x.id) === sid) ?? list[0];
  const { data: books } = useLoad<Books>(cur ? `/suppliers/${cur.id}/books` : null);
  const banks = (masters?.bankAccounts ?? []).filter(b => b.active);
  const [amount, setAmount] = useState<string | null>(null), [utr, setUtr] = useState(''), [date, setDate] = useState(todayIST());
  const [acct, setAcct] = useState(''), [purpose, setPurpose] = useState(kind === 'advance' ? 'Advance for farmer procurement' : 'Settlement for accepted supplies');
  const [remarks, setRemarks] = useState(''), [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const a = books?.account;
  const owed = a && a.net > 0 ? Math.round(a.net) : 0;
  const amt = amount ?? (kind === 'settlement' && owed ? String(owed) : '');

  async function save() {
    if (!cur) return setErr('Choose the master supplier.');
    if (!num(amt)) return setErr('Enter the amount.');
    if (!utr.trim()) return setErr('Enter the UTR. A record without a bank reference is not proof of payment.');
    if (kind === 'settlement' && a && num(amt) > Math.max(0, a.net) + 0.5) return setErr(a.net >= 1 ? `Dodla owes ${inr(a.net)} for accepted supply. Send anything above that as funds (advance).` : 'Dodla owes this supplier nothing right now. Use “Send funds” for an advance.');
    setBusy(true); setErr('');
    try {
      const r = await api<{ id: number; message: string }>('/funds', { token, body: { supplierId: cur.id, kind, amount: num(amt), utr: utr.trim(), date, bankAccount: acct || banks[0]?.label || undefined, purpose: purpose.trim() || undefined, remarks: remarks.trim() || undefined } });
      let extra = '';
      if (photo) await upload(`/attachments/fund/${r.id}`, photo, token!).catch(() => { extra = 'The payment proof could not be uploaded.'; });
      notify(r.message, extra || undefined);
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <DwSheet visible onClose={onClose} title={kind === 'advance' ? 'Send funds to a master supplier' : 'Record a settlement payment'}
      sub={kind === 'advance' ? 'Lump-sum advance for farmer advances and operating costs' : 'Payment for accepted supply above the funds already sent'}>
      {!pos.data || !masters ? <Loading /> : (
        <>
          <Select label="Master supplier" value={cur ? String(cur.id) : ''} onChange={v => { setSid(v); setAmount(null); }} options={list.map(x => ({ value: String(x.id), label: supLabel(x) }))} placeholder="Choose the master supplier" />
          {a && books ? <InfoStrip>{posText(a.net)} · funds available with supplier {inr(books.fundsInHand.available)}{a.pendN ? ` · ${inr(a.pendVal)} invoices awaiting acceptance` : ''}</InfoStrip> : null}
          <Field label="Amount ₹" value={amt} onChangeText={setAmount} keyboardType="decimal-pad" />
          <DateField label="Date" value={date} onChange={setDate} max={todayIST()} />
          <Field label="UTR / payment reference" value={utr} onChangeText={x => setUtr(x.toUpperCase())} autoCapitalize="characters" autoCorrect={false} style={{ fontFamily: MONO }} />
          {banks.length ? <Select label="Paid from" value={acct || banks[0].label} onChange={setAcct} options={banks.map(b => ({ value: b.label, label: b.label }))} />
            : <View style={{ gap: 6 }}><Label>Paid from</Label><T size={13} color={C.muted}>No Dodla bank accounts yet. The Admin adds them under Settings → Masters.</T></View>}
          <Field label="Purpose" value={purpose} onChangeText={setPurpose} />
          <Field label="Remarks" optional="optional" value={remarks} onChangeText={setRemarks} />
          <PhotoBox title="Payment proof" sub={photo ? 'Added · tap to change' : 'Optional · bank advice or screenshot'} done={!!photo} onPress={async () => { const u = await pickPhoto('library'); if (u) setPhoto(u); }} />
          <ErrorBox>{err}</ErrorBox>
          <Btn label="Save" busy={busy} disabled={busy} onPress={save} />
        </>
      )}
    </DwSheet>
  );
}

// ── MFORMS.adj ────────────────────────────────────────────────────────────
const DIRS = [['credit', 'Credit to supplier (Dodla owes more)'], ['debit', 'Debit to supplier (Dodla owes less)']] as const;
function AdjForm({ sid: sid0, onClose, onDone }: { sid?: number; onClose: () => void; onDone: () => void }) {
  const { token } = useSession();
  const pos = useLoad<Pos>('/funds-position');
  const [sid, setSid] = useState(sid0 ? String(sid0) : '');
  const [dir, setDir] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState(''), [reason, setReason] = useState(''), [date, setDate] = useState(todayIST());
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const list = pos.data?.suppliers ?? [], cur = list.find(x => String(x.id) === sid) ?? list[0];
  async function save() {
    if (!cur) return setErr('Choose the master supplier.');
    if (!num(amount)) return setErr('Enter the amount.');
    if (!reason.trim()) return setErr('Enter the reason and the approval reference.');
    setBusy(true); setErr('');
    try {
      const r = await api<{ message: string }>('/adjustments', { token, body: { supplierId: cur.id, dir, amount: num(amount), reason: reason.trim(), date } });
      notify(r.message); onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <DwSheet visible onClose={onClose} title="Add a settlement adjustment" sub="For approved items outside invoices, e.g. a quality deduction or an approved reimbursement">
      {!pos.data ? <Loading /> : (
        <>
          <Select label="Master supplier" value={cur ? String(cur.id) : ''} onChange={setSid} options={list.map(x => ({ value: String(x.id), label: supLabel(x) }))} />
          <View style={{ gap: 6 }}>
            <Label>Type</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DIRS.map(([v, l]) => {
                const on = dir === v;
                return (
                  <Pressable key={v} onPress={() => setDir(v)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                    style={{ borderWidth: 1, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.ink : C.card, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 }}>
                    <T w={600} size={14.5} color={on ? C.bg : C.ink}>{l}</T>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={{ gap: 12 }}>
            <View><Field label="Amount ₹" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" /></View>
            <View><DateField label="Date" value={date} onChange={setDate} max={todayIST()} /></View>
          </View>
          <Field label="Reason and approval reference" value={reason} onChangeText={setReason} multiline />
          <ErrorBox>{err}</ErrorBox>
          <Btn label="Save adjustment" busy={busy} disabled={busy} onPress={save} />
        </>
      )}
    </DwSheet>
  );
}

// ── MFORMS.supNew: registered by Dodla and approved straight away ─────────
export function RegisterSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (s: SupplierDetail) => void }) {
  const { token } = useSession();
  if (!open) return null;
  async function submit(v: SupplierFormValues, docs: PickedDocs) {
    const s = await api<SupplierDetail>('/suppliers', { body: toBody(v), token });
    const failed: string[] = [];
    for (const [type, uri] of Object.entries(docs) as [DocType, string][]) {
      try { await upload(`/suppliers/${s.id}/documents?type=${encodeURIComponent(type)}`, uri, token!); } catch { failed.push(type); }
    }
    notify(`${s.name} registered and approved as ${s.code} · sign-in ID ${s.login}`, failed.length ? `Not uploaded: ${failed.join(', ')}. Add them from the KYC page.` : undefined);
    onDone(s);
  }
  return (
    <DwSheet visible onClose={onClose} title="Register a master supplier" sub="Registered by Dodla and approved straight away. The supplier signs in with this mobile number.">
      <SupplierForm submitLabel="Register and approve" onSubmit={submit} />
    </DwSheet>
  );
}
