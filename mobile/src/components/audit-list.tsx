// The audit trail (15 Dec 2026): who created, changed, approved or signed in,
// and when, person by person. Dodla staff see every master supplier (or one,
// from its page); a master supplier's main login sees its own business.
import { useState } from 'react';

import { Empty, MCard, MRow } from '@/components/staff/kit';
import { Btn, ErrorBox, IconTile, Loading, Select } from '@/components/ui';
import type { IconName } from '@/constants/icons';
import { useSession } from '@/ctx';
import { api } from '@/lib/api';
import { fdTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { SupplierSummary } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export interface AuditItem {
  id: number; at: string; action: string; actionLabel: string; entity: string; entityLabel: string; entityId: string | null;
  actor: { kind: string; id: number | null; login: string | null; name: string | null };
  supplierId: number | null; supplier: string | null; supplierCode: string | null; summary: string;
}
interface Person { kind: string; login: string; name: string | null }

const RECORDS: [string, string][] = [
  ['', 'All records'], ['farmers', 'Farmer'], ['farmer_advances', 'Advance to farmer'], ['farmer_payments', 'Payment to farmer'],
  ['purchases', 'Purchase from farmer'], ['farmer_repayments', 'Repayment by farmer'], ['own_expenses', 'Own expense'],
  ['funds', 'Funds from Dodla'], ['suppliers', 'Master supplier'], ['supplier_users', 'Sub-user'], ['attachments', 'Attachment'],
  ['supplier_documents', 'KYC document'], ['sessions', 'Sign-in'],
];
const STAFF_RECORDS: [string, string][] = [['staff_users', 'Dodla user'], ['materials', 'Material'], ['categories', 'Expense category'], ['bank_accounts', 'Dodla bank account']];
const PERIODS = [['', 'Any time'], ['0', 'Today'], ['6', 'Last 7 days'], ['29', 'Last 30 days']] as const;
const KIND: Record<string, string> = { staff: 'Dodla', supplier: 'main login', supplier_user: 'sub-user', system: 'system' };
const ICON: Record<string, IconName> = { create: 'plus', edit: 'pencil', status: 'check', password: 'gear', sign_in: 'user', switch_off: 'x', switch_on: 'check', delete: 'x' };
const PAGE = 50;

const istDay = (daysAgo: number) => new Date(Date.now() + 330 * 60_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);

export function AuditList({ supplierId, staff }: { supplierId?: string; staff?: boolean }) {
  const { token } = useSession();
  const { t, lang } = useI18n();
  const sups = useLoad<SupplierSummary[]>(staff ? '/suppliers' : null);
  const [sid, setSid] = useState(supplierId ?? '');
  const [who, setWho] = useState(''), [rec, setRec] = useState(''), [period, setPeriod] = useState<(typeof PERIODS)[number][0]>('');
  const people = useLoad<Person[]>(`/audit/people${sid ? '?supplierId=' + sid : ''}`);
  const qs = `${sid ? '&supplierId=' + sid : ''}${who ? '&actor=' + encodeURIComponent(who) : ''}${rec ? '&entity=' + rec : ''}${period ? '&from=' + istDay(Number(period)) : ''}`;
  const first = useLoad<{ total: number; items: AuditItem[] }>(`/audit?limit=${PAGE}${qs}`);
  const [more, setMore] = useState<{ after: unknown; items: AuditItem[] }>({ after: null, items: [] }), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const list = [...(first.data?.items ?? []), ...(more.after === first.data ? more.items : [])], total = first.data?.total ?? 0;
  const loadMore = async () => {
    setBusy(true); setErr('');
    try { const r = await api<{ items: AuditItem[] }>(`/audit?limit=${PAGE}&offset=${list.length}${qs}`, { token }); const base = first.data, now = list.slice((base?.items ?? []).length); setMore({ after: base, items: [...now, ...r.items] }); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const records = staff ? [...RECORDS, ...STAFF_RECORDS] : RECORDS;
  const kind = (k: string) => t(KIND[k] ?? k);

  return (
    <>
      {staff && !supplierId ? (
        <Select value={sid} onChange={setSid} placeholder="Master supplier"
          options={[{ value: '', label: 'All master suppliers and Dodla' }, ...(sups.data ?? []).map(s => ({ value: String(s.id), label: `${s.name} · ${s.code}` }))]} />
      ) : null}
      <Select value={who} onChange={setWho} placeholder={t('Who')}
        options={[{ value: '', label: t('Everyone') }, ...(people.data ?? []).filter(p => p.login).map(p => ({ value: p.login, label: `${p.name ?? p.login} · ${p.login}`, sub: kind(p.kind) }))]} />
      <Select value={rec} onChange={setRec} placeholder={t('Record')} options={records.map(([value, label]) => ({ value, label: t(label) }))} />
      <Select value={period} onChange={setPeriod} placeholder={t('When')} options={PERIODS.map(([value, label]) => ({ value, label: t(label) }))} />
      <ErrorBox>{first.error}</ErrorBox>
      {!first.data ? <Loading /> : (
        <MCard title={t('{n} entries', { n: total })}>
          {list.length ? list.map((x, k) => (
            <MRow key={x.id} first={k === 0}
              left={<IconTile name={ICON[x.action] ?? 'doc'} grey={x.actor.kind === 'staff' || x.actor.kind === 'system'} />}
              title={`${t(x.entityLabel)} · ${t(x.actionLabel)}`}
              sub={`${fdTime(x.at, lang)} · ${x.actor.name ?? x.actor.login ?? '—'}${x.actor.login ? ` (${x.actor.login}, ${kind(x.actor.kind)})` : ''}`
                + `${staff && x.supplier && !sid ? ' · ' + x.supplier : ''}${x.summary ? '\n' + x.summary : ''}`} />
          )) : <Empty>{t('Nothing recorded yet.')}</Empty>}
        </MCard>
      )}
      <ErrorBox>{err}</ErrorBox>
      {first.data && list.length < total ? <Btn kind="ghost" label={t('Show more · {n} not shown', { n: total - list.length })} busy={busy} onPress={loadMore} /> : null}
    </>
  );
}
