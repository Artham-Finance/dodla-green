// Home. Master supplier: the prototype's sHome (27 Nov–1 Dec). Dodla staff on
// a phone: mHomeM (27–30 Nov). Reference shots: s01-home, d01-home.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PhotoSlot } from '@/components/photo-picker';
import { PendingView, SuspendNote } from '@/components/sup/status';
import { Card, Chev, ErrorBox, Hero, LinkArrow, ListCard, Loading, Muted, PageHead, Screen, T, Table, Tile, Tiles } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { upload } from '@/lib/api';
import type { Books } from '@/lib/books';
import { inr, lakhs, qty } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { DOC_TYPES, type DocType, type SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

export default function Home() {
  const { me } = useSession();
  if (!me) return null;
  return me.kind === 'supplier' ? <SupplierHome /> : <StaffHome />;
}

// ── master supplier ────────────────────────────────────────────────────────
function SupplierHome() {
  const { me, token, refresh } = useSession();
  const { t } = useI18n();
  const { data: s, error, loading, reload } = useLoad<SupplierDetail>('/me/supplier');
  const [busy, setBusy] = useState<DocType | null>(null);
  const [upErr, setUpErr] = useState('');
  const onRefresh = () => { reload(); refresh().catch(() => {}); };

  if (!s) return <Screen onRefresh={onRefresh}>{error ? <ErrorBox>{error}</ErrorBox> : <Loading />}</Screen>;
  const have = new Set(s.documents?.map(d => d.type));
  const add = async (type: DocType, uri: string) => {
    setBusy(type); setUpErr('');
    try { await upload(`/suppliers/${s.id}/documents?type=${encodeURIComponent(type)}`, uri, token!); await reload(); }
    catch (e) { setUpErr((e as Error).message); }
    finally { setBusy(null); }
  };

  const docsCard = me?.owner !== false && s.status === 'Pending' && have.size < DOC_TYPES.length ? (
    <Card title={t('Your documents')}>
      <Muted small>{t('{n} of {m} added. Dodla checks these before approving you.', { n: have.size, m: DOC_TYPES.length })}</Muted>
      {DOC_TYPES.map(d => <PhotoSlot key={d} title={t(d)} done={have.has(d)} busy={busy !== null} onPicked={u => add(d, u)} />)}
      <ErrorBox>{upErr}</ErrorBox>
    </Card>
  ) : null;

  // waiting for approval / not approved: the prototype's one screen, no tabs
  if (s.status === 'Pending' || s.status === 'Rejected') {
    return <Screen onRefresh={onRefresh} refreshing={loading}><PendingView s={s} />{docsCard}</Screen>;
  }
  return (
    <Screen onRefresh={onRefresh} refreshing={loading}>
      {/* the name and code open My profile (› hint) */}
      <Pressable onPress={() => router.push('/profile')} accessibilityRole="link" accessibilityHint={t('My profile')} style={st.hello}>
        <View style={{ flex: 1 }}>
          <T display w={700} size={24} role="header">{t('Hello')}, {firstName((me?.owner === false && me.userName ? me.userName : s.contact || s.name).replace(/^[A-Z]\.\s*/, ''))}</T>
          <T size={14} color={C.muted} style={{ marginTop: 2 }}>{s.name} · {s.code}</T>
        </View>
        <Chev size={22} />
      </Pressable>
      <SuspendNote />
      <SupplierMoney />
    </Screen>
  );
}
const firstName = (n: string) => n.trim().split(/\s+/)[0];

// Home shows: funds still with you, Dodla's queries (only when there are any)
// and Your farmers (HANDOFF 27 Nov; own expenses 1 Dec; lakhs 30 Nov).
function SupplierMoney() {
  const { t } = useI18n();
  const { data: b, error } = useLoad<Books>('/me/books');
  if (!b) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  const f = b.fundsInHand;
  return (
    <>
      <Hero label={t('Dodla funds still with you')} value={lakhs(f.available)} split={[
        { k: t('Received from Dodla'), v: lakhs(f.received) },
        { k: t('Given to farmers'), v: lakhs(f.givenToFarmers) },
        { k: t('Own expenses'), v: lakhs(f.ownExpenses) },
      ]} />
      <Card title={t('Your farmers')} onTitle={() => router.push('/ledger')}>
        <KRow k={t('Active farmers')} v={String(b.farmers.count)} first />
        <KRow k={t('Advances outstanding')} v={inr(b.farmers.advanceOutstanding)} />
        <KRow k={t('Payable to farmers')} v={inr(b.farmers.payableToFarmers)} />
        <Pressable onPress={() => router.push('/buys')} accessibilityRole="link" style={({ pressed }) => [st.strow, pressed && { backgroundColor: C.sunk }]}>
          <T size={15} style={{ flex: 1 }}>{t('Items bought from farmers')}</T>
          <T w={700} size={15}>{lakhs(b.farmers.valueBought)}</T>
          <T w={700} color={C.muted} style={{ marginLeft: 8 }}>›</T>
        </Pressable>
      </Card>
    </>
  );
}
function KRow({ k, v, first }: { k: string; v: string; first?: boolean }) {
  return (
    <View style={[st.krow, first && { borderTopWidth: 0 }]}>
      <T size={15} style={{ flex: 1 }}>{k}</T>
      <T w={700} size={15}>{v}</T>
    </View>
  );
}

// ── Dodla staff ────────────────────────────────────────────────────────────
interface Position {
  totals: { disbursed: number; advancesGiven: number; repaidByFarmers: number; toFarmers: number; ownExpenses: number; available: number; kgBought: number; valueBought: number };
  suppliers: { id: number; name: string; available: number; pendingInvoices: number; pendingRepayments: number }[];
}
const greeting = () => {
  const h = new Date(Date.now() + 330 * 60_000).getUTCHours(); // IST
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

function StaffHome() {
  const { me } = useSession();
  const counts = useLoad<{ pending: number; active: number; suspended: number; farmers: number }>('/overview/counts');
  const pos = useLoad<Position>('/funds-position');
  const reload = () => { counts.reload(); pos.reload(); };
  const c = counts.data, p = pos.data;
  // only new registrations wait on staff now (9 Dec 2026: invoices and repayments to Dodla were removed)
  const waiting = c ? c.pending : 0;
  return (
    <Screen onRefresh={reload} refreshing={counts.loading || pos.loading} gap={14}>
      <PageHead big title={`${greeting()}, ${firstName(me!.name)}`}
        sub={c ? `${c.active + c.suspended} master supplier${c.active + c.suspended === 1 ? '' : 's'} · ${c.farmers} farmer${c.farmers === 1 ? '' : 's'}` : ' '}
        right={<LinkArrow label="Approvals" count={waiting} onPress={() => router.push('/approvals')} />} />
      <ErrorBox>{counts.error || pos.error}</ErrorBox>
      {p ? (
        <>
          <Tiles>
            <Tile label="Funds disbursed" value={lakhs(p.totals.disbursed)} />
            <Tile label="Available with suppliers" value={lakhs(p.totals.available)} />
          </Tiles>
          <Tiles>
            <Tile label="Given to farmers" value={lakhs(p.totals.advancesGiven)} />
            <Tile label="Repaid by farmers" value={lakhs(p.totals.repaidByFarmers)} />
          </Tiles>
          <Tiles>
            <Tile label="Bought from farmers" value={lakhs(p.totals.valueBought)} />
            <Tile label="Quantity bought" value={qty(p.totals.kgBought)} />
          </Tiles>
          <ListCard title="Fund position" style={{ paddingBottom: 14 }}>
            <Table cols={[{ label: 'Master supplier', flex: 2 }, { label: 'Available', right: true }]}
              rows={p.suppliers.map(x => ({ key: String(x.id), cells: [x.name, lakhs(x.available)], onPress: () => router.push(`/suppliers/${x.id}`) }))}
              total={['All master suppliers', lakhs(p.totals.available)]} empty="No active master suppliers yet." />
          </ListCard>
        </>
      ) : <Loading />}
    </Screen>
  );
}

const st = StyleSheet.create({
  hello: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  krow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.line },
  strow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, marginTop: 6, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.line },
});
