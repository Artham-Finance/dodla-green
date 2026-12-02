import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PhotoSlot } from '@/components/photo-picker';
import { Btn, Card, ErrorBox, H1, Loading, Muted, Note, Screen, SumRow } from '@/components/ui';
import { useSession } from '@/ctx';
import { upload } from '@/lib/api';
import { DOC_TYPES, ROLE_LABEL, type DocType, type SupplierDetail } from '@/lib/types';
import type { Books } from '@/lib/books';
import { inr } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useLoad } from '@/lib/use-load';
import { usePalette } from '@/lib/use-palette';

export default function Home() {
  const { me } = useSession();
  if (!me) return null;
  return me.kind === 'supplier' ? <SupplierHome /> : <StaffHome />;
}

// ── master supplier ────────────────────────────────────────────────────────
function SupplierHome() {
  const { token, refresh } = useSession();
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

  return (
    <Screen onRefresh={onRefresh} refreshing={loading}>
      <H1>Hello, {s.contact || s.name}</H1>
      <Muted>{s.name} · {s.code}</Muted>
      {s.status === 'Pending' ? <Note tone="amber" title="Waiting for approval">Dodla is checking your details and documents. You can start recording farmers and supplies once you are approved. Pull down to check again.</Note> : null}
      {s.status === 'Rejected' ? <Note tone="bad" title="Registration not approved">{s.history.at(-1)?.note || 'Please contact Dodla for details.'}</Note> : null}
      {s.status === 'Suspended' ? <Note tone="bad" title="Account on hold">{`You can view your records but cannot add new ones. ${s.history.at(-1)?.note ?? ''} Contact Dodla.`}</Note> : null}
      {s.status === 'Active' || s.status === 'Suspended' ? <SupplierMoney active={s.status === 'Active'} /> : null}
      {s.status === 'Pending' ? (
        <Card title="Your documents">
          <Muted small>{have.size} of {DOC_TYPES.length} added. Dodla checks these before approving you.</Muted>
          {DOC_TYPES.map(t => <PhotoSlot key={t} title={t} done={have.has(t)} busy={busy !== null} onPicked={u => add(t, u)} />)}
          {busy ? <Muted small>Uploading {busy}…</Muted> : null}
          <ErrorBox>{upErr}</ErrorBox>
        </Card>
      ) : null}
    </Screen>
  );
}

// Home card (1 Dec): Received from Dodla − Given to farmers − Own expenses =
// Dodla funds still with you; then the position with Dodla and any alerts.
function SupplierMoney({ active }: { active: boolean }) {
  const c = usePalette();
  const { t } = useI18n();
  const { data: b, error } = useLoad<Books>('/me/books');
  if (!b) return error ? <ErrorBox>{error}</ErrorBox> : <Loading />;
  const f = b.fundsInHand, net = b.account.net;
  const clar = b.invoices.filter(i => i.status === 'Clarification needed');
  const line = (k: string, v: number, sign = '', strong = false) => (
    <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: strong ? 1 : 0, borderColor: c.line }}>
      <Text style={{ color: c.ink, fontWeight: strong ? '800' : '500' }}>{sign}{k}</Text>
      <Text style={{ color: strong && v < 0 ? c.bad : c.ink, fontWeight: strong ? '800' : '600' }}>{inr(v)}</Text>
    </View>
  );
  return (
    <>
      {clar.length ? (
        <Pressable onPress={() => router.push({ pathname: '/ledger/invoice', params: { id: String(clar[0].id) } })} accessibilityRole="button">
          <Note tone="amber" title={t('Dodla asked about invoices: {n}', { n: clar.length })}>{`${clar[0].invNo}: ${clar[0].note} ›`}</Note>
        </Pressable>
      ) : null}
      <Card title={t('Dodla funds still with you')}>
        {line(t('Received from Dodla'), f.received)}
        {line(t('Given to farmers'), f.givenToFarmers, '− ')}
        {f.ownExpenses ? line(t('Own expenses'), f.ownExpenses, '− ') : null}
        {line(t('Dodla funds with you'), f.available, '', true)}
      </Card>
      <Card title={t('Account with Dodla')}>
        <Text style={{ color: net > 0 ? c.good : c.ink, fontSize: 20, fontWeight: '800' }}>
          {Math.abs(net) < 1 ? t('Settled') : net > 0 ? `${t('Dodla owes you')} ${inr(net)}` : `${t('Outstanding to Dodla')} ${inr(-net)}`}
        </Text>
        <Muted small>{t('Farmers')}: {b.farmers.count} · {t('Outstanding')} {inr(b.farmers.advanceOutstanding)} · {t('Payable to farmers')} {inr(b.farmers.payableToFarmers)}</Muted>
      </Card>
      {active ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Btn small label={t('Pay farmer')} onPress={() => router.push('/ledger/pay')} /></View>
          <View style={{ flex: 1 }}><Btn small kind="ghost" label={t('Buy from farmer')} onPress={() => router.push('/ledger/buy')} /></View>
          <View style={{ flex: 1 }}><Btn small kind="ghost" label="＋" onPress={() => router.push('/ledger/add')} /></View>
        </View>
      ) : null}
    </>
  );
}

