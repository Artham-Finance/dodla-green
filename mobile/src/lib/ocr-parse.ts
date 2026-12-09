// Reading a document's text into form fields: a faithful port of the web
// app's fillFrom (src/b_ui.js), limited to the fields today's forms have
// (client, 1 Dec 2026: no e-way bill, vehicle, GST split or Aadhaar).
// Pure functions, no React Native imports: checked by scripts/ocr-parse-check.ts.

export type Unit = 'kg' | 'quintal' | 'MT';
export interface PassFields { ifsc?: string; acct?: string; holder?: string; bank?: string }
export interface LineFields { material?: string; qty?: number; unit?: Unit; value?: number }
export interface BillFields extends LineFields { date?: string; farmerId?: number; farmerMatch: 'one' | 'none' }
export interface InvFields extends LineFields { invNo?: string; date?: string }

const clean = (raw: string) => raw.replace(/[|]/g, ' ');
const linesOf = (text: string) => text.split('\n').map(s => s.trim()).filter(Boolean);
const money = (l: string) => (l.match(/\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+\.\d{2}/g) || []).map(v => parseFloat(v.replace(/,/g, '')));
const lab = (lines: string[], re: RegExp) => { const l = lines.find(s => re.test(s)); if (!l) return null; const v = money(l.replace(re, ' ')); return v.length ? v[v.length - 1] : null; };
const after = (lines: string[], re: RegExp) => { const l = lines.find(s => re.test(s)); return l ? l.replace(re, '').replace(/^[\s:\-]+/, '').trim() : ''; };
/** 14/11/2026 → 2026-11-14 */
export const dmyToIso = (s: string) => { const m = String(s || '').match(/(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
// material ids kept from the web app's lists (Coleus Wet Root = fresh, Wet Stem = leaf, Dry Root = dried)
const matOf = (u: string) => (/DRIED|DRY|FINGER|POLISH|BULB/.test(u) ? 'dried' : /LEAF|LEAVES/.test(u) ? 'leaf' : /TURMERIC|HALDI|MANJAL|PASUPU|RAW MATERIAL/.test(u) ? 'fresh' : '');
const qtyOf = (text: string): { v: number; unit: Unit } | null => {
  const q = text.match(/([\d,]+(?:\.\d+)?)\s*(KGS?|KILOGRAMS?|QTLS?|QUINTALS?|MTS?|TONNES?)\b/i);
  if (!q) return null;
  const v = parseFloat(q[1].replace(/,/g, '')), u = q[2].toUpperCase();
  return { v, unit: u.startsWith('Q') ? 'quintal' : u.startsWith('M') || u.startsWith('T') ? 'MT' : 'kg' };
};

/** Bank passbook (first page): IFSC, account number, holder, bank name. */
export function parsePass(raw: string): PassFields {
  const text = clean(raw), up = text.toUpperCase(), lines = linesOf(text), r: PassFields = {};
  const ifsc = (up.match(/\b([A-Z]{4})[0O]([A-Z0-9]{6})\b/) || [])[0];
  if (ifsc) r.ifsc = ifsc.slice(0, 4) + '0' + ifsc.slice(5);
  const ac = (text.match(/A\s*[/lI1|]?\s*C\.?\s*(?:No\.?)?\s*[:\-]?\s*([\d ]{9,24})/i) || [])[1];
  if (ac) r.acct = ac.replace(/\s/g, '');
  const nm = (text.match(/Name\s*[:\-]?\s*([A-Za-z .]{3,40})/i) || [])[1];
  if (nm) r.holder = nm.trim();
  const bank = lines.find(s => /BANK/i.test(s) && !/PASSBOOK|SAVINGS/i.test(s));
  if (bank) r.bank = bank.replace(/[^A-Za-z .&]/g, '').trim();
  return r;
}

/** Supply bill / e-way bill from a farmer: date, material, quantity, value, and which farmer sent it. */
export function parseBill(raw: string, farmers: { id: number; name: string; village: string }[]): BillFields {
  const text = clean(raw), up = text.toUpperCase(), lines = linesOf(text), r: BillFields = { farmerMatch: 'none' };
  const d = dmyToIso(lines.find(l => /date/i.test(l)) || '');
  if (d) r.date = d;
  const m = matOf(up);
  if (m) r.material = m;
  const q = qtyOf(text);
  if (q) { r.qty = q.v; r.unit = q.unit; }
  const tv = lab(lines, /Taxable\s*(Value|Amount|Amt)/i), iv = lab(lines, /(Total\s*)?Invoice\s*Value|Total\s*Value|Grand\s*Total/i);
  if (iv || tv) r.value = (iv || tv)!;
  // which of my farmers is the consignor?
  const from = after(lines, /^\s*(From|Consignor|Supplier\s*Name)\b[^:]*:/i);
  const tok = (s: string) => s.toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(w => w.length > 2);
  const src = tok(from || text);
  const scored = farmers.map(f => ({ f, s: tok(f.name).filter(w => src.includes(w)).length + (src.includes(f.village.toUpperCase()) ? 0.5 : 0) }))
    .filter(x => x.s >= 1).sort((a, b) => b.s - a.s);
  if (scored.length && (scored.length === 1 || scored[0].s > scored[1].s)) { r.farmerId = scored[0].f.id; r.farmerMatch = 'one'; }
  return r;
}

/** Sales invoice to Dodla: invoice no., date, material, quantity and the invoice value. */
export function parseInvoice(raw: string): InvFields {
  const text = clean(raw), up = text.toUpperCase(), lines = linesOf(text), r: InvFields = {};
  const no = (text.match(/Invoice\s*No\.?\s*[:\-]?\s*([A-Z0-9/\-]{3,24})/i) || [])[1];
  if (no) r.invNo = no;
  const d = dmyToIso((lines.find(l => /Invoice\s*Date|Date/i.test(l)) || '').replace(/^.*Date/i, ''));
  if (d) r.date = d;
  const m = matOf(up);
  if (m) r.material = m;
  const q = qtyOf(text);
  if (q) { r.qty = q.v; r.unit = q.unit; }
  const tv = lab(lines, /Taxable\s*(Value|Amount|Amt)/i);
  const g = lines.filter(l => /\b(CGST|SGST|IGST|UTGST)\b/i.test(l)).map(l => { const v = money(l.replace(/\d+(\.\d+)?\s*%/, ' ')); return v.length ? v[v.length - 1] : 0; });
  const tot = lab(lines, /Total\s*Invoice\s*Value|Invoice\s*Value|Grand\s*Total|Total\s*Amount/i) || findAmount(text);
  const gst = g.reduce((a, x) => a + x, 0);
  const value = tot || (tv ? tv + gst : 0);
  if (value) r.value = value;
  return r;
}

// Bill total in words: "Rupees One Thousand Twelve Only" (web app wordsToNum)
function wordsToNum(flat: string): number | null {
  const U: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const BIG: Record<string, number> = { thousand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, crore: 1e7, crores: 1e7 };
  const parse = (phrase: string) => {
    let total = 0, cur = 0, seen = false;
    for (const w of phrase.toLowerCase().replace(/-/g, ' ').split(/\s+/)) {
      if (!w || w === 'and') continue;
      if (w in U) { cur += U[w]; seen = true; } else if (w === 'hundred') cur = (cur || 1) * 100;
      else if (w in BIG) { total += (cur || 1) * BIG[w]; cur = 0; seen = true; } else if (/^pais/.test(w)) break;
      else return null;
    }
    return seen ? total + cur : null;
  };
  const re = /(?:rupees?|inr|rs\.?)\s+([a-z][a-z\s-]*?)\s+only/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(flat))) {
    if (/tax\s*amount|tax\s*\(in\s*words\)|gst/i.test(flat.slice(Math.max(0, m.index - 40), m.index))) continue;
    const v = parse(m[1]);
    if (v) return v;
  }
  return null;
}

// The bill total (web app findAmount): the largest amount on a total line.
export function findAmount(text: string): number | null {
  const toN = (s: string) => parseFloat(String(s).replace(/,/g, ''));
  const mny = (s: string) => (s.match(/\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+\.\d{2}/g) || []).map(toN).filter(v => v > 0);
  const lines = text.split('\n'), all = mny(text), words = wordsToNum(text.replace(/\s+/g, ' '));
  let best: number | null = null;
  for (const l of lines) {
    if (!/total|payable|net\s*amount|balance\s*due/i.test(l) || /sub\s*-?\s*total|in\s*words|chargeable|tax\s*amount/i.test(l)) continue;
    let v = mny(l);
    if (!v.length) { const n = l.match(/(?:rs\.?|₹|inr)\s*:?\s*(\d{2,7})\b/i); if (n) v = [toN(n[1])]; }
    if (v.length) best = Math.max(best || 0, ...v);
  }
  if (best == null && all.length) best = Math.max(...all);
  if (words) return words;
  if (best == null) return null;
  // the ₹ sign is often read as a leading "2" (₹1,012.00 → 21,012.00)
  const s = String(Math.round(best * 100) / 100), stripped = /^2\d/.test(s) ? toN(s.slice(1)) : null;
  const others = all.filter(v => v !== best).sort((a, b) => b - a);
  if (stripped != null && others.length && best > 5 * others[0] && stripped >= others[0]) return Math.round(stripped);
  return Math.round(best);
}

// how many fields a reading filled (the web app counts each field it set)
export const filledCount = (o: object) => Object.entries(o).filter(([k, v]) => k !== 'farmerMatch' && v !== undefined && v !== '').length;
