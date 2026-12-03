import { router, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Card, Note, Screen } from '@/components/ui';
import { useSession } from '@/ctx';
import { useI18n } from '@/lib/i18n';
import { usePalette } from '@/lib/use-palette';

// The + sheet (web app: one + button for all add actions, 27 Nov).
export default function AddSheet() {
  const c = usePalette();
  const { t } = useI18n();
  const { me } = useSession();
  if (me?.status !== 'Active') return <Screen><Note tone="amber" title={t('Only approved, active master suppliers can add records.')} /></Screen>;
  const go = (href: Href) => { router.back(); setTimeout(() => router.push(href), 50); };
  const groups: [string, [string, Href][]][] = [
    [t('Farmer transactions'), [[t('Add a farmer'), '/ledger/farmer-new'], [t('Pay farmer'), '/ledger/pay'], [t('Buy from farmer'), '/ledger/buy'], [t('Repayment'), '/ledger/repay']]],
    [t('Other transactions'), [[t('Invoice to Dodla'), '/ledger/invoice'], [t('Own expense'), '/ledger/own-expense'], [t('Repay Dodla'), '/ledger/repay-dodla']]],
  ];
  return (
    <Screen>
      {groups.map(([title, items]) => (
        <Card key={title} title={title}>
          {items.map(([label, href]) => (
            <Pressable key={label} onPress={() => go(href)} accessibilityRole="button"
              style={({ pressed }) => ({ paddingVertical: 12, flexDirection: 'row', opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ flex: 1, color: c.ink, fontSize: 17, fontWeight: '600' }}>{label}</Text>
              <Text style={{ color: c.muted, fontSize: 20 }}>›</Text>
            </Pressable>
          ))}
        </Card>
      ))}
      <View />
    </Screen>
  );
}
