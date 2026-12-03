import { Stack } from 'expo-router';

export default function AccountStack() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Account' }} />
      <Stack.Screen name="users" options={{ title: 'Dodla users' }} />
      <Stack.Screen name="masters" options={{ title: 'Master lists' }} />
    </Stack>
  );
}
