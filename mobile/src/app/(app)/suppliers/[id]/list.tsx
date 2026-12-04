// The entries behind one line of a supplier's ledger, date-wise (the
// prototype's mSupList; reference shot d11). A row opens its detail sheet.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { InvoiceSheet } from '@/components/staff/invoice-sheet';
import { Empty, fdY, goBack, inr, MCard } from '@/components/staff/kit';
import { FundSheet, RepaymentSheet, type FundRow, type Rep } from '@/components/staff/money-sheets';
import { Back, ErrorBox, Loading, PageHead, Screen, T, Table, type TRow } from '@/components/ui';
import { C } from '@/constants/theme';
import type { Books } from '@/lib/books';
import type { SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

type K = 'recv' | 'supd' | 'repd';
const TITLE: Record<K, string> = { recv: 'Funds disbursed', supd: 'Items supplied', repd: 'Repaid to Dodla' };
const desc = (a: { date: string; id: number }, b: { date: string; id: number }) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id);

export default function SupplierLedgerList() {
  const p = useLocalSearchParams<{ id: string; k?: string }>();
  const k: K = p.k === 'supd' || p.k === 'repd' ? p.k : 'recv';
  const sup = useLoad<SupplierDetail>(`/suppliers/${p.id}`);
  const books = useLoad<Books>(`/suppliers/${p.id}/books`);
  const [fund, setFund] = useState<FundRow | null>(null);
  const [inv, setInv] = useState<number | null>(null);
  const [rep, setRep] = useState<Rep | null>(null);
  const s = sup.data, b = books.data;
  const pend = (st: string) => <T w={600} size={13} color={C.amber}>{st}</T>;

  let rows: (TRow & { v: number; ok: boolean })[] = [];
  if (s && b) {
    rows = k === 'recv'
      ? [...b.funds].sort(desc).map(f => ({ key: `f${f.id}`, v: f.amount, ok: true, onPress: () => setFund(f as FundRow), cells: [fdY(f.date), f.kind === 'advance' ? '' : <T key="s" size={13}>Settlement paid</T>, inr(f.amount)] }))
      : k === 'supd'
        ? [...b.invoices].sort(desc).map(i => ({ key: `i${i.id}`, v: i.status === 'Accepted' ? i.acceptedValue : i.total, ok: i.status === 'Accepted', onPress: () => setInv(i.id),
          cells: [fdY(i.date), <T key="s" size={13}>{i.invNo}{i.status === 'Accepted' ? '' : ' · '}{i.status === 'Accepted' ? null : pend(i.status === 'Submitted' ? 'Waiting' : i.status)}</T>, inr(i.status === 'Accepted' ? i.acceptedValue : i.total)] }))
        : [...b.repayments].sort(desc).map(r => ({ key: `r${r.id}`, v: r.amount, ok: r.status === 'Approved',
          onPress: () => setRep({ ...r, supplierId: s.id, supplier: s.name, utr: (r as { utr?: string }).utr }),
          cells: [fdY(r.date), r.status === 'Approved' ? '' : pend(r.status === 'Submitted' ? 'Waiting' : r.status), inr(r.amount)] }));
    rows = rows.map(r => ({ ...r, cells: [<T key="d" size={14.5} color={C.muted}>{r.cells[0] as string}</T>, r.cells[1], r.cells[2]] }));
  }
  const total = rows.filter(r => r.ok).reduce((t, r) => t + r.v, 0);

  return (
    <Screen onRefresh={books.reload} refreshing={!!b && books.loading}>
      <Back label={s?.name ?? 'Back'} onPress={() => goBack(`/suppliers/${p.id}`)} />
      <PageHead title={TITLE[k]} sub={s ? `${s.name} · ${s.code}` : ' '} />
      <ErrorBox>{sup.error || books.error}</ErrorBox>
      {!s || !b ? <Loading /> : (
        <MCard style={{ paddingBottom: 8 }}>
          {rows.length ? (
            <Table cols={[{ label: 'Date', flex: 1.15 }, { label: '', flex: 1.7 }, { label: 'Amount', right: true, flex: 1.15 }]} rows={rows} total={['Total', '', inr(total)]} />
          ) : <Empty>No entries yet.</Empty>}
        </MCard>
      )}
      <FundSheet f={fund} supplier={s?.name ?? ''} onClose={() => setFund(null)} />
      <InvoiceSheet id={inv} onClose={() => setInv(null)} onDone={books.reload} />
      <RepaymentSheet rep={rep} onClose={() => setRep(null)} onDone={books.reload} />
    </Screen>
  );
}
