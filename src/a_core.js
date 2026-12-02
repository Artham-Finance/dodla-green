const KEY = 'dodla-green.ms.v2', PREF = 'dodla-green.ms.pref';
const DAY = 864e5;
@@HELPERS@@
/* ---------------- master data ---------------- */
const ROLES = { admin: 'Admin', management: 'Management', accounts: 'Accounts' };
const PAYMODES = ['Bank transfer', 'UPI', 'Cheque', 'Cash'];
const ADVMODES = ['Cash', 'UPI', 'Others']; // every payment mode in the master supplier app (client: these three only, UPI selected)
const UNITS = ['kg', 'quintal', 'MT'];
const STATES = ['Tamil Nadu', 'Telangana', 'Andhra Pradesh', 'Karnataka', 'Kerala'];
// cities (districts) offered for a farmer once the state is chosen
const CITIES = {
  'Tamil Nadu': ['Ariyalur', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri', 'Dindigul', 'Erode', 'Kallakurichi', 'Kanchipuram', 'Karur', 'Krishnagiri', 'Madurai', 'Namakkal', 'Perambalur', 'Pudukkottai', 'Ramanathapuram', 'Salem', 'Sivaganga', 'Thanjavur', 'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli', 'Tiruppur', 'Tiruvannamalai', 'Vellore', 'Viluppuram', 'Virudhunagar'],
  Telangana: ['Adilabad', 'Hyderabad', 'Jagtial', 'Karimnagar', 'Khammam', 'Mahabubnagar', 'Medak', 'Nalgonda', 'Nizamabad', 'Sangareddy', 'Siddipet', 'Warangal'],
  'Andhra Pradesh': ['Anantapur', 'Chittoor', 'Guntur', 'Kadapa', 'Kakinada', 'Krishna', 'Kurnool', 'Nellore', 'Prakasam', 'Srikakulam', 'Visakhapatnam', 'West Godavari'],
  Karnataka: ['Bagalkot', 'Belagavi', 'Bengaluru', 'Chamarajanagar', 'Chikkamagaluru', 'Davanagere', 'Hassan', 'Kolar', 'Mandya', 'Mysuru', 'Shivamogga', 'Tumakuru'],
  Kerala: ['Alappuzha', 'Ernakulam', 'Idukki', 'Kannur', 'Kollam', 'Kottayam', 'Kozhikode', 'Malappuram', 'Palakkad', 'Pathanamthitta', 'Thiruvananthapuram', 'Thrissur', 'Wayanad']
};
const cityOpts = (st, sel) => `<option value="">${t('Choose')}</option>` + (CITIES[st] || []).map(c => `<option value="${c}" ${c === sel ? 'selected' : ''}>${c}</option>`).join('');
// own expenses were brought back on 1 Dec 2026 (client): recorded by the supplier, shown as their own section, not part of the account with Dodla
const ownExps = sid => (DB.sexp || []).filter(e => e.supId === sid && e.status !== 'Rejected');
const ownByCat = sid => { const L = ownExps(sid); return DB.scats.map(c => ({ c, v: sum(L.filter(e => e.cat === c.id), 'amount') })).filter(x => x.v || x.c.active !== false); };
const digitsOf = m => String(m || '').replace(/\D/g, '').slice(-10);
const PURPOSES = ['Seeds and planting', 'Fertilizer and pesticide', 'Labour', 'Irrigation', 'Harvest', 'Equipment', 'Other'];
@@ICONS@@
Object.assign(IC, {
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.5-3.5 3-5.5 6-5.5s5.5 2 6 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.6c2.6.2 4.4 2 4.9 5.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  invoice: '<path d="M6 3h12v18H6z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H3z"/><path d="M3 7V5a2 2 0 0 1 2-2h11v4"/><circle cx="16.5" cy="13.5" r="1.3"/>',
  idcard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.3"/><path d="M5.5 16.5c.6-1.7 1.9-2.6 3.5-2.6s2.9.9 3.5 2.6M14 10h4M14 13.5h3"/>',
  ledger: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  userplus: '<path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0-8 0"/><path d="M16 19h6M19 16v6"/><path d="M6 21v-2a4 4 0 0 1 4-4h4"/>',
  cash: '<rect x="7" y="9" width="14" height="10" rx="2"/><circle cx="14" cy="14" r="2"/><path d="M17 9V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/>',
  pencil: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  plant: '<path d="M2 9a10 10 0 1 0 20 0"/><path d="M12 19A10 10 0 0 1 22 9"/><path d="M2 9a10 10 0 0 1 10 10"/><path d="M12 4a9.7 9.7 0 0 1 3 7.5"/><path d="M9 11.5A9.7 9.7 0 0 1 12 4"/>',
  receiptrs: '<path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2"/><path d="M15 7H9h1a3 3 0 0 1 0 6H9l3 3"/><path d="M9 10h6"/>',
  purse: '<path d="M17 8V5a1 1 0 0 0-1-1H6a2 2 0 0 0 0 4h12a1 1 0 0 1 1 1v3m0 4v3a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V6"/><path d="M20 12v4h-4a2 2 0 0 1 0-4h4"/>',
  fileinv: '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/><path d="M9 7h1M9 13h6M13 17h2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16M8 15h2M12 15h2"/>',
  chevr: '<path d="M9 6l6 6-6 6"/>',
  refund: '<path d="M9 14l-4-4 4-4"/><path d="M5 10h11a4 4 0 1 1 0 8h-1"/>',
  send: '<path d="M4 12h12"/><path d="M12 6l6 6-6 6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
});

/* ---------------- small helpers ---------------- */
// cyrb53: Aadhaar numbers are kept only as a one-way key (for the duplicate check) plus the last four digits
const hashStr = str => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };
const aadKey = digits => hashStr('aadhaar:' + digits);
const mask = l4 => l4 ? 'XXXX XXXX ' + l4 : '—';
const kgs = kg => Math.round(kg).toLocaleString('en-IN') + ' kg';
// every quantity shows in MT with 2 decimals (client, 30 Nov): 7,450 kg = 7.45 MT, 630 kg = 0.63 MT
// every rate shows per MT (client, 30 Nov), worked out from the line's value and quantity
// summary amounts always in lakhs with 2 decimals (client, 30 Nov): ₹2.80 L, −₹0.10 L, ₹40.00 L; exact entries keep full rupees (inr)
const inrL = n => (n < 0 ? '−' : '') + '₹' + (Math.abs(n || 0) / 1e5).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' L';
const rateMT = (value, kg) => value && kg ? '₹' + Math.round(value / kg * 1000).toLocaleString('en-IN') + '/MT' : '—';
const qty = kg => ((kg || 0) / 1000).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' MT';
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const initials = n => esc(String(n).split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase());
// names from two documents: same person if every real word (not an initial) of the shorter name is in the longer one
function nameCheck(a, b) {
  const tok = s => String(s || '').toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(w => w.length > 1);
  const A = tok(a), B = tok(b); if (!A.length || !B.length) return 'na';
  const [sh, lg] = A.length <= B.length ? [A, B] : [B, A];
  const close = (x, y) => x === y || (x.length >= 5 && y.length >= 5 && (x.startsWith(y.slice(0, 5)) || y.startsWith(x.slice(0, 5))));
  return sh.every(w => lg.some(v => close(w, v))) ? 'match' : 'mismatch';
}

