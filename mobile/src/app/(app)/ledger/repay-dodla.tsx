// Repay Dodla was removed on 9 Dec 2026 (client): there is no balance owed to
// Dodla any more. Older links land on Ledger.
import { Redirect } from 'expo-router';

export default function RepayDodla() {
  return <Redirect href="/ledger" />;
}
