import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Btn, Chips, ErrorBox, Loading, Muted, Screen, StatusBadge } from '@/components/ui';
import { useSession } from '@/ctx';
import { can } from '@/lib/perm';
import { mobileText, type SupplierStatus, type SupplierSummary } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { usePalette } from '@/lib/use-palette';

type Filter = 'all' | SupplierStatus;
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'Pending', label: 'Waiting' }, { value: 'Active', label: 'Active' },
  { value: 'Suspended', label: 'On hold' }, { value: 'Rejected', label: 'Rejected' },
];

export default function SupplierList() {
  const c = usePalette();
  const { me } = useSession();
  const params = useLocalSearchParams<{ status?: string }>();
  const [filter, setFilter] = useState<Filter>((params.status as Filter) || 'all');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  // Home's tiles open this tab with ?status=…; follow it when it changes.
  const [seen, setSeen] = useState(params.status);
  if (params.status !== seen) {
    setSeen(params.status);
    if (params.status) setFilter(params.status as Filter);
  }
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 300); return () => clearTimeout(t); }, [q]);

  const qs = new URLSearchParams();
  if (filter !== 'all') qs.set('status', filter);
  if (query) qs.set('q', query);
  const { data, error, loading, reload } = useLoad<SupplierSummary[]>(`/suppliers${qs.size ? '?' + qs : ''}`);

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Stack.Screen options={{ headerRight: can(me, 'decide') ? () => <Btn small kind="ghost" label="+ Register" onPress={() => router.push('/suppliers/new')} /> : undefined }} />
      <TextInput value={q} onChangeText={setQ} placeholder="Search name, code, mobile or district" placeholderTextColor={c.muted}
        style={[s.search, { borderColor: c.line, backgroundColor: c.card, color: c.ink }]} accessibilityLabel="Search suppliers" clearButtonMode="while-editing" />
      <Chips options={FILTERS} value={filter} onChange={setFilter} />
      <ErrorBox>{error}</ErrorBox>
      {!data ? <Loading /> : data.length === 0 ? <Muted>No master suppliers here yet.</Muted> : data.map(x => (
        <Pressable key={x.id} onPress={() => router.push(`/suppliers/${x.id}`)} accessibilityRole="button" accessibilityLabel={`${x.name}, ${x.status}`}
          style={({ pressed }) => [s.row, { backgroundColor: c.card, borderColor: c.line, opacity: pressed ? 0.7 : 1 }]}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: c.ink, fontWeight: '700', fontSize: 16 }}>{x.name}</Text>
            <Text style={{ color: c.muted }}>{x.code} · {[x.district, x.state].filter(Boolean).join(', ')}</Text>
            <Text style={{ color: c.muted }}>{x.contact} · {mobileText(x.mobile)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            <StatusBadge status={x.status} />
            <Text style={{ color: c.muted, fontSize: 20 }}>›</Text>
          </View>
        </Pressable>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  search: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  row: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 14, padding: 14, alignItems: 'center' },
});
