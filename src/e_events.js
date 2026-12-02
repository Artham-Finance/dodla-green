
/* ---------------- exports ---------------- */
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
function exportRows(name, head, rows, kind) {
  const aoa = [head, ...rows];
  if (kind === 'csv') {
    const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    download(name + '.csv', new Blob(['﻿' + aoa.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  } else if (window.XLSX) {
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = head.map(h => ({ wch: Math.max(12, String(h).length + 2) }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 30)); XLSX.writeFile(wb, name + '.xlsx');
  } else {
    const html = '<table border="1">' + aoa.map((r, i) => '<tr>' + r.map(c => (i ? '<td>' : '<th>') + esc(c) + (i ? '</td>' : '</th>')).join('') + '</tr>').join('') + '</table>';
    download(name + '.xls', new Blob(['﻿<html><meta charset="utf-8"><body>' + html + '</body></html>'], { type: 'application/vnd.ms-excel' }));
  }
  toast((kind === 'csv' ? 'CSV' : 'Excel') + ' downloaded · ' + plural(rows.length, 'row', 'rows'));
}
function exportWhat(w, id, kind) {
  const s = sup(id), tag = s ? s.code : 'all';
  if (w === 'l1') exportRows('Dodla-ledger-' + tag + '-' + TODAY, ['Date', 'Particulars', 'Reference', 'Paid out by Dodla', 'Owed by Dodla (supply accepted / credit)', 'Position (+ Dodla owes, − with supplier)'], l1Rows(id).map(r => [r.date, l1WhatD(r), r.ref, r.dr || '', r.cr || '', Math.round(r.bal)]), kind);
  else if (w === 'l3') exportRows('Fund-use-' + tag + '-' + TODAY, ['Date', 'Particulars', 'Reference', 'Added to balance', 'Used', 'Balance with supplier'], l3Rows(id).map(r => [r.date, l3WhatD(r), l3RefD(r), r.inn || '', r.out || '', Math.round(r.bal)]), kind);
  else if (w === 'funds') exportRows('Fund-movements-' + TODAY, ['Date', 'Master supplier', 'Code', 'Type', 'Paid out', 'UTR', 'Paid from', 'Purpose', 'By'], DB.funds.filter(f => !S.fundSup || f.supId === S.fundSup).map(f => [f.date, sup(f.supId).name, sup(f.supId).code, f.kind === 'advance' ? 'Funds sent (advance)' : 'Settlement paid', f.amount, f.utr, f.acct, f.purpose, f.by]), kind);
  else if (w === 'purchases') exportRows('Farmer-purchases-' + TODAY, ['Date', 'Farmer', 'Farmer code', 'Village', 'Master supplier', 'Material', 'Quantity (MT)', 'Value', 'E-way bill'], DB.fsup.filter(x => (!S.supF || x.supId === S.supF) && (!S.pmF || monthOf(x.date) === S.pmF)).sort((a, b) => a.date < b.date ? 1 : -1).map(x => { const f = farmer(x.farmerId); return [x.date, f.name, f.code, f.village, sup(x.supId).name, matsEn(x), Math.round(x.kg) / 1000, x.value, x.ewb || '']; }), kind);
  else exportRows('Supplier-settlement-' + TODAY, ['Master supplier', 'Code', 'Status', 'Farmers', 'Funds sent', 'Settlement paid', 'Supply accepted', 'Adjustments', 'Net (+ Dodla owes, − with supplier)', 'Position', 'Given to farmers', 'Funds available'], liveSup().map(x => { const st = settle(x.id), u = util(x.id); return [x.name, x.code, x.status, farmRoll(x.id).active, st.funds, st.paid, st.accepted, st.adjCr - st.adjDr, Math.round(st.net), posText(st.net), u.toFarmers, u.avail]; }), kind);
}

/* ---------------- actions ---------------- */
let toastT;
function toast(m) { const el = $('#toast'); el.textContent = m; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 3600); }
function save(msg) { const ok = persist(); render(); if (msg) toast(ok ? msg : msg + ' (not kept after reload: storage full)'); }
const num = v => parseFloat(String(v || '').replace(/[^\d.]/g, '')) || 0;
const formErr = (form, m) => { let e = form.querySelector('.err'); if (!e) { e = document.createElement('div'); e.className = 'err'; e.setAttribute('role', 'alert'); form.querySelector('[type=submit]').before(e); } e.textContent = m; e.scrollIntoView({ block: 'nearest' }); };
const ocrPending = form => { const c = form.querySelector('.ocrchk'); return c && !c.hidden && !c.querySelector('input').checked; };
const segKey = { supply: 'supply', account: 'acct' };
// the + button: open or close the sheet of add actions
function fabToggle(open) { const w = $('#fab'); if (!w) return; const on = open == null ? !w.classList.contains('open') : open; w.classList.toggle('open', on); const b = w.querySelector('.fabbtn'); b.setAttribute('aria-expanded', on); b.setAttribute('aria-label', on ? t('Close') : t('Add')); if (on) w.querySelector('.additem').focus({ preventScroll: true }); }
function sGo(v, sp = null, edit = null, seg = null) {
  const s = sup(SID());
  if (SFORMS.includes(v) && (!s || s.status !== 'Active')) { toast(t('Your account is suspended. You can view records but not add new ones.')); return; }
  if (seg && segKey[v]) S.seg[segKey[v]] = seg;
  if (!$('#dw').hidden) closeDw();
  S.sv = v; S.sp = sp; S.edit = edit; PH = {}; OCR_LAST.aadName = OCR_LAST.passName = ''; render(); window.scrollTo(0, 0);
}
const redrawDw = () => { if (!DWS || $('#dw').hidden) return; const [k, id, t2] = DWS; ({ sup: () => dwSup(id, t2), farmer: () => dwFarmer(id), fexp: () => dwExpGeneric('f', id), sexp: () => dwExpGeneric('s', id), inv: () => dwInv(id), fsup: () => dwFsup(id), month: () => dwMonth(id, t2, DWS[3]), fundm: () => dwFundMonth(id, t2, DWS[3]) })[k](); };

document.addEventListener('click', ev => {
  if (!ev.target.closest('.fpick')) fpClose();
  document.querySelectorAll('details.dlmenu[open]').forEach(d => { if (!d.contains(ev.target) || ev.target.closest('[data-act=dl]')) d.open = false; });
  const a = ev.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act, id = a.dataset.id;
  const NEED = { mform: { fund: 'pay', adj: 'decide', supNew: 'decide' }[a.dataset.form], catToggle: 'master', renAsk: 'master', userToggle: 'master', userPwAsk: 'master', reseed: 'master', wipeask: 'master', wipe: 'master' };
  if (NEED[act] && !can(NEED[act])) { ev.preventDefault(); toast('Your role can view this but not change it.'); return; }
  switch (act) {
    // sign-in
    case 'signout': S.sess = null; LG = { tab: 'sup', step: 'mobile' }; closeDw(); savePref(); render(); window.scrollTo(0, 0); break;
    case 'lang': S.lang = APP_LANGS.includes(a.dataset.l) ? a.dataset.l : 'en'; savePref(); render(); break;
    case 'ltab': LG.tab = a.dataset.t; LG.step = 'mobile'; render(); break;
    case 'lreg': LG.step = 'register'; PH = {}; render(); window.scrollTo(0, 0); break;
    case 'lback': LG.step = 'mobile'; render(); break;
    case 'lfill': LG.step = 'mobile'; LG.prefill = a.dataset.m; render(); setTimeout(() => $('#lpw')?.focus(), 30); break;
    case 'lfillStaff': LG.staffId = a.dataset.l; render(); setTimeout(() => $('#lp')?.focus(), 30); break;
    // shared
    case 'closedw': if (ev.target === a || a.classList.contains('x')) closeDw(); break;
    case 'closelb': $('#lb').hidden = true; break;
    case 'imgsrc': if (a.src) showImg(a.src); break;
    case 'seg': S.seg[a.dataset.k] = a.dataset.v; if (a.dataset.k === 'review') S.expF = 'open'; render(); break;
    case 'filt': S[a.dataset.k] = a.dataset.v; render(); break;
    case 'scanPick': a.closest('.scan').querySelector('.scanIn').click(); break;
    case 'scanSample': { const box = a.closest('.scan'); runScan(box, sampleDoc(box.dataset.kind)); break; }
    case 'fpOpen': { const pop = a.parentElement.querySelector('.fpick-pop'), open = pop.hidden; fpClose(); if (open) { pop.hidden = false; a.setAttribute('aria-expanded', 'true'); const q = pop.querySelector('#fpQ'); q.value = ''; pop.querySelectorAll('[data-s]').forEach(o => o.hidden = false); pop.querySelector('.empty').hidden = true; setTimeout(() => q.focus(), 20); } break; }
    case 'fpPick': { const wrap = a.closest('.fpick'), hid = wrap.querySelector('input[type=hidden]'), f = farmer(id); hid.value = id; wrap.querySelector('.fpick-btn span').textContent = f.name + ' · ' + f.village; wrap.querySelectorAll('[role=option]').forEach(o => o.setAttribute('aria-selected', o === a)); fpClose(); wrap.querySelector('.fpick-btn').focus(); hid.dispatchEvent(new Event('change', { bubbles: true })); break; }
    case 'kyc': { const s = sup(id); if (SID() && SID() !== id) break; const d = s.kyc[+a.dataset.i]; showImg(imgSrc(d.photo, d.type.toUpperCase(), s.name, s.code)); break; }
    case 'fdoc': { const f = farmer(id); if (!(SID() === f.supId || can('docs'))) { toast(t('Only management can open Aadhaar and passbook copies.')); break; } const k = a.dataset.k; showImg(imgSrc(f.docs[k], k === 'aadhaar' ? 'AADHAAR (MASKED)' : 'BANK PASSBOOK', f.name, k === 'aadhaar' ? mask(f.aadLast4) : f.bank.acct)); break; }
    case 'expimg': { const isF = a.dataset.k === 'fexpNew', e = (isF ? DB.fexp : DB.sexp).find(x => x.id === id); if (e.supId !== SID()) break; showImg(imgSrc(e.photo, 'BILL / RECEIPT', (isF ? cat(e.cat) : scat(e.cat)).en, inr(e.amount))); break; }
    case 'supdoc': { const x = DB.fsup.find(y => y.id === id); if (x.supId !== SID()) break; showImg(imgSrc(x.doc, 'E-WAY BILL', x.ewb ? 'No. ' + x.ewb : 'Supply bill', qty(x.kg))); break; }
    // master supplier
    case 'fab': fabToggle(); break;
    case 'supbuy': supBuyDw(id); break;
    case 'dtT': { const d = $('#shdt'); if (!d) break; d.hidden = !d.hidden; a.setAttribute('aria-expanded', !d.hidden); a.classList.toggle('on', !d.hidden); break; }
    case 'supinvdoc': { const i = DB.invoices.find(y => y.id === id); if (!i || i.supId !== SID()) break; showImg(imgSrc(i.doc, 'TAX INVOICE', i.invNo, inr(i.total))); break; }
    case 'ftxn': fTxnDw(a.dataset.k, id); break;
    case 'ownrow': ownRowDw(a.dataset.k, id); break;
    case 'flist': S.flk = a.dataset.k; sGo('flist', id); break;
    case 'msrep': dwSrep(id); break;
    case 'l3row': l3RowDw(+a.dataset.i); break;
    case 'kycT': { const k = $('#fkyc'); if (!k) break; k.hidden = !k.hidden; a.setAttribute('aria-expanded', !k.hidden); a.textContent = k.hidden ? 'KYC' : t('Hide KYC'); if (!k.hidden) k.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); break; }
    case 'supinv': supInvDw(id); break;
    case 'mlAdd': { const box = $('#' + a.dataset.p + 'Lines'); box.querySelector('.mladd').insertAdjacentHTML('beforebegin', mline(a.dataset.p)); const nl = box.querySelectorAll('.mline'); nl[nl.length - 1].querySelector('[name=m_qty]').focus(); mlRecalc(a.closest('form')); break; }
    case 'mlDel': { const fm = a.closest('form'), ls = fm.querySelectorAll('.mline'), ln = a.closest('.mline'); if (ls.length > 1) ln.remove(); else ln.querySelectorAll('input').forEach(x => { x.value = ''; delete x.dataset.manual; }); mlRecalc(fm); break; }
    case 'mmStep': { const cur = monthOf(TODAY), m = addMonths(S.mmM && S.mmM <= cur ? S.mmM : cur, +a.dataset.d); S.mmM = m > cur ? cur : m; render(); break; }
    case 'ownx': S.sv = 'account'; S.seg.acct = 'ownx'; S.ownCat = a.dataset.k || ''; render(); window.scrollTo(0, 0); break;
    case 'sgo': sGo(a.dataset.v, id || null, a.dataset.edit || null, a.dataset.seg || null); break;
    case 'fActive': { const f = farmer(id); if (f.supId !== SID()) break; f.active = !f.active; save(t(f.active ? '{f} reactivated' : '{f} marked inactive. Past records are unchanged.', { f: f.name })); break; }
    // Dodla
    case 'attn': attnDw(); break;
    case 'settings': if (can('master')) settingsDw(); break;
    case 'tab': if (a.dataset.ms) S.msF = a.dataset.ms; if (a.dataset.seg) { S.seg.review = a.dataset.seg; S.expF = 'open'; } if (a.dataset.v === 'invoices') S.invF = a.dataset.inv || 'open'; if (a.dataset.v === 'funds') S.fpF = a.dataset.fp || 'all'; S.mv = a.dataset.v; S.fq = ''; closeDw(); savePref(); render(); window.scrollTo(0, 0); break;
    case 'msup': if (MOB()) supOpen(id); else dwSup(id, a.dataset.t || 'summary'); break;
    case 'supBack': S.mv = S.supBack || 'reports'; render(); window.scrollTo(0, 0); break;
    case 'supKyc': S.mv = 'supKyc'; render(); window.scrollTo(0, 0); break;
    case 'supKycBack': { const s = sup(S.supPg); S.mv = s && s.status !== 'Pending' && s.status !== 'Rejected' ? 'supM' : (S.supBack || 'reports'); render(); window.scrollTo(0, 0); break; }
    case 'supl3': supL3Dw(+a.dataset.i); break;
    case 'supLst': S.supLk = a.dataset.k; S.mv = 'supLst'; render(); window.scrollTo(0, 0); break;
    case 'supToPage': S.mv = 'supM'; render(); window.scrollTo(0, 0); break;
    case 'supMon': S.supMon = a.dataset.m; S.mv = 'supMon'; render(); window.scrollTo(0, 0); break;
    case 'fundrow': dwFundRow(id); break;
    case 'supPend': S.supV = 'inv'; render(); break;
    case 'mfarmer': dwFarmer(id); break;
    case 'mfexp': dwExpGeneric('f', id); break;
    case 'msexp': dwExpGeneric('s', id); break;
    case 'minv': dwInv(id); break;
    case 'invEdit': if (can('decide')) dwInvEdit(id); break;
    case 'mfsup': dwFsup(id); break;
    case 'fundm': dwFundMonth(a.dataset.m, id || null, a.dataset.k || 'disb'); break;
    case 'mmonth': dwMonth(a.dataset.m, id || null, a.dataset.k || 'proc'); break;
    case 'mform': PH = {}; MFORMS[a.dataset.form]({ sid: a.dataset.sid, kind: a.dataset.kind }); break;
    case 'dl': exportWhat(a.dataset.w, id, a.dataset.f); break;
    case 'catToggle': { const c = DB[a.dataset.k].find(x => x.id === id); c.active = a.checked; save((c.active ? 'Showing ' : 'Hidden from new entries: ') + c.en); break; }
    case 'renAsk': S.renFor = a.dataset.k + ':' + id; render(); setTimeout(() => { const i = $('#mRen input'); if (i) { i.focus(); i.select(); } }, 30); break;
    case 'renCancel': S.renFor = null; render(); break;
    case 'userPwAsk': S.pwFor = id; render(); setTimeout(() => $('#mPw input')?.focus(), 30); break;
    case 'userToggle': { const u = DB.users.find(x => x.id === id); if (u.id === session().u.id) { toast('You cannot deactivate your own account.'); break; } u.active = u.active === false; save(u.name + (u.active ? ' reactivated' : ' deactivated')); break; }
    case 'reseed': DB = seed(); save('Example data reloaded'); break;
    case 'wipeask': $('#resetBox').innerHTML = `<b class="small">Remove all master suppliers, farmers and records from this browser?</b><button class="btn bad" data-act="wipe">Yes, remove all</button><button class="btn" data-act="tab" data-v="masters">Keep them</button>`; break;
    case 'wipe': { const keep = { users: DB.users, cats: DB.cats, scats: DB.scats, materials: DB.materials, bankAccts: DB.bankAccts }; DB = { ...keep, suppliers: [], farmers: [], funds: [], adjs: [], fadv: [], fexp: [], fsup: [], fpay: [], frep: [], srep: [], sexp: [], invoices: [], plans: [], seq: { inv: 100, fm: 2000, ms: 100 }, sample: false }; S.mv = 'suppliers'; save('All records removed.'); break; }
  }
});
document.addEventListener('change', ev => {
  const a = ev.target;
  if (a.id === 'supF') { S.supF = a.value; render(); }
  else if (a.id === 'fundSup') { S.fundSup = a.value; render(); }
  else if (a.id === 'frState') { const c = $('#frCity'); if (c) c.innerHTML = cityOpts(a.value, ''); }
  else if (a.id === 'pmF') { S.pmF = a.value; render(); }
  else if (a.id === 'mmK') { S.mmK = a.value; render(); }
  else if (a.dataset && a.dataset.filt) { const ks = a.dataset.filt.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], S)[last] = a.value; render(); }
  else if (a.id === 'dwSup' && $('#fundInfo')) { $('#fundInfo').innerHTML = fundInfo(a.value); const f = $('#mFund'); if (f && f.dataset.kind === 'settlement') { const n2 = settle(a.value).net; $('#mfAmt').value = n2 > 0 ? Math.round(n2) : ''; } }
  else if (a.id === 'dwFarmer') { supPreview(); const ri = $('#repInfo'); if (ri && a.value) { const o = fled(a.value).outstanding; ri.hidden = false; ri.textContent = t('Advance outstanding: {a}', { a: inr(o) }); const am = $('#srAmt'); if (am) am.value = o || ''; } const pi = $('#payInfo'); if (pi && a.value) { const p = fled(a.value).payable; pi.hidden = false; pi.textContent = payDueTxt(a.value); pi.className = 'scanstat ' + (p ? 'warn' : ''); $('#spAmt').value = p || ''; payPreview(); } }
  else if (a.dataset && a.dataset.act === 'userRole' && can('master')) { const u = DB.users.find(x => x.id === a.dataset.id); u.role = a.value; save(u.name + ' is now ' + ROLES[u.role]); }
});
document.addEventListener('input', ev => {
  const id = ev.target.id;
  if (id === 'spAmt') { payPreview(); return; }
  const ml = ev.target.closest && ev.target.closest('.mline');
  if (ml) { const nm = ev.target.name; if (nm === 'm_val') { if (ev.isTrusted) ev.target.dataset.manual = '1'; } else if (nm === 'm_qty' || nm === 'm_rate') { const v = ml.querySelector('[name=m_val]'); if (!v.dataset.manual) { const q = num(ml.querySelector('[name=m_qty]').value), r = num(ml.querySelector('[name=m_rate]').value); if (q && r) v.value = Math.round(q * r); } } mlRecalc(ev.target.form); return; }
  if (id === 'ivTaxable' && ev.isTrusted) ev.target.dataset.manual = '1';
  if (id === 'ivTaxable' || id === 'ivGst') { const tt = $('#ivTotal'); if (tt && !tt.dataset.manual) tt.value = Math.round(num($('#ivTaxable').value) + num($('#ivGst').value)) || ''; return; }
  if (id === 'ivTotal') { if (ev.isTrusted) ev.target.dataset.manual = '1'; return; }
  if (id === 'frName' || id === 'bkH') { nameWarn(); return; }
  if (id === 'frAad' && ev.isTrusted) { const d = ev.target.value.replace(/\D/g, '').slice(0, 12); ev.target.value = d.replace(/(\d{4})(?=\d)/g, '$1 '); return; }
  if (id !== 'fpQ') return;
  const q = ev.target.value.trim().toLowerCase().replace(/\s+/g, ' '), pop = ev.target.closest('.fpick-pop'); let n = 0;
  pop.querySelectorAll('[data-s]').forEach(o => { const ok = !q || q.split(' ').every(w => o.dataset.s.includes(w)); o.hidden = !ok; if (ok) n++; });
  pop.querySelector('.empty').hidden = n > 0;
});
@@TIP@@
// web sign-ins end with the day, even if the page stays open overnight
const dayCheck = () => { if (sessionOver()) { S.sess = null; S.expired = true; closeDw(); savePref(); render(); } };
setInterval(dayCheck, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) dayCheck(); });
let wasNarrow = innerWidth < 640;
addEventListener('resize', () => { const n = innerWidth < 640; if (n !== wasNarrow) { wasNarrow = n; const s = session(); if (s && s.type === 'dodla' && ['overview', 'procurement'].includes(S.mv)) render(); } });
document.addEventListener('keydown', ev => {
  if (ev.target.id === 'fpQ') {
    const opts = [...ev.target.closest('.fpick-pop').querySelectorAll('[data-s]:not([hidden])')];
    if (ev.key === 'Enter') { ev.preventDefault(); if (opts[0]) opts[0].click(); return; }
    if (ev.key === 'ArrowDown') { ev.preventDefault(); if (opts[0]) opts[0].focus(); return; }
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); fpClose(); ev.target.closest('.fpick').querySelector('.fpick-btn').focus(); return; }
  }
  if (ev.target.matches && ev.target.matches('.fpick-list [role=option]')) {
    const opts = [...ev.target.parentElement.querySelectorAll('[data-s]:not([hidden])')], i = opts.indexOf(ev.target);
    if (ev.key === 'ArrowDown') { ev.preventDefault(); (opts[i + 1] || opts[i]).focus(); return; }
    if (ev.key === 'ArrowUp') { ev.preventDefault(); (opts[i - 1] || $('#fpQ')).focus(); return; }
    if (ev.key === 'Escape') { ev.preventDefault(); fpClose(); return; }
  }
  if (ev.key === 'Escape' && document.querySelector('#fab.open')) { fabToggle(false); $('#fab .fabbtn').focus(); return; }
  if (ev.key === 'Escape' && document.querySelector('details.dlmenu[open]')) { document.querySelectorAll('details.dlmenu[open]').forEach(d => { d.open = false; d.querySelector('summary').focus(); }); return; }
  if (ev.key === 'Escape') { if (!$('#lb').hidden) $('#lb').hidden = true; else if (!$('#dw').hidden) closeDw(); }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('tr.click')) { ev.preventDefault(); ev.target.click(); }
});

