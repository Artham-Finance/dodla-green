// One month of a supplier's supply to Dodla (the prototype's mSupMonth;
// reference shot d13): all materials = invoice-wise; one material = its
// dated lines with rate. ⓘ opens the invoice.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { InvoiceSheet } from '@/components/staff/invoice-sheet';
import { curMonth, Empty, fd, goBack, inr, MCard, mmy, monthOf, qty, rateMT } from '@/components/staff/kit';
import { hasMat, type InvRow } from '@/components/staff/supply';
import { Back, ErrorBox, Loading, PageHead, Screen, Select, T, Table } from '@/components/ui';
import { C } from '@/constants/theme';
import type { Masters, SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export default function SupplierMonth() {
  const p = useLocalSearchParams<{ id: string; m?: string; mat?: string }>();
  const m = p.m && /^\d{4}-\d{2}$/.test(p.m) ? p.m : curMonth();
  const sup = useLoad<SupplierDetail>(`/suppliers/${p.id}`);
  const all = useLoad<InvRow[]>(`/invoices?supplierId=${p.id}`);
  const masters = useLoad<Masters>('/masters');
  const [mat, setMat] = useState(p.mat ?? '');
  const [open, setOpen] = useState<number | null>(null);
  const s = sup.data;
  const matName = masters.data?.materials.find(x => x.id === mat)?.en;
  const invs = (all.data ?? []).filter(i => i.status !== 'Rejected' && monthOf(i.date) === m && hasMat(i, mat))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));

  let table = null;
  if (!mat) {
    table = (
      <Table cols={[{ label: 'Invoice no.', flex: 1.6 }, { label: 'Value', right: true }]}
        rows={invs.map(i => ({
          key: String(i.id), onInfo: () => setOpen(i.id),
          cells: [
            <View key="n"><T mono size={14.5}>{i.invNo}</T><T size={13} color={C.muted}>{fd(i.date)}{i.status === 'Accepted' ? '' : ' · '}{i.status === 'Accepted' ? null : <T w={600} size={13} color={C.amber}>{i.status === 'Submitted' ? 'Waiting' : i.status}</T>}</T></View>,
            inr(i.total),
          ],
        }))}
        total={['Total', inr(invs.reduce((t, i) => t + i.total, 0))]} />
    );
  } else {
    const L = invs.flatMap(i => i.lines.filter(l => l.materialId === mat).map((l, n) => ({ i, l, n })));
    table = (
      <Table cols={[{ label: 'Date', flex: 1 }, { label: 'Qty', right: true, flex: 1.1 }, { label: 'Rate', right: true, flex: 1.4 }, { label: 'Value', right: true, flex: 1.3 }]}
        rows={L.map(({ i, l, n }) => ({ key: `${i.id}-${n}`, onInfo: () => setOpen(i.id), cells: [<T key="d" size={14.5} color={C.muted}>{fd(i.date)}</T>, qty(l.kg ?? 0), rateMT(l.value, l.kg ?? 0), l.value ? inr(l.value) : '—'] }))}
        total={['Total', qty(L.reduce((t, r) => t + (r.l.kg ?? 0), 0)), '', inr(L.reduce((t, r) => t + (r.l.value || 0), 0))]} />
    );
  }

  return (
    <Screen onRefresh={all.reload} refreshing={!!all.data && all.loading}>
      <Back label={s?.name ?? 'Back'} onPress={() => goBack(`/suppliers/${p.id}`)} />
      <PageHead title={mmy(m)} sub={s ? `${s.name} · ${mat ? matName ?? '' : 'All materials'} · supplied to Dodla` : ' '} />
      <Select value={mat} onChange={setMat} placeholder="Material" options={[{ value: '', label: 'All materials' }, ...(masters.data?.materials ?? []).map(x => ({ value: x.id, label: x.en }))]} />
      <ErrorBox>{all.error}</ErrorBox>
      {!all.data ? <Loading /> : <MCard style={{ paddingBottom: 8 }}>{invs.length ? table : <Empty>Nothing supplied this month.</Empty>}</MCard>}
      <InvoiceSheet id={open} onClose={() => setOpen(null)} onDone={all.reload} />
    </Screen>
  );
}
