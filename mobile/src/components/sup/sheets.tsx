// Detail sheets of the supplier app (prototype supBuyDw, fTxnDw, supInvDw,
// ownRowDw): a header (title, date line), the essentials, then actions.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ChipBtn, IconBtn, KvGrid } from '@/components/sup/parts';
import { DocViewer, useAttachments, type OwnerType } from '@/components/sup/doc-view';
import { Btn, KV, ListCard, Loading, Note, Sheet, StatusBadge, T, Table } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { Edit, InvoiceDetail, Line } from '@/lib/books';
import { fdY, inr, qty, rateMT } from '@/lib/format';
import { useI18n } from '@/lib/i18n';

export interface Purchase { id: number; date: string; value: number; kg: number; remarks: string | null; lines: Line[] }
export const billNo = (id: number) => `FB-${id}`;

// .mcard table.mtbl: Material · Qty · Rate · Value, a total when there are several
export function LineTable({ lines }: { lines: Line[] }) {
  const { t } = useI18n();
  const kg = (l: Line) => l.kg ?? 0;
  return (
    <ListCard style={{ paddingVertical: 6 }}>
      <Table cols={[{ label: t('Material'), flex: 1.25 }, { label: t('Qty'), right: true, flex: 1 }, { label: t('Rate'), right: true, flex: 1.35 }, { label: t('Value'), right: true, flex: 1.2 }]}
        rows={lines.map((l, i) => ({ key: String(i), cells: [t(l.material ?? l.materialId), qty(kg(l)), rateMT(l.value, kg(l)), l.value ? inr(l.value) : '—'] }))}
        total={lines.length > 1 ? [t('Total'), qty(lines.reduce((a, l) => a + kg(l), 0)), '', inr(lines.reduce((a, l) => a + l.value, 0))] : undefined} />
    </ListCard>
  );
}

// Document (when a file is attached) and Details (opens the details list)
function SheetButtons({ type, id, details }: { type: OwnerType; id: number; details: [string, string][] }) {
  const { t } = useI18n();
  const docs = useAttachments(type, id);
  const [open, setOpen] = useState(false), [doc, setDoc] = useState<number>(-1);
  const d = docs[doc];
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {docs.length ? <ChipBtn icon="doc" label={t('Document')} onPress={() => setDoc(0)} /> : null}
        <ChipBtn icon="info" label={t('Details')} on={open} onPress={() => setOpen(o => !o)} />
      </View>
      {open ? <ListCard style={{ paddingVertical: 2 }}>{details.map(([k, v], i) => <KV key={k} k={k} v={v} first={i === 0} />)}</ListCard> : null}
      {d ? <DocViewer path={`/files/${d.id}`} mime={d.mime} title={t('Document')} onClose={() => setDoc(-1)} /> : null}
    </>
  );
}

// a photo kept with a record (own expense bill, payment proof): one "Bill" / "Document" chip
function DocChip({ type, id, label }: { type: OwnerType; id: number; label: string }) {
  const docs = useAttachments(type, id);
  const [doc, setDoc] = useState(-1);
  if (!docs.length) return null;
  const d = docs[doc];
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8 }}><ChipBtn icon="doc" label={label} onPress={() => setDoc(0)} /></View>
      {d ? <DocViewer path={`/files/${d.id}`} mime={d.mime} title={label} onClose={() => setDoc(-1)} /> : null}
    </>
  );
}

// opens the delete page: the entry, what its removal changes, and the reason (31 Dec)
const DEL = { advance: 'Delete advance', repayment: 'Delete repayment', purchase: 'Delete purchase' } as const;
function DeleteBtn({ kind, id, farmerId, onClose }: { kind: keyof typeof DEL; id: number; farmerId: number; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <IconBtn block tone="bad" icon="x" label={t(DEL[kind])} onPress={() => {
      onClose();
      router.push({ pathname: '/ledger/delete-entry', params: { kind, id: String(id), fid: String(farmerId) } });
    }} />
  );
}

