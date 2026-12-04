// Detail sheets for money entries on the staff side: a repayment from a
// master supplier (dwSrep, with Approve / Reject for Admin and Accounts) and
// funds sent by Dodla (dwFundRow).
import { useState } from 'react';

import { Attachments } from '@/components/doc-thumb';
import { DwSheet } from '@/components/staff/sheet';
import { fd, fdt, inr, KVGrid, Pill, posText } from '@/components/staff/kit';
import { Btn, BtnRow, Card, ErrorBox, Field, T } from '@/components/ui';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { Books } from '@/lib/books';
import { notify } from '@/lib/notify';
import { can } from '@/lib/perm';
import { useLoad } from '@/lib/use-load';

export interface Rep { id: number; supplierId: number; supplier: string; date: string; amount: number; mode: string; utr?: string | null; status: string; note?: string | null; by?: string | null; at?: string | null }

const mono = (v?: string | null) => <T key="m" mono w={500} size={14}>{v || '—'}</T>;

export function RepaymentSheet({ rep, onClose, onDone }: { rep: Rep | null; onClose: () => void; onDone?: () => void }) {
  return rep ? <RepOpen key={rep.id} r={rep} onClose={onClose} onDone={onDone} /> : null;
}
function RepOpen({ r, onClose, onDone }: { r: Rep; onClose: () => void; onDone?: () => void }) {
  const { me, token } = useSession();
  const { data: b } = useLoad<Books>(`/suppliers/${r.supplierId}/books`);
  const [note, setNote] = useState(''), [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const full = b?.repayments.find(x => x.id === r.id) as (Books['repayments'][number] & { by?: string; at?: string }) | undefined;
  const decide = async (decision: 'Approved' | 'Rejected') => {
    setBusy(decision); setErr('');
    try {
      const x = await api<{ position: string }>(`/dodla-repayments/${r.id}/review`, { body: { decision, note }, token });
      notify(`Repayment ${decision.toLowerCase()} · ${inr(r.amount)}`, x.position);
      onClose(); onDone?.();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  };
  return (
    <DwSheet visible onClose={onClose} title={`Repayment received · ${inr(r.amount)}`} sub={`${r.supplier} · ${fd(r.date)}`}
      right={<Pill status={r.status === 'Submitted' ? 'Waiting' : r.status} label={r.status === 'Submitted' ? 'Waiting for approval' : r.status} />}>
      <KVGrid rows={[
        ['Payment mode', r.mode],
        ['Reference / UTR', mono(r.utr)],
        ['Recorded by', (r.by ?? full?.by) ? `${r.by ?? full?.by}${(r.at ?? full?.at) ? ' · ' + fdt((r.at ?? full?.at)!) : ''}` : '—'],
        ['Supplier position now', b ? posText(b.account.net) : '…'],
        r.note ? ['Note', r.note] : null,
      ]} />
      <Attachments type="supplier_repayment" id={r.id} label="Payment proof" />
      {r.status === 'Submitted' && can(me, 'pay') ? (
        <Card title="Has Dodla received this money?">
          <Field label="Note" optional="required to reject" value={note} onChangeText={setNote} placeholder="e.g. credited on 26 Nov, bank statement checked" />
          <BtnRow>
            <Btn small kind="good" label="Approve" busy={busy === 'Approved'} disabled={!!busy} onPress={() => decide('Approved')} />
            <Btn small kind="bad" label="Reject" busy={busy === 'Rejected'} disabled={!!busy} onPress={() => decide('Rejected')} />
          </BtnRow>
          <ErrorBox>{err}</ErrorBox>
        </Card>
      ) : null}
    </DwSheet>
  );
}

export type FundRow = Books['funds'][number] & { bankAccount?: string | null; purpose?: string | null; remarks?: string | null; by?: string | null };
export function FundSheet({ f, supplier, onClose }: { f: FundRow | null; supplier: string; onClose: () => void }) {
  if (!f) return null;
  return (
    <DwSheet visible onClose={onClose} title={`${f.kind === 'advance' ? 'Funds sent' : 'Settlement paid'} · ${inr(f.amount)}`} sub={`${supplier} · ${fd(f.date)}`}>
      <KVGrid rows={[
        ['UTR', mono(f.utr)],
        f.purpose ? ['Purpose', f.purpose] : null,
        f.bankAccount ? ['Paid from', f.bankAccount] : null,
        f.remarks ? ['Remarks', f.remarks] : null,
        ['Recorded by', f.by || '—'],
      ]} />
      <Attachments type="fund" id={f.id} label="Payment proof" />
    </DwSheet>
  );
}
