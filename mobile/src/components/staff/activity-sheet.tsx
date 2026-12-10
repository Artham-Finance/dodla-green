// Recent activity: the full details of one entry a master supplier recorded
// (GET /activity/:kind/:id). Invoices, funds and repayments to Dodla open the
// sheets the staff app already has, so their actions (accept, approve) stay
// in one place; the other entries are shown here.
import { router } from 'expo-router';

import { Attachments } from '@/components/doc-thumb';
import { FundSheet, RepaymentSheet } from '@/components/staff/money-sheets';
import { InvoiceSheet } from '@/components/staff/invoice-sheet';
import { DwSheet } from '@/components/staff/sheet';
import { fd, fdt, inr, KVGrid, Pill, qty, Timeline } from '@/components/staff/kit';
import { EditLog, LineTable } from '@/components/sup/sheets';
import { Btn, ErrorBox, Loading } from '@/components/ui';
import type { Edit, Line } from '@/lib/books';
import { useLoad } from '@/lib/use-load';

export type ActivityKind = 'farmer' | 'advance' | 'payment' | 'purchase' | 'fund' | 'own_expense' | 'farmer_repayment' | 'supplier_repayment' | 'invoice';
export interface ActivityItem {
  type: string; kind: ActivityKind; id: number; supplierId: number; supplier: string; supplierCode: string;
  farmerId: number | null; farmer: string | null; farmerCode: string | null; date: string; at: string; amount: number | null; description: string;
}
interface Detail {
  kind: ActivityKind;
  supplier: { id: number; code: string; name: string; tradeName: string | null; contact: string | null; mobile: string };
  farmer: null | { id: number; code: string; name: string; mobile: string; village: string; city: string; state: string; active: boolean; by: string; joinedAt: string; bank: { name: string | null; acctLast4: string | null; ifsc: string | null; holder: string | null } };
  record: Record<string, any>;
  lines?: Line[]; edits?: Edit[]; history?: { status: string; by: string; at: string; note?: string | null }[];
}

const mob = (m: string) => (m && m.length === 10 ? `${m.slice(0, 5)} ${m.slice(5)}` : m);

export function ActivitySheet({ item, onClose, onDone }: { item: ActivityItem | null; onClose: () => void; onDone?: () => void }) {
  if (!item) return null;
  if (item.kind === 'invoice') return <InvoiceSheet id={item.id} onClose={onClose} onDone={onDone} />;
  return <Open key={item.kind + item.id} item={item} onClose={onClose} onDone={onDone} />;
}

function Open({ item, onClose, onDone }: { item: ActivityItem; onClose: () => void; onDone?: () => void }) {
  const { data: d, error } = useLoad<Detail>(`/activity/${item.kind}/${item.id}`);
  if (d && item.kind === 'fund') {
    const r = d.record;
    return <FundSheet f={{ id: r.id, kind: r.kind, date: r.date, amount: r.amount, utr: r.utr, bankAccount: r.bankAccount, purpose: r.purpose, remarks: r.remarks, by: r.by } as never} supplier={d.supplier.name} onClose={onClose} />;
  }
  if (d && item.kind === 'supplier_repayment') {
    const r = d.record;
    return <RepaymentSheet rep={{ id: r.id, supplierId: d.supplier.id, supplier: d.supplier.name, date: r.date, amount: r.amount, mode: r.mode, utr: r.utr, status: r.status, note: r.note, by: r.by, at: r.at }} onClose={onClose} onDone={onDone} />;
  }
  const title = TITLE[item.kind](item);
  return (
    <DwSheet visible onClose={onClose} title={title} sub={`${item.supplier} · ${item.supplierCode}${item.kind === 'farmer' ? '' : ' · ' + fd(item.date)}`}>
      <ErrorBox>{error}</ErrorBox>
      {!d ? (error ? null : <Loading />) : <Body d={d} onClose={onClose} />}
    </DwSheet>
  );
}

const TITLE: Record<ActivityKind, (i: ActivityItem) => string> = {
  farmer: i => i.farmer ?? 'Farmer added',
  advance: i => `Payment to farmer · ${inr(i.amount ?? 0)}`,
  payment: i => `Payment to farmer · ${inr(i.amount ?? 0)}`,
  purchase: i => `Purchase from farmer · ${inr(i.amount ?? 0)}`,
  fund: i => `Funds sent · ${inr(i.amount ?? 0)}`,
  own_expense: i => `Own expense · ${inr(i.amount ?? 0)}`,
  farmer_repayment: i => `Repayment by farmer · ${inr(i.amount ?? 0)}`,
  supplier_repayment: i => `Repayment to Dodla · ${inr(i.amount ?? 0)}`,
  invoice: i => 'Invoice',
};

