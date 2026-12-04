import { Stack } from 'expo-router';
import { C } from '@/constants/theme';

// Pages draw their own "‹ Back" and title, as in the prototype.
export default function Layout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />;
}