/* ---------------- default lists (client, 1 Dec 2026); Dodla Admin can rename them under Masters ---------------- */
// the ids of the first three are kept from the earlier list so past records still point to a material
const MATS0 = [{ id: 'fresh', en: 'Coleus Wet Root', hsn: '1211', gst: 0, rate: [24, 32] }, { id: 'leaf', en: 'Coleus Wet Stem', hsn: '1211', gst: 0, rate: [6, 10] }, { id: 'dried', en: 'Coleus Dry Root', hsn: '1211', gst: 5, rate: [110, 140] }, { id: 'drystem', en: 'Coleus Dry Stem', hsn: '1211', gst: 5, rate: [30, 45] }];
const SCATS0 = [['jcb', 'JCB'], ['lorry', 'Lorry'], ['labour', 'Labour charges'], ['trans', 'Transportation'], ['misc', 'Other miscellaneous']];
// app languages: English and Tamil only (client, 1 Dec 2026)
const APP_LANGS = ['en', 'ta'];
// move saved data to the new default lists once
function migrate1201(D) {
  if (D.mig1201) return;
  const keepM = D.materials.filter(m => !MATS0.some(x => x.id === m.id) && !/turmeric/i.test(m.en));
  D.materials = [...MATS0.map(m => ({ ...m })), ...keepM];
  const mapC = { load: 'labour', handle: 'labour', ops: 'misc' };
  (D.sexp || []).forEach(e => { if (mapC[e.cat]) e.cat = mapC[e.cat]; });
  D.scats = SCATS0.map(([id, en]) => ({ id, en, active: true }));
  D.mig1201 = true;
}

// Production sign-in (2 Dec 2026). The one seeded account is the Admin; its
// password is stored only as a salted SHA-256 hash, so it cannot be read from
// the page source. The Admin creates every other staff account and sets
// master supplier passwords. There are no demo logins.
const ADMIN0 = () => ({ id: 'u1', name: 'Dodla Admin', login: 'dodla.admin', role: 'admin', active: true,
  pwSalt: 'ce303e51c7882434e877d66a5106e845', pwHash: '9f12c8f11a09ba83224e79724b9ac3c6a8b25e43c148a1a09da16293dda1c4e7' });
// browsers that opened the demo build: drop the demo logins once
function migrate1202(D) {
  if (D.mig1202) return;
  D.users = (D.users || []).filter(u => u.pw !== 'dodla@123');
  if (!D.users.some(u => u.login === 'dodla.admin')) D.users.unshift(ADMIN0());
  if (D.users.filter(u => u.id === 'u1').length > 1) D.users.slice(1).forEach(u => { if (u.id === 'u1') u.id = 'u' + Date.now().toString(36); });
  (D.suppliers || []).forEach(x => { if (x.pw === 'supplier@123') x.pw = null; });
  D.mig1202 = true;
}
async function pwOk(u, pw) {
  if (!u || !pw) return false;
  if (u.pwHash) {
    if (!(window.crypto && crypto.subtle)) return false;
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(u.pwSalt + ':' + pw));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('') === u.pwHash;
  }
  return u.pw != null && u.pw === pw;
}

