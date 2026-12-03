import { Tabs } from 'expo-router/js-tabs';
import { useSession } from '@/ctx';
import { useI18n } from '@/lib/i18n';
import { usePalette } from '@/lib/use-palette';

// The website (desktop and phone browsers) uses JavaScript tabs: native tabs
// only have a basic web fallback (Expo Router docs, native tabs → web). Same
// tabs as the app: _layout.tsx.
export default function WebTabs() {
  const c = usePalette();
  const { me } = useSession();
  const { t } = useI18n();
  const staff = me?.kind === 'staff';
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.accent, tabBarStyle: { backgroundColor: c.card }, tabBarIconStyle: { display: 'none' }, tabBarLabelStyle: { fontSize: 14, fontWeight: '600' } }}>
      <Tabs.Screen name="index" options={{ title: t('Home') }} />
      <Tabs.Screen name="ledger" options={{ title: t('Ledger'), href: staff ? null : undefined }} />
      <Tabs.Screen name="suppliers" options={{ title: 'Suppliers', href: staff ? undefined : null }} />
      <Tabs.Screen name="approvals" options={{ title: 'Approvals', href: staff ? undefined : null }} />
      <Tabs.Screen name="account" options={{ title: me?.kind === 'supplier' ? t('Account') : 'Account' }} />
    </Tabs>
  );
}
