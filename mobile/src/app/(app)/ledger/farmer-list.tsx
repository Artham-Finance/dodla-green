// One statement line of a farmer, date-wise (prototype sFlist). Reference: s11.
import { router, useLocalSearchParams } from 'expo-router';

import { FarmerListTable, FLIST, type ListKind } from '@/components/farmer-view';
import { Back, Card, ErrorBox, Loading, PageHead, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import type { FarmerPage } from '@/lib/books';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { SuspendNote } from '@/components/sup/status';

export default function FarmerList() {
  const { t } = useI18n();
  const { me } = useSession();
  const p = useLocalSearchParams<{ id: string; k?: string }>();
  const k: ListKind = p.k && p.k in FLIST ? (p.k as ListKind) : 'adv';
  const { data: d, error, reload, loading } = useLoad<FarmerPage>(`/farmers/${p.id}`);
  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <SuspendNote />
      <Back onPress={() => router.back()} />
      <PageHead title={t(FLIST[k])} sub={d ? `${d.farmer.name} · ${d.farmer.code}` : ' '} />
      {d ? <Card><FarmerListTable d={d} k={k} canEdit={me?.status === 'Active'} /></Card> : error ? <ErrorBox>{error}</ErrorBox> : <Loading />}
    </Screen>
  );
}
