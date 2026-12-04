// Approvals on a phone (the prototype's mApprovals; reference shot d02):
// "‹ Home", the count, then one card per kind (Repayments, Invoices,
// Suppliers). An invoice or repayment opens its sheet; a new supplier opens
// its KYC page.
import { router } from 'expo-router';
import { useState } from 'react';

import { InvoiceSheet } from '@/components/staff/invoice-sheet';
import { goBack, inr, MCard, MRow, plural, qty } from '@/components/staff/kit';
import { RepaymentSheet, type Rep } from '@/components/staff/money-sheets';
import type { InvRow } from '@/components/staff/supply';
import { Back, ErrorBox, Loading, PageHead, Screen } from '@/components/ui';
import type { SupplierSummary } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export default function Approvals() {
  const sub = useLoad<InvRow[]>('/invoices?status=Submitted');
  const clar = useLoad<InvRow[]>('/invoices?status=Clarification%20needed');
  const reps = useLoad<Rep[]>('/dodla-repayments?status=Submitted');
  const sups = useLoad<SupplierSummary[]>('/suppliers?status=Pending');
  const [inv, setInv] = useState<number | null>(null);
  const [rep, setRep] = useState<Rep | null>(null);
  const reload = () => { sub.reload(); clar.reload(); reps.reload(); sups.reload(); };
  const ready = sub.data && clar.data && reps.data && sups.data;
  const invs = [...(sub.data ?? []), ...(clar.data ?? [])];
  const n = invs.length + (reps.data?.length ?? 0) + (sups.data?.length ?? 0);

  return (
    <Screen onRefresh={reload} refreshing={!!ready && (sub.loading || reps.loading)}>
      <Back label="Home" onPress={() => goBack('/')} />
      <PageHead title="Approvals" sub={ready ? (n ? `${plural(n, 'item waiting', 'items waiting')}. Tap one to see it, then approve or reject.` : 'Nothing is waiting for you.') : ' '} />
      <ErrorBox>{sub.error || reps.error || sups.error}</ErrorBox>
      {!ready ? <Loading /> : (
        <>
          {reps.data!.length ? (
            <MCard title={`Repayments · ${reps.data!.length}`}>
              {reps.data!.map((r, k) => <MRow key={r.id} first={k === 0} title={r.supplier} sub={`Repayment to Dodla · ${r.mode}`} fig={inr(r.amount)} onPress={() => setRep(r)} />)}
            </MCard>
          ) : null}
          {invs.length ? (
            <MCard title={`Invoices · ${invs.length}`}>
              {invs.map((i, k) => <MRow key={i.id} first={k === 0} title={i.invNo} sub={`${i.supplier} · ${qty(i.kg)}${i.status === 'Clarification needed' ? ' · asked for details' : ''}`} fig={inr(i.total)} onPress={() => setInv(i.id)} />)}
            </MCard>
          ) : null}
          {sups.data!.length ? (
            <MCard title={`Suppliers · ${sups.data!.length}`}>
              {sups.data!.map((x, k) => <MRow key={x.id} first={k === 0} title={x.name} sub={`New registration · ${x.district || x.city || '—'}`} onPress={() => router.push(`/suppliers/${x.id}/kyc`)} />)}
            </MCard>
          ) : null}
        </>
      )}
      <InvoiceSheet id={inv} onClose={() => setInv(null)} onDone={reload} />
      <RepaymentSheet rep={rep} onClose={() => setRep(null)} onDone={reload} />
    </Screen>
  );
}