/* ---------------- sample data ---------------- */
function seed() {
  let s = 52021;
  const r = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ri = (a, b) => Math.floor(a + r() * (b - a + 1));
  const pick = a => a[ri(0, a.length - 1)];
  const now = Date.now(), at = (k, h = 11) => Math.min(now - 6e5, parse(k).getTime() + h * 36e5 + ri(0, 50) * 6e4);
  const utr = () => 'N' + ri(1e8, 9e8) + ri(100, 999);
  const ewbNo = () => String(ri(1000, 9999)) + String(ri(1000, 9999)) + String(ri(1000, 9999));
  const cats = [['land', 'Land preparation and ploughing'], ['plant', 'Planting and sowing expenses'], ['seed', 'Seeds and seedlings'], ['labour', 'Labour charges'], ['fert', 'Fertilizer expenses'], ['pest', 'Pesticides and crop protection'], ['irr', 'Irrigation and water charges'], ['harv', 'Harvesting expenses'], ['trans', 'Transportation and loading'], ['equip', 'Equipment and machinery rental'], ['other', 'Other expenses']].map(([id, en]) => ({ id, en, active: true }));
  const scats = SCATS0.map(([id, en]) => ({ id, en, active: true }));
  const materials = MATS0.map(m => ({ ...m }));
  const S0 = [
    ['s1', 'Sri Murugan Traders', 'Sri Murugan Traders', 'K. Murugesan', '90000 30001', '12, Market Road, Dharapuram', 'Tiruppur', 'Tamil Nadu', '33ABCPM4821K1Z5', 'ABCPM4821K', 'Indian Bank', 'IDIB000D021', 'Active', 'TN 39'],
    ['s2', 'Lakshmi Agro Traders', 'Lakshmi Agro', 'S. Lakshmanan', '90000 30002', '4/118, Bus Stand Road, Kangeyam', 'Tiruppur', 'Tamil Nadu', '33AAKFL2290M1ZQ', 'AAKFL2290M', 'Canara Bank', 'CNRB0001184', 'Active', 'TN 42'],
    ['s3', 'Godavari Turmeric Company', 'Godavari Turmeric Co.', 'P. Srinivas Rao', '90000 30003', 'Plot 7, Market Yard, Armoor', 'Nizamabad', 'Telangana', '36AAGFG7311R1Z2', 'AAGFG7311R', 'State Bank of India', 'SBIN0020417', 'Active', 'TS 16'],
    ['s4', 'Duggirala Agro Traders', 'Duggirala Agro', 'V. Ramakrishna', '90000 30004', 'Main Road, Duggirala', 'Guntur', 'Andhra Pradesh', '37ABHPV5521C1Z9', 'ABHPV5521C', 'Union Bank of India', 'UBIN0815268', 'Pending', 'AP 07'],
    ['s5', 'Erode Spice Collective', 'Erode Spice Collective', 'R. Senthil', '90000 30005', '88, Perundurai Road, Erode', 'Erode', 'Tamil Nadu', '', 'AQRPS8813L', 'Indian Overseas Bank', 'IOBA0001942', 'Suspended', 'TN 33']
  ];
  const suppliers = S0.map(([id, name, trade, contact, mobile, address, district, state, gstin, pan, bank, ifsc, status, veh], i) => {
    const reg = addDays(TODAY, id === 's4' ? -2 : -ri(200, 420)), regAt = at(reg, 10);
    const hist = [{ status: 'Submitted', by: contact, at: regAt, note: 'Registered in the app' }];
    if (status !== 'Pending') hist.push({ status: 'Approved', by: 'Priya S.', at: regAt + ri(1, 3) * DAY, note: 'GSTIN, PAN and bank proof checked' });
    if (status === 'Suspended') hist.push({ status: 'Suspended', by: 'Anand R.', at: now - 18 * DAY, note: 'GST registration lapsed. Supplies on hold until the renewed certificate is shared.' });
    return { id, code: 'MS-' + (101 + i), name, trade, contact, mobile, address, district, state, gstin, pan, veh,
      bank: { name: bank, acct: '••••' + ri(1000, 9999), ifsc, holder: name, proof: 'sample' },
      kyc: [gstin ? { type: 'GST certificate', photo: 'sample' } : null, { type: 'PAN card', photo: 'sample' }, { type: 'Cancelled cheque', photo: 'sample' }].filter(Boolean),
      status, hist, joined: reg, selfReg: true, login: ['murugan.traders', 'lakshmi.agro', 'godavari.tc', 'duggirala.agro', 'erode.spice'][i], pw: null };
  });
  const FN = {
    s1: [['Selvi K.', 'Avinashi'], ['Thangaraj M.', 'Dharapuram'], ['Murugan S.', 'Palladam'], ['Arumugam P.', 'Udumalpet'], ['Kavitha R.', 'Mulanur'], ['Palanisamy V.', 'Kundadam'], ['Saraswathi N.', 'Ponnapuram'], ['Ganesan T.', 'Alangiyam']],
    s2: [['Anitha R.', 'Kangeyam'], ['Velusamy K.', 'Vellakoil'], ['Malar S.', 'Nathakadaiyur'], ['Subramani P.', 'Muthur'], ['Chitra M.', 'Sivanmalai'], ['Rajendran A.', 'Padiyur']],
    s3: [['Ramesh Reddy', 'Armoor'], ['Lakshmi Devi', 'Balkonda'], ['Suresh Yadav', 'Morthad'], ['Narsimha Goud', 'Kammarpally'], ['Padma Rani', 'Velpur'], ['Raju Naik', 'Jakranpally'], ['Srinivas Rao', 'Mendora'], ['Anjali Bai', 'Bheemgal'], ['Venkat Reddy', 'Yergatla']],
    s5: [['Kumar S.', 'Perundurai'], ['Devi P.', 'Chennimalai'], ['Muthu K.', 'Kodumudi']]
  };
  const RATIO = { s1: [2.0, 2.4, 2.8, 3.1], s2: [0.55, 0.75, 0.95, 1.15], s3: [0.8, 1.0, 1.3, 1.6], s5: [0.9, 1.1, 1.3] };
  const FUND_K = { s1: 1.12, s2: 1.6, s3: 1.3, s5: 1.05 };
  const BANKS = { 'Tamil Nadu': ['Indian Bank', 'Indian Overseas Bank', 'Canara Bank', 'Tamil Nadu Grama Bank'], Telangana: ['State Bank of India', 'Telangana Grameena Bank', 'Union Bank of India'] };
  const D = { suppliers, farmers: [], cats, scats, materials, funds: [], adjs: [], fadv: [], fexp: [], fsup: [], fpay: [], frep: [], srep: [], sexp: [], invoices: [], plans: [],
    users: [ADMIN0()],
    bankAccts: ['HDFC Current ••••7781', 'ICICI Current ••••2203'], seq: { inv: 100, fm: 2000, ms: 105 }, sample: true, mig1201: true, mig1202: true };
  let fc = 0;
  for (const sp of suppliers) for (const [name, village] of FN[sp.id] || []) {
    const digits = String(ri(2, 9)) + String(ri(100, 999)) + String(ri(10000000, 99999999));
    const crop = sp.id === 's3' ? 'fresh' : pick(['fresh', 'fresh', 'dried']);
    const f = { id: 'f' + (++fc), supId: sp.id, code: 'FM-' + (2000 + fc), name, aadLast4: digits.slice(-4), aadKey: aadKey(digits), aadName: name, passName: name, nameCheck: 'match',
      mobile: '9' + ri(1000, 9999) + ' ' + ri(10000, 99999), village, address: 'Door ' + ri(1, 120) + ', ' + village, district: sp.district, state: sp.state, crop, acres: ri(15, 60) / 10,
      bank: { name: pick(BANKS[sp.state] || BANKS['Tamil Nadu']), acct: '••••' + ri(1000, 9999), ifsc: 'XXXX0' + ri(100000, 999999), holder: name },
      docs: { aadhaar: 'sample', passbook: 'sample' }, joined: addDays(TODAY, sp.id === 's5' ? -ri(330, 380) : -ri(175, 260)), active: true, by: sp.contact };
    if (name === 'Padma Rani') { f.passName = 'B. Padmavathi'; f.nameCheck = 'mismatch'; f.nameAck = { by: sp.contact, at: at(f.joined), note: 'Padma Rani is her name at home; passbook is in her registered name Padmavathi. Confirmed with the village VAO.' }; }
    D.farmers.push(f); D.seq.fm = 2000 + fc;
  }
  D.farmers.find(f => f.name === 'Chitra M.').active = false;
  const S2 = id => suppliers.find(x => x.id === id);
  // farmer advances, expenses, supplies and extra payments
  for (const f of D.farmers) {
    const sp = S2(f.supId), m = materials.find(x => x.id === f.crop), old = f.supId === 's5', base = old ? -330 : -165;
    const advs = [];
    if (f.name === 'Ramesh Reddy') advs.push({ date: addDays(TODAY, -150), amount: 100000 });
    else { const n = ri(1, 2); for (let i = 0; i < n; i++) advs.push({ date: addDays(TODAY, base + ri(0, 20) + i * ri(40, 60)), amount: ri(6, 20) * 5000 }); }
    let advTotal = 0;
    for (const a of advs) {
      const adv = { id: uid(), supId: f.supId, farmerId: f.id, date: a.date, amount: a.amount, mode: pick(['Bank transfer', 'Bank transfer', 'UPI', 'Cheque']), utr: utr(), purpose: pick(PURPOSES.slice(0, 5)), season: 'Turmeric 2026-27', remarks: '', proof: r() > .4 ? 'sample' : null, ts: at(a.date), by: sp.contact };
      D.fadv.push(adv); advTotal += a.amount;
      // farmer expenses collected by the supplier, against this advance
      let left = a.amount * (.55 + r() * .3), d = a.date;
      for (const c of ['land', 'seed', 'plant', 'fert', 'labour', 'irr', 'pest', 'harv']) {
        if (left < 2500 || r() < .3) continue;
        d = addDays(d, ri(5, 16)); if (d > TODAY) break;
        const amt = Math.min(Math.round(left), ri(5, 32) * 500); left -= amt;
        const age = daysBetween(d, TODAY), t0 = at(d, 18);
        let st = age > 20 ? (r() < .88 ? 'Verified' : r() < .5 ? 'Rejected' : 'Clarification needed') : age > 6 ? pick(['Verified', 'Verified', 'Reported', 'Clarification needed']) : 'Reported';
        if (old && st !== 'Rejected') st = 'Verified';
        const hist = [{ status: 'Reported', by: sp.contact, at: t0 }]; let note = '';
        if (st === 'Verified') hist.push({ status: 'Verified', by: pick(['Priya S.', 'Meena V.']), at: Math.min(now - 6e5, t0 + ri(1, 4) * DAY) });
        if (st === 'Rejected') { note = 'Bill is from last season. Not part of this crop.'; hist.push({ status: 'Rejected', by: 'Priya S.', at: t0 + 2 * DAY, note }); }
        if (st === 'Clarification needed') { note = pick(['Bill photo is not readable. Please upload again.', 'How many labourers and for how many days?', 'Please attach the fertilizer bill.']); hist.push({ status: 'Clarification needed', by: 'Meena V.', at: Math.min(now - 6e5, t0 + DAY), note }); }
        D.fexp.push({ id: uid(), supId: f.supId, farmerId: f.id, cat: c, amount: amt, date: d, remarks: c === 'labour' ? ri(6, 14) + ' people, ' + ri(1, 3) + ' days' : '', photo: r() > .35 ? 'sample' : null, status: st, note, hist, ts: t0 });
      }
    }
    // a recent harvest-time expense, not yet verified
    if (!old && r() < .45) { const d = addDays(TODAY, -ri(0, 9)), t0 = at(d, 18), cl = daysBetween(d, TODAY) > 5 && r() < .35; D.fexp.push({ id: uid(), supId: f.supId, farmerId: f.id, cat: pick(['harv', 'labour', 'trans']), amount: ri(6, 24) * 500, date: d, remarks: 'Harvest crew ' + ri(8, 16) + ' people', photo: r() > .3 ? 'sample' : null, status: cl ? 'Clarification needed' : 'Reported', note: cl ? 'How many days did the crew work?' : '', hist: [{ status: 'Reported', by: sp.contact, at: t0 }].concat(cl ? [{ status: 'Clarification needed', by: 'Meena V.', at: Math.min(now - 6e5, t0 + DAY), note: 'How many days did the crew work?' }] : []), ts: t0 }); }
    // supplies of raw material to the master supplier
    let target = f.name === 'Ramesh Reddy' ? 120000 : advTotal * pick(RATIO[f.supId]);
    const n = f.name === 'Ramesh Reddy' ? 1 : ri(1, 3), dates = Array.from({ length: n }, () => addDays(TODAY, old ? -ri(200, 260) : -ri(3, 105))).sort();
    for (let i = 0; i < n; i++) {
      const rate = f.name === 'Ramesh Reddy' ? 30 : ri(m.rate[0], m.rate[1]), kg = f.name === 'Ramesh Reddy' ? 4000 : Math.max(200, Math.round(target / n / rate / 10) * 10), value = kg * rate, d = f.name === 'Ramesh Reddy' ? addDays(TODAY, -20) : dates[i];
      D.fsup.push({ id: uid(), supId: f.supId, farmerId: f.id, date: d, material: m.id, qty: kg, unit: 'kg', kg, rate, taxable: value, value, ewb: value >= 50000 ? ewbNo() : '', ewbDate: value >= 50000 ? d : '', vehicle: sp.veh + ' ' + 'ABCDEFGHKM'[ri(0, 9)] + 'XYZ'[ri(0, 2)] + ' ' + ri(1000, 9899), consignor: f.name + ', ' + f.village, consignee: sp.name, gstin: '', docNo: 'FB-' + ri(100, 999), doc: 'sample', ocr: r() > .3, remarks: '', ts: at(d, 9), by: sp.contact });
    }
  }
  // extra amounts payable to farmers: most are settled a few days after the supply
  for (const f of D.farmers) {
    if (f.name === 'Ramesh Reddy') continue;
    const lg = fledOf(D, f.id); if (lg.payable <= 0 || r() < .35) continue;
    const last = D.fsup.filter(x => x.farmerId === f.id).map(x => x.date).sort().pop(), d = addDays(last, ri(2, 8));
    if (d > TODAY) continue;
    D.fpay.push({ id: uid(), supId: f.supId, farmerId: f.id, date: d, amount: lg.payable, mode: 'Bank transfer', utr: utr(), remarks: 'Balance for items supplied', ts: at(d, 15), by: S2(f.supId).contact });
  }
  // master suppliers' own operating expenses
  for (const sp of suppliers.filter(x => x.status !== 'Pending')) {
    const old = sp.id === 's5', AMT = { jcb: [4, 15, 1000], lorry: [4, 18, 1000], labour: [5, 18, 1000], trans: [2, 8, 1000], misc: [2, 9, 500] };
    for (let d = old ? 300 : 150; d >= (old ? 200 : 0); d -= ri(7, 14)) {
      const day = addDays(TODAY, -d), c = pick(Object.keys(AMT)), [a, b, u] = AMT[c], amt = ri(a, b) * u, t0 = at(day, 17), age = d;
      let st = age > 15 ? (r() < .9 ? 'Approved' : r() < .5 ? 'Rejected' : 'Clarification needed') : age > 4 ? pick(['Approved', 'Submitted', 'Clarification needed']) : 'Submitted';
      if (old && st !== 'Rejected') st = 'Approved';
      const hist = [{ status: 'Submitted', by: sp.contact, at: t0 }]; let note = '';
      if (st === 'Approved') hist.push({ status: 'Approved', by: 'Priya S.', at: Math.min(now - 6e5, t0 + ri(1, 3) * DAY) });
      if (st === 'Rejected') { note = 'Personal vehicle fuel cannot be claimed.'; hist.push({ status: 'Rejected', by: 'Priya S.', at: t0 + 2 * DAY, note }); }
      if (st === 'Clarification needed') { note = pick(['Please attach the lorry receipt.', 'Which lot was this loading charge for?']); hist.push({ status: 'Clarification needed', by: 'Meena V.', at: Math.min(now - 6e5, t0 + DAY), note }); }
      D.sexp.push({ id: uid(), supId: sp.id, cat: c, amount: amt, date: day, remarks: { jcb: 'JCB for digging roots', lorry: 'Lorry hire, farm to yard', labour: 'Loading and drying crew', trans: 'Tempo to Dodla plant', misc: 'Tarpaulin repair' }[c], photo: r() > .3 ? 'sample' : null, status: st, note, hist, ts: t0 });
    }
  }
  // sales invoices to Dodla: each supplier's purchases are sent on in fortnightly lots
  for (const sp of suppliers.filter(x => x.status !== 'Pending')) {
    const groups = {};
    for (const x of D.fsup.filter(y => y.supId === sp.id)) { const k = Math.floor(daysBetween(x.date, TODAY) / 15) + '|' + x.material; (groups[k] = groups[k] || []).push(x); }
    const pre = { s1: 'SMT', s2: 'LAT', s3: 'GTC', s5: 'ESC' }[sp.id];
    Object.values(groups).sort((a, b) => a[0].date < b[0].date ? -1 : 1).forEach(g => {
      const m = materials.find(x => x.id === g[0].material), last = g.map(x => x.date).sort().pop(), d = addDays(last, ri(1, 3)) > TODAY ? last : addDays(last, ri(1, 3));
      const kg = Math.round(sum(g, 'kg') * .99 / 10) * 10, taxable = Math.round(sum(g, 'value') * (1.06 + r() * .03)), gst = Math.round(taxable * m.gst / 100), total = taxable + gst, age = daysBetween(d, TODAY), t0 = at(d, 12);
      const inv = { id: uid(), supId: sp.id, invNo: pre + '/26-27/' + (++D.seq.inv), date: d, material: m.id, qty: kg, unit: 'kg', kg, rate: Math.round(taxable / kg * 100) / 100, taxable, gst, total, ewb: ewbNo(), vehicle: sp.veh + ' ' + 'ABCDEFGHKM'[ri(0, 9)] + 'XYZ'[ri(0, 2)] + ' ' + ri(1000, 9899), doc: 'sample', ocr: true, remarks: '', status: 'Submitted', acceptedKg: 0, acceptedValue: 0, note: '', hist: [{ status: 'Submitted', by: sp.contact, at: t0 }], ts: t0 };
      if (age > 9 || sp.id === 's5') {
        const moist = r() < .18; inv.status = 'Accepted'; inv.acceptedKg = moist ? Math.round(kg * .97 / 10) * 10 : kg; inv.acceptedValue = moist ? Math.round(total * .97) : total;
        inv.note = moist ? 'Moisture above 10% on arrival. Accepted weight reduced by 3%.' : 'Weighment matches the invoice';
        inv.hist.push({ status: 'Accepted', by: 'Priya S.', at: Math.min(now - 6e5, t0 + ri(2, 5) * DAY), note: inv.note + ' · accepted ' + inr(inv.acceptedValue) });
      } else if (age > 5 && r() < .5) { inv.status = 'Clarification needed'; inv.note = 'E-way bill copy is missing. Please upload it.'; inv.hist.push({ status: 'Clarification needed', by: 'Meena V.', at: Math.min(now - 6e5, t0 + DAY), note: inv.note }); }
      D.invoices.push(inv);
    });
  }
  // lump-sum funds from Dodla, sized so the three sample suppliers show different settlement positions
  for (const sp of suppliers.filter(x => x.status !== 'Pending')) {
    const need = sum(D.fadv.filter(x => x.supId === sp.id), 'amount') + sum(D.sexp.filter(x => x.supId === sp.id), 'amount');
    const F = Math.ceil(need * FUND_K[sp.id] / 1e5) * 1e5, t1 = Math.round(F * .5 / 1e5) * 1e5, t2 = Math.round(F * .3 / 1e5) * 1e5;
    const off = sp.id === 's5' ? -170 : 0;
    [[t1, -178], [t2, -112], [F - t1 - t2, -55]].forEach(([amount, d], i) => { if (amount <= 0) return; const day = addDays(TODAY, d + off); D.funds.push({ id: uid(), supId: sp.id, kind: 'advance', date: day, amount, utr: utr(), acct: D.bankAccts[i % 2], purpose: ['Season opening advance', 'Second tranche for farmer advances', 'Top-up for harvest season'][i], remarks: '', proof: 'sample', ts: at(day, 15), by: 'Ravi K.' }); });
    if (sp.id === 's5') { const st = settleOf(D, sp.id); if (st.net > 0) { const day = addDays(TODAY, -150); D.funds.push({ id: uid(), supId: sp.id, kind: 'settlement', date: day, amount: st.net, utr: utr(), acct: D.bankAccts[0], purpose: 'Final settlement for accepted supplies', remarks: '', proof: 'sample', ts: at(day, 15), by: 'Ravi K.' }); } }
  }
  // monthly supply plans: what each supplier expects to send to Dodla
  for (const sp of suppliers.filter(x => x.status === 'Active')) {
    const mats = [...new Set(D.invoices.filter(x => x.supId === sp.id).map(x => x.material))];
    for (const mid of mats) {
      const byM = o => sum(D.invoices.filter(x => x.supId === sp.id && x.material === mid && monthOf(x.date) === addMonths(monthOf(TODAY), o)), 'kg');
      const avg = Math.max(2000, ([-3, -2, -1, 0].reduce((a, o) => a + byM(o), 0)) / 3);
      for (const o of [-3, -2, -1, 0, 1, 2]) {
        const act = o <= 0 ? byM(o) : 0, exp = o < 0 ? Math.round(Math.max(act, avg * .5) * (1 + r() * .3) / 500) * 500 : Math.round(avg * (.9 + r() * .4) / 500) * 500;
        if (exp > 0) D.plans.push({ id: uid(), supId: sp.id, month: addMonths(monthOf(TODAY), o), material: mid, kg: exp, note: '', ts: now });
      }
    }
  }
  return D;
}

