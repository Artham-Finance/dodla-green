import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Btn, Card, Chips, KV, Muted, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import { API_BASE } from '@/lib/api';
import { can } from '@/lib/perm';
import { ROLE_LABEL } from '@/lib/types';
import { useI18n } from '@/lib/i18n';
import { usePalette } from '@/lib/use-palette';

export default function Account() {
  const c = usePalette();
  const { me, signOut } = useSession();
  const { lang, setLang, t } = useI18n();
  if (!me) return null;
  const links: [string, string, '/account/users' | '/account/masters'][] = [
    ['Users', 'Dodla staff accounts, roles and passwords', '/account/users'],
    ['Master lists', 'Raw materials, expense categories, Dodla bank accounts', '/account/masters'],
  ];
  return (
    <Screen>
      <Card>
        <KV k="Name" v={me.name} />
        <KV k="User ID" v={me.login} />
        <KV k={me.kind === 'staff' ? 'Role' : 'Status'} v={me.kind === 'staff' ? ROLE_LABEL[me.role!] : me.status} />
      </Card>
      {can(me, 'master') ? (
        <Card title="Settings · Admin only">
          {links.map(([title, sub, href]) => (
            <Pressable key={href} onPress={() => router.push(href)} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.ink, fontWeight: '700', fontSize: 16 }}>{title}</Text>
                <Muted small>{sub}</Muted>
              </View>
              <Text style={{ color: c.muted, fontSize: 20 }}>›</Text>
            </Pressable>
          ))}
        </Card>
      ) : null}
      {me.kind === 'supplier' ? (
        <Card>
          <Chips label="Language · மொழி" options={[{ value: 'en', label: 'English' }, { value: 'ta', label: 'தமிழ்' }] as const} value={lang} onChange={setLang} />
        </Card>
      ) : null}
      <Btn label={t('Sign out')} kind="bad" onPress={signOut} />
      <Muted small>Server: {API_BASE}</Muted>
    </Screen>
  );
}
