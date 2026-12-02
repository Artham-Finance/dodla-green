import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useSession } from '@/ctx';
import { API_BASE } from '@/lib/api';
import { usePalette } from '@/lib/use-palette';

export default function Account() {
  const c = usePalette();
  const { me, signOut } = useSession();
  if (!me) return null;
  const rows: [string, string][] = [
    ['Name', me.name],
    ['User ID', me.login],
    [me.kind === 'staff' ? 'Role' : 'Status', (me.kind === 'staff' ? me.role : me.status) ?? ''],
  ];
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
        {rows.map(([k, v]) => (
          <View key={k} style={[styles.row, { borderColor: c.line }]}>
            <Text style={{ color: c.muted }}>{k}</Text>
            <Text style={{ color: c.ink, fontWeight: '600', textTransform: k === 'Role' ? 'capitalize' : 'none' }}>{v}</Text>
          </View>
        ))}
      </View>
      <Pressable onPress={signOut} accessibilityRole="button"
        style={({ pressed }) => [styles.btn, { borderColor: c.bad, opacity: pressed ? 0.7 : 1 }]}>
        <Text style={{ color: c.bad, fontWeight: '700', fontSize: 16 }}>Sign out</Text>
      </Pressable>
      <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>Server: {API_BASE}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: 16 },
  card: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  btn: { borderWidth: 1.5, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
});
