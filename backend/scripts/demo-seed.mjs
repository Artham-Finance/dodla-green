// Fills a LOCAL development database with sample data shaped like the web
// prototype's (HANDOFF.md: Sri Murugan Traders, Godavari's Ramesh Reddy and
// the ₹1L / ₹1.2L example, …), through the API, so the app's screens can be
// compared with the prototype's. Refuses to run against anything but
// localhost.
//
//   ADMIN_PASSWORD=… node scripts/demo-seed.mjs [http://127.0.0.1:4000]
//
// Needs an empty database with the first Admin created (npm run seed-admin
// or src/seed-admin.ts). Creates staff anand.r / priya.s / ravi.k and the
// master suppliers below; every password is DEMO_PASSWORD (default
// "demo-password-1").
const BASE = (process.argv[2] ?? 'http://127.0.0.1:4000').replace(/\/$/, '');
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('demo-seed only runs against localhost'); process.exit(1); }
const ADMIN = process.env.ADMIN_LOGIN ?? 'dodla.admin', ADMIN_PW = process.env.ADMIN_PASSWORD;
const PW = process.env.DEMO_PASSWORD ?? 'demo-password-1';
if (!ADMIN_PW) { console.error('set ADMIN_PASSWORD'); process.exit(1); }

async function call(method, path, token, body) {
  const r = await fetch(BASE + path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${JSON.stringify(j)}`);
  return j;
}
const login = (kind, l, p = PW) => call('POST', '/auth/login', null, { kind, login: l, password: p, device: 'phone' }).then(r => r.token);

const admin = await login('staff', ADMIN, ADMIN_PW);
for (const [name, l, role] of [['Anand R.', 'anand.r', 'admin'], ['Priya S.', 'priya.s', 'management'], ['Ravi K.', 'ravi.k', 'accounts']])
  await call('POST', '/users', admin, { name, login: l, role, password: PW }).catch(e => console.log('skip', e.message.slice(0, 80)));
const mgmt = await login('staff', 'priya.s'), accts = await login('staff', 'ravi.k');

const sup = (o) => ({ state: 'Tamil Nadu', gstin: '', pan: '', bankName: 'Indian Bank', bankAccount: '1234 5678 9012', bankIfsc: 'IDIB000D021', password: PW, ...o });
const SUPS = [
  { key: 'mur', name: 'Sri Murugan Traders', contact: 'R. Murugesan', mobile: '9842011101', district: 'Erode', login: 'murugan.traders' },
  { key: 'lak', name: 'Lakshmi Agro', contact: 'Lakshmi Narayanan', mobile: '9842011102', district: 'Salem', login: 'lakshmi.agro' },
  { key: 'god', name: 'Godavari Turmeric Co.', contact: 'K. Srinivas', mobile: '9842011103', district: 'Nizamabad', state: 'Telangana', login: 'godavari.tc' },
  { key: 'ero', name: 'Erode Spice Collective', contact: 'P. Senthil', mobile: '9842011105', district: 'Erode', login: 'erode.spice' },
];
const S = {};
for (const s of SUPS) {
  const r = await call('POST', '/suppliers', mgmt, sup(s));
  S[s.key] = { id: r.id, token: await login('supplier', s.login) };
}
// a self-registered supplier waiting for approval
await call('POST', '/suppliers/register', null, sup({ name: 'Duggirala Agro', contact: 'V. Rao', mobile: '9842011104', district: 'Guntur', state: 'Andhra Pradesh', login: 'duggirala.agro' }));

const fund = (k, amount, date) => call('POST', '/funds', accts, { supplierId: S[k].id, kind: 'advance', amount, utr: `UTR${k.toUpperCase()}${date.replace(/-/g, '')}`, date, purpose: 'Working capital' });
const FARMERS = {
  mur: ['Selvi K.', 'Thangaraj M.', 'Murugan S.', 'Arumugam P.', 'Kavitha R.', 'Palanisamy V.', 'Saraswathi N.', 'Ganesan T.'],
  lak: ['Lakshmi Devi', 'Ravi Kumar', 'Shanthi M.', 'Kannan P.', 'Meena S.', 'Prakash R.'],
  god: ['Ramesh Reddy', 'Venkat Rao', 'Suresh Goud', 'Anitha B.', 'Naresh K.', 'Padma Rani', 'Srinivas M.'],
  ero: ['Senthil Kumar', 'Valli A.', 'Mani K.', 'Devi R.', 'Gopal S.'],
};
const F = {};
let mob = 9876501000;
for (const [k, names] of Object.entries(FARMERS)) {
  F[k] = [];
  for (const name of names) {
    const tg = k === 'god';
    const f = await call('POST', '/farmers', S[k].token, { name, mobile: String(mob++), village: tg ? 'Armoor' : 'Kodumudi', state: tg ? 'Telangana' : 'Tamil Nadu', city: tg ? 'Nizamabad' : 'Erode' });
    F[k].push(f.id);
  }
}
const pay = (k, i, amount, date) => call('POST', `/farmers/${F[k][i]}/pay`, S[k].token, { amount, mode: 'UPI', date });
const buy = (k, i, date, lines) => call('POST', `/farmers/${F[k][i]}/purchases`, S[k].token, { date, lines: lines.map(([m, mtq, rate]) => ({ materialId: m, qty: mtq, unit: 'MT', rate: rate * 1000, value: Math.round(mtq * rate * 1000) })) });
const inv = async (k, invNo, date, lines) => {
  const L = lines.map(([m, mtq, rate]) => ({ materialId: m, qty: mtq, unit: 'MT', rate: rate * 1000, value: Math.round(mtq * rate * 1000) }));
  const r = await call('POST', '/invoices', S[k].token, { invNo, date, lines: L });
  return { id: r.id, kg: L.reduce((a, l) => a + l.qty * 1000, 0), value: L.reduce((a, l) => a + l.value, 0) };
};
// accepted in full
const accept = (i, note = '') => call('POST', `/invoices/${i.id}/review`, mgmt, { decision: 'Accepted', kg: i.kg, value: i.value, note });
const own = (k, categoryId, amount, date) => call('POST', '/own-expenses', S[k].token, { categoryId, amount, date, mode: 'UPI' });

// ── Sri Murugan Traders: ₹11 L received, farmers paid, four months of buying
await fund('mur', 600000, '2026-06-09'); await fund('mur', 300000, '2026-08-14'); await fund('mur', 200000, '2026-10-10');
for (const [i, a] of [[0, 120000], [1, 90000], [2, 110000], [3, 80000], [4, 130000], [5, 100000], [6, 95000], [7, 95000]]) await pay('mur', i, a, '2026-08-20');
await buy('mur', 0, '2026-09-05', [['fresh', 8.2, 32]]); await buy('mur', 1, '2026-09-12', [['fresh', 7.5, 34], ['leaf', 2.1, 9]]);
await buy('mur', 2, '2026-09-25', [['dried', 4.3, 120]]); await buy('mur', 3, '2026-10-08', [['fresh', 1.59, 30]]);
await buy('mur', 4, '2026-11-03', [['fresh', 12.4, 29]]); await buy('mur', 6, '2026-11-18', [['leaf', 15.05, 8]]);
await buy('mur', 5, '2026-12-01', [['fresh', 4.15, 27]]);
await pay('mur', 4, 30000, '2026-11-20');
await call('POST', `/farmers/${F.mur[2]}/repayments`, S.mur.token, { amount: 10000, mode: 'Cash', date: '2026-10-15' }).catch(() => {});
for (const [c, a, d] of [['jcb', 18000, '2026-09-02'], ['lorry', 11000, '2026-09-28'], ['labour', 26000, '2026-10-12'], ['trans', 14000, '2026-11-05'], ['misc', 8000, '2026-11-22']]) await own('mur', c, a, d);
const m1 = await inv('mur', 'SMT/26-27/101', '2026-09-30', [['fresh', 15.7, 36], ['leaf', 2.1, 11]]);
const m2 = await inv('mur', 'SMT/26-27/104', '2026-10-31', [['fresh', 1.57, 34], ['dried', 4.3, 135]]);
const m3 = await inv('mur', 'SMT/26-27/106', '2026-11-28', [['fresh', 12.4, 33], ['leaf', 15.05, 10]]);
await inv('mur', 'SMT/26-27/108', '2026-12-02', [['fresh', 8.29, 28.9]]);
for (const r of [m1, m2, m3]) await accept(r);

// ── Lakshmi Agro
await fund('lak', 500000, '2026-07-01'); await fund('lak', 300000, '2026-09-15');
for (const [i, a] of [[0, 60000], [1, 70000], [2, 40000], [3, 50000], [4, 45000], [5, 69000]]) await pay('lak', i, a, '2026-09-20');
await buy('lak', 0, '2026-10-02', [['fresh', 2.2, 30]]); await buy('lak', 1, '2026-11-10', [['dried', 1.1, 125]]);
const l1 = await inv('lak', 'LAT/26-27/051', '2026-11-25', [['fresh', 2.2, 35], ['dried', 1.1, 140]]);
await accept(l1);

// ── Godavari: the spec example — ₹1,00,000 advance, ₹1,20,000 supply
await fund('god', 600000, '2026-08-01'); await fund('god', 200000, '2026-10-01');
await pay('god', 0, 100000, '2026-08-10');
for (const [i, a] of [[1, 80000], [2, 90000], [3, 60000], [4, 70000], [5, 40000], [6, 34000]]) await pay('god', i, a, '2026-08-25');
await buy('god', 0, '2026-09-20', [['fresh', 4, 30]]);
await buy('god', 1, '2026-10-18', [['fresh', 3.35, 29]]);
const g1 = await inv('god', 'GTC/26-27/118', '2026-10-30', [['fresh', 4, 34]]);
await accept(g1);
await inv('god', 'GTC/26-27/123', '2026-12-01', [['fresh', 3.35, 31]]);

// ── Erode Spice Collective, then suspended
await fund('ero', 400000, '2026-09-01');
for (const [i, a] of [[0, 90000], [1, 80000], [2, 82000], [3, 50000], [4, 30000]]) await pay('ero', i, a, '2026-09-10');
await buy('ero', 0, '2026-10-20', [['fresh', 2.5, 31]]);
await call('POST', `/suppliers/${S.ero.id}/status`, mgmt, { status: 'Suspended', note: 'GST return pending' });

console.log('demo data ready. Staff: anand.r (Admin), priya.s, ravi.k. Suppliers: murugan.traders, lakshmi.agro, godavari.tc, erode.spice (suspended), duggirala.agro (waiting). Password:', PW === 'demo-password-1' ? 'demo-password-1' : '(DEMO_PASSWORD)');
