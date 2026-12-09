// Approvals on a phone (the prototype's mApprovals; reference shot d02):
// "‹ Home", the count, then new master supplier registrations. Invoices and
// repayments to Dodla were removed on 9 Dec 2026 (client), so only
// registrations wait on staff. A new supplier opens its KYC page.
import { router } from 'expo-router';

import { goBack, MCard, MRow, plural } from '@/components/staff/kit';
import { Back, ErrorBox, Loading, PageHead, Screen } from '@/components/ui';
import type { SupplierSummary } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export default function Approvals() {
  const sups = useLoad<SupplierSummary[]>('/suppliers?status=Pending');
  const n = sups.data?.length ?? 0;

  return (
    <Screen onRefresh={sups.reload} refreshing={!!sups.data && sups.loading}>
      <Back label="Home" onPress={() => goBack('/')} />
      <PageHead title="Approvals" sub={sups.data ? (n ? `${plural(n, 'item waiting', 'items waiting')}. Tap one to see it, then approve or reject.` : 'Nothing is waiting for you.') : ' '} />
      <ErrorBox>{sups.error}</ErrorBox>
      {!sups.data ? <Loading /> : n ? (
        <MCard title={`Suppliers · ${n}`}>
          {sups.data.map((x, k) => <MRow key={x.id} first={k === 0} title={x.name} sub={`New registration · ${x.district || x.city || '—'}`} onPress={() => router.push(`/suppliers/${x.id}/kyc`)} />)}
        </MCard>
      ) : null}
    </Screen>
  );
}
