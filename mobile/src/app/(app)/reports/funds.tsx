// Funds position (MREP.funds; reference shot d06): four small totals, then
// one row per master supplier: sent and given to farmers on the sub-line,
// funds available. Settlement was removed on 9 Dec 2026 (client).
import { router } from 'expo-router';

import { goBack, inrL, MCard, MRow, Empty } from '@/components/staff/kit';
import { Back, ErrorBox, Loading, PageHead, Screen, Tile, Tiles } from '@/components/ui';
import { C } from '@/constants/theme';
import { useLoad } from '@/lib/use-load';

interface Pos {
  totals: { disbursed: number; advancesGiven: number; repaidByFarmers: number; toFarmers: number; ownExpenses: number; available: number };
  suppliers: { id: number; name: string; available: number; disbursed: number; advancesGiven: number; repaidByFarmers: number }[];
}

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
            <Tile label="Given to farmers" value={inrL(p.totals.advancesGiven)} />
          </Tiles>
          <Tiles>
            <Tile label="Repaid by farmers" value={inrL(p.totals.repaidByFarmers)} />
            <Tile label="Own expenses" value={inrL(p.totals.ownExpenses)} />
          </Tiles>
          <Tiles>
            <Tile label="Available" value={inrL(p.totals.available)} />
          </Tiles>
          <MCard>
            {p.suppliers.length ? p.suppliers.map((x, k) => (
              <MRow key={x.id} first={k === 0} title={x.name} sub={'Sent ' + inrL(x.disbursed) + ' · to farmers ' + inrL(x.advancesGiven)} fig={inrL(x.available)} figColor={x.available < 0 ? C.bad : undefined}
                onPress={() => router.push(`/suppliers/${x.id}`)} />
            )) : <Empty>No active master suppliers yet.</Empty>}
          </MCard>
        </>
      )}
    </Screen>
  );
}