/* ---------------- saving forms ---------------- */
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/, PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
function newSupplier(form, g, byDodla) {
  const m = g('mobile').replace(/\D/g, '').slice(-10), gst = g('gstin').toUpperCase(), pan = g('pan').toUpperCase(), ac = g('acct').replace(/\s/g, '');
  if (!g('name')) return formErr(form, t('Enter the supplier name.'));
  if (!g('contact')) return formErr(form, t('Enter the contact person.'));
  if (m.length < 10) return formErr(form, t('Enter a 10-digit mobile number.'));
  if (DB.suppliers.some(x => x.mobile.replace(/\D/g, '') === m)) return formErr(form, t('This mobile number is already registered as a master supplier.'));
  if (gst && !GSTIN_RE.test(gst)) return formErr(form, t('GSTIN should be 15 characters, like 33ABCPM4821K1Z5.'));
  if (pan && !PAN_RE.test(pan)) return formErr(form, t('PAN should be 10 characters, like ABCPM4821K.'));
  if (gst && DB.suppliers.some(x => x.gstin === gst)) return formErr(form, t('This GSTIN is already registered.'));
  const login = g('login').toLowerCase();
  if (!/^[a-z0-9._-]{4,}$/.test(login)) return formErr(form, t('Choose a user ID of at least 4 letters or numbers.'));
  if (DB.suppliers.some(x => x.login === login) || DB.users.some(u => u.login.toLowerCase() === login)) return formErr(form, t('This user ID is already taken.'));
  if (g('pw').length < 6) return formErr(form, t('Set a password of at least 6 characters.'));
  const id = 's' + uid(), now = Date.now();
  const s = { id, code: 'MS-' + (++DB.seq.ms), name: g('name'), trade: g('trade') || g('name'), contact: g('contact'), mobile: m.slice(0, 5) + ' ' + m.slice(5), address: g('address'), district: g('district') || '—', state: g('state'), gstin: gst, pan, veh: '',
    bank: { name: g('bank'), acct: ac ? '••••' + ac.slice(-4) : '', ifsc: g('ifsc').toUpperCase(), holder: g('holder') || g('name'), proof: PH.spass || null },
    kyc: [['GST certificate', PH.kyc1], ['PAN card', PH.kyc2], ['Cancelled cheque or ID proof', PH.kyc3]].filter(x => x[1]).map(([type, photo]) => ({ type, photo })),
    status: byDodla ? 'Active' : 'Pending', joined: TODAY, selfReg: !byDodla, login, pw: g('pw'),
    hist: byDodla ? [{ status: 'Submitted', by: me().name, at: now, note: 'Registered by Dodla' }, { status: 'Approved', by: me().name, at: now + 1, note: '' }] : [{ status: 'Submitted', by: g('contact'), at: now, note: 'Registered in the app' }] };
  DB.suppliers.push(s); return s;
}
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const form = ev.target, fd2 = new FormData(form), g = k => (fd2.get(k) || '').toString().trim();
  const btnVal = ev.submitter && ev.submitter.value;
  const PERM = { mInvEdit: 'decide', mSrepRev: 'pay', mSupPw: 'master', mFund: 'pay', mAdj: 'decide', mSupNew: 'decide', mSupStat: 'decide', mExpRev: 'decide', mInvRev: 'decide', mUser: 'master', mPw: 'master', mMaster: 'master', mBankAcct: 'master' };
  if (PERM[form.id] && !can(PERM[form.id])) return toast('Your role cannot make this change.');
  const SUPF = ['sFarmer', 'sAdvEd', 'sAdv', 'sRep', 'sSrep', 'sOwn', 'sPay', 'sSup', 'sInv', 'sPlan'];
  const me0 = sup(SID());
  if (SUPF.includes(form.id) && (!me0 || me0.status !== 'Active')) return toast(t('Only approved, active master suppliers can add records.'));
  const myF = fid => { const f = farmer(fid); return f && f.supId === me0.id ? f : null; };
  const needRef = mode => (mode === 'Bank transfer' || mode === 'UPI') && !g('utr');
  const h = {
    /* sign-in */
    lSup() {
      const id = g('login').toLowerCase(), digits = id.replace(/\D/g, '').slice(-10);
      if (!id || !g('pw')) return formErr(form, t('Enter your user ID and password.'));
      const s = DB.suppliers.find(x => x.login === id || (digits.length === 10 && /^[\d\s+]+$/.test(id) && x.mobile.replace(/\D/g, '') === digits));
      if (!s || s.pw == null || s.pw !== g('pw')) return formErr(form, t('Wrong user ID or password.'));
      startSession('s:' + s.id); LG = { tab: 'sup', step: 'mobile' }; landing(); savePref(); render(); window.scrollTo(0, 0);
    },
    lReg() { const s = newSupplier(form, g, false); if (!s) return; startSession('s:' + s.id); LG = { tab: 'sup', step: 'mobile' }; PH = {}; landing(); savePref(); save(t('Registration sent to Dodla for approval')); window.scrollTo(0, 0); },
    lStaff() {
      const u = DB.users.find(x => x.login.toLowerCase() === g('login').toLowerCase()), pw = g('pw');
      if (!u || !pw) return formErr(form, 'Wrong user ID or password.');
      return pwOk(u, pw).then(ok => {
      if (!ok) return formErr(form, 'Wrong user ID or password.');
      if (u.active === false) return formErr(form, 'This account is deactivated. Contact your Admin.');
      startSession('u:' + u.id); LG = { tab: 'sup', step: 'mobile' }; landing(); savePref(); render(); window.scrollTo(0, 0); toast('Signed in as ' + u.name + ' · ' + ROLES[u.role]);
      });
    },
    /* master supplier */
    sFarmer() {
      const m = digitsOf(g('mobile')), name = g('name').replace(/\s+/g, ' ').trim(), village = g('village').trim(), state = g('state'), city = g('city');
      if (g('mobile').replace(/\D/g, '').length < 10 || !/^[6-9]/.test(m)) return formErr(form, t('Enter a valid 10-digit mobile number.'));
      const dup = DB.farmers.find(f => digitsOf(f.mobile) === m);
      if (dup) return formErr(form, dup.supId === me0.id ? t('This mobile number is already registered as {f} ({c}).', { f: dup.name, c: dup.code }) : t('This mobile number is already registered with another master supplier. Please contact Dodla.'));
      if (!name) return formErr(form, t('Enter the farmer’s name.'));
      if (!village) return formErr(form, t('Enter the village.'));
      if (!city) return formErr(form, t('Choose the city.'));
      if (ocrPending(form)) return formErr(form, t('Tick the box to confirm you checked the details read from the document.'));
      const ac = g('acct').replace(/\s/g, ''), f = { id: 'f' + uid(), supId: me0.id, code: 'FM-' + (++DB.seq.fm), name, aadLast4: '', aadKey: '', aadName: '', passName: g('holder'), nameCheck: 'na', nameAck: null,
        mobile: m.slice(0, 5) + ' ' + m.slice(5, 10), village, address: '', city, district: city, state, crop: '', acres: 0,
        bank: { name: g('bank'), acct: ac ? '••••' + ac.slice(-4) : '', ifsc: g('ifsc').toUpperCase(), holder: g('holder') }, docs: { passbook: PH.pass || null }, joined: TODAY, active: true, by: me0.contact };
      DB.farmers.push(f); S.sv = 'farmer'; S.sp = f.id; PH = {}; save(t('{f} registered as {c}', { f: name, c: f.code })); window.scrollTo(0, 0);
    },
    sAdv() {
      const f = myF(g('fid')), amt = num(g('amount')), mode = g('mode');
      if (!f) return formErr(form, t('Choose the farmer.')); if (!amt) return formErr(form, t('Enter the amount.'));
      DB.fadv.push({ id: uid(), supId: me0.id, farmerId: f.id, date: g('date') || TODAY, amount: amt, mode, utr: '', purpose: g('purpose'), season: '', remarks: g('remarks'), proof: PH.adv || null, ts: Date.now(), by: me0.contact });
      const left = util(me0.id).avail; S.sv = 'farmer'; S.sp = f.id; PH = {};
      save(t('Advance {a} to {f} saved', { a: inr(amt), f: f.name }) + ' · ' + (left >= 0 ? t('{a} Dodla funds left with you', { a: inr(left) }) : t('You have used {a} more than Dodla has sent.', { a: inr(-left) }))); window.scrollTo(0, 0);
    },
    sRep() {
      const f = myF(g('fid')), amt = num(g('amount'));
      if (!f) return formErr(form, t('Choose the farmer.')); if (!amt) return formErr(form, t('Enter the amount.'));
      const o = fled(f.id).outstanding;
      if (amt > o + .5) return formErr(form, o ? t('The farmer owes only {a}.', { a: inr(o) }) : t('This farmer has no advance outstanding.'));
      DB.frep.push({ id: uid(), supId: me0.id, farmerId: f.id, date: g('date') || TODAY, amount: amt, mode: g('mode'), remarks: g('remarks'), ts: Date.now(), by: me0.contact });
      S.sv = 'farmer'; S.sp = f.id; PH = {}; save(t('{a} repaid by {f}', { a: inr(amt), f: f.name }) + ' · ' + t('Advance outstanding: {a}', { a: inr(fled(f.id).outstanding) })); window.scrollTo(0, 0);
    },
    sSrep() {
      const amt = num(g('amount')), owed = Math.max(0, -settle(me0.id).net);
      if (!amt) return formErr(form, t('Enter the amount.'));
      if (owed < 1) return formErr(form, t('Nothing is owed to Dodla right now.'));
      if (amt > owed + .5) return formErr(form, t('You owe Dodla only {a}.', { a: inr(owed) }));
      DB.srep.push({ id: uid(), supId: me0.id, date: g('date') || TODAY, amount: amt, mode: g('mode'), utr: g('utr').toUpperCase(), proof: PH.srep || null, status: 'Submitted', note: '', ts: Date.now(), by: me0.contact, hist: [{ status: 'Submitted', by: me0.contact, at: Date.now() }] });
      S.sv = 'account'; S.seg.acct = 'repd'; PH = {}; save(t('{a} repayment sent to Dodla for approval', { a: inr(amt) })); window.scrollTo(0, 0);
    },
    sAdvEd() {
      const isPay = form.dataset.k === 'pay', x = (isPay ? DB.fpay : DB.fadv).find(a => a.id === form.dataset.id && a.supId === me0.id); if (!x) return;
      const amt = num(g('amount')), date = g('date') || x.date, mode = g('mode') || x.mode, why = g('why').trim();
      if (!amt) return formErr(form, t('Enter the amount.'));
      if (!why) return formErr(form, t('Write the reason for the change.'));
      if (amt === x.amount && date === x.date && mode === x.mode) return formErr(form, t('Nothing has changed.'));
      // raising: a payment for supply cannot go above what is still owed to the farmer; an advance still needs Dodla funds in hand (lowering is always allowed)
      const more = amt - x.amount, fundsIn = Math.max(0, util(me0.id).avail), owed = fled(x.farmerId).payable;
      if (isPay && more > owed + .5) return formErr(form, owed < 1 ? t('Nothing more is owed to this farmer for items supplied. Record any extra through Pay farmer as an advance.') : t('Only {a} more is owed to this farmer for items supplied.', { a: inr(owed) }));
      if (!isPay && more > fundsIn + .5) return formErr(form, fundsIn < 1 ? t('No Dodla funds are with you, so you cannot give an advance. Ask Dodla to send funds first.') : t('Only {a} of Dodla funds is with you. The advance part cannot be more than that.', { a: inr(fundsIn) }));
      (x.edits = x.edits || []).push({ by: me0.contact, at: Date.now(), from: x.amount, to: amt, fromDate: x.date, toDate: date, fromMode: x.mode, toMode: mode, note: why });
      Object.assign(x, { amount: amt, date, mode });
      const f = farmer(x.farmerId); S.sv = 'farmer'; S.sp = f.id; S.edit = null; PH = {};
      save(t(isPay ? 'Payment updated: {a} → {b}' : 'Advance updated: {a} → {b}', { a: inr(x.edits[x.edits.length - 1].from), b: inr(amt) })); window.scrollTo(0, 0);
    },
    sOwn() {
      const amt = num(g('amount')), c = g('cat');
      if (!c) return formErr(form, t('Choose the category.')); if (!amt) return formErr(form, t('Enter the amount.'));
      const now = Date.now();
      DB.sexp.push({ id: uid(), supId: me0.id, cat: c, amount: amt, date: g('date') || TODAY, mode: g('mode'), remarks: g('remarks'), photo: PH.own || null, status: 'Recorded', note: '', hist: [{ status: 'Recorded', by: me0.contact, at: now }], ts: now });
      S.sv = 'account'; S.seg.acct = 'own'; S.edit = null; PH = {}; save(t('{c} {a} saved', { c: t(scat(c).en), a: inr(amt) })); window.scrollTo(0, 0);
    },
    sPay() {
      const f = myF(g('fid')), amt = num(g('amount')), mode = g('mode');
      if (!f) return formErr(form, t('Choose the farmer.')); if (!amt) return formErr(form, t('Enter the amount.'));
      const p = fled(f.id).payable, sup = Math.min(p, amt), adv = amt - sup, date = g('date') || TODAY, now = Date.now(), fundsIn = Math.max(0, util(me0.id).avail);
      // advances come from Dodla funds only (client, 1 Dec): block an advance larger than the funds in hand
      if (adv > fundsIn + .5) return formErr(form, fundsIn < 1 ? t('No Dodla funds are with you, so you cannot give an advance. Ask Dodla to send funds first.') : t('Only {a} of Dodla funds is with you. The advance part cannot be more than that.', { a: inr(fundsIn) }));
      if (sup) DB.fpay.push({ id: uid(), supId: me0.id, farmerId: f.id, date, amount: sup, mode, utr: '', remarks: g('remarks'), proof: PH.pay || null, ts: now, by: me0.contact });
      if (adv) DB.fadv.push({ id: uid(), supId: me0.id, farmerId: f.id, date, amount: adv, mode, utr: '', purpose: g('purpose') || 'Other', season: '', remarks: g('remarks'), proof: PH.pay || null, ts: now + 1, by: me0.contact });
      S.sv = 'farmer'; S.sp = f.id; PH = {};
      save(t('{a} paid to {f}', { a: inr(amt), f: f.name }) + (adv && sup ? ' · ' + t('{a} recorded as a new advance', { a: inr(adv) }) : adv ? ' · ' + t('recorded as an advance') : '')); window.scrollTo(0, 0);
    },
    sSup() {
      const f = myF(g('fid')), items = readLines(form), v = sum(items, 'value'), one = items.length === 1 ? items[0] : null;
      if (!f) return formErr(form, t('Choose the farmer.')); if (!items.length || items.some(x => !x.qty)) return formErr(form, t('Enter the quantity.')); if (items.some(x => !x.value)) return formErr(form, t('Enter the purchase value.'));
      if (ocrPending(form)) return formErr(form, t('Tick the box to confirm you checked the details read from the document.'));
      const kg = sum(items, 'kg');
      const ed0 = form.dataset.edit ? DB.fsup.find(x => x.id === form.dataset.edit && x.supId === me0.id) : null;
      if (ed0) { // edit an existing purchase; the farmer ledger is worked out again from the records
        Object.assign(ed0, { farmerId: f.id, date: g('date') || ed0.date, material: items[0].material, qty: one ? one.qty : kg, unit: one ? one.unit : 'kg', kg, rate: one ? one.rate : 0, items, taxable: v, value: v, remarks: g('remarks'), edited: { by: me0.contact, at: Date.now() } });
        S.sv = 'farmer'; S.sp = f.id; S.edit = null; PH = {}; save(t('Purchase updated') + ' · ' + qty(kg) + ' · ' + inr(v)); window.scrollTo(0, 0); return;
      }
      const before = fled(f.id), bal = before.outstanding - before.payable, adj = Math.min(v, Math.max(bal, 0));
      DB.fsup.push({ id: uid(), supId: me0.id, farmerId: f.id, date: g('date') || TODAY, material: items[0].material, qty: one ? one.qty : kg, unit: one ? one.unit : 'kg', kg, rate: one ? one.rate : 0, items, taxable: v, value: v, ewb: '', ewbDate: '', vehicle: '', consignor: '', consignee: '', gstin: '', docNo: '', doc: PH.fsup || null, ocr: !!form.querySelector('.ocrchk:not([hidden])'), remarks: g('remarks'), ts: Date.now(), by: me0.contact });
      S.sv = 'farmer'; S.sp = f.id; PH = {}; save(t('{q} from {f} saved', { q: qty(kg), f: f.name }) + ' · ' + t('{a} recovered against advance', { a: inr(adj) }) + (v - adj ? ' · ' + t('{a} payable to farmer', { a: inr(v - adj) }) : '')); window.scrollTo(0, 0);
    },
    sInv() {
      const i = S.edit ? DB.invoices.find(x => x.id === S.edit && x.supId === me0.id) : null, no = g('invNo'), items = readLines(form), total = Math.round(sum(items, 'value') * 100) / 100, one = items.length === 1 ? items[0] : null;
      if (!no) return formErr(form, t('Enter the invoice number.')); if (!items.length || items.some(x => !x.qty)) return formErr(form, t('Enter the quantity.')); if (items.some(x => !x.value)) return formErr(form, t('Enter the value.'));
      if (DB.invoices.some(x => x.supId === me0.id && x.invNo.toLowerCase() === no.toLowerCase() && x !== i)) return formErr(form, t('You have already submitted invoice {n}.', { n: no }));
      if (i && !['Submitted', 'Clarification needed'].includes(i.status)) return formErr(form, t('Dodla has already accepted this invoice. It cannot be changed now.'));
      const clar = i && i.status === 'Clarification needed';
      if (clar && !g('remarks')) return formErr(form, t('Write a reply for Dodla.'));
      if (ocrPending(form)) return formErr(form, t('Tick the box to confirm you checked the details read from the document.'));
      const kg = sum(items, 'kg'), data = { invNo: no, date: g('date') || TODAY, material: items[0].material, qty: one ? one.qty : kg, unit: one ? one.unit : 'kg', kg, items, taxable: total, gst: 0, total, rate: Math.round(total / kg * 100) / 100, ewb: '', vehicle: '', remarks: g('remarks'), doc: PH.inv || (i && i.doc) || null, ocr: !!form.querySelector('.ocrchk:not([hidden])') };
      if (i) { Object.assign(i, data, { status: 'Submitted' }); i.hist.push({ status: 'Submitted', by: me0.contact, at: Date.now(), note: clar ? 'Reply: ' + g('remarks') : 'Edited by the supplier' }); }
      else DB.invoices.push({ id: uid(), supId: me0.id, ...data, status: 'Submitted', acceptedKg: 0, acceptedValue: 0, note: '', hist: [{ status: 'Submitted', by: me0.contact, at: Date.now() }], ts: Date.now() });
      S.sv = 'account'; S.seg.acct = 'supd'; S.edit = null; PH = {}; save(i && !clar ? t('Invoice {n} updated ({a})', { n: no, a: inr(total) }) : t('Invoice {n} ({a}) sent to Dodla', { n: no, a: inr(total) })); window.scrollTo(0, 0);
    },
    sPlan() {
      const mk = g('month'), q = num(g('mt')); if (!mk) return formErr(form, t('Choose the month.')); if (!q) return formErr(form, t('Enter the expected quantity in MT.'));
      const ex = DB.plans.find(p => p.supId === me0.id && p.month === mk && p.material === g('material'));
      if (ex) Object.assign(ex, { kg: q * 1000, note: g('note'), ts: Date.now() }); else DB.plans.push({ id: uid(), supId: me0.id, month: mk, material: g('material'), kg: q * 1000, note: g('note'), ts: Date.now() });
      S.sv = 'home'; save(t('Plan saved for {m}: {q} MT', { m: mmy(mk, S.lang, true), q })); window.scrollTo(0, 0);
    },
    /* Dodla */
    mSupNew() { const s = newSupplier(form, g, true); if (!s) return; closeDw(); S.mv = 'suppliers'; save(s.name + ' registered and approved as ' + s.code + ' · sign-in ID ' + s.login); },
    mSrepRev() {
      const r = DB.srep.find(x => x.id === form.dataset.id), d = btnVal, note = g('note');
      if (!r) return; if (d === 'Rejected' && !note) return formErr(form, 'Add a note so the master supplier knows why.');
      r.status = d; r.note = note; r.hist.push({ status: d, by: me().name, at: Date.now(), note });
      closeDw(); save(`${inr(r.amount)} repayment from ${sup(r.supId).name} ${d === 'Approved' ? 'approved · ' + posText(settle(r.supId).net) : 'rejected'}`);
    },
    mSupPw() { if (g('pw').length < 6) return formErr(form, 'At least 6 characters.'); const s = sup(form.dataset.id); s.pw = g('pw'); save('Password reset for ' + s.name + '. Share it with them directly.'); if (!MOB()) dwSup(s.id); },
    mSupStat() {
      const s = sup(form.dataset.id), d = btnVal, note = g('note'), prev = s.status;
      if (!(d === 'Active' && prev === 'Pending') && !note) return formErr(form, 'Add a note. It is kept in the supplier’s history.');
      s.status = d; s.hist.push({ status: d === 'Active' ? (prev === 'Suspended' ? 'Reactivated' : 'Approved') : d, by: me().name, at: Date.now(), note });
      save(`${s.name}: ${d === 'Active' ? (prev === 'Suspended' ? 'reactivated' : 'approved') : d === 'Suspended' ? 'suspended, past records unchanged' : 'registration rejected'}`); if (MOB()) { if (S.mv === 'supKyc' && d === 'Active') S.mv = 'supM'; render(); } else dwSup(s.id);
    },
    mFund() {
      const sid = g('sid'), amt = num(g('amount')), kind = form.dataset.kind, s = sup(sid);
      if (!s) return formErr(form, 'Choose the master supplier.'); if (!amt) return formErr(form, 'Enter the amount.');
      if (!g('utr')) return formErr(form, 'Enter the UTR. A record without a bank reference is not proof of payment.');
      const owed = Math.max(0, settle(sid).net);
      if (kind === 'settlement' && amt > owed + .5) return formErr(form, owed ? `Dodla owes ${inr(owed)} for accepted supply. Send anything above that as funds (advance).` : 'Dodla owes this supplier nothing right now. Use “Send funds” for an advance.');
      DB.funds.push({ id: uid(), supId: sid, kind, date: g('date') || TODAY, amount: amt, utr: g('utr').toUpperCase(), acct: g('acct'), purpose: g('purpose'), remarks: g('remarks'), proof: PH.fund || null, ts: Date.now(), by: me().name });
      closeDw(); save(`${inr(amt)} ${kind === 'advance' ? 'funds sent to' : 'settlement paid to'} ${s.name} · ${posText(settle(sid).net)}`);
    },
    mAdj() {
      const sid = g('sid'), amt = num(g('amount')); if (!amt) return formErr(form, 'Enter the amount.'); if (!g('reason')) return formErr(form, 'Enter the reason and the approval reference.');
      DB.adjs.push({ id: uid(), supId: sid, dir: g('dir'), amount: amt, date: g('date') || TODAY, reason: g('reason'), by: me().name, ts: Date.now() });
      closeDw(); save(`Adjustment saved · ${sup(sid).name}: ${posText(settle(sid).net)}`);
    },
    mExpRev() {
      const isF = form.dataset.k === 'f', e = (isF ? DB.fexp : DB.sexp).find(x => x.id === form.dataset.id), d = btnVal, note = g('note'), ok = isF ? 'Verified' : 'Approved';
      if (d !== ok && !note) return formErr(form, 'Add a note so the master supplier knows what to fix.');
      e.status = d; e.note = d === ok ? '' : note; e.hist.push({ status: d, by: me().name, at: Date.now(), note });
      save(`${d === 'Clarification needed' ? 'Sent back for details' : d}: ${inr(e.amount)}`);
      const nxt = (isF ? DB.fexp : DB.sexp).filter(x => x.status === (isF ? 'Reported' : 'Submitted')).sort((a, b) => b.ts - a.ts)[0];
      if (S.mv === 'review' && nxt) dwExpGeneric(isF ? 'f' : 's', nxt.id); else redrawDw();
    },
    mInvRev() {
      const i = DB.invoices.find(x => x.id === form.dataset.id), d = btnVal, note = g('note'), kg = num(g('kg')), val = num(g('value'));
      if (d === 'Accepted') {
        if (!kg || !val) return formErr(form, 'Enter the accepted quantity and value.');
        if ((Math.abs(val - i.total) > .5 || Math.abs(kg - i.kg) > .5) && !note) return formErr(form, 'Add a note explaining why the accepted quantity or value differs from the invoice.');
        i.acceptedKg = kg; i.acceptedValue = val;
      } else if (!note) return formErr(form, 'Add a note so the master supplier knows what to fix.');
      i.status = d; i.note = note || 'Weighment matches the invoice'; i.hist.push({ status: d, by: me().name, at: Date.now(), note: (note ? note + ' · ' : '') + (d === 'Accepted' ? 'accepted ' + inr(val) : '') });
      save(`${i.invNo}: ${d === 'Accepted' ? 'accepted ' + inr(val) + ' · ' + posText(settle(i.supId).net) : d.toLowerCase()}`); dwInv(i.id);
    },
    mInvEdit() {
      const i = DB.invoices.find(x => x.id === form.dataset.id), no = g('invNo').trim(), items = readLines(form), one = items.length === 1 ? items[0] : null;
      if (!no) return formErr(form, 'Enter the invoice number.'); if (!items.length || items.some(x => !x.qty)) return formErr(form, 'Enter the quantity.'); if (items.some(x => !x.value)) return formErr(form, 'Enter the value.');
      if (DB.invoices.some(x => x.supId === i.supId && x !== i && x.invNo.toLowerCase() === no.toLowerCase())) return formErr(form, 'This supplier already has invoice ' + no + '.');
      if (!g('why')) return formErr(form, 'Write the reason for the change. The master supplier sees it in the history.');
      const kg = sum(items, 'kg'), total = Math.round(sum(items, 'value') * 100) / 100, old = inr(i.total);
      if (i.status === 'Accepted') {
        const af = form.querySelector('#ieAKg'), full = af.dataset.full && num(af.value) === num(af.defaultValue) && num(g('aval')) === num(form.querySelector('#ieAVal').defaultValue);
        const akg = full ? kg : num(g('akg')) * 1000, aval = full ? total : num(g('aval'));
        if (!akg || !aval) return formErr(form, 'Enter the accepted quantity and value.');
        if (aval > total + .5 || akg > kg + .5) return formErr(form, 'The accepted quantity and value cannot be more than the invoice.');
        i.acceptedKg = akg; i.acceptedValue = aval;
      }
      Object.assign(i, { invNo: no, date: g('date') || i.date, material: items[0].material, qty: one ? one.qty : kg, unit: one ? one.unit : 'kg', kg, items, taxable: total, gst: 0, total, rate: Math.round(total / kg * 100) / 100 });
      i.hist.push({ status: i.status, by: me().name, at: Date.now(), note: 'Edited by Dodla: ' + g('why') + (old !== inr(total) ? ' · ' + old + ' → ' + inr(total) : '') });
      save(no + ' updated' + (i.status === 'Accepted' ? ' · accepted ' + inr(i.acceptedValue) : '')); dwInv(i.id);
    },
    mUser() {
      if (!g('name') || !g('login')) return formErr(form, 'Enter a name and a user ID.');
      if (DB.users.some(u => u.login.toLowerCase() === g('login').toLowerCase())) return formErr(form, 'That user ID is already taken.');
      if (g('pw').length < 6) return formErr(form, 'Set a temporary password of at least 6 characters.');
      DB.users.push({ id: 'u' + uid(), name: g('name'), login: g('login'), role: g('role'), active: true, pw: g('pw') }); save(g('name') + ' added as ' + ROLES[g('role')]);
    },
    mPw() { if (g('pw').length < 6) return formErr(form, 'At least 6 characters.'); const u = DB.users.find(x => x.id === form.dataset.id); u.pw = g('pw'); delete u.pwHash; delete u.pwSalt; S.pwFor = null; save('Password reset for ' + u.name.replace(/\.$/, '') + '. Share it with them directly.'); },
    mMaster() {
      if (!g('en')) return formErr(form, 'Enter a name.');
      const k = form.dataset.k, arr = k === 'mat' ? DB.materials : DB[k];
      arr.push(k === 'mat' ? { id: 'm' + uid(), en: g('en'), hsn: '', gst: 0, rate: [0, 0] } : { id: 'c' + uid(), en: g('en'), active: true }); save(g('en') + ' added');
    },
    mRen() {
      if (!can('master')) return; const nm = g('en').replace(/\s+/g, ' ').trim(); if (!nm) return formErr(form, 'Enter a name.');
      const arr = DB[form.dataset.k], c = arr.find(x => x.id === form.dataset.id);
      if (arr.some(x => x !== c && x.en.toLowerCase() === nm.toLowerCase())) return formErr(form, nm + ' is already in this list.');
      const old = c.en; c.en = nm; S.renFor = null; save(old === nm ? 'No change' : old + ' renamed to ' + nm);
    },
    mBankAcct() { if (!g('acct')) return formErr(form, 'Enter the account name.'); DB.bankAccts.push(g('acct')); save('Bank account added'); }
  }[form.id];
  if (h) h();
});

// the staff app switches between the phone and computer layouts as the window crosses 820 px
matchMedia('(max-width: 820px)').addEventListener('change', () => { if (session()) render(); });
