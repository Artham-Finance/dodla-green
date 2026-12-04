// One month of purchases (prototype sBuysMon, 1 Dec; reference s05): all
// materials → bill-wise (Bill no. · Value · ⓘ); one material → date-wise lines
// (Date · Qty · Rate · Value · ⓘ). ⓘ opens the purchase sheet.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { BuyPicks, useBuyFilters, type Bought } from '@/components/sup/buys';
import { billNo, PurchaseSheet } from '@/components/sup/sheets';
import { Back, Card, ErrorBox, Loading, PageHead, Screen, T, Table } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { fdY, inr, mmy, monthOf, qty, rateMT } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { FarmerRow } from '@/lib/books';
import type { Masters } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { SuspendNote } from '@/components/sup/status';

export default function BuysMonth() {
  const { t, lang } = useI18n();
  const { me } = useSession();
  const { month } = useLocalSearchParams<{ month: string }>();
  const f = useBuyFilters();
  const { data, error } = useLoad<Bought[]>('/purchases');
  const { data: m } = useLoad<Masters>('/masters');
  const { data: fs } = useLoad<FarmerRow[]>('/farmers');
  const [open, setOpen] = useState<Bought | null>(null);
  const L = (data ?? []).filter(x => monthOf(x.date) === month && (!f.farm || String(x.farmerId) === f.farm) && (!f.mat || x.lines.some(l => l.materialId === f.mat)));
  const matName = m?.materials.find(x => x.id === f.mat)?.en, farmName = fs?.find(x => String(x.id) === f.farm)?.name;
  const sub = `${f.mat ? t(matName ?? f.mat) : t('All materials')} · ${f.farm ? farmName ?? '' : t('All farmers')}`;
  const muted = (s: string) => <T key="d" size={14.5} color={C.muted}>{s}</T>;
  let table = null;
  if (!f.mat) {
    table = <Table cols={[{ label: t('Bill no.'), flex: 2.6 }, { label: t('Value'), right: true, flex: 1.2 }]}
      rows={L.map(x => ({ key: String(x.id), cells: [<T key="b" mono size={14.5}>{billNo(x.id)}</T>, inr(x.value)], sub: [`${fdY(x.date, lang)} · ${x.farmer}`, null], onInfo: () => setOpen(x) }))}
      total={[t('Total'), inr(L.reduce((a, x) => a + x.value, 0))]} />;
  } else {
    const R = L.flatMap(x => x.lines.filter(l => l.materialId === f.mat).map((l, i) => ({ x, l, i })));
    table = <Table cols={[{ label: t('Date'), flex: 1.3 }, { label: t('Qty'), right: true }, { label: t('Rate'), right: true, flex: 1.2 }, { label: t('Value'), right: true, flex: 1.1 }]}
      rows={R.map(({ x, l, i }) => ({ key: `${x.id}-${i}`, cells: [muted(fdY(x.date, lang)), qty(l.kg ?? 0), rateMT(l.value, l.kg ?? 0), inr(l.value || 0)], sub: [x.farmer, null, null, null], onInfo: () => setOpen(x) }))}
      total={[t('Total'), qty(R.reduce((a, r) => a + (r.l.kg ?? 0), 0)), '', inr(R.reduce((a, r) => a + (r.l.value || 0), 0))]} />;
  }
  return (
    <Screen>
      <SuspendNote />
      <Back onPress={() => router.back()} />
      <PageHead title={mmy(month, lang)} sub={sub} />
      <BuyPicks mat={f.mat} farm={f.farm} set={f.set} />
      {!data ? (error ? <ErrorBox>{error}</ErrorBox> : <Loading />) : (
        <Card>{L.length ? table : <T color={C.muted} center style={{ paddingVertical: 22 }}>{t('Nothing bought this month.')}</T>}</Card>
      )}
      <PurchaseSheet p={open} farmer={open?.farmer ?? ''} farmerId={open?.farmerId ?? 0} canEdit={me?.status === 'Active'} onClose={() => setOpen(null)} />
    </Screen>
  );
}