/* ---------------- state ---------------- */
let DB;
const S = { lang: 'en', sess: null, mv: 'overview', sv: 'home', sp: null, seg: { money: 'adv', supply: 'farm', acct: 'farmer', review: 'farmer', mom: 'proc', momU: 'kg', fmo: 'disb', supTab: 'fund', mmU: 'kg' }, fq: '', sfq: '', matF: '', byMat: '', byFarm: '', supV: 'month', supPg: null, supBack: '', msF: 'All', supF: '', expF: 'open', invF: 'open', fundSup: '', fpF: 'all', pmF: '' };
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) DB = JSON.parse(raw); } catch (e) {}
  if (!DB || !DB.suppliers) DB = seed();
  if (!DB.frep) DB.frep = []; // farmer cash repayments (added 28 Nov 2026)
  if (!DB.srep) DB.srep = []; // master supplier repayments to Dodla (added 30 Nov 2026)
  migrate1201(DB);
  migrate1202(DB); persist();
  try { const p = JSON.parse(localStorage.getItem(PREF) || '{}'); S.sess = p.sess || null; S.sessDay = p.sessDay || ''; S.sessDev = p.sessDev || ''; if (p.mv) S.mv = p.mv; if (p.lang && APP_LANGS.includes(p.lang)) S.lang = p.lang; if (p.view) S.view = p.view; } catch (e) {}
  // ?view=phone keeps the Dodla staff app in its phone layout at any window size, ?view=web keeps the web layout, ?view=auto follows the width again
  try { const v = new URLSearchParams(location.search).get('view'); if (['phone', 'web', 'auto'].includes(v)) { S.view = v; savePref(); } } catch (e) {}
  if (!session()) S.sess = null;
  if (S.sess && !S.sessDay) { S.sessDay = ymd(new Date()); S.sessDev = DEVICE(); }
  if (sessionOver()) { S.sess = null; S.expired = true; savePref(); }
  landing();
}
function persist() { try { localStorage.setItem(KEY, JSON.stringify(DB)); return true; } catch (e) { return false; } }
function savePref() { try { localStorage.setItem(PREF, JSON.stringify({ sess: S.sess, sessDay: S.sessDay, sessDev: S.sessDev, mv: S.mv, lang: S.lang, view: S.view })); } catch (e) {} }
// Mobile app (phone, or the app added to the home screen): sign in once, stay signed in until signing out.
// Web app (computer browser): the sign-in lasts for the calendar day; the next day asks for User ID and password again.
const DEVICE = () => (matchMedia('(display-mode: standalone)').matches || navigator.standalone || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820)) ? 'mobile' : 'web';
const sessionOver = () => !!S.sess && S.sessDev === 'web' && S.sessDay !== ymd(new Date());
function startSession(key) { S.sess = key; S.sessDay = ymd(new Date()); S.sessDev = DEVICE(); S.expired = false; }

