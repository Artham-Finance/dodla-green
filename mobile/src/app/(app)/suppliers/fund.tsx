// Send funds opens as a sheet over the supplier page
// (components/staff/forms.tsx). Older links land there with the form open.
// Settlement payments were removed on 9 Dec 2026 (client).
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function SendFunds() {
  const { sid } = useLocalSearchParams<{ sid?: string }>();
  if (!sid) return <Redirect href="/reports/funds" />;
  return <Redirect href={{ pathname: '/suppliers/[id]', params: { id: sid, form: 'advance' } }} />;
}
