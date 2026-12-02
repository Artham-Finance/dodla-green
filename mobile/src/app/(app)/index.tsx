import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PhotoSlot } from '@/components/photo-picker';
import { Card, ErrorBox, H1, Loading, Muted, Note, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import { upload } from '@/lib/api';
import { DOC_TYPES, ROLE_LABEL, type DocType, type SupplierDetail } from '@/lib/types';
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
      {s.status === 'Active' ? (
        <Card title="Your farmers and ledger">
          <Muted>Funds from Dodla, farmer advances, items bought and payments will show here in the next update of the app.</Muted>
        </Card>
      ) : null}
      {s.status !== 'Rejected' ? (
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
      <Card title="Funds and reports">
        <Muted>Funds position, invoices and reports will show here in the next update of the app.</Muted>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '30%', minWidth: 100, borderWidth: 1, borderRadius: 14, padding: 14, gap: 2 },
  num: { fontSize: 28, fontWeight: '800' },
});