// ── purchase from a farmer (s12b) ──
export function PurchaseSheet({ p, farmer, farmerId, canEdit, onClose }: { p: Purchase | null; farmer: string; farmerId: number; canEdit: boolean; onClose: () => void }) {
  const { t, lang } = useI18n();
  return (
    <Sheet visible={!!p} onClose={onClose} title={farmer} sub={p ? `${fdY(p.date, lang)} · ${t('Bill')} ${billNo(p.id)}` : ''}>
      {p ? (
        <>
          <LineTable lines={p.lines} />
          <SheetButtons type="purchase" id={p.id} details={[[t('Remarks'), p.remarks || '—']]} />
          {canEdit ? (
            <>
              <IconBtn block icon="pencil" label={t('Edit purchase')} onPress={() => { onClose(); router.push({ pathname: '/ledger/buy', params: { fid: String(farmerId), edit: String(p.id) } }); }} />
              <DeleteBtn kind="purchase" id={p.id} farmerId={farmerId} onClose={onClose} />
            </>
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}

// the change log of an edited advance, payment or repayment (.editlog)
export function EditLog({ edits }: { edits: Edit[] }) {
  const { t, lang } = useI18n();
  return (
    <>
      {edits.map((e, i) => (
        <View key={i} style={{ backgroundColor: '#FDF3E1', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10 }}>
          <T size={13} color="#7A4A00"><T w={700} size={13} color="#7A4A00">{t('Edited')}</T> · {e.by} · {fdY(String(e.at).slice(0, 10), lang)}</T>
          <T size={13} color="#7A4A00">{inr(e.fromAmount)} → {inr(e.toAmount)}{e.fromDate && e.fromDate !== e.toDate ? ` · ${fdY(e.fromDate, lang)} → ${fdY(e.toDate, lang)}` : ''}</T>
          <T size={13} color="#7A4A00">“{e.note}”</T>
        </View>
      ))}
    </>
  );
}

// ── an advance, payment or repayment (s12) ──
export type EntryKind = 'adv' | 'pay' | 'rep';
export interface Entry { id: number; date: string; amount: number; mode: string; purpose?: string | null; remarks: string | null; edits?: Edit[] }
const ETYPE: Record<EntryKind, string> = { adv: 'Advance given', pay: 'Payment to farmer', rep: 'Repayment' };
export function EntrySheet({ kind, x, farmer, farmerId, canEdit, onClose }: { kind: EntryKind; x: Entry | null; farmer: string; farmerId: number; canEdit: boolean; onClose: () => void }) {
  const { t, lang } = useI18n();
  return (
    <Sheet visible={!!x} onClose={onClose} title={x ? `${t(ETYPE[kind])} · ${inr(x.amount)}` : ''} sub={x ? `${farmer} · ${fdY(x.date, lang)}` : ''}>
      {x ? (
        <>
          <KvGrid rows={[[t('Payment mode'), t(x.mode)], x.purpose ? [t('Purpose'), t(x.purpose)] : null, x.remarks ? [t('Remarks'), x.remarks] : null]} />
          {kind !== 'rep' ? <DocChip type={kind === 'adv' ? 'advance' : 'payment'} id={x.id} label={t('Document')} /> : null}
          <EditLog edits={x.edits ?? []} />
          {canEdit ? (
            <IconBtn block icon="pencil" label={kind === 'pay' ? t('Edit payment') : kind === 'rep' ? t('Edit repayment') : t('Edit advance')} onPress={() => {
              onClose();
              router.push({ pathname: '/ledger/edit-entry', params: { kind: kind === 'adv' ? 'advance' : kind === 'rep' ? 'repayment' : 'payment', id: String(x.id), fid: String(farmerId), amount: String(x.amount), date: x.date, mode: x.mode } });
            }} />
          ) : null}
          {canEdit && kind !== 'pay' ? <DeleteBtn kind={kind === 'adv' ? 'advance' : 'repayment'} id={x.id} farmerId={farmerId} onClose={onClose} /> : null}
        </>
      ) : null}
    </Sheet>
  );
}

// ── an invoice to Dodla (supInvDw) ──
export function InvoiceSheet({ id, canEdit, onClose }: { id: number | null; canEdit: boolean; onClose: () => void }) {
  const { t, lang } = useI18n();
  const { token } = useSession();
  const [got, setI] = useState<InvoiceDetail | null>(null);
  useEffect(() => {
    if (id) api<InvoiceDetail>(`/invoices/${id}`, { token }).then(setI).catch(() => {});
  }, [id, token]);
  const i = got && got.id === id ? got : null;
  const go = () => { onClose(); router.push({ pathname: '/ledger/invoice', params: { id: String(id) } }); };
  return (
    <Sheet visible={!!id} onClose={onClose} title={i?.invNo ?? ' '} sub={i ? fdY(i.date, lang) : ''}>
      {!i ? <Loading /> : (
        <>
          <StatusBadge status={i.status} />
          <LineTable lines={i.lines} />
          {i.note && i.status !== 'Submitted' && (i.status !== 'Accepted' || i.acceptedValue < i.total) ? <Note title={t('Dodla says:')}>{i.note}</Note> : null}
          <SheetButtons type="invoice" id={i.id} details={[
            [t('Total invoice value'), inr(i.total)],
            ...(i.status === 'Accepted' ? [[t('Accepted'), `${qty(i.acceptedKg)} · ${inr(i.acceptedValue)}`] as [string, string]] : []),
            ...(i.remarks ? [[t('Remarks'), i.remarks] as [string, string]] : []),
          ]} />
          {i.status === 'Clarification needed' && canEdit ? <Btn label={t('Update and resend')} onPress={go} />
            : i.status === 'Submitted' && canEdit ? <Btn kind="plain" label={t('Edit invoice')} onPress={go} /> : null}
        </>
      )}
    </Sheet>
  );
}

// ── Own account rows: funds received, repayment to Dodla, own expense ──
export type OwnRow =
  | { k: 'recv'; id: number; date: string; amount: number; kind: 'advance' | 'settlement'; utr: string; purpose?: string | null }
  | { k: 'repd'; id: number; date: string; amount: number; mode: string; utr?: string | null; status: string; note?: string | null }
  | { k: 'own'; id: number; date: string; amount: number; category: string; mode: string; remarks: string | null };
export function OwnRowSheet({ x, onClose }: { x: OwnRow | null; onClose: () => void }) {
  const { t, lang } = useI18n();
  if (!x) return <Sheet visible={false} onClose={onClose} />;
  const sub = fdY(x.date, lang);
  if (x.k === 'own') return (
    <Sheet visible onClose={onClose} title={`${t('Own expense')} · ${inr(x.amount)}`} sub={sub}>
      <KvGrid rows={[[t('Category'), t(x.category)], x.mode ? [t('Payment mode'), t(x.mode)] : null, x.remarks ? [t('Remarks'), x.remarks] : null]} />
      <DocChip type="own_expense" id={x.id} label={t('Bill')} />
    </Sheet>
  );
  if (x.k === 'recv') return (
    <Sheet visible onClose={onClose} title={`${x.kind === 'advance' ? t('Funds from Dodla') : t('Settlement payment from Dodla')} · ${inr(x.amount)}`} sub={sub}>
      <KvGrid rows={[['UTR', x.utr, 'mono'], x.purpose ? [t('Purpose'), x.purpose] : null]} />
    </Sheet>
  );
  return (
    <Sheet visible onClose={onClose} title={`${t('Repayment to Dodla')} · ${inr(x.amount)}`} sub={sub}>
      <StatusBadge status={x.status} />
      <KvGrid rows={[[t('Payment mode'), t(x.mode)], x.utr ? [t('Bank reference / UTR'), x.utr, 'mono'] : null, x.note ? [t('Dodla says:'), x.note] : null]} />
      <DocChip type="supplier_repayment" id={x.id} label={t('Payment proof')} />
    </Sheet>
  );
}

export const muted = (s: string) => <T size={14.5} color={C.muted}>{s}</T>;
