
/* ---------------- photos: each form slot keeps its own picture ---------------- */
let PH = {};
const photoBox = (label, sub, slot = 'main') => `<label class="photo${PH[slot] ? ' has' : ''}" data-photo="${slot}"><span class="cam">${PH[slot] ? `<img src="${PH[slot]}" alt="">` : ico('camera', 24)}</span><span><b>${esc(PH[slot] ? t('Photo attached') : label)}</b><small>${esc(sub)}</small></span><input type="file" accept="image/*,application/pdf" capture="environment" data-photoin></label>`;
function setPhoto(slot, src) {
  PH[slot] = src;
  document.querySelectorAll(`[data-photo="${slot}"]`).forEach(box => { box.classList.add('has'); box.querySelector('.cam').innerHTML = `<img src="${src}" alt="">`; box.querySelector('b').textContent = t('Photo attached'); });
  document.querySelectorAll(`.scan[data-slot="${slot}"] .scanthumb`).forEach(im => { im.src = src; im.hidden = false; });
}
@@SHRINK@@
document.addEventListener('change', ev => {
  const inp = ev.target.closest && ev.target.closest('[data-photoin]'); if (!inp) return;
  const file = inp.files && inp.files[0]; if (!file) return;
  shrinkImage(file, src => setPhoto(inp.closest('[data-photo]').dataset.photo, src));
});
const showImg = src => { $('#lbImg').src = src; $('#lb').hidden = false; };

