// Signed in: the prototype's phone shell on every platform.
// - top bar (components/app-header.tsx)
// - bottom bar with two tabs (.fnav): Home · Ledger for master suppliers,
//   Home · Activity · Reports for Dodla staff (HANDOFF: 27 and 30 Nov;
//   Recent activity added 10 Dec)
// - the round + button with the sheet of add actions (suppliers, .fab)
// Every other screen is a hidden route; the bar highlights the tab it
// belongs to, as the prototype does.
import { router, useGlobalSearchParams, usePathname, type Href } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/app-header';
import { Icon, IconTile, T } from '@/components/ui';
import { C } from '@/constants/theme';
import type { IconName } from '@/constants/icons';
import { useSession } from '@/ctx';
import { useI18n } from '@/lib/i18n';
import { can } from '@/lib/perm';

// routes that are not tabs (they open from a tab)
const HIDDEN = ['ledger', 'activity', 'reports', 'suppliers', 'approvals', 'account', 'profile', 'buys'];

export default function AppLayout() {
  const { me, signOut } = useSession();
  const staff = me?.kind === 'staff';
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AppHeader lang={!staff} gear={staff && can(me, 'master')} onSignOut={() => { signOut(); }} />
      <Tabs backBehavior="history" tabBar={() => (staff || me?.status === 'Active' || me?.status === 'Suspended' ? <TabBar staff={staff} /> : null)} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
        <Tabs.Screen name="index" />
        {/* not href: null — in expo-router 58 that also redirects visits to the
            route back to the first tab. The custom bar only shows its own tabs. */}
        {HIDDEN.map(n => <Tabs.Screen key={n} name={n} />)}
      </Tabs>
      {!staff ? <Fab active={me?.status === 'Active'} /> : null}
    </View>
  );
}

// which tab a screen belongs to. A form opened from the + button stays under
// the tab it was opened from (the prototype highlights Home for a form opened
// on Home), although the form routes live under /ledger.
const FORMS = /^\/ledger\/(farmer-new|pay|buy|repay|invoice|own-expense)$/;
function tabOf(path: string, staff: boolean, from?: string): string {
  if (staff) return /^\/activity/.test(path) ? 'activity' : /^\/(reports|suppliers)/.test(path) ? 'reports' : 'home';
  if (FORMS.test(path) && from === 'home') return 'home';
  return /^\/ledger/.test(path) ? 'ledger' : 'home';
}

function TabBar({ staff }: { staff: boolean }) {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { from } = useGlobalSearchParams<{ from?: string }>();
  const cur = tabOf(path, staff, from);
  const tabs: [string, string, IconName, Href][] = staff
    ? [['home', 'Home', 'home', '/'], ['activity', 'Activity', 'activity', '/activity'], ['reports', 'Reports', 'ledger', '/reports']]
    : [['home', t('Home'), 'home', '/'], ['ledger', t('Ledger'), 'ledger', '/ledger']];
  return (
    <View style={[s.nav, { paddingBottom: 6 + insets.bottom }]} accessibilityRole="tablist">
      <View style={s.navIn}>
        {tabs.map(([key, label, icon, href]) => {
          const on = cur === key;
          return (
            <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}
              onPress={() => router.navigate(href)} style={s.tab}>
              <View style={[s.tabIc, on && { backgroundColor: C.accentSoft }]}><Icon name={icon} size={22} color={on ? C.accent : C.muted} /></View>
              <T w={600} size={11.5} color={on ? C.accent : C.muted}>{label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ── + button and its sheet (client-approved sample, 27 Nov; Pay farmer 30 Nov;
//    own expense back 1 Dec). Shown on Home and Ledger only. ──
function Fab({ active }: { active: boolean }) {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  if (!active || (path !== '/' && path !== '/ledger')) return null;
  const go = (href: string) => { setOpen(false); router.push({ pathname: href as never, params: path === '/' ? { from: 'home' } : {} }); };
  const farmerActs: [string, IconName, string][] = [
    [t('Add a farmer'), 'userplus', '/ledger/farmer-new'],
    [t('Pay farmer'), 'cash', '/ledger/pay'],
    [t('Buy from farmer'), 'plant', '/ledger/buy'],
    [t('Repayment'), 'refund', '/ledger/repay'],
  ];
  const otherActs: [string, IconName, string][] = [
    [t('Invoice to Dodla'), 'fileinv', '/ledger/invoice'],
    [t('Own expense'), 'purse', '/ledger/own-expense'],
  ];
  const bottom = 84 + insets.bottom;
  const act = ([label, icon, href]: [string, IconName, string], grey: boolean) => (
    <Pressable key={label} onPress={() => go(href)} accessibilityRole="button" style={({ pressed }) => [s.act, pressed && { backgroundColor: C.sunk }]}>
      <IconTile name={icon} grey={grey} />
      <T size={16} style={{ flex: 1 }}>{label}</T>
      <Icon name="chevr" size={18} color={C.muted} />
    </Pressable>
  );
  return (
    <>
      {open ? <Pressable style={[StyleSheet.absoluteFill, s.back]} onPress={() => setOpen(false)} accessibilityLabel={t('Close')} /> : null}
      {open ? (
        <View style={[s.sheet, { bottom: bottom + 72 }]} accessibilityViewIsModal>
          <T display w={700} size={17} style={{ marginHorizontal: 4, marginBottom: 10 }}>{t('What would you like to add?')}</T>
          <T size={13} color={C.muted} style={s.group}>{t('Farmer transactions')}</T>
          <View style={{ gap: 8 }}>{farmerActs.map(a => act(a, false))}</View>
          <View style={s.div} />
          <T size={13} color={C.muted} style={s.group}>{t('Other transactions')}</T>
          <View style={{ gap: 8 }}>{otherActs.map(a => act(a, true))}</View>
        </View>
      ) : null}
      <Pressable onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityLabel={open ? t('Close') : t('Add')} accessibilityState={{ expanded: open }}
        style={({ pressed }) => [s.fab, { bottom }, open && { backgroundColor: C.ink }, pressed && { transform: [{ scale: 0.94 }] }]}>
        <Icon name={open ? 'x' : 'plus'} size={28} color="#fff" stroke={2.4} />
      </Pressable>
    </>
  );
}

const s = StyleSheet.create({
  nav: { backgroundColor: C.card, borderTopWidth: 1, borderColor: C.line, paddingTop: 6 },
  navIn: { flexDirection: 'row', width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 5 },
  tabIc: { width: 46, height: 28, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  back: { backgroundColor: C.backdrop, zIndex: 40 },
  sheet: { position: 'absolute', alignSelf: 'center', width: '92%', maxWidth: 488, backgroundColor: C.bg, borderRadius: 22, padding: 16, zIndex: 41, shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
  group: { marginHorizontal: 4, marginBottom: 8 },
  div: { height: 1, backgroundColor: C.line, marginVertical: 14 },
  act: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 10 },
  fab: { position: 'absolute', right: 16, width: 60, height: 60, borderRadius: 30, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', zIndex: 42, shadowColor: '#142819', shadowOpacity: 0.28, shadowRadius: 9, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
});
