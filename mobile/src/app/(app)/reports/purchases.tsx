// Bought from farmers (MREP.purchases), added for staff on 9 Dec 2026: every
// purchase a master supplier recorded from its farmers, newest first, with a
// master supplier picker and an optional month (from Procurement by month).
// Tap a row for the purchase sheet.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { fd, goBack, inrL, MCard, mmy, MRow, qty, Empty } from '@/components/staff/kit';
import { inMonth, totals, type PurchaseRow } from '@/components/staff/purchases';
import { PurchaseSheet } from '@/components/sup/sheets';
import { Back, ErrorBox, Loading, PageHead, Screen, Select } from '@/components/ui';
import { useLoad } from '@/lib/use-load';

export default function PurchasesReport() {
  const { m } = useLocalSearchParams<{ m?: string }>();
  const buys = useLoad<PurchaseRow[]>('/purchases');
  const [sid, setSid] = useState('');
  const [open, setOpen] = useState<PurchaseRow | null>(null);
  const all = buys.data ?? [];
  const sups = [...new Map(all.map(p => [String(p.supplierId), p.supplier])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const L = (m ? inMonth(all, m) : all).filter(p => !sid || String(p.supplierId) === sid);
  const tot = totals(L);
  return (
    <Screen onRefresh={buys.reload} refreshing={!!buys.data && buys.loading}>
      <Back label="Reports" onPress={() => goBack('/reports')} />
      <PageHead title={m ? `Bought from farmers · ${mmy(m)}` : 'Bought from farmers'} sub={buys.data ? `${qty(tot.kg)} · ${inrL(tot.value)} in ${L.length} purchase${L.length === 1 ? '' : 's'}` : ' '} />
      <Select value={sid} onChange={setSid} placeholder="Master supplier" options={[{ value: '', label: 'All master suppliers' }, ...sups.map(([v, label]) => ({ value: v, label }))]} />
      <ErrorBox>{buys.error}</ErrorBox>
      {!buys.data ? <Loading /> : (
        <MCard>
          {L.length ? L.map((p, k) => (
            <MRow key={p.id} first={k === 0} title={p.farmer} sub={`${qty(p.kg)} ${p.lines.map(l => l.material).filter(Boolean).join(', ').toLowerCase()} · ${fd(p.date)}${sid ? '' : ' · ' + p.supplier}`} fig={inrL(p.value)} onPress={() => setOpen(p)} />
          )) : <Empty>No purchases yet.</Empty>}
        </MCard>
      )}
      <PurchaseSheet p={open} farmer={open?.farmer ?? ''} farmerId={open?.farmerId ?? 0} canEdit={false} onClose={() => setOpen(null)} />
    </Screen>
  );
}
