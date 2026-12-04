// Master suppliers report (MREP.suppliers; reference shot d05): a status
// picker with counts, one row per supplier with the funds still available
// with it. "Register ›" for Admin and Management.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { RegisterSheet } from '@/components/staff/forms';
import { goBack, inrL, MCard, MRow, Sub, Empty } from '@/components/staff/kit';
import { Back, ErrorBox, LinkArrow, Loading, PageHead, Screen, Select, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { can } from '@/lib/perm';
import type { SupplierStatus, SupplierSummary } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

type F = 'All' | SupplierStatus;
interface Pos { suppliers: { id: number; available: number }[] }

export default function SupplierReport() {
  const { me } = useSession();
  const p = useLocalSearchParams<{ status?: string; form?: string }>();
  const [f, setF] = useState<F>((p.status as F) || 'All');
  const [reg, setReg] = useState(p.form === 'new');
  const list = useLoad<SupplierSummary[]>('/suppliers');
  const pos = useLoad<Pos>('/funds-position');
  const all = list.data ?? [], cnt = (st: SupplierStatus) => all.filter(x => x.status === st).length;
  const avail = new Map(pos.data?.suppliers.map(x => [x.id, x.available]));
  const rows = all.filter(x => f === 'All' || x.status === f).sort((a, b) => (a.status === 'Pending' ? 0 : 1) - (b.status === 'Pending' ? 0 : 1));

  return (
    <Screen onRefresh={() => { list.reload(); pos.reload(); }} refreshing={!!list.data && list.loading}>
      <Back label="Reports" onPress={() => goBack('/reports')} />
      <PageHead title="Master suppliers" sub="Funds still available with each"
        right={can(me, 'decide') ? <LinkArrow label="Register" onPress={() => setReg(true)} /> : undefined} />
      <Select value={f} onChange={setF} placeholder="Status" options={[
        { value: 'All', label: `All · ${all.length}` }, { value: 'Pending', label: `Waiting for approval · ${cnt('Pending')}` },
        { value: 'Active', label: `Active · ${cnt('Active')}` }, { value: 'Suspended', label: `Suspended · ${cnt('Suspended')}` },
        { value: 'Rejected', label: `Rejected · ${cnt('Rejected')}` },
      ]} />
      <ErrorBox>{list.error}</ErrorBox>
      {!list.data ? <Loading /> : (
        <MCard>
          {rows.length ? rows.map((x, k) => (
            <MRow key={x.id} first={k === 0} title={x.name} onPress={() => router.push(`/suppliers/${x.id}`)}
              sub={<Sub>{x.code}{x.district ? ` · ${x.district}` : ''}{x.status === 'Active' ? '' : ' · '}{x.status === 'Active' ? null : <T w={700} size={12.5} color={C.muted}>{x.status === 'Pending' ? 'Waiting for approval' : x.status}</T>}</Sub>}
              fig={x.status === 'Pending' || x.status === 'Rejected' ? undefined : inrL(avail.get(x.id) ?? 0)}
              figColor={(avail.get(x.id) ?? 0) < 0 ? C.bad : undefined} />
          )) : <Empty>No master suppliers here.</Empty>}
        </MCard>
      )}
      {can(me, 'decide') ? <RegisterSheet open={reg} onClose={() => setReg(false)} onDone={() => { setReg(false); list.reload(); pos.reload(); }} /> : null}
    </Screen>
  );
}
