// The three ledgers, ported from the client-approved web app (src/a_core.js:
// utilOf, settleOf, fledOf). Pure functions over plain records, so they can be
// checked against the original code directly (test/ledger-parity.test.ts).

export interface Fund { kind: 'advance' | 'settlement'; amount: number }
export interface Adj { dir: 'credit' | 'debit'; amount: number }
export interface Inv { status: 'Submitted' | 'Clarification needed' | 'Accepted' | 'Rejected'; total: number; kg: number; acceptedValue: number; acceptedKg: number }
export interface Srep { status: 'Submitted' | 'Approved' | 'Rejected'; amount: number }
export interface Own { status: string; amount: number }
// farmer-side records; `ts` orders records that share a date
export interface FAdv { date: string; amount: number; ts: number }
export interface FPay { date: string; amount: number; ts: number }
export interface FRep { date: string; amount: number; ts: number }
export interface FSup { date: string; value: number; kg: number; ts: number }

const sum = <T>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);

// Ledger 3 · fund use: received from Dodla − given to farmers (net of what
// farmers repaid) − own expenses (not rejected). Client rules 28 Nov / 1 Dec.
export function utilOf(funds: Fund[], fadv: { amount: number }[], frep: { amount: number }[], own: Own[]) {
  const recv = sum(funds.filter(f => f.kind === 'advance'), f => f.amount);
  const advGiven = sum(fadv, a => a.amount), repaid = sum(frep, r => r.amount), toFarmers = advGiven - repaid;
  const ownExp = sum(own.filter(e => e.status !== 'Rejected'), e => e.amount);
  return { recv, advGiven, repaid, toFarmers, ownExp, avail: recv - toFarmers - ownExp };
}

// Ledger 1 · Dodla vs master supplier. net > 0: Dodla owes the supplier;
// net < 0: advance still with the supplier (what the supplier owes Dodla).
export function settleOf(funds: Fund[], invs: Inv[], adjs: Adj[], reps: Srep[]) {
  const fundsAdv = sum(funds.filter(f => f.kind === 'advance'), f => f.amount);
  const paid = sum(funds.filter(f => f.kind === 'settlement'), f => f.amount);
  const acc = invs.filter(i => i.status === 'Accepted');
  const pend = invs.filter(i => i.status === 'Submitted' || i.status === 'Clarification needed');
  const live = invs.filter(i => i.status !== 'Rejected');
  const adjCr = sum(adjs.filter(a => a.dir === 'credit'), a => a.amount), adjDr = sum(adjs.filter(a => a.dir === 'debit'), a => a.amount);
  const accepted = sum(acc, i => i.acceptedValue);
  const repd = sum(reps.filter(r => r.status === 'Approved'), r => r.amount);
  const repP = reps.filter(r => r.status === 'Submitted');
  return {
    funds: fundsAdv, paid, accepted, repd, repPendN: repP.length, repPendVal: sum(repP, r => r.amount),
    accKg: sum(acc, i => i.acceptedKg), invoiced: sum(live, i => i.total), invKg: sum(live, i => i.kg),
    pendVal: sum(pend, i => i.total), pendN: pend.length, adjCr, adjDr,
    net: accepted + adjCr - adjDr - fundsAdv - paid + repd,
  };
}

export type FRow =
  | { t: 'adv'; x: FAdv; dr: number; bal: number }
  | { t: 'pay'; x: FPay; dr: number; bal: number }
  | { t: 'rep'; x: FRep; cr: number; bal: number }
  | { t: 'sup'; x: FSup; cr: number; adj: number; extra: number; bal: number };

// Ledger 2 · master supplier vs farmer, walked in date order. An advance or a
// payment raises what the farmer owes; a supply first recovers the
// outstanding advance, anything above it becomes payable to the farmer.
export function fledOf(fadv: FAdv[], fsup: FSup[], frep: FRep[], fpay: FPay[]) {
  type E = { t: 'adv'; x: FAdv } | { t: 'sup'; x: FSup } | { t: 'rep'; x: FRep } | { t: 'pay'; x: FPay };
  const ev: E[] = [
    ...fadv.map(x => ({ t: 'adv' as const, x })), ...fsup.map(x => ({ t: 'sup' as const, x })),
    ...frep.map(x => ({ t: 'rep' as const, x })), ...fpay.map(x => ({ t: 'pay' as const, x })),
  ].sort((a, b) => (a.x.date < b.x.date ? -1 : a.x.date > b.x.date ? 1 : a.x.ts - b.x.ts));
  let bal = 0, recovered = 0;
  const rows: FRow[] = [];
  for (const e of ev) {
    if (e.t === 'sup') {
      const v = e.x.value, adj = Math.min(v, Math.max(bal, 0));
      recovered += adj; bal -= v;
      rows.push({ t: 'sup', x: e.x, cr: v, adj, extra: v - adj, bal });
    } else if (e.t === 'rep') {
      bal -= e.x.amount;
      rows.push({ t: 'rep', x: e.x, cr: e.x.amount, bal });
    } else {
      bal += e.x.amount;
      rows.push({ t: e.t, x: e.x, dr: e.x.amount, bal } as FRow);
    }
  }
  const adv = sum(fadv, a => a.amount), supVal = sum(fsup, s => s.value);
  return {
    adv, repaid: sum(frep, r => r.amount), supKg: sum(fsup, s => s.kg), supVal, recovered,
    extraEarned: supVal - recovered, extraPaid: sum(fpay, p => p.amount),
    outstanding: Math.max(bal, 0), payable: Math.max(-bal, 0), rows,
  };
}

// Units for purchase and invoice lines (web app UNITS / toKg).
export const UNITS = ['kg', 'quintal', 'MT'] as const;
export const toKg = (q: number, unit: (typeof UNITS)[number]) => (unit === 'MT' ? q * 1000 : unit === 'quintal' ? q * 100 : q);