function Body({ d, onClose }: { d: Detail; onClose: () => void }) {
  const r = d.record, f = d.farmer;
  const recorded: [string, string] = ['Recorded', `${r.by || d.supplier.contact || d.supplier.name} · ${fdt(r.at)}`];
  const farmerRow: [string, string] | null = f ? ['Farmer', `${f.name} · ${f.code}`] : null;
  const openFarmer = f ? <Btn kind="ghost" label={`Open ${f.name}’s ledger`} onPress={() => { onClose(); router.push(`/suppliers/farmer/${f.id}`); }} /> : null;

  if (d.kind === 'farmer' && f) {
    return (
      <>
        <KVGrid rows={[
          ['Name', f.name], ['Farmer code', f.code],
          ['Mobile', mob(f.mobile)], ['Status', f.active ? 'Active' : 'Inactive'],
          ['Village · city', [f.village, f.city].filter(Boolean).join(', ') || '—'], ['State', f.state || '—'],
          ['Bank', f.bank.name || '—'], ['Account', f.bank.acctLast4 ? `••••${f.bank.acctLast4}` : '—'],
          ['IFSC', f.bank.ifsc || '—'], ['Account holder', f.bank.holder || '—'],
          ['Registered', `${fdt(f.joinedAt)}`], ['Registered by', f.by || '—'],
          ['Master supplier', `${d.supplier.name} · ${d.supplier.code}`],
        ]} />
        <Attachments type="farmer" id={f.id} label="Bank passbook" />
        {openFarmer}
      </>
    );
  }
  if (d.kind === 'advance' || d.kind === 'payment') {
    return (
      <>
        <KVGrid rows={[
          farmerRow, ['Payment date', fd(r.date)],
          ['Amount', inr(r.amount)], ['Paid as', d.kind === 'advance' ? 'Advance (from Dodla funds)' : 'Against items supplied'],
          ['Payment mode', r.mode || '—'], r.purpose ? ['Purpose', r.purpose] : null,
          ['Remarks', r.remarks || '—'], recorded,
        ]} />
        {d.edits?.length ? <EditLog edits={d.edits} /> : null}
        <Attachments type={d.kind} id={r.id} label="Payment proof" />
        {openFarmer}
      </>
    );
  }
  if (d.kind === 'farmer_repayment') {
    return (
      <>
        <KVGrid rows={[farmerRow, ['Date', fd(r.date)], ['Amount', inr(r.amount)], ['Payment mode', r.mode || '—'], ['Remarks', r.remarks || '—'], recorded]} />
        {openFarmer}
      </>
    );
  }
  if (d.kind === 'purchase') {
    return (
      <>
        <KVGrid rows={[
          farmerRow, ['Date', fd(r.date)],
          ['Bill no.', `FB-${r.id}`], ['Quantity', qty(r.kg)],
          ['Total value', inr(r.amount)], ['Entry', r.scanned ? 'Read from the bill, checked by the supplier' : 'Typed by the supplier'],
          ['Remarks', r.remarks || '—'], recorded,
          r.editedBy ? ['Last edited', `${r.editedBy}${r.editedAt ? ' · ' + fdt(r.editedAt) : ''}`] : null,
        ]} />
        {d.lines?.length ? <LineTable lines={d.lines} /> : null}
        <Attachments type="purchase" id={r.id} label="Supply bill" />
        {openFarmer}
      </>
    );
  }
  if (d.kind === 'own_expense') {
    return (
      <>
        <KVGrid rows={[['Category', r.category], ['Date', fd(r.date)], ['Amount', inr(r.amount)], ['Payment mode', r.mode || '—'], ['Description', r.remarks || '—'], ['Status', <Pill key="p" status={r.status === 'Recorded' ? 'Accepted' : r.status} label={r.status} />], recorded]} />
        <Attachments type="own_expense" id={r.id} label="Bill" />
      </>
    );
  }
  return d.history?.length ? <Timeline items={d.history} /> : null;
}
