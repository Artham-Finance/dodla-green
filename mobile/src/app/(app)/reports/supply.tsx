// Procurement by month (MREP.procurement): the last six months of what master
// suppliers bought from their farmers. A month opens Bought from farmers for
// that month. Supply to Dodla (invoices) was removed on 9 Dec 2026 (client).
import { router } from 'expo-router';

import { curMonth, goBack, inrL, MCard, mmy, MRow, qty } from '@/components/staff/kit';
import { inMonth, totals, type PurchaseRow } from '@/components/staff/purchases';
import { lastMonths } from '@/components/staff/supply';
import { Back, ErrorBox, Loading, PageHead, Screen } from '@/components/ui';
import { useLoad } from '@/lib/use-load';

export default function ProcurementReport() {
  const buys = useLoad<PurchaseRow[]>('/purchases');
  const cur = curMonth();
  return (
    <Screen onRefresh={buys.reload} refreshing={!!buys.data && buys.loading}>
      <Back label="Reports" onPress={() => goBack('/reports')} />
      <PageHead title="Procurement by month" sub="Bought by master suppliers from their farmers" />
      <ErrorBox>{buys.error}</ErrorBox>
      {!buys.data ? <Loading /> : (
        <MCard>
          {lastMonths().map((mm, k) => {
            const L = inMonth(buys.data!, mm), d = totals(L);
            return <MRow key={mm} first={k === 0} title={mmy(mm) + (mm === cur ? ' · now' : '')} sub={L.length ? 'Value ' + inrL(d.value) : 'No purchases'} fig={qty(d.kg)}
              onPress={() => router.push({ pathname: '/reports/purchases', params: { m: mm } })} />;
          })}
        </MCard>
      )}
    </Screen>
  );
}