const sup = id => DB.suppliers.find(x => x.id === id);
const farmer = id => DB.farmers.find(f => f.id === id);
// month as MMM-YY (Nov-26) everywhere (client, 30 Nov); English months always three letters
const MMM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monShort = (d, lang = 'en') => lang === 'en' ? MMM[d.getMonth()] : d.toLocaleDateString(LOC[lang], { month: 'short' }).replace(/.$/, '');
const mmy = (mk, lang = 'en') => { const d = parse(mk + '-01'); return monShort(d, lang) + '-' + String(d.getFullYear()).slice(2); };
const mat = id => DB.materials.find(m => m.id === id) || { en: id };
// a purchase or invoice may carry several materials (items); older records have one
const lineItems = x => x.items && x.items.length ? x.items : [{ material: x.material, qty: x.qty, unit: x.unit, kg: x.kg, rate: x.rate, value: x.value || x.taxable }];
// invoice lines for the edit forms: line values add up to the full invoice value (older invoices kept GST apart)
// an edited farmer advance keeps every change: { by, at, from, to, note }
const advEdits = x => x.edits || [];
const invLines = i => { const L = lineItems(i), s = sum(L, 'value'), k = s && i.total ? i.total / s : 1; return L.map(x => ({ ...x, value: s ? Math.round(x.value * k * 100) / 100 : (L.length === 1 ? i.total : ''), rate: x.qty && s ? Math.round(x.value * k / x.qty * 100) / 100 : x.rate })); };
const matsEn = x => [...new Set(lineItems(x).map(i => mat(i.material).en))].join(', ');
const cat = id => DB.cats.find(c => c.id === id) || { en: id };
const scat = id => DB.scats.find(c => c.id === id) || { en: id };

