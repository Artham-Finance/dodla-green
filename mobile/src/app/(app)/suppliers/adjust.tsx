// Add an adjustment now opens as a sheet over the supplier page
// (components/staff/forms.tsx). Older links land there with the form open.
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function Adjust() {
  const { sid } = useLocalSearchParams<{ sid?: string }>();
  if (!sid) return <Redirect href="/reports/funds" />;
  return <Redirect href={{ pathname: '/suppliers/[id]', params: { id: sid, form: 'adj' } }} />;
}