/* ---------------- drawer ---------------- */
function openDw(html, wide) { $('#dwPanel').className = 'panel' + (wide ? ' wide' : ''); $('#dwPanel').innerHTML = html; $('#dw').hidden = false; cardTables($('#dwPanel')); const a = $('#dwPanel [autofocus]'); setTimeout(() => (a || $('#dwPanel .x')).focus(), 50); }
const closeDw = () => { $('#dw').hidden = true; PH = {}; DWS = null; };
let DWS = null; // what the drawer is showing, so it can be redrawn after a save
const dwHead = (title, sub, right = '') => `<div class="dw-h"><div><h2>${title}</h2>${sub ? `<div class="sub" style="margin-top:3px">${sub}</div>` : ''}</div><div style="display:flex;gap:8px;align-items:center">${right}<button class="x" data-act="closedw" aria-label="Close">${ico('x', 18)}</button></div></div>`;
const histList = h => `<div class="timeline">${h.map(x => `<div><p><b>${esc(x.status)}</b> · ${esc(x.by)}${x.note ? `<br>${esc(x.note)}` : ''}<small>${fdt(x.at)}</small></p></div>`).join('')}</div>`;
const segBar = (key, opts, act = 'seg') => `<div class="portal segbar" role="group">${opts.map(([v, l]) => `<button type="button" data-act="${act}" data-k="${key}" data-v="${v}" aria-pressed="${S.seg[key] === v}">${l}</button>`).join('')}</div>`;
const kv = rows => `<div class="kv">${rows.filter(Boolean).map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
const stmt = rows => `<div class="stmt">${rows.map(r => r === '-' ? '<hr class="stmt-break">' : `<div${r[2] ? ' class="tot"' : ''}><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div>`;

/* ---------------- farmer picker (search inside the list) ---------------- */
function farmerSelect(list, sel, onlyActive = true) {
  const opts = list.filter(f => !onlyActive || f.active || f.id === sel), cur = opts.find(f => f.id === sel);
  return `<div class="fpick"><input type="hidden" name="fid" id="dwFarmer" value="${cur ? cur.id : ''}">
    <button type="button" class="inp fpick-btn" data-act="fpOpen" aria-haspopup="listbox" aria-expanded="false"><span>${cur ? esc(cur.name) + ' · ' + esc(cur.village) : t('Choose a farmer')}</span>${ico('caret', 18)}</button>
    <div class="fpick-pop" hidden><input class="inp" type="search" id="fpQ" placeholder="${t('Search name, village, code or mobile')}" aria-label="${t('Search farmers')}" autocomplete="off">
      <div class="fpick-list" role="listbox">${opts.map(f => `<button type="button" role="option" data-act="fpPick" data-id="${f.id}" data-s="${esc((f.name + ' ' + f.village + ' ' + f.code + ' ' + f.mobile.replace(/\s/g, '') + ' ' + f.aadLast4).toLowerCase())}" aria-selected="${cur && f.id === cur.id}"><b>${esc(f.name)}</b><small>${esc(f.code)} · ${esc(f.village)} · ${t('Aadhaar')} ${mask(f.aadLast4)}</small></button>`).join('')}<div class="empty" hidden>${t('No farmer matches.')}</div></div></div></div>`;
}
function fpClose() { const p = $('.fpick-pop:not([hidden])'); if (p) { p.hidden = true; p.parentElement.querySelector('.fpick-btn').setAttribute('aria-expanded', 'false'); } }

/* ===================== scan to fill (text recognition in the browser) ===================== */
const SCAN = {
  aadhaar: ['Scan Aadhaar card', 'Front side. Name and Aadhaar number fill in.'],
  pass: ['Scan bank passbook', 'First page. Bank, account and IFSC fill in.'],
  fewb: ['Attach supply bill', 'Farmer, quantity and value fill in.'],
  inv: ['Attach invoice', 'Invoice no., quantity and values fill in.'],
  fbill: ['Scan the farmer’s bill', 'Total amount and category fill in.'],
  sbill: ['Scan your bill', 'Total amount and category fill in.']
};
const scanBox = (kind, slot) => `<div class="scan" data-kind="${kind}" data-slot="${slot || kind}"><button type="button" class="scanbtn" data-act="scanPick"><span class="spark">${ico('scan', 22)}</span><span><b>${t(SCAN[kind][0])}</b><small>${t(SCAN[kind][1])}</small></span></button><input type="file" accept="image/*" capture="environment" class="scanIn" hidden><div class="scanrow"><button type="button" class="linkbtn" data-act="scanSample">${t('Try with a sample')} ›</button><img class="scanthumb" alt="${t('Document')}" ${PH[slot || kind] ? `src="${PH[slot || kind]}"` : 'hidden'} data-act="imgsrc"></div><div class="scanstat" role="status" hidden></div></div>`;
const ocrCheck = () => `<label class="check ocrchk" hidden><input type="checkbox" name="ocrok"><span>${t('I have checked the details read from the document against the original.')}</span></label>`;
const dmyToIso = s => { const m = String(s || '').match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
const dmy = k => k.split('-').reverse().join('/');
@@OCR@@
@@AMOUNT@@
function sampleDoc(kind) {
  const c = document.createElement('canvas'); c.width = 900; c.height = 640; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 640); x.fillStyle = '#111';
  const line = (s, y, size = 26, bold = false, lx = 40) => { x.font = (bold ? '700 ' : '') + size + 'px Arial'; x.fillText(s, lx, y); };
  const sp = sup(SID()) || DB.suppliers[0], mine = DB.farmers.filter(f => f.supId === sp.id && f.active), f = mine[(Date.now() / 1000 | 0) % Math.max(1, mine.length)] || { name: 'Selvi K', village: 'Avinashi' };
  if (kind === 'aadhaar') {
    x.fillStyle = '#FFF3E0'; x.fillRect(0, 0, 900, 90); x.fillStyle = '#E8F5E9'; x.fillRect(0, 560, 900, 80); x.fillStyle = '#111';
    line('GOVERNMENT OF INDIA', 58, 34, true, 250);
    x.fillStyle = '#D5D9DE'; x.fillRect(40, 130, 190, 230); x.fillStyle = '#111';
    line('Kaveri Ramasamy', 170, 32, true, 270); line('DOB: 14/06/1981', 230, 28, false, 270); line('FEMALE', 285, 28, false, 270);
    line('4821 7730 5196', 470, 48, true, 230);
  } else if (kind === 'pass') {
    x.fillStyle = '#DCE8F5'; x.fillRect(0, 0, 900, 110); x.fillStyle = '#1F4E79'; line('INDIAN OVERSEAS BANK', 65, 38, true); x.fillStyle = '#111';
    line('SAVINGS BANK PASSBOOK', 160, 24, true); line('Name: Kaveri R', 220, 30); line('A/c No: 3402 1187 6631', 280, 30); line('IFSC: IOBA0001942', 340, 30); line('Branch: Dharapuram', 400, 28);
  } else if (kind === 'fewb') {
    const kg = 3850, rate = 30, v = (kg * rate).toLocaleString('en-IN') + '.00';
    line('e-Way Bill', 52, 36, true); line('E-Way Bill No: 3418 2296 0571', 100); line('Generated Date: ' + dmy(TODAY) + ' 07:42 AM', 140); line('Document No: FB-412', 180);
    line('From (Consignor): ' + f.name.replace(/\./g, '') + ', ' + f.village, 230); line('GSTIN of Supplier: URP', 268);
    line('To (Consignee): ' + sp.name, 310); line('GSTIN of Recipient: ' + (sp.gstin || 'URP'), 348);
    line('HSN: 0910   Fresh turmeric', 395); line('Quantity: ' + kg.toLocaleString('en-IN') + ' KGS', 440, 28, true);
    line('Taxable Value: ' + v, 485); line('Total Invoice Value: ' + v, 528, 28, true); line('Vehicle No: TN 39 BX 4471', 580, 28, true);
  } else if (kind === 'inv') {
    line('TAX INVOICE', 50, 34, true); line(sp.name, 92, 28, true); line('GSTIN: ' + (sp.gstin || '33ABCPM4821K1Z5'), 128, 22);
    line('Invoice No: SMT/26-27/141     Invoice Date: ' + dmy(TODAY), 175); line('Bill To: Dodla Natural Products Pvt Ltd', 215);
    line('Dried turmeric (finger)   HSN 0910', 262); line('Quantity: 8,200 KGS    Rate: 142.00', 302);
    line('Taxable Value: 11,64,400.00', 352); line('CGST 2.5%: 29,110.00', 392); line('SGST 2.5%: 29,110.00', 432);
    x.fillRect(40, 452, 820, 3); line('Total Invoice Value: 12,22,620.00', 500, 30, true); line('E-Way Bill No: 2219 4407 6183', 550); line('Vehicle No: TN 39 CK 2207', 595);
  } else if (kind === 'fbill') { line('SRI VINAYAGA FERTILISERS', 60, 36, true); line('Avinashi Road, Tiruppur - 641654', 100, 22); line('Bill No: 4471      Date: ' + dmy(TODAY), 150); line('Urea 45 kg x 4 bags            1,080.00', 220); line('DAP 50 kg x 2 bags             2,700.00', 265); line('Neem cake 25 kg                  720.00', 310); x.fillRect(40, 340, 820, 3); line('TOTAL Rs 4,500.00', 400, 34, true); }
  else { line('MURUGAN LORRY SERVICE', 60, 36, true); line('Dharapuram Main Road', 100, 22); line('Receipt No: 8823     Date: ' + dmy(TODAY), 150); line('Lorry hire Palladam to yard, 2 trips    6,400.00', 220); line('Loading charges                          800.00', 265); x.fillRect(40, 300, 820, 3); line('TOTAL Rs 7,200.00', 360, 34, true); }
  return c.toDataURL('image/png');
}
function guessCat(u) {
  const rules = [['fert', /UREA|DAP|POTASH|FERTI|NPK|COMPOST|NEEM CAKE|MANURE/], ['pest', /PESTI|SPRAY|INSECT|FUNGI|HERBI/], ['seed', /SEED|SAPLING|NURSERY|RHIZOME/], ['labour', /LABOU?R|COOLIE|WAGES/], ['trans', /TRANSPORT|LORRY|FREIGHT/], ['irr', /PUMP|PIPE|DRIP|MOTOR|WATER/], ['equip', /RENT|HIRE|HARVESTER|TRACTOR/], ['land', /PLOUGH|TILL/], ['harv', /HARVEST|CUTTING|DIGGING/]];
  const hit = rules.find(([, re]) => re.test(u)); return hit ? hit[0] : null;
}
const guessSCat = u => /\bJCB\b|EXCAVAT|EARTH ?MOVER/.test(u) ? 'jcb' : /LORRY|TRUCK/.test(u) ? 'lorry' : /TRANSPORT|FREIGHT|TEMPO/.test(u) ? 'trans' : /LABOU?R|COOLIE|WAGES|LOADING|HAMALI/.test(u) ? 'labour' : 'misc';
const OCR_LAST = {};
function fillFrom(kind, raw) {
  const text = raw.replace(/[|]/g, ' '), up = text.toUpperCase(), lines = text.split('\n').map(s => s.trim()).filter(Boolean); let n = 0;
  const set = (sel, v) => { const el = $(sel); if (el && v != null && v !== '') { el.value = v; el.classList.add('filled'); el.dispatchEvent(new Event('input', { bubbles: true })); n++; } };
  const money = l => (l.match(/\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+\.\d{2}/g) || []).map(v => parseFloat(v.replace(/,/g, '')));
  const lab = re => { const l = lines.find(s => re.test(s)); if (!l) return null; const v = money(l.replace(re, ' ')); return v.length ? v[v.length - 1] : null; };
  const after = re => { const l = lines.find(s => re.test(s)); return l ? l.replace(re, '').replace(/^[\s:\-]+/, '').trim() : ''; };
  const matOf = u => /DRIED|DRY|FINGER|POLISH|BULB/.test(u) ? 'dried' : /LEAF|LEAVES/.test(u) ? 'leaf' : /TURMERIC|HALDI|MANJAL|PASUPU/.test(u) ? 'fresh' : '';
  const qtyOf = () => { const q = text.match(/([\d,]+(?:\.\d+)?)\s*(KGS?|KILOGRAMS?|QTLS?|QUINTALS?|MTS?|TONNES?)\b/i); if (!q) return null; const v = parseFloat(q[1].replace(/,/g, '')), u = q[2].toUpperCase(); return { v, unit: u.startsWith('Q') ? 'quintal' : u.startsWith('M') || u.startsWith('T') ? 'MT' : 'kg' }; };
  const veh = () => { const v = up.match(/\b([A-Z]{2})\s?-?(\d{1,2})\s?-?([A-Z]{1,3})\s?-?(\d{3,4})\b/); return v ? `${v[1]} ${v[2]} ${v[3]} ${v[4]}` : ''; };
  const ewb = () => { const m = text.match(/(?:E-?\s*Way\s*Bill\s*No\.?|EWB\s*No\.?)\s*[:\-]?\s*([\d ]{12,16})/i); return m ? m[1].replace(/\s/g, '').slice(0, 12) : ''; };
  if (kind === 'aadhaar') {
    const num0 = (text.match(/\b([2-9]\d{3})\s?(\d{4})\s?(\d{4})\b/) || []); if (num0[0]) set('#frAad', num0[1] + ' ' + num0[2] + ' ' + num0[3]);
    const di = lines.findIndex(l => /DOB|D0B|Date of Birth|Year of Birth|YOB/i.test(l));
    const nm = (di > 0 ? lines.slice(0, di).reverse() : lines).find(l => /^[A-Za-z][A-Za-z .]{2,40}$/.test(l) && !/GOVERNMENT|INDIA|AADHAAR|UNIQUE|AUTHORITY/i.test(l));
    if (nm) { set('#frName', nm.replace(/\s+/g, ' ').trim()); OCR_LAST.aadName = nm.trim(); }
    const dob = dmyToIso((lines[di] || '')); if (dob) set('#frDob', dob);
    const g = (up.match(/\b(FEMALE|MALE)\b/) || [])[1]; if (g) set('#frGender', g === 'FEMALE' ? 'Female' : 'Male');
    nameWarn();
  } else if (kind === 'pass') {
    const ifsc = (up.match(/\b([A-Z]{4})[0O]([A-Z0-9]{6})\b/) || [])[0]; if (ifsc) set('#bkI', ifsc.slice(0, 4) + '0' + ifsc.slice(5));
    const ac = (text.match(/A\s*[\/lI1|]?\s*C\.?\s*(?:No\.?)?\s*[:\-]?\s*([\d ]{9,24})/i) || [])[1]; if (ac) set('#bkA', ac.replace(/\s/g, ''));
    const nm = (text.match(/Name\s*[:\-]?\s*([A-Za-z .]{3,40})/i) || [])[1]; if (nm) { set('#bkH', nm.trim()); OCR_LAST.passName = nm.trim(); }
    const bank = lines.find(s => /BANK/i.test(s) && !/PASSBOOK|SAVINGS/i.test(s)); if (bank) set('#bkN', bank.replace(/[^A-Za-z .&]/g, '').trim());
    nameWarn();
  } else if (kind === 'fewb') {
    set('#suEwb', ewb()); const d = dmyToIso(lines.find(l => /date/i.test(l)) || ''); if (d) { set('#suEwbDate', d); set('#suDate', d); }
    const from = after(/^\s*(From|Consignor|Supplier\s*Name)\b[^:]*:/i), to = after(/^\s*(To|Consignee|Ship\s*To|Bill\s*To)\b[^:]*:/i); if (from) set('#suFrom', from.slice(0, 60)); if (to) set('#suTo', to.slice(0, 60));
    // the farmer's GSTIN sits on the supplier / consignor line; the master supplier's own GSTIN is never the farmer's
    const GRE = /\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]\b/, own = (sup(SID()) || {}).gstin, gl = lines.find(l => /GSTIN\s*of\s*(Supplier|Consignor)|Supplier\s*GSTIN/i.test(l));
    const gst = gl ? (gl.toUpperCase().match(GRE) || [])[0] : (up.match(new RegExp(GRE.source, 'g')) || []).find(x => x !== own); if (gst && gst !== own) set('#suGstin', gst);
    const m = matOf(up); if (m) set('#suMat', m);
    const q = qtyOf(); if (q) { set('#suQty', q.v); set('#suUnit', q.unit); }
    const tv = lab(/Taxable\s*(Value|Amount|Amt)/i), iv = lab(/(Total\s*)?Invoice\s*Value|Total\s*Value|Grand\s*Total/i);
    if (tv) set('#suTaxable', tv); if (iv || tv) set('#suValue', iv || tv);
    set('#suVeh', veh()); const dl = lines.find(l => /^(Document|Doc\.?|Bill|Invoice)\s*No/i.test(l) && !/way/i.test(l)), dn = dl ? (dl.match(/No\.?\s*[:\-]?\s*([A-Z0-9\/\-]{2,20})/i) || [])[1] : ''; if (dn) set('#suDoc', dn);
    // which of my farmers is the consignor?
    const tok = s => s.toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(w => w.length > 2);
    const src = tok(from || text), mine = DB.farmers.filter(f => f.supId === SID() && f.active);
    const scored = mine.map(f => ({ f, s: tok(f.name).filter(w => src.includes(w)).length + (src.includes(f.village.toUpperCase()) ? .5 : 0) })).filter(x => x.s >= 1).sort((a, b) => b.s - a.s);
    const box = $('#suMatch');
    if (scored.length && (scored.length === 1 || scored[0].s > scored[1].s)) { const o = document.querySelector(`#app [data-act="fpPick"][data-id="${scored[0].f.id}"]`); if (o) { o.click(); n++; } if (box) { box.hidden = false; box.className = 'scanstat ok'; box.textContent = t('Farmer suggested from the consignor name: {f} ({c}). Change it if this is wrong.', { f: scored[0].f.name, c: scored[0].f.code }); } }
    else if (box) { box.hidden = false; box.className = 'scanstat bad'; box.textContent = t('Could not identify the farmer from the document. Please choose the farmer below.'); }
    supPreview();
  } else if (kind === 'inv') {
    const no = (text.match(/Invoice\s*No\.?\s*[:\-]?\s*([A-Z0-9\/\-]{3,24})/i) || [])[1]; if (no) set('#ivNo', no);
    const d = dmyToIso((lines.find(l => /Invoice\s*Date|Date/i.test(l)) || '').replace(/^.*Date/i, '')); if (d) set('#ivDate', d);
    const m = matOf(up); if (m) set('#ivMat', m);
    const q = qtyOf(); if (q) { set('#ivQty', q.v); set('#ivUnit', q.unit); }
    const tv = lab(/Taxable\s*(Value|Amount|Amt)/i);
    const g = lines.filter(l => /\b(CGST|SGST|IGST|UTGST)\b/i.test(l)).map(l => { const v = money(l.replace(/\d+(\.\d+)?\s*%/, ' ')); return v.length ? v[v.length - 1] : 0; });
    const tot = lab(/Total\s*Invoice\s*Value|Invoice\s*Value|Grand\s*Total|Total\s*Amount/i) || findAmount(text); const gst = g.length ? sum(g, x => x) : 0; set('#ivValue', tot || (tv ? tv + gst : ''));
  } else if (kind === 'fbill') {
    set('#feAmt', findAmount(text)); const c = guessCat(up); if (c) set('#feCat', c); const shop = lines.find(s => /[A-Za-z]{4,}/.test(s)); if (shop) set('#feRem', shop.slice(0, 60));
  } else if (kind === 'sbill') {
    set('#seAmt', findAmount(text)); set('#seCat', guessSCat(up)); const shop = lines.find(s => /[A-Za-z]{4,}/.test(s)); if (shop) set('#seRem', shop.slice(0, 60));
  }
  return n;
}
async function runScan(box, src) {
  const st = box.querySelector('.scanstat'), btn = box.querySelector('.scanbtn');
  st.hidden = false; st.className = 'scanstat'; st.textContent = t('Reading the document…'); btn.disabled = true;
  setPhoto(box.dataset.slot, src);
  try {
    const text = await ocrText(src, p => { st.textContent = t('Reading the document…') + ' ' + p + '%'; });
    const n = fillFrom(box.dataset.kind, text);
    st.className = 'scanstat ' + (n ? 'ok' : 'bad'); st.textContent = n ? t('Filled from the document. Check every field before saving.') : t('Could not read the document clearly. Please type the details.');
    if (n) document.querySelectorAll('#app .ocrchk, #dwPanel .ocrchk').forEach(c => c.hidden = false);
  } catch (e) { st.className = 'scanstat bad'; st.textContent = t('Could not read the document clearly. Please type the details.'); }
  btn.disabled = false;
}
document.addEventListener('change', ev => { if (!ev.target.classList || !ev.target.classList.contains('scanIn')) return; const file = ev.target.files && ev.target.files[0]; if (!file) return; const box = ev.target.closest('.scan'); shrinkImage(file, src => runScan(box, src)); ev.target.value = ''; });
// Aadhaar name vs passbook name: warn, never block
function nameWarn() {
  const a = ($('#frName') || {}).value || OCR_LAST.aadName, b = ($('#bkH') || {}).value || OCR_LAST.passName, box = $('#nameWarn');
  if (!box) return;
  const r0 = a && b ? nameCheck(a, b) : 'na';
  box.hidden = r0 !== 'mismatch';
  if (r0 === 'mismatch') box.querySelector('.nwtxt').textContent = t('The name on the Aadhaar (“{a}”) does not match the account holder on the passbook (“{b}”). Check that both documents belong to the same farmer. You can still register after confirming.', { a, b });
}

/* ---------------- sign-in ---------------- */
let LG = { tab: 'sup', step: 'mobile' };
function renderLogin() {
  $('#portalSw').hidden = true; $('#tabsbar').hidden = true; $('#topExtra').innerHTML = LG.tab === 'staff' ? '' : langButtons();
  document.documentElement.lang = LG.tab === 'staff' ? 'en' : S.lang;
  $('#app').innerHTML = `<div class="fapp" lang="${S.lang}"><div class="fscreen">${loginBody()}</div></div>`;
}
function loginBody() {
  const head = `<div class="lhero"><div class="heroart">${sprig(false)}<img src="${$('.logo').src}" alt="Dodla Natural Products" class="lhlogo">${sprig(false, 'flip')}</div><h1>Dodla Green</h1><p class="muted" style="margin:0">${t('Turmeric procurement through master suppliers')}</p></div>`;
  const tabs = `<div class="portal" role="group" aria-label="Sign in as"><button data-act="ltab" data-t="sup" aria-pressed="${LG.tab === 'sup'}">${t('Master supplier')}</button><button data-act="ltab" data-t="staff" aria-pressed="${LG.tab === 'staff'}">${t('Dodla staff')}</button></div>`;
  if (LG.tab === 'staff') {
    return head + tabs + expiredNote() + `<form id="lStaff" class="fcard" novalidate>
      <div class="f"><label for="ls">User ID</label><input class="inp" id="ls" name="login" autocomplete="username" autocapitalize="none" value="${esc(LG.staffId || '')}"></div>
      <div class="f"><label for="lp">Password</label><input class="inp" id="lp" name="pw" type="password" autocomplete="current-password"></div>
      <button class="btn pri block" type="submit">Sign in</button>
      <div class="small muted">${stayText()} Dodla staff accounts are created by your Admin.</div></form>
    <div class="sample" style="flex-direction:column;align-items:flex-start"><span>Demo staff · password dodla@123</span>${DB.users.filter(u => u.active !== false).map(u => `<button class="fchip" data-act="lfillStaff" data-l="${esc(u.login)}">${esc(u.login)} · ${ROLES[u.role]}</button>`).join('')}</div>`;
  }
  if (LG.step === 'register') return supRegForm();
  const demo = ['Active', 'Pending', 'Suspended'].flatMap(s => DB.suppliers.filter(x => x.status === s).slice(0, s === 'Active' ? 3 : 1));
  return head + tabs + expiredNote() + `<form id="lSup" class="fcard" novalidate>
    <div class="f"><label for="lu">${t('User ID or mobile number')}</label><input class="inp" id="lu" name="login" autocomplete="username" autocapitalize="none" value="${esc(LG.prefill || '')}"></div>
    <div class="f"><label for="lpw">${t('Password')}</label><input class="inp" id="lpw" name="pw" type="password" autocomplete="current-password"></div>
    <button class="btn pri block" type="submit">${t('Sign in')}</button>
    <div class="small muted">${stayText()} ${t('Forgot your password? Contact Dodla.')}</div></form>
  <button class="btn block" data-act="lreg">${t('New master supplier? Register here')}</button>
  <div class="small muted" style="text-align:center">${t('Farmers are registered by their master supplier. They do not need to sign in.')}</div>
  ${demo.length ? `<div class="sample" style="flex-direction:column;align-items:flex-start"><span>${t('Demo master suppliers')} · ${t('Password')} supplier@123</span>${demo.map(s => `<button class="fchip" data-act="lfill" data-m="${esc(s.login)}">${esc(s.login)} · ${esc(s.name)} · ${t(s.status === 'Pending' ? 'Waiting for approval' : s.status)}</button>`).join('')}</div>` : ''}`;
}
const bankFields = (b = {}) => `<div class="f"><label for="bkN">${t('Bank name')}</label><input class="inp" id="bkN" name="bank" value="${esc(b.name || '')}"></div>
  <div class="row2"><div class="f"><label for="bkA">${t('Account number')}</label><input class="inp n" id="bkA" name="acct" inputmode="numeric" autocomplete="off" placeholder="${esc(b.acct || '')}"></div><div class="f"><label for="bkI">IFSC</label><input class="inp mono" id="bkI" name="ifsc" autocapitalize="characters" value="${esc(b.ifsc || '')}"></div></div>
  <div class="f"><label for="bkH">${t('Account holder name')}</label><input class="inp" id="bkH" name="holder" value="${esc(b.holder || '')}"></div>`;
const supFields = () => `<div class="f"><label for="rsN">${t('Supplier name (as on GST / PAN)')}</label><input class="inp" id="rsN" name="name" autocomplete="organization"></div>
    <div class="f"><label for="rsT">${t('Business / trade name')}</label><input class="inp" id="rsT" name="trade"></div>
    <div class="row2"><div class="f"><label for="rsC">${t('Contact person')}</label><input class="inp" id="rsC" name="contact" autocomplete="name"></div><div class="f"><label for="rsM">${t('Mobile number')}</label><input class="inp n" id="rsM" name="mobile" inputmode="tel" autocomplete="tel" value="${esc(LG.prefill || '')}"></div></div>
    <div class="f"><label for="rsA">${t('Address')}</label><textarea class="inp" id="rsA" name="address" autocomplete="street-address"></textarea></div>
    <div class="row2"><div class="f"><label for="rsD">${t('District')}</label><input class="inp" id="rsD" name="district"></div><div class="f"><label for="rsS">${t('State')}</label><select class="inp" id="rsS" name="state">${STATES.map(s => `<option value="${s}">${t(s)}</option>`).join('')}</select></div></div>
    <div class="row2"><div class="f"><label for="rsG">GSTIN <span class="opt">${t('if registered')}</span></label><input class="inp mono" id="rsG" name="gstin" autocapitalize="characters" maxlength="15"></div><div class="f"><label for="rsP">PAN <span class="opt">${t('if available')}</span></label><input class="inp mono" id="rsP" name="pan" autocapitalize="characters" maxlength="10"></div></div>
    <div class="fcard" style="background:var(--sunk);border:0"><h3>${t('Sign-in details')}</h3><div class="row2"><div class="f"><label for="rsU">${t('User ID')}</label><input class="inp" id="rsU" name="login" autocapitalize="none" autocomplete="username"></div><div class="f"><label for="rsPw">${t('Password')} <span class="opt">${t('at least 6 characters')}</span></label><input class="inp" id="rsPw" name="pw" type="password" autocomplete="new-password"></div></div></div>
    <div class="fcard" style="background:var(--sunk);border:0"><h3>${t('Bank account')}</h3>${scanBox('pass', 'spass')}${bankFields()}</div>
    <div class="fcard" style="background:var(--sunk);border:0"><h3>${t('KYC documents')}</h3>${photoBox(t('GST certificate'), t('Photo or scan'), 'kyc1')}${photoBox(t('PAN card'), t('Photo or scan'), 'kyc2')}${photoBox(t('Cancelled cheque or ID proof'), t('Photo or scan'), 'kyc3')}</div>`;
function supRegForm() {
  return `<button class="back" data-act="lback">${ico('back', 18, 2.4)}${t('Back')}</button><h1 style="font-family:var(--f-display);font-size:24px">${t('Register as a master supplier')}</h1>
  <p class="muted" style="margin:0">${t('Dodla checks your details and documents. You can start recording farmers and supplies once you are approved.')}</p>
  <form id="lReg" novalidate>${supFields()}<button class="btn pri block" type="submit">${t('Submit for approval')}</button></form>`;
}

const stayText = () => DEVICE() === 'mobile' ? t('You stay signed in on this phone until you sign out.') : t('On a computer, you sign in once a day.');
const expiredNote = () => S.expired ? `<div class="note">${t('Your sign-in has ended for today. Please sign in again.')}</div>` : '';
/* ---------------- shell ---------------- */
function renderShell() {
  const s = session(), isS = s.type === 'sup';
  $('#portalSw').hidden = true;
  const out = `<button class="btn" data-act="signout" style="padding:7px 12px;font-size:13px">${t('Sign out')}</button>`;
  $('#topExtra').innerHTML = isS ? langButtons() + out
    : (() => { const n = sum(attnItems(), a => a[0]); return `<button class="bell hbtn" data-act="attn" aria-label="Needs attention: ${n}" title="Needs attention">${ico('bell', 20)}${n ? `<em>${n}</em>` : ''}</button>${can('master') ? `<button class="bell hbtn" data-act="settings" aria-label="Settings" title="Settings"${['users', 'masters'].includes(S.mv) ? ' aria-current="page"' : ''}>${ico('gear', 20)}</button>` : ''}`; })()
      + `<div class="who"><span class="av">${initials(s.u.name)}</span><span><b style="color:var(--ink)">${esc(s.u.name)}</b> · ${ROLES[s.u.role]}</span></div>` + out;
  const tb = $('#tabsbar');
  if (isS) { tb.hidden = true; return; }
  document.body.classList.toggle('dmob', MOB());
  document.body.classList.toggle('dforce', MOB() && !matchMedia('(max-width: 820px)').matches); // phone layout kept on a wide window
  if (MOB()) { tb.hidden = true; $('#topExtra').innerHTML = (can('master') ? `<button class="bell hbtn" data-act="settings" aria-label="Settings" title="Settings">${ico('gear', 20)}</button>` : '') + out; return; }
  tb.hidden = false;
  // three sections only: every other report opens from Reports (or from a number on the Overview)
  const tabs = [['overview', 'Overview'], ['funds', 'Funds position'], ['reports', 'Reports']];
  const on = k => k === 'reports' ? REPORT_VIEWS.includes(S.mv) : S.mv === k;
  $('#tabs').innerHTML = tabs.map(([k, l]) => `<button data-act="tab" data-v="${k}" ${on(k) ? 'aria-current="page"' : ''}>${l}</button>`).join('');
}
// label every cell with its column heading so tables can collapse into cards on phones
function cardTables(root = document) {
  root.querySelectorAll('table:not(.keep)').forEach(tb => {
    const hs = [...tb.querySelectorAll('thead th')].map(th => th.textContent.trim());
    tb.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { td.dataset.l = hs[i] || ''; }));
    tb.classList.add('cards');
  });
}
function render() {
  tipEl.hidden = true;
  const s = session();
  document.documentElement.lang = s && s.type === 'sup' ? S.lang : 'en';
  if (!s) { renderLogin(); return; }
  if (s.type === 'dodla' && ['users', 'masters'].includes(S.mv) && !can('master')) S.mv = 'overview';
  const VIEWS = { overview: mOverview, funds: mFunds, reports: mReports, suppliers: mSuppliers, farmers: mFarmers, review: mReview, invoices: mInvoices, procurement: mProcurement, purchases: mPurchases, ledgers: mLedgers, users: mUsers, masters: mMasters, approvals: mApprovals, supM: mSupPage, supKyc: mSupKyc, supLst: mSupList, supMon: mSupMonth };
  if (s.type === 'dodla' && !VIEWS[S.mv]) S.mv = 'overview';
  renderShell();
  const app = $('#app');
  if (s.type === 'sup') app.innerHTML = supApp(s.s);
  else if (MOB()) { const V = { overview: mHomeM, reports: mReportsM, ...MREP }; app.innerHTML = `<main class="ws mws">${(V[S.mv] || VIEWS[S.mv])()}</main>${mNav()}`; }
  else app.innerHTML = `<main class="ws">${VIEWS[S.mv]()}</main>`;
  cardTables(app);
  if ($('#payPrev')) payPreview(); // Pay farmer opens with the amount due filled in: show the split straight away
  for (const [id, key] of [['fq', 'fq'], ['sfq', 'sfq']]) { const q = $('#' + id); if (q) q.addEventListener('input', () => { S[key] = q.value; const p = q.selectionStart; render(); const n2 = $('#' + id); n2.focus(); n2.setSelectionRange(p, p); }); }
}
const sampleNote = () => DB.sample ? `<div class="sample"><span>Example data</span>4 master suppliers in Tamil Nadu, Telangana and Andhra Pradesh with 26 turmeric farmers, so you can try every flow. An Admin can reset it under Masters.</div>` : '';