/* ---------------- users, roles, sessions ---------------- */
// s:<supplierId> = a master supplier; u:<userId> = Dodla staff
const session = () => {
  if (!S.sess) return null;
  const [k, id] = S.sess.split(':');
  if (k === 's') { const s = sup(id); return s ? { type: 'sup', s } : null; }
  const u = DB.users.find(x => x.id === id && x.active !== false);
  return u ? { type: 'dodla', u } : null;
};
const me = () => { const s = session(); return !s ? { name: '—', role: '' } : s.type === 'sup' ? { name: s.s.contact, role: 'supplier' } : s.u; };
const SID = () => { const s = session(); return s && s.type === 'sup' ? s.s.id : null; };
// master = admin only; decide = admin + management; pay = admin + accounts; docs = who may open Aadhaar copies
const can = what => {
  const s = session(); if (!s || s.type !== 'dodla') return false;
  const r = s.u.role;
  return what === 'master' ? r === 'admin' : what === 'decide' ? r === 'admin' || r === 'management' : what === 'pay' ? r === 'admin' || r === 'accounts' : what === 'docs' ? r !== 'accounts' : false;
};
function landing() {
  const s = session(); if (!s) return;
  if (s.type === 'sup') { S.sv = 'home'; S.sp = null; }
  else S.mv = 'overview';
}

