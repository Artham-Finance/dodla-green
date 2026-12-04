// Funds position (MREP.funds; reference shot d06): four small totals, then
// one row per master supplier: settlement on the sub-line, funds available.
import { router } from 'expo-router';

import { goBack, inrL, MCard, MRow, Empty } from '@/components/staff/kit';
import { Back, ErrorBox, Loading, PageHead, Screen, Tile, Tiles } from '@/components/ui';
import { C } from '@/constants/theme';
import { useLoad } from '@/lib/use-load';

interface Pos {
  totals: { disbursed: number; toFarmers: number; ownExpenses: number; available: number };
  suppliers: { id: number; name: string; available: number; net: number }[];
}
const stShort = (net: number) => (net >= 1 ? 'Dodla owes ' + inrL(net) : net <= -1 ? 'Advance with supplier ' + inrL(-net) : 'Settled');

export default function FundsReport() {
  const { data: p, error, loading, reload } = useLoad<Pos>('/funds-position');
  return (
    <Screen onRefresh={reload} refreshing={!!p && loading}>
      <Back label="Reports" onPress={() => goBack('/reports')} />
      <PageHead title="Funds position" sub="Dodla funds still with each master supplier" />
      <ErrorBox>{error}</ErrorBox>
      {!p ? <Loading /> : (
        <>
          <Tiles>
            <Tile label="Disbursed" value={inrL(p.totals.disbursed)} />
            <Tile label="To farmers" value={inrL(p.totals.toFarmers)} />
          </Tiles>
          <Tiles>
            <Tile label="Own expenses" value={inrL(p.totals.ownExpenses)} />
            <Tile label="Available" value={inrL(p.totals.available)} />
          </Tiles>
          <MCard>
            {p.suppliers.length ? p.suppliers.map((x, k) => (
              <MRow key={x.id} first={k === 0} title={x.name} sub={stShort(x.net)} fig={inrL(x.available)} figColor={x.available < 0 ? C.bad : undefined}
                onPress={() => router.push(`/suppliers/${x.id}`)} />
            )) : <Empty>No active master suppliers yet.</Empty>}
          </MCard>
        </>
      )}
    </Screen>
  );
}
