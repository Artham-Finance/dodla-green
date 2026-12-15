// Settings, from the gear in the header (the prototype's settingsDw;
// reference shot d15): Admin only, two cards: Users and Masters.
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { goBack } from '@/components/staff/kit';
import { Back, Chev, Icon, KV, Card, PageHead, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import type { IconName } from '@/constants/icons';
import { useSession } from '@/ctx';
import { can } from '@/lib/perm';
import { ROLE_LABEL } from '@/lib/types';

const LINKS: [Href, IconName, string, string][] = [
  ['/account/users', 'users', 'Users', 'Dodla staff accounts, roles and passwords'],
  ['/account/masters', 'ledger', 'Masters', 'Materials, expense categories, Dodla bank accounts'],
];

export default function Settings() {
  const { me } = useSession();
  if (!me) return null;
  return (
    <Screen>
      <Back onPress={() => goBack('/')} />
      <PageHead title="Settings" sub={can(me, 'master') ? 'Admin only' : `${me.name} · ${me.role ? ROLE_LABEL[me.role] : me.login}`} />
      {can(me, 'master') ? LINKS.map(([href, icon, title, sub]) => (
        <Pressable key={title} onPress={() => router.push(href)} accessibilityRole="button" style={({ pressed }) => [s.card, pressed && { backgroundColor: C.sunk }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name={icon} size={18} color={C.ink} /><T w={700} size={16}>{title}</T></View>
            <T size={14} color={C.muted}>{sub}</T>
          </View>
          <Chev size={16} color={C.ink} />
        </Pressable>
      )) : (
        <Card>
          <KV first k="Name" v={me.name} />
          <KV k="User ID" v={me.login} />
          {me.role ? <KV k="Role" v={ROLE_LABEL[me.role]} /> : null}
        </Card>
      )}
      <Pressable onPress={() => router.push('/account/audit')} accessibilityRole="button" style={({ pressed }) => [s.card, pressed && { backgroundColor: C.sunk }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="activity" size={18} color={C.ink} /><T w={700} size={16}>Audit trail</T></View>
          <T size={14} color={C.muted}>Who created, changed, approved or signed in, and when</T>
        </View>
        <Chev size={16} color={C.ink} />
      </Pressable>
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingVertical: 16, paddingHorizontal: 16 },
});
