// Supplies and invoices was removed on 9 Dec 2026 (client): Dodla no longer
// takes invoices from master suppliers. Old links land on Bought from farmers.
import { Redirect } from 'expo-router';

export default function InvoicesReport() {
  return <Redirect href="/reports/purchases" />;
}
