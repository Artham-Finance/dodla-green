import { Stack } from 'expo-router';

export default function ApprovalsStack() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Approvals' }} />
      <Stack.Screen name="invoice/[id]" options={{ title: 'Invoice' }} />
    </Stack>
  );
}
