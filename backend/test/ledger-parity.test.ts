// The backend's ledger code must give exactly the figures of the
// client-approved web app. This loads the original functions from
// src/a_core.js and compares them with the port on random histories.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fledOf, settleOf, utilOf } from '../src/money/ledger.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const core = fs.readFileSync(path.join(root, 'src', 'a_core.js'), 'utf8');
const grab = (start: string, end: string) => { const a = core.indexOf(start), b = core.indexOf(end, a); assert.ok(a >= 0 && b > a, start); return core.slice(a, b); };
const webCode = grab('function utilOf(D, sid)', 'const util = sid =>');
// `sum` as the web app defines it (dodla-green-v1-direct-farmer.html)
const web = new Function(`const sum = (a, f) => a.reduce((s, x) => s + (typeof f === 'string' ? (x[f] || 0) : f(x)), 0);\n${webCode}\nreturn { utilOf, settleOf, fledOf };`)() as {
  utilOf(D: object, sid: string): Record<string, number>; settleOf(D: object, sid: string): Record<string, number>; fledOf(D: object, fid: string): Record<string, any>;
};

// deterministic random data
let seed = 12345;
const r = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const pick = <T>(a: readonly T[]) => a[ri(0, a.length - 1)];
const day = () => `2026-${String(ri(6, 11)).padStart(2, '0')}-${String(ri(1, 28)).padStart(2, '0')}`;
const amt = () => ri(1, 400) * 250;

function randomWorld() {
  const sid = 's1', farmers = ['f1', 'f2', 'f3'];
  let ts = 1;
  const D: any = { funds: [], fadv: [], fpay: [], frep: [], fsup: [], fexp: [], invoices: [], adjs: [], srep: [], sexp: [] };
  for (let i = ri(0, 6); i--;) D.funds.push({ supId: sid, kind: pick(['advance', 'advance', 'settlement'] as const), amount: amt() });
  for (let i = ri(0, 3); i--;) D.funds.push({ supId: 's2', kind: 'advance', amount: amt() }); // another supplier: must be ignored
  for (const fid of farmers) {
    for (let i = ri(0, 4); i--;) D.fadv.push({ supId: sid, farmerId: fid, date: day(), amount: amt(), ts: ts++ });
    for (let i = ri(0, 3); i--;) D.fpay.push({ supId: sid, farmerId: fid, date: day(), amount: amt(), ts: ts++ });
    for (let i = ri(0, 2); i--;) D.frep.push({ supId: sid, farmerId: fid, date: day(), amount: amt(), ts: ts++ });
    for (let i = ri(0, 4); i--;) D.fsup.push({ supId: sid, farmerId: fid, date: day(), value: amt(), kg: ri(10, 3000), ts: ts++ });
  }
  // same-date records ordered by ts
  if (D.fadv.length && D.fsup.length) D.fsup[0].date = D.fadv[0].date;
  for (let i = ri(0, 6); i--;) {
    const total = amt(), kg = ri(100, 5000), status = pick(['Submitted', 'Clarification needed', 'Accepted', 'Rejected'] as const);
    D.invoices.push({ supId: sid, status, total, kg, acceptedValue: status === 'Accepted' ? total - ri(0, 3) * 100 : 0, acceptedKg: status === 'Accepted' ? kg - ri(0, 20) : 0 });
  }
  for (let i = ri(0, 3); i--;) D.adjs.push({ supId: sid, dir: pick(['credit', 'debit'] as const), amount: amt() });
  for (let i = ri(0, 3); i--;) D.srep.push({ supId: sid, status: pick(['Submitted', 'Approved', 'Rejected'] as const), amount: amt() });
  for (let i = ri(0, 4); i--;) D.sexp.push({ supId: sid, status: pick(['Recorded', 'Recorded', 'Rejected'] as const), amount: amt() });
  return { D, sid, farmers };
}

const mine = <T extends { supId: string }>(a: T[], sid: string) => a.filter(x => x.supId === sid);
const forF = <T extends { farmerId: string }>(a: T[], fid: string) => a.filter(x => x.farmerId === fid);

describe('ledger parity with the web app', () => {
  test('2,000 random histories give identical figures', () => {
    for (let n = 0; n < 2000; n++) {
      const { D, sid, farmers } = randomWorld();
      const u = utilOf(mine(D.funds, sid), mine(D.fadv, sid), mine(D.frep, sid), mine(D.sexp, sid));
      const wu = web.utilOf(D, sid);
      for (const k of ['recv', 'advGiven', 'repaid', 'toFarmers', 'ownExp', 'avail'] as const) assert.equal(u[k], wu[k], `util.${k} #${n}`);

      const st = settleOf(mine(D.funds, sid), mine(D.invoices, sid), mine(D.adjs, sid), mine(D.srep, sid));
      const ws = web.settleOf(D, sid);
      for (const k of Object.keys(ws)) assert.equal((st as any)[k], ws[k], `settle.${k} #${n}`);

      for (const fid of farmers) {
        const fl = fledOf(forF(D.fadv, fid), forF(D.fsup, fid), forF(D.frep, fid), forF(D.fpay, fid));
        const wf = web.fledOf(D, fid);
        for (const k of ['adv', 'repaid', 'supKg', 'supVal', 'recovered', 'extraEarned', 'extraPaid', 'outstanding', 'payable'] as const) assert.equal(fl[k], wf[k], `fled.${k} ${fid} #${n}`);
        assert.deepEqual(fl.rows.map(x => [x.t, x.bal]), wf.rows.map((x: any) => [x.t, x.bal]), `fled.rows ${fid} #${n}`);
      }
    }
  });

  test('the spec example: ₹1,00,000 advance and ₹1,20,000 supply', () => {
    const f = fledOf([{ date: '2026-06-01', amount: 100000, ts: 1 }], [{ date: '2026-07-01', value: 120000, kg: 4000, ts: 2 }], [], []);
    assert.equal(f.recovered, 100000); assert.equal(f.payable, 20000); assert.equal(f.outstanding, 0);
  });

  test('the own-expenses example: 11 L − 8 L − 2 L = 1 L available, still 11 L owed', () => {
    const funds = [{ kind: 'advance' as const, amount: 1_100_000 }];
    const u = utilOf(funds, [{ amount: 800_000 }], [], [{ status: 'Recorded', amount: 200_000 }]);
    assert.equal(u.avail, 100_000);
    assert.equal(settleOf(funds, [], [], []).net, -1_100_000);
  });
});
