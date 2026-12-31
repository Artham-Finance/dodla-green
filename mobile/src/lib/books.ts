// Shapes of the money endpoints (backend/src/routes/books.ts, farmers.ts).
export interface Books {
  fundsInHand: { received: number; advancesGiven: number; repaidByFarmers: number; givenToFarmers: number; ownExpenses: number; available: number };
  account: { funds: number; paid: number; accepted: number; repd: number; adjCr: number; adjDr: number; net: number; pendN: number; pendVal: number; repPendN: number; repPendVal: number; position: string };
  farmers: { count: number; advanceOutstanding: number; payableToFarmers: number; kgBought: number; valueBought: number };
  funds: { id: number; kind: 'advance' | 'settlement'; date: string; amount: number; utr: string; at: string }[];
  invoices: { id: number; invNo: string; date: string; total: number; kg: number; status: InvStatus; acceptedValue: number; note: string }[];
  adjustments: { id: number; dir: 'credit' | 'debit'; amount: number; date: string; reason: string }[];
  repayments: { id: number; date: string; amount: number; mode: string; status: 'Submitted' | 'Approved' | 'Rejected'; note: string }[];
  ownExpenses: { id: number; categoryId: string; category: string | null; date: string; amount: number; mode: string; remarks: string | null; status: string }[];
}
export type InvStatus = 'Submitted' | 'Clarification needed' | 'Accepted' | 'Rejected';

export interface FarmerRow {
  id: number; code: string; name: string; mobile: string; village: string; city: string; state: string; active: boolean;
  outstanding: number; payable: number; kgSupplied: number;
}
export interface Statement { advanceGiven: number; repaid: number; itemsSupplied: number; kgSupplied: number; recovered: number; paidToFarmer: number; outstanding: number; payable: number }
export interface Edit { by: string; at: string; fromAmount: number; toAmount: number; fromDate: string; toDate: string; fromMode: string; toMode: string; note: string }
export interface Line { materialId: string; material?: string; qty: number; unit: 'kg' | 'quintal' | 'MT'; kg?: number; rate: number; value: number }
export interface FarmerPage {
  farmer: FarmerRow & { bank: { name: string | null; acctLast4: string | null; ifsc: string | null; holder: string | null } };
  statement: Statement;
  advances: { id: number; date: string; amount: number; mode: string; purpose: string | null; remarks: string | null; edits: Edit[] }[];
  payments: { id: number; date: string; amount: number; mode: string; remarks: string | null; edits: Edit[] }[];
  repayments: { id: number; date: string; amount: number; mode: string; remarks: string | null; edits: Edit[] }[];
  purchases: { id: number; date: string; value: number; kg: number; remarks: string | null; editedBy: string | null; lines: Line[] }[];
}
export interface InvoiceDetail {
  id: number; supplierId: number; supplier: string; invNo: string; date: string; total: number; kg: number; status: InvStatus;
  acceptedKg: number; acceptedValue: number; note: string; remarks: string | null; lines: Line[];
  history: { status: string; by: string; at: string; note: string }[];
}
export const FARMER_MODES = ['Cash', 'UPI', 'Others'] as const;
