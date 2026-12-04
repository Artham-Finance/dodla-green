// Supply by month (MREP.procurement; reference shots d07, d07b): the last six
// months of supply to Dodla; a month opens its sheet, by master supplier.
import { useState } from 'react';

import { curMonth, goBack, inrL, MCard, mmy, MRow, qty } from '@/components/staff/kit';
import { lastMonths, MonthSheet, supplyMonth, type InvRow, type LiveSup } from '@/components/staff/supply';
import { Back, ErrorBox, Loading, PageHead, Screen } from '@/components/ui';
import { useLoad } from '@/lib/use-load';

export default function SupplyReport() {
  const invs = useLoad<InvRow[]>('/invoices');
  const pos = useLoad<{ suppliers: LiveSup[] }>('/funds-position');
  const [m, setM] = useState<string | null>(null);
  const cur = curMonth();
  return (
    <Screen onRefresh={invs.reload} refreshing={!!invs.data && invs.loading}>
      <Back label="Reports" onPress={() => goBack('/reports')} />
      <PageHead title="Supply by month" sub="Supplied to Dodla, month by month" />
      <ErrorBox>{invs.error}</ErrorBox>
      {!invs.data ? <Loading /> : (
        <MCard>
          {lastMonths().map((mm, k) => {
            const d = supplyMonth(invs.data!, mm);
            return <MRow key={mm} first={k === 0} title={mmy(mm) + (mm === cur ? ' · now' : '')} sub={d.invVal ? 'Invoice value ' + inrL(d.invVal) : 'No invoices'} fig={qty(d.supplied)} onPress={() => setM(mm)} />;
          })}
        </MCard>
      )}
      <MonthSheet m={m} invs={invs.data ?? []} sups={pos.data?.suppliers ?? []} onMonth={setM} onClose={() => setM(null)} />
    </Screen>
  );
}
