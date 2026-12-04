// A line of Own account, date-wise, newest first (prototype ownList and
// ownExpList): Received from Dodla, Supplied to Dodla (every invoice),
// Repaid to Dodla, or Own expenses with a category filter. Tap a row for its
// sheet. Reference: s08.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { InvoiceSheet, OwnRowSheet, type OwnRow } from '@/components/sup/sheets';
import { Back, Btn, Card, ErrorBox, Loading, PageHead, Screen, Select, T, Table, type TRow } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import type { Books } from '@/lib/books';
import { fdY, inr } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters, SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { SuspendNote } from '@/components/sup/status';

type K = 'recv' | 'supd' | 'repd' | 'ownx';
type Funds = Books['funds'][number] & { purpose?: string | null };
type Rep = Books['repayments'][number] & { utr?: string | null };

export default function OwnList() {
  const { t, lang } = useI18n();
  const { me } = useSession();
  const p = useLocalSearchParams<{ k?: string; cat?: string }>();
  const k: K = (['recv', 'supd', 'repd', 'ownx'] as const).includes(p.k as K) ? (p.k as K) : 'recv';
  const [cat, setCat] = useState(p.cat ?? '');
  const { data: b, error, reload, loading } = useLoad<Books>('/me/books');
  const { data: s } = useLoad<SupplierDetail>('/me/supplier');
  const { data: m } = useLoad<Masters>(k === 'ownx' ? '/masters' : null);
  const [row, setRow] = useState<OwnRow | null>(null), [inv, setInv] = useState<number | null>(null);
  const active = me?.status === 'Active';
  const title = { recv: t('Received from Dodla'), supd: t('Supplied to Dodla'), repd: t('Repaid to Dodla'), ownx: t('Own expenses') }[k];
  const sub = s ? s.tradeName || s.name : ' ';
  const d = (x: string) => <T size={14.5} color={C.muted}>{fdY(x, lang)}</T>;
  const small = (x: string, amber?: boolean) => <T size={13} color={amber ? C.amber : C.ink} w={amber ? 600 : 400}>{x}</T>;

  let rows: TRow[] = [], total = 0;
  if (b) {
    if (k === 'recv') {
      rows = (b.funds as Funds[]).map(f => ({ key: String(f.id), cells: [d(f.date), f.kind === 'advance' ? '' : small(t('Settlement payment from Dodla')), inr(f.amount)],
        onPress: () => setRow({ k: 'recv', id: f.id, date: f.date, amount: f.amount, kind: f.kind, utr: f.utr, purpose: f.purpose }) }));
      total = b.funds.reduce((a, f) => a + f.amount, 0);
    } else if (k === 'supd') {
      rows = b.invoices.map(i => {
        const ok = i.status === 'Accepted';
        return { key: String(i.id), cells: [d(i.date), <T key="s" size={13}>{i.invNo}{ok ? '' : <T size={13} w={600} color={C.amber}> · {i.status === 'Clarification needed' ? t('Dodla asked a question') : t(i.status === 'Submitted' ? 'Waiting' : i.status)}</T>}</T>, inr(ok ? i.acceptedValue : i.total)], onPress: () => setInv(i.id) };
      });
      total = b.invoices.filter(i => i.status === 'Accepted').reduce((a, i) => a + i.acceptedValue, 0);
    } else if (k === 'repd') {
      rows = (b.repayments as Rep[]).map(r => ({ key: String(r.id), cells: [d(r.date), r.status === 'Approved' ? '' : small(t(r.status === 'Submitted' ? 'Waiting' : r.status), true), inr(r.amount)],
        onPress: () => setRow({ k: 'repd', id: r.id, date: r.date, amount: r.amount, mode: r.mode, utr: r.utr, status: r.status === 'Submitted' ? 'Waiting for Dodla' : r.status, note: r.note }) }));
      total = b.repayments.filter(r => r.status === 'Approved').reduce((a, r) => a + r.amount, 0);
    } else {
      const L = b.ownExpenses.filter(e => e.status !== 'Rejected' && (!cat || e.categoryId === cat));
      rows = L.map(e => ({ key: String(e.id), cells: [d(e.date), small(t(e.category ?? e.categoryId)), inr(e.amount)],
        onPress: () => setRow({ k: 'own', id: e.id, date: e.date, amount: e.amount, category: e.category ?? e.categoryId, mode: e.mode, remarks: e.remarks }) }));
      total = L.reduce((a, e) => a + e.amount, 0);
    }
  }
  const owed = b ? -b.account.net : 0;
  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <SuspendNote />
      <Back onPress={() => router.back()} />
      <PageHead title={title} sub={sub} />
      {k === 'ownx' ? (
        <Select value={cat} onChange={setCat} placeholder={t('Category')}
          options={[{ value: '', label: t('All categories') }, ...(m?.supplierCategories ?? []).map(c => ({ value: c.id, label: t(c.en) }))]} />
      ) : null}
      {!b ? (error ? <ErrorBox>{error}</ErrorBox> : <Loading />) : (
        <Card>
          {rows.length ? <Table cols={[{ label: t('Date'), flex: 1.1 }, { label: '', flex: 1.2 }, { label: t('Value'), right: true, flex: 1 }]} rows={rows} total={[t('Total'), '', inr(total)]} />
            : <T color={C.muted} center style={{ paddingVertical: 22 }}>{t('No entries yet.')}</T>}
        </Card>
      )}
      {k === 'ownx' && active ? <Btn label={t('Add own expense')} onPress={() => router.push({ pathname: '/ledger/own-expense', params: cat ? { cat } : {} })} /> : null}
      {k === 'repd' && active && owed >= 1 ? <Btn label={t('Repay Dodla')} onPress={() => router.push('/ledger/repay-dodla')} /> : null}
      <OwnRowSheet x={row} onClose={() => setRow(null)} />
      <InvoiceSheet id={inv} canEdit={active} onClose={() => setInv(null)} />
    </Screen>
  );
}
