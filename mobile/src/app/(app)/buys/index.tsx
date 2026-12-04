// Items bought from farmers (prototype sBuys, 1 Dec; reference s04): Material
// and Farmer filters, then the last six months (Month · Quantity · Value, MT
// and lakhs) with a total. A month opens its purchases.
import { router } from 'expo-router';

import { BuyPicks, part, useBuyFilters, type Bought } from '@/components/sup/buys';
import { Back, Card, ErrorBox, Loading, PageHead, Screen, Table } from '@/components/ui';
import { addMonths, lakhs, mmy, monthOf, qty, todayIST } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { SuspendNote } from '@/components/sup/status';

export default function Buys() {
  const { t, lang } = useI18n();
  const f = useBuyFilters();
  const { data, error, reload, loading } = useLoad<Bought[]>('/purchases');
  const { data: s } = useLoad<SupplierDetail>('/me/supplier');
  const L = (data ?? []).filter(x => !f.farm || String(x.farmerId) === f.farm);
  const cur = monthOf(todayIST());
  const ms = [0, -1, -2, -3, -4, -5].map(o => {
    const m = addMonths(cur, o), M = L.filter(x => monthOf(x.date) === m);
    return { m, kg: M.reduce((a, x) => a + part(x, f.mat, 'kg'), 0), v: M.reduce((a, x) => a + part(x, f.mat, 'value'), 0) };
  });
  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <SuspendNote />
      <Back onPress={() => router.back()} />
      <PageHead title={t('Items bought from farmers')} sub={s ? s.tradeName || s.name : ' '} />
      <BuyPicks mat={f.mat} farm={f.farm} set={f.set} />
      {!data ? (error ? <ErrorBox>{error}</ErrorBox> : <Loading />) : (
        <Card>
          <Table cols={[{ label: t('Month') }, { label: t('Quantity'), right: true }, { label: t('Value'), right: true }]}
            rows={ms.map(d => ({ key: d.m, cells: [mmy(d.m, lang), d.kg ? qty(d.kg) : '—', d.v ? lakhs(d.v) : '—'], onPress: d.kg || d.v ? () => router.push(`/buys/${d.m}`) : undefined }))}
            total={[t('Total'), qty(ms.reduce((a, d) => a + d.kg, 0)), lakhs(ms.reduce((a, d) => a + d.v, 0))]} />
        </Card>
      )}
    </Screen>
  );
}
