import { NativeTabs } from 'expo-router/native-tabs';
import { usePalette } from '@/lib/use-palette';

// Signed-in area. Phase 1 has Home and Account; the supplier Ledger and the
// staff Funds / Reports tabs arrive with their APIs (see docs/mobile-backend-plan.md).
export default function AppTabs() {
  const c = usePalette();
  return (
    <NativeTabs backgroundColor={c.card} indicatorColor={c.accentSoft} labelStyle={{ selected: { color: c.accent } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Label>Account</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
