// Recent activity (staff tab between Home and Reports; client request,
// 10 Dec 2026): everything master suppliers record, newest first, with two
// filters that work together (master supplier, transaction type). A row
// opens the entry's full details.
import { useState } from 'react';

import { ActivitySheet, type ActivityItem } from '@/components/staff/activity-sheet';
import { Empty, fdY, inr, MCard, MRow, plural } from '@/components/staff/kit';
import { Btn, ErrorBox, IconTile, Loading, PageHead, Screen, Select } from '@/components/ui';
import type { IconName } from '@/constants/icons';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import type { SupplierSummary } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const TYPES = [
  ['', 'All transactions'], ['farmer', 'Farmer added'], ['pay', 'Payment to farmer'], ['purchase', 'Purchase from farmer'],
  ['fund', 'Funds received from Dodla'], ['own_expense', 'Own expenses'], ['farmer_repayment', 'Repayment by farmer'],
] as const;
type TypeKey = (typeof TYPES)[number][0];
const LABEL: Record<string, string> = Object.fromEntries(TYPES.filter(([k]) => k));
// one icon per type, the same ones suppliers see in their + menu: green for
// farmer transactions, grey for the supplier's own money with Dodla
const ICON: Record<string, [IconName, boolean]> = {
  farmer: ['userplus', false], pay: ['cash', false], purchase: ['plant', false], farmer_repayment: ['refund', false],
  fund: ['rupee', true], own_expense: ['purse', true],
};
const PAGE = 50;

export default function Activity() {
  const { token } = useSession();
  const sups = useLoad<SupplierSummary[]>('/suppliers');
  const [sid, setSid] = useState('');
  const [type, setType] = useState<TypeKey>('');
  const qs = `${sid ? '&supplierId=' + sid : ''}${type ? '&type=' + type : ''}`;
  const first = useLoad<{ total: number; items: ActivityItem[] }>(`/activity?limit=${PAGE}${qs}`);
  // later pages, added by "Show more"; they belong to the first page they were
  // loaded after, so new filters or a reload start from the top again
  const [more, setMore] = useState<{ after: unknown; items: ActivityItem[] }>({ after: null, items: [] }), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [open, setOpen] = useState<ActivityItem | null>(null);

  const list = [...(first.data?.items ?? []), ...(more.after === first.data ? more.items : [])], total = first.data?.total ?? 0;
  const loadMore = async () => {
    setBusy(true); setErr('');
    try { const r = await api<{ items: ActivityItem[] }>(`/activity?limit=${PAGE}&offset=${list.length}${qs}`, { token }); const base = first.data, now = list.slice((base?.items ?? []).length); setMore({ after: base, items: [...now, ...r.items] }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const supOpts = (sups.data ?? []).filter(s => s.status === 'Active' || s.status === 'Suspended');
  const supName = supOpts.find(s => String(s.id) === sid)?.name;

  return (
    <Screen onRefresh={first.reload} refreshing={!!first.data && first.loading}>
      <PageHead title="Recent activity" sub={first.data ? `${plural(total, 'entry', 'entries')} · ${supName ?? 'all master suppliers'}` : 'Everything master suppliers record, newest first'} />
      <Select value={sid} onChange={setSid} placeholder="Master supplier"
        options={[{ value: '', label: 'All master suppliers' }, ...supOpts.map(s => ({ value: String(s.id), label: `${s.name} · ${s.code}` }))]} />
      <Select value={type} onChange={setType} placeholder="Transaction type" options={TYPES.map(([value, label]) => ({ value, label }))} />
      <ErrorBox>{first.error}</ErrorBox>
      {!first.data ? <Loading /> : (
        <MCard>
          {list.length ? list.map((x, k) => (
            <MRow key={x.kind + x.id} first={k === 0} onPress={() => setOpen(x)}
              left={ICON[x.type] ? <IconTile name={ICON[x.type][0]} grey={ICON[x.type][1]} /> : undefined}
              title={`${LABEL[x.type] ?? x.type}${x.farmer ? ' · ' + x.farmer : ''}`}
              sub={`${fdY(x.date)} · ${x.supplier}${x.by && x.type !== 'fund' ? ' · by ' + x.by : ''}${x.description ? '\n' + x.description : ''}`}
              fig={x.amount != null ? inr(x.amount) : undefined}
              figColor={x.type === 'fund' ? C.fundIn : undefined} />
          )) : <Empty>No activity matches.</Empty>}
        </MCard>
      )}
      <ErrorBox>{err}</ErrorBox>
      {first.data && list.length < total ? <Btn kind="ghost" label={`Show more · ${total - list.length} not shown`} busy={busy} onPress={loadMore} /> : null}
      <ActivitySheet item={open} onClose={() => setOpen(null)} />
    </Screen>
  );
}
