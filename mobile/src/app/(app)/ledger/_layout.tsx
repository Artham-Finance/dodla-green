import { router, Stack } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useI18n } from '@/lib/i18n';
import { usePalette } from '@/lib/use-palette';

export function PlusButton() {
  const c = usePalette();
  return (
    <Pressable onPress={() => router.push('/ledger/add')} accessibilityRole="button" accessibilityLabel="Add" hitSlop={12}>
      <Text style={{ color: c.accent, fontSize: 28, fontWeight: '600', lineHeight: 30 }}>＋</Text>
    </Pressable>
  );
}

export default function LedgerStack() {
  const { t } = useI18n();
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('Ledger'), headerRight: () => <PlusButton /> }} />
      <Stack.Screen name="farmer/[id]" options={{ title: t('Farmer') }} />
      <Stack.Screen name="add" options={{ title: t('Add'), presentation: 'modal' }} />
      <Stack.Screen name="farmer-new" options={{ title: t('Add a farmer') }} />
      <Stack.Screen name="pay" options={{ title: t('Pay farmer') }} />
      <Stack.Screen name="buy" options={{ title: t('Buy from farmer') }} />
      <Stack.Screen name="repay" options={{ title: t('Repayment') }} />
      <Stack.Screen name="edit-entry" options={{ title: t('Reason for the change') }} />
      <Stack.Screen name="invoice" options={{ title: t('Invoice to Dodla') }} />
      <Stack.Screen name="own-expense" options={{ title: t('Own expense') }} />
      <Stack.Screen name="repay-dodla" options={{ title: t('Repay Dodla') }} />
    </Stack>
  );
}
