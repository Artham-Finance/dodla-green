// The funds behind "Funds disbursed" on a supplier's ledger, date-wise (the
// prototype's mSupList; reference shot d11). A row opens its detail sheet.
// Items supplied and Repaid to Dodla were removed on 9 Dec 2026 (client).
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Empty, fdY, goBack, inr, MCard } from '@/components/staff/kit';
import { FundSheet, type FundRow } from '@/components/staff/money-sheets';
import { Back, ErrorBox, Loading, PageHead, Screen, T, Table } from '@/components/ui';
import { C } from '@/constants/theme';
import type { Books } from '@/lib/books';
import type { SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const desc = (a: { date: string; id: number }, b: { date: string; id: number }) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id);

export default function SupplierLedgerList() {
  const p = useLocalSearchParams<{ id: string }>();
  const sup = useLoad<SupplierDetail>(`/suppliers/${p.id}`);
  const books = useLoad<Books>(`/suppliers/${p.id}/books`);
  const [fund, setFund] = useState<FundRow | null>(null);
  const s = sup.data, b = books.data;
  const F = b ? b.funds.filter(f => f.kind === 'advance').sort(desc) : [];
  const rows = F.map(f => ({ key: `f${f.id}`, onPress: () => setFund(f as FundRow), cells: [<T key="d" size={14.5} color={C.muted}>{fdY(f.date)}</T>, f.utr || '', inr(f.amount)] }));

  return (
    <Screen onRefresh={books.reload} refreshing={!!b && books.loading}>
      <Back label={s?.name ?? 'Back'} onPress={() => goBack(`/suppliers/${p.id}`)} />
      <PageHead title="Funds disbursed" sub={s ? `${s.name} · ${s.code}` : ' '} />
      <ErrorBox>{sup.error || books.error}</ErrorBox>
      {!s || !b ? <Loading /> : (
        <MCard style={{ paddingBottom: 8 }}>
          {rows.length ? (
            <Table cols={[{ label: 'Date', flex: 1.15 }, { label: 'UTR', flex: 1.7 }, { label: 'Amount', right: true, flex: 1.15 }]} rows={rows} total={['Total', '', inr(F.reduce((t, f) => t + f.amount, 0))]} />
          ) : <Empty>No entries yet.</Empty>}
        </MCard>
      )}
      <FundSheet f={fund} supplier={s?.name ?? ''} onClose={() => setFund(null)} />
    </Screen>
  );
}