/* ---------------- the three ledgers ---------------- */
// Ledger 3 · fund utilisation: money received from Dodla − advances given to farmers − own expenses (not rejected)
function utilOf(D, sid) {
  const recv = sum(D.funds.filter(f => f.supId === sid && f.kind === 'advance'), 'amount');
  const advGiven = sum(D.fadv.filter(a => a.supId === sid), 'amount'), repaid = sum((D.frep || []).filter(a => a.supId === sid), 'amount'), toFarmers = advGiven - repaid;
  // own expenses (back on 1 Dec 2026, client): they use the Dodla funds with the supplier, but do not reduce what the supplier owes Dodla
  const ownExp = sum((D.sexp || []).filter(e => e.supId === sid && e.status !== 'Rejected'), 'amount');
  return { recv, advGiven, repaid, toFarmers, ownExp, ownPend: 0, avail: recv - toFarmers - ownExp };
}
// Ledger 1 · Dodla vs master supplier: accepted supply (+ approved credits) against funds and payments from Dodla
// net > 0: Dodla owes the supplier · net < 0: unadjusted advance still with the supplier
function settleOf(D, sid) {
  const funds = sum(D.funds.filter(f => f.supId === sid && f.kind === 'advance'), 'amount');
  const paid = sum(D.funds.filter(f => f.supId === sid && f.kind === 'settlement'), 'amount');
  const invs = D.invoices.filter(i => i.supId === sid), acc = invs.filter(i => i.status === 'Accepted'), pend = invs.filter(i => i.status === 'Submitted' || i.status === 'Clarification needed');
  const adj = D.adjs.filter(a => a.supId === sid), adjCr = sum(adj.filter(a => a.dir === 'credit'), 'amount'), adjDr = sum(adj.filter(a => a.dir === 'debit'), 'amount');
  const accepted = sum(acc, 'acceptedValue'), reps = (D.srep || []).filter(r => r.supId === sid), repd = sum(reps.filter(r => r.status === 'Approved'), 'amount'), repP = reps.filter(r => r.status === 'Submitted');
  return { funds, paid, accepted, repd, repPendN: repP.length, repPendVal: sum(repP, 'amount'), accKg: sum(acc, 'acceptedKg'), invoiced: sum(invs.filter(i => i.status !== 'Rejected'), 'total'), invKg: sum(invs.filter(i => i.status !== 'Rejected'), 'kg'), pendVal: sum(pend, 'total'), pendN: pend.length, adjCr, adjDr, net: accepted + adjCr - adjDr - funds - paid + repd };
}
// Ledger 2 · master supplier vs farmer, walked in date order: an advance or extra payment raises what the farmer owes;
// a supply first recovers the outstanding advance, anything above it becomes payable to the farmer.
function fledOf(D, fid) {
  const ev = [...D.fadv.filter(x => x.farmerId === fid).map(x => ({ t: 'adv', x })), ...D.fsup.filter(x => x.farmerId === fid).map(x => ({ t: 'sup', x })), ...(D.frep || []).filter(x => x.farmerId === fid).map(x => ({ t: 'rep', x })), ...D.fpay.filter(x => x.farmerId === fid).map(x => ({ t: 'pay', x }))]
    .sort((a, b) => a.x.date < b.x.date ? -1 : a.x.date > b.x.date ? 1 : a.x.ts - b.x.ts);
  let bal = 0, recovered = 0; const rows = [];
  for (const e of ev) {
    if (e.t === 'sup') { const v = e.x.value, adj = Math.min(v, Math.max(bal, 0)); recovered += adj; bal -= v; rows.push({ ...e, cr: v, adj, extra: v - adj, bal }); }
    else if (e.t === 'rep') { bal -= e.x.amount; rows.push({ ...e, cr: e.x.amount, bal }); }
    else { bal += e.x.amount; rows.push({ ...e, dr: e.x.amount, bal }); }
  }
  const exps = D.fexp.filter(x => x.farmerId === fid), sups = D.fsup.filter(x => x.farmerId === fid);
  const adv = sum(D.fadv.filter(x => x.farmerId === fid), 'amount'), supVal = sum(sups, 'value');
  return { adv, repaid: sum((D.frep || []).filter(x => x.farmerId === fid), 'amount'), supKg: sum(sups, 'kg'), supVal, recovered, extraEarned: supVal - recovered, extraPaid: sum(D.fpay.filter(x => x.farmerId === fid), 'amount'), outstanding: Math.max(bal, 0), payable: Math.max(-bal, 0),
    expRep: sum(exps.filter(e => e.status !== 'Rejected'), 'amount'), expVer: sum(exps.filter(e => e.status === 'Verified'), 'amount'), expPend: sum(exps.filter(e => e.status === 'Reported' || e.status === 'Clarification needed'), 'amount'), rows, exps, sups };
}
const util = sid => utilOf(DB, sid), settle = sid => settleOf(DB, sid), fled = fid => fledOf(DB, fid);
// a supplier's farmers, rolled up
function farmRoll(sid) {
  const fs = DB.farmers.filter(f => !sid || f.supId === sid), L2 = fs.map(f => fled(f.id));
  return { n: fs.length, active: fs.filter(f => f.active).length, adv: sum(L2, 'adv'), outstanding: sum(L2, 'outstanding'), payable: sum(L2, 'payable'), supKg: sum(L2, 'supKg'), supVal: sum(L2, 'supVal'), recovered: sum(L2, 'recovered'), extraPaid: sum(L2, 'extraPaid'), expRep: sum(L2, 'expRep'), expVer: sum(L2, 'expVer') };
}
const posText = n => Math.abs(n) < 1 ? 'Settled' : n > 0 ? 'Dodla owes ' + inr(n) : 'Advance with supplier ' + inr(-n);
const posChip = n => Math.abs(n) < 1 ? '<span class="st grey">Settled</span>' : n > 0 ? `<span class="st amber">Dodla owes ${inrL(n)}</span>` : `<span class="st blue">With supplier ${inrL(-n)}</span>`;
const stClass = s => ({ Submitted: 'blue', Reported: 'blue', 'Clarification needed': 'warn', Approved: 'green', Verified: 'green', Accepted: 'green', Rejected: 'red', Pending: 'amber', Active: 'green', Suspended: 'grey', Inactive: 'grey', 'Waiting for approval': 'amber' }[s] || 'grey');
const chip = (s, label) => `<span class="st ${stClass(s)}">${esc(label || s)}</span>`;
const supChip = s => chip(s.status, s.status === 'Pending' ? 'Waiting for approval' : s.status);
// month-by-month supply plan vs what reached Dodla (invoices not rejected), in kg
function supplyMonth(mk, sid) {
  const expected = 0; // supply plans were removed on 1 Dec 2026 (client); saved plans are ignored
  const supplied = sum(DB.invoices.filter(i => i.status !== 'Rejected' && monthOf(i.date) === mk && (!sid || i.supId === sid)), 'kg');
  const fromFarmers = DB.fsup.filter(x => monthOf(x.date) === mk && (!sid || x.supId === sid));
  return { m: mk, expected, supplied, procKg: sum(fromFarmers, 'kg'), procVal: sum(fromFarmers, 'value'), invVal: sum(DB.invoices.filter(i => i.status !== 'Rejected' && monthOf(i.date) === mk && (!sid || i.supId === sid)), 'total') };
}
@@SPRIG@@
