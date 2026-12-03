import { Stack } from 'expo-router';

export default function SuppliersStack() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Master suppliers' }} />
      <Stack.Screen name="[id]" options={{ title: 'Supplier' }} />
      <Stack.Screen name="new" options={{ title: 'Register a supplier', presentation: 'modal' }} />
      <Stack.Screen name="farmer/[id]" options={{ title: 'Farmer' }} />
      <Stack.Screen name="fund" options={{ title: 'Funds' }} />
      <Stack.Screen name="adjust" options={{ title: 'Adjustment' }} />
    </Stack>
  );
}
