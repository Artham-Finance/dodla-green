// Adjustments were removed on 9 Dec 2026 (client). Older links land on the
// supplier page.
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function Adjust() {
  const { sid } = useLocalSearchParams<{ sid?: string }>();
  if (!sid) return <Redirect href="/reports/funds" />;
  return <Redirect href={{ pathname: '/suppliers/[id]', params: { id: sid } }} />;
}