// ── Dodla staff ────────────────────────────────────────────────────────────
function StaffHome() {
  const c = usePalette();
  const { me } = useSession();
  const { data, error, loading, reload } = useLoad<{ pending: number; active: number; suspended: number; rejected: number }>('/overview/counts');
  const go = (status: string) => router.push({ pathname: '/suppliers', params: { status } });
  const tiles: [string, number | undefined, string, string][] = [
    ['Waiting for approval', data?.pending, 'Pending', c.amber],
    ['Active suppliers', data?.active, 'Active', c.good],
    ['On hold', data?.suspended, 'Suspended', c.bad],
  ];
  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <H1>Hello, {me!.name}</H1>
      <Muted>Dodla staff · {ROLE_LABEL[me!.role!]}</Muted>
      <ErrorBox>{error}</ErrorBox>
      {data && data.pending > 0 ? (
        <Note tone="amber" title="Needs attention">{`${data.pending} master supplier${data.pending > 1 ? 's are' : ' is'} waiting for approval.`}</Note>
      ) : null}
      <View style={s.tiles}>
        {tiles.map(([label, n, status, color]) => (
          <Pressable key={status} onPress={() => go(status)} accessibilityRole="button" accessibilityLabel={`${label}: ${n ?? 'loading'}`}
            style={({ pressed }) => [s.tile, { backgroundColor: c.card, borderColor: c.line, opacity: pressed ? 0.7 : 1 }]}>
            <Text style={[s.num, { color }]}>{n ?? '–'}</Text>
            <Text style={{ color: c.muted }}>{label} ›</Text>
          </Pressable>
        ))}
      </View>
      <StaffFunds />
    </Screen>
  );
}

// Funds position across suppliers (web app Funds position) and what waits
// for Dodla.
interface Position { totals: { disbursed: number; toFarmers: number; ownExpenses: number; available: number }; suppliers: { pendingInvoices: number; pendingRepayments: number }[] }
function StaffFunds() {
  const { data } = useLoad<Position>('/funds-position');
  if (!data) return <Loading />;
  const t = data.totals;
  const inv = data.suppliers.reduce((a, x) => a + x.pendingInvoices, 0), rep = data.suppliers.reduce((a, x) => a + x.pendingRepayments, 0);
  return (
    <>
      {inv || rep ? (
        <Pressable onPress={() => router.push('/approvals')} accessibilityRole="button">
          <Note tone="amber" title="Approvals">{[inv ? `${inv} invoice${inv > 1 ? 's' : ''} waiting` : '', rep ? `${rep} repayment${rep > 1 ? 's' : ''} waiting` : ''].filter(Boolean).join(' · ') + ' ›'}</Note>
        </Pressable>
      ) : null}
      <Card title="Funds position · all suppliers">
        <SumRow k="Funds disbursed" v={t.disbursed} />
        <SumRow sign="−" k="Distributed to farmers" v={t.toFarmers} />
        {t.ownExpenses ? <SumRow sign="−" k="Own expenses" v={t.ownExpenses} /> : null}
        <SumRow k="Available balance" v={t.available} strong />
      </Card>
    </>
  );
}

const s = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '30%', minWidth: 100, borderWidth: 1, borderRadius: 14, padding: 14, gap: 2 },
  num: { fontSize: 28, fontWeight: '800' },
});
