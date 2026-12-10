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
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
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

/* ---------------- starting data ---------------- */
// Production starts empty (2 Dec 2026): no sample suppliers, farmers or
// records, no placeholder bank accounts. Only the master lists the client
// agreed, and the one Admin account. Everything else is entered in the app.
const CATS0 = [['land', 'Land preparation and ploughing'], ['plant', 'Planting and sowing expenses'], ['seed', 'Seeds and seedlings'], ['labour', 'Labour charges'], ['fert', 'Fertilizer expenses'], ['pest', 'Pesticides and crop protection'], ['irr', 'Irrigation and water charges'], ['harv', 'Harvesting expenses'], ['trans', 'Transportation and loading'], ['equip', 'Equipment and machinery rental'], ['other', 'Other expenses']].map(([id, en]) => ({ id, en, active: true }));
function emptyDB() {
  return { suppliers: [], farmers: [], cats: CATS0.map(c => ({ ...c })), scats: SCATS0.map(([id, en]) => ({ id, en, active: true })), materials: MATS0.map(m => ({ ...m })),
    funds: [], adjs: [], fadv: [], fexp: [], fsup: [], fpay: [], frep: [], srep: [], sexp: [], invoices: [], plans: [],
    users: [ADMIN0()], bankAccts: [], seq: { inv: 100, fm: 2000, ms: 100 }, sample: false, mig1201: true, mig1202: true, mig1203: true };
}
// browsers that hold the demo build's example data: start them clean once,
// keeping any staff account the Admin has created since.
function migrate1203(D) {
  if (D.mig1203) return D;
  if (!D.sample) { D.mig1203 = true; return D; }
  const E = emptyDB(), users = (D.users || []).filter(u => u.pw !== 'dodla@123');
  if (users.length) E.users = users;
  return E;
}

/* ---------------- state ---------------- */
let DB;
const S = { lang: 'en', sess: null, mv: 'overview', sv: 'home', sp: null, seg: { money: 'adv', supply: 'farm', acct: 'farmer', review: 'farmer', mom: 'proc', momU: 'kg', fmo: 'disb', supTab: 'fund', mmU: 'kg' }, fq: '', sfq: '', matF: '', byMat: '', byFarm: '', supV: 'month', supPg: null, supBack: '', msF: 'All', supF: '', expF: 'open', invF: 'open', fundSup: '', fpF: 'all', pmF: '', raSup: '', raType: '', raN: 100 };
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) DB = JSON.parse(raw); } catch (e) {}
  if (!DB || !DB.suppliers) DB = emptyDB();
  if (!DB.frep) DB.frep = []; // farmer cash repayments (added 28 Nov 2026)
  if (!DB.srep) DB.srep = []; // master supplier repayments to Dodla (added 30 Nov 2026)
  migrate1201(DB);
  migrate1202(DB); DB = migrate1203(DB); persist();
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
