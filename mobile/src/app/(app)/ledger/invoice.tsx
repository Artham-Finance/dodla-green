// Invoice to Dodla was removed on 9 Dec 2026 (client): Dodla tracks funds,
// farmer advances, repayments and purchases only. Older links land on Ledger.
import { Redirect } from 'expo-router';

export default function InvoiceNew() {
  return <Redirect href="/ledger" />;
}
