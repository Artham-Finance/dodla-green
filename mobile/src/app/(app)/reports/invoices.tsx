// Supplies and invoices (MREP.invoices; reference shot d08): status and
// material pickers, one row per invoice; a row opens the invoice sheet.
import { useState } from 'react';

import { InvoiceSheet } from '@/components/staff/invoice-sheet';
import { Empty, fd, goBack, inrL, MCard, MRow, qty } from '@/components/staff/kit';
import { hasMat, matPart, type InvRow } from '@/components/staff/supply';
import { Back, ErrorBox, Loading, PageHead, Screen, Select } from '@/components/ui';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

type F = 'open' | 'Accepted' | 'Rejected' | 'all';
const BY: Record<F, (i: InvRow) => boolean> = {
  open: i => i.status === 'Submitted' || i.status === 'Clarification needed',
  Accepted: i => i.status === 'Accepted', Rejected: i => i.status === 'Rejected', all: () => true,
};

export default function InvoiceReport() {
  const invs = useLoad<InvRow[]>('/invoices');
  const masters = useLoad<Masters>('/masters');
  const [f, setF] = useState<F>('all');
  const [mat, setMat] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const all = invs.data ?? [], n = (k: F) => all.filter(BY[k]).length;
  const list = all.filter(i => BY[f](i) && hasMat(i, mat)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  return (
    <Screen onRefresh={invs.reload} refreshing={!!invs.data && invs.loading}>
      <Back label="Reports" onPress={() => goBack('/reports')} />
      <PageHead title="Supplies and invoices" sub="Invoices from master suppliers for items sent to Dodla" />
      <Select value={f} onChange={setF} placeholder="Status" options={[
        { value: 'open', label: `Waiting for acceptance · ${n('open')}` }, { value: 'Accepted', label: `Accepted · ${n('Accepted')}` },
        { value: 'Rejected', label: `Rejected · ${n('Rejected')}` }, { value: 'all', label: `All · ${n('all')}` },
      ]} />
      <Select value={mat} onChange={setMat} placeholder="Material" options={[{ value: '', label: 'All materials' }, ...(masters.data?.materials ?? []).map(m => ({ value: m.id, label: m.en }))]} />
      <ErrorBox>{invs.error}</ErrorBox>
      {!invs.data ? <Loading /> : (
        <MCard>
          {list.length ? list.map((i, k) => (
            <MRow key={i.id} first={k === 0} mono title={i.invNo} onPress={() => setOpen(i.id)}
              sub={`${i.supplier} · ${qty(matPart(i, mat, 'kg'))} · ${fd(i.date)}${f === 'all' ? ' · ' + i.status : ''}`} fig={inrL(i.total)} />
          )) : <Empty>No invoices here.</Empty>}
        </MCard>
      )}
      <InvoiceSheet id={open} onClose={() => setOpen(null)} onDone={invs.reload} />
    </Screen>
  );
}
