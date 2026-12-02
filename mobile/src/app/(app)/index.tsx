import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useSession } from '@/ctx';
import type { Me } from '@/lib/api';
import { usePalette } from '@/lib/use-palette';

const ROLE: Record<string, string> = { admin: 'Admin', management: 'Management', accounts: 'Accounts' };

export default function Home() {
  const c = usePalette();
  const { me, refresh } = useSession();
  const [refreshing, setRefreshing] = useState(false);
  if (!me) return null;

  const onRefresh = async () => { setRefreshing(true); try { await refresh(); } finally { setRefreshing(false); } };
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <Text style={[styles.h1, { color: c.ink }]}>Hello, {me.name}</Text>
      <Text style={{ color: c.muted }}>{me.kind === 'staff' ? `Dodla staff · ${ROLE[me.role ?? ''] ?? me.role}` : 'Master supplier'}</Text>
      {me.kind === 'supplier' ? <SupplierHome me={me} /> : <StaffHome />}
    </ScrollView>
  );
}

// The supplier's status decides what they may do, as on the web app.
function SupplierHome({ me }: { me: Me }) {
  const c = usePalette();
  if (me.status === 'Pending') return <Note tone="amber" title="Waiting for approval">Dodla is checking your details and documents. You can start recording farmers once you are approved.</Note>;
  if (me.status === 'Rejected') return <Note tone="bad" title="Registration not approved">Please contact Dodla for details.</Note>;
  return (
    <View style={{ gap: 12 }}>
      {me.status === 'Suspended' ? <Note tone="bad" title="Account on hold">You can view your records but cannot add new ones. Contact Dodla.</Note> : null}
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
        <Text style={[styles.h3, { color: c.ink }]}>Your farmers and ledger</Text>
        <Text style={{ color: c.muted }}>Funds from Dodla, farmer advances, items bought and payments will show here as the next phase of the app is built.</Text>
      </View>
    </View>
  );
}

function StaffHome() {
  const c = usePalette();
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
      <Text style={[styles.h3, { color: c.ink }]}>Overview</Text>
      <Text style={{ color: c.muted }}>Funds position, approvals that need attention and reports will show here as the next phase of the app is built.</Text>
    </View>
  );
}

function Note({ tone, title, children }: { tone: 'amber' | 'bad'; title: string; children: string }) {
  const c = usePalette();
  const [fg, bg] = tone === 'amber' ? [c.amber, c.amberSoft] : [c.bad, c.badSoft];
  return (
    <View style={[styles.card, { backgroundColor: bg, borderColor: bg }]} accessibilityRole="summary">
      <Text style={[styles.h3, { color: fg }]}>{title}</Text>
      <Text style={{ color: c.ink }}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: 12 },
  h1: { fontSize: 26, fontWeight: '700' },
  h3: { fontSize: 16, fontWeight: '700' },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 6 },
});
