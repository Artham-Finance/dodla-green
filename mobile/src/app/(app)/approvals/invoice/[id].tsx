// Invoices to Dodla were removed on 9 Dec 2026 (client). Older links land on
// Approvals.
import { Redirect } from 'expo-router';

export default function InvoiceApproval() {
  return <Redirect href="/approvals" />;
}
