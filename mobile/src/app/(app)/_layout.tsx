import { NativeTabs } from 'expo-router/native-tabs';
import { useSession } from '@/ctx';
import { useI18n } from '@/lib/i18n';
import { usePalette } from '@/lib/use-palette';

// Signed-in tabs. Staff get a Suppliers tab; suppliers do not. The kind never
// changes during a session, so the tab set is fixed from the first render
// (changing `hidden` later would remount the navigator).
export default function AppTabs() {
  const c = usePalette();
  const { me } = useSession();
  const staff = me?.kind === 'staff';
  const { t } = useI18n();
  return (
    <NativeTabs backgroundColor={c.card} indicatorColor={c.accentSoft} labelStyle={{ selected: { color: c.accent } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('Home')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ledger" hidden={staff}>
        <NativeTabs.Trigger.Label>{t('Ledger')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book.closed.fill" md="menu_book" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="suppliers" hidden={!staff}>
        <NativeTabs.Trigger.Label>Suppliers</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2.fill" md="groups" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="approvals" hidden={!staff}>
        <NativeTabs.Trigger.Label>Approvals</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checkmark.seal.fill" md="fact_check" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Label>Account</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
