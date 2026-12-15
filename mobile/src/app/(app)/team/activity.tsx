// Team activity (main login only, 15 Dec 2026): everything recorded for the
// business, newest first, with who entered it; filter by person and type.
// A row opens the farmer's ledger, or the own-expense list.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Empty, MCard, MRow } from '@/components/staff/kit';
import { Back, Btn, ErrorBox, IconTile, Loading, Note, PageHead, Screen, Select } from '@/components/ui';
import type { IconName } from '@/constants/icons';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { fdY, inr } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Team } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const TYPES = [
  ['', 'All transactions'], ['farmer', 'Farmer added'], ['pay', 'Payment to farmer'], ['purchase', 'Purchase from farmer'],
  ['farmer_repayment', 'Repayment by farmer'], ['own_expense', 'Own expenses'], ['fund', 'Funds received from Dodla'],
] as const;
type TypeKey = (typeof TYPES)[number][0];
const LABEL: Record<string, string> = Object.fromEntries(TYPES.filter(([k]) => k));
const ICON: Record<string, [IconName, boolean]> = {
  farmer: ['userplus', false], pay: ['cash', false], purchase: ['plant', false], farmer_repayment: ['refund', false],
  fund: ['rupee', true], own_expense: ['purse', true],
};
const PAGE = 50;

interface Item { type: string; kind: string; id: number; farmerId: number | null; farmer: string | null; date: string; amount: number | null; by: string | null; description: string }

export default function TeamActivity() {
  const { me, token } = useSession();
  const { t, lang } = useI18n();
  const owner = me?.kind === 'supplier' && me.owner !== false;
  const params = useLocalSearchParams<{ by?: string }>();
  const team = useLoad<Team>(owner ? '/me/team' : null);
  const [by, setBy] = useState(params.by ?? '');
  const [type, setType] = useState<TypeKey>('');
  const qs = `${by ? '&by=' + encodeURIComponent(by) : ''}${type ? '&type=' + type : ''}`;
  const first = useLoad<{ total: number; items: Item[] }>(owner ? `/activity?limit=${PAGE}${qs}` : null);
  const [more, setMore] = useState<{ after: unknown; items: Item[] }>({ after: null, items: [] }), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  if (!owner) return <Screen><Back onPress={() => router.back()} /><Note tone="bad">{t('Only the main login can see all activity.')}</Note></Screen>;

  const list = [...(first.data?.items ?? []), ...(more.after === first.data ? more.items : [])], total = first.data?.total ?? 0;
  const loadMore = async () => {
    setBusy(true); setErr('');
    try { const r = await api<{ items: Item[] }>(`/activity?limit=${PAGE}&offset=${list.length}${qs}`, { token }); const base = first.data, now = list.slice((base?.items ?? []).length); setMore({ after: base, items: [...now, ...r.items] }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const people = team.data ? [team.data.owner?.name, ...team.data.users.map(u => u.name)].filter((n): n is string => !!n) : [];
  const open = (x: Item) => x.farmerId ? router.push(`/ledger/farmer/${x.farmerId}`) : x.type === 'own_expense' ? router.push('/ledger/own-list') : undefined;

  return (
    <Screen onRefresh={first.reload} refreshing={!!first.data && first.loading}>
      <Back onPress={() => router.back()} />
      <PageHead title={t('Team activity')} sub={first.data ? t('{n} entries', { n: total }) + (by ? ` · ${by}` : '') : t('Everything recorded for your business, newest first')} />
      <Select value={by} onChange={setBy} placeholder={t('Entered by')}
        options={[{ value: '', label: t('Everyone') }, ...people.map(n => ({ value: n, label: n }))]} />
      <Select value={type} onChange={setType} placeholder={t('Transaction type')} options={TYPES.map(([value, label]) => ({ value, label: t(label) }))} />
      <ErrorBox>{first.error}</ErrorBox>
      {!first.data ? <Loading /> : (
        <MCard>
          {list.length ? list.map((x, k) => (
            <MRow key={x.kind + x.id} first={k === 0} onPress={x.farmerId || x.type === 'own_expense' ? () => open(x) : undefined}
              left={ICON[x.type] ? <IconTile name={ICON[x.type][0]} grey={ICON[x.type][1]} /> : undefined}
              title={`${t(LABEL[x.type] ?? x.type)}${x.farmer ? ' · ' + x.farmer : ''}`}
              sub={`${fdY(x.date, lang)}${x.by ? ' · ' + t('by {name}', { name: x.by }) : ''}${x.description ? '\n' + x.description : ''}`}
              fig={x.amount != null ? inr(x.amount) : undefined}
              figColor={x.type === 'fund' ? C.fundIn : undefined} />
          )) : <Empty>{t('No activity matches.')}</Empty>}
        </MCard>
      )}
      <ErrorBox>{err}</ErrorBox>
      {first.data && list.length < total ? <Btn kind="ghost" label={t('Show more · {n} not shown', { n: total - list.length })} busy={busy} onPress={loadMore} /> : null}
    </Screen>
  );
}
