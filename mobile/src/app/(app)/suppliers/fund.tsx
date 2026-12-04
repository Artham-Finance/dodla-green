// Send funds / pay a settlement now open as a sheet over the supplier page
// (components/staff/forms.tsx). Older links land there with the form open.
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function SendFunds() {
  const { sid, kind } = useLocalSearchParams<{ sid?: string; kind?: string }>();
  if (!sid) return <Redirect href="/reports/funds" />;
  return <Redirect href={{ pathname: '/suppliers/[id]', params: { id: sid, form: kind === 'settlement' ? 'settlement' : 'advance' } }} />;
}
