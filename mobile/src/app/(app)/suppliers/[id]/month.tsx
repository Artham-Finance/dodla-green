// One month of a supplier's purchases from its farmers (the prototype's
// mSupMonth; reference shot d13): all materials = purchase-wise; one material
// = its dated lines with rate. ⓘ opens the purchase. Supply to Dodla
// (invoices) was removed on 9 Dec 2026 (client).
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { curMonth, Empty, fd, goBack, inr, MCard, mmy, monthOf, qty, rateMT } from '@/components/staff/kit';
import type { PurchaseRow } from '@/components/staff/purchases';
import { PurchaseSheet } from '@/components/sup/sheets';
import { Back, ErrorBox, Loading, PageHead, Screen, Select, T, Table } from '@/components/ui';
import { C } from '@/constants/theme';
import type { Masters, SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export default function SupplierMonth() {
  const p = useLocalSearchParams<{ id: string; m?: string; mat?: string }>();
  const m = p.m && /^\d{4}-\d{2}$/.test(p.m) ? p.m : curMonth();
  const sup = useLoad<SupplierDetail>(`/suppliers/${p.id}`);
  const all = useLoad<PurchaseRow[]>(`/purchases?supplierId=${p.id}`);
  const masters = useLoad<Masters>('/masters');
  const [mat, setMat] = useState(p.mat ?? '');
  const [open, setOpen] = useState<PurchaseRow | null>(null);
  const s = sup.data;
  const matName = masters.data?.materials.find(x => x.id === mat)?.en;
  const buys = (all.data ?? []).filter(b => monthOf(b.date) === m && (!mat || b.lines.some(l => l.materialId === mat)))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));

  let table = null;
  if (!mat) {
    table = (
      <Table cols={[{ label: 'Farmer', flex: 1.6 }, { label: 'Value', right: true }]}
        rows={buys.map(b => ({
          key: String(b.id), onInfo: () => setOpen(b),
          cells: [<View key="n"><T size={14.5}>{b.farmer}</T><T size={13} color={C.muted}>{fd(b.date)} · {qty(b.kg)}</T></View>, inr(b.value)],
        }))}
        total={['Total', inr(buys.reduce((t, b) => t + (Number(b.value) || 0), 0))]} />
    );
  } else {
    const L = buys.flatMap(b => b.lines.filter(l => l.materialId === mat).map((l, n) => ({ b, l, n })));
    table = (
      <Table cols={[{ label: 'Date', flex: 1 }, { label: 'Qty', right: true, flex: 1.1 }, { label: 'Rate', right: true, flex: 1.4 }, { label: 'Value', right: true, flex: 1.3 }]}
        rows={L.map(({ b, l, n }) => ({ key: `${b.id}-${n}`, onInfo: () => setOpen(b), cells: [<T key="d" size={14.5} color={C.muted}>{fd(b.date)}</T>, qty(l.kg ?? 0), rateMT(l.value, l.kg ?? 0), l.value ? inr(l.value) : '—'] }))}
        total={['Total', qty(L.reduce((t, r) => t + (r.l.kg ?? 0), 0)), '', inr(L.reduce((t, r) => t + (r.l.value || 0), 0))]} />
    );
  }

  return (
    <Screen onRefresh={all.reload} refreshing={!!all.data && all.loading}>
      <Back label={s?.name ?? 'Back'} onPress={() => goBack(`/suppliers/${p.id}`)} />
      <PageHead title={mmy(m)} sub={s ? `${s.name} · ${mat ? matName ?? '' : 'All materials'} · bought from farmers` : ' '} />
      <Select value={mat} onChange={setMat} placeholder="Material" options={[{ value: '', label: 'All materials' }, ...(masters.data?.materials ?? []).map(x => ({ value: x.id, label: x.en }))]} />
      <ErrorBox>{all.error}</ErrorBox>
      {!all.data ? <Loading /> : <MCard style={{ paddingBottom: 8 }}>{buys.length ? table : <Empty>Nothing bought this month.</Empty>}</MCard>}
      <PurchaseSheet p={open} farmer={open?.farmer ?? ''} farmerId={open?.farmerId ?? 0} canEdit={false} onClose={() => setOpen(null)} />
    </Screen>
  );
}
