// Purchases by master suppliers from their farmers, as staff see them
// (GET /purchases without supplierId). Added 9 Dec 2026 when invoices to
// Dodla were removed: procurement from farmers is what Dodla tracks.
import type { Line } from '@/lib/books';
import { monthOf } from './kit';

export interface PurchaseRow {
  id: number; date: string; value: number; kg: number; remarks: string | null; scanned?: boolean;
  farmerId: number; farmer: string; farmerCode: string; supplierId: number; supplier: string; lines: Line[];
}

export const inMonth = (L: PurchaseRow[], m: string) => L.filter(p => monthOf(p.date) === m);
export const totals = (L: PurchaseRow[]) => ({ kg: L.reduce((a, p) => a + (Number(p.kg) || 0), 0), value: L.reduce((a, p) => a + (Number(p.value) || 0), 0) });
