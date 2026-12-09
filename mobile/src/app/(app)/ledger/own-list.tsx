// A line of Own account, date-wise, newest first (prototype ownList and
// ownExpList): Received from Dodla (funds) or Own expenses with a category filter. Tap a row for its
// sheet. Reference: s08.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { OwnRowSheet, type OwnRow } from '@/components/sup/sheets';
import { Back, Btn, Card, ErrorBox, Loading, PageHead, Screen, Select, T, Table, type TRow } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import type { Books } from '@/lib/books';
import { fdY, inr } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { Masters, SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { SuspendNote } from '@/components/sup/status';

type K = 'recv' | 'ownx';
type Funds = Books['funds'][number] & { purpose?: string | null };

export default function OwnList() {
  const { t, lang } = useI18n();
  const { me } = useSession();
  const p = useLocalSearchParams<{ k?: string; cat?: string }>();
  // only Received from Dodla and Own expenses remain (9 Dec 2026, client: invoices and repayments to Dodla were removed)
  const k: K = p.k === 'ownx' ? 'ownx' : 'recv';
  const [cat, setCat] = useState(p.cat ?? '');
  const { data: b, error, reload, loading } = useLoad<Books>('/me/books');
  const { data: s } = useLoad<SupplierDetail>('/me/supplier');
  const { data: m } = useLoad<Masters>(k === 'ownx' ? '/masters' : null);
  const [row, setRow] = useState<OwnRow | null>(null);
  const active = me?.status === 'Active';
  const title = { recv: t('Received from Dodla'), ownx: t('Own expenses') }[k];
  const sub = s ? s.tradeName || s.name : ' ';
  const d = (x: string) => <T size={14.5} color={C.muted}>{fdY(x, lang)}</T>;
  const small = (x: string, amber?: boolean) => <T size={13} color={amber ? C.amber : C.ink} w={amber ? 600 : 400}>{x}</T>;

  let rows: TRow[] = [], total = 0;
  if (b) {
    if (k === 'recv') {
      const F = (b.funds as Funds[]).filter(f => f.kind === 'advance');
      rows = F.map(f => ({ key: String(f.id), cells: [d(f.date), f.kind === 'advance' ? '' : small(t('Settlement payment from Dodla')), inr(f.amount)],
        onPress: () => setRow({ k: 'recv', id: f.id, date: f.date, amount: f.amount, kind: f.kind, utr: f.utr, purpose: f.purpose }) }));
      total = F.reduce((a, f) => a + f.amount, 0);
    } else {
      const L = b.ownExpenses.filter(e => e.status !== 'Rejected' && (!cat || e.categoryId === cat));
      rows = L.map(e => ({ key: String(e.id), cells: [d(e.date), small(t(e.category ?? e.categoryId)), inr(e.amount)],
        onPress: () => setRow({ k: 'own', id: e.id, date: e.date, amount: e.amount, category: e.category ?? e.categoryId, mode: e.mode, remarks: e.remarks }) }));
      total = L.reduce((a, e) => a + e.amount, 0);
    }
  }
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
      <OwnRowSheet x={row} onClose={() => setRow(null)} />
    </Screen>
  );
}
