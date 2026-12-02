
/* ======================= MASTER SUPPLIER APP (all text through t(), in the supplier's language) ======================= */
const SFORMS = ['farmerNew', 'advEdit', 'advNew', 'repNew', 'srepNew', 'ownNew', 'payNew', 'supNew', 'invNew', 'planNew'];
const myFarmers = () => DB.farmers.filter(f => f.supId === SID()).sort((a, b) => a.name.localeCompare(b.name));
const fdL = k => fd(k, S.lang), fdtL = ts => fdt(ts, S.lang), mlL = (m, long) => mmy(m, S.lang, long);
const tn = (n, one, many, v = {}) => t(n === 1 ? one : many, { n, ...v });
const chipT = s => chip(s, t(s));
const matsT = x => [...new Set(lineItems(x).map(i => t(mat(i.material).en)))].join(', ');
const matT = id => t(mat(id).en), catT = id => t(cat(id).en), scatT = id => t(scat(id).en);
const histT = h => `<div class="timeline">${h.map(x => `<div><p><b>${esc(t(x.status))}</b> · ${esc(x.by)}${x.note ? `<br>${esc(TR[x.note] ? t(x.note) : x.note)}` : ''}<small>${fdtL(x.at)}</small></p></div>`).join('')}</div>`;
const sBack = (v, id) => `<button class="back" data-act="sgo" data-v="${v}"${id ? ` data-id="${id}"` : ''}>${ico('back', 18, 2.4)}${t('Back')}</button>`;
const supPage = (title, sub) => `<div class="fhead"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div></div>`;
// every "add" action lives behind one + button (bottom right) on the main tabs
// two groups in workflow order: farmer transactions, then the supplier's own
const ADD = [['Farmer transactions', 'farm', [['farmerNew', 'userplus', 'Add a farmer'], ['payNew', 'cash', 'Pay farmer'], ['supNew', 'plant', 'Buy from farmer'], ['repNew', 'refund', 'Repayment']]],
  ['Other transactions', 'oth', [['invNew', 'fileinv', 'Invoice to Dodla'], ['ownNew', 'purse', 'Own expense']]]];
const fab = () => `<div class="fab" id="fab"><div class="fabback" data-act="fab"></div><div class="fabsheet" role="dialog" aria-label="${t('What would you like to add?')}"><h3>${t('What would you like to add?')}</h3>${ADD.map(([g, c, items]) => `<div class="addgrp ${c}"><div class="addlbl">${t(g)}</div>${items.map(([v, i, l]) => `<button class="additem" data-act="sgo" data-v="${v}"><span class="ic">${ico(i, 20, 1.8)}</span><span class="lbl">${t(l)}</span>${ico('chevr', 18)}</button>`).join('')}</div>`).join('')}</div>
  <button class="fabbtn" data-act="fab" aria-expanded="false" aria-controls="fab" aria-label="${t('Add')}">${ico('plus', 28, 2.6)}</button></div>`;
const linkAttrs = l => { const m = typeof l === 'string' && l.match(/^<button class="oplink" ([^>]*)>([\s\S]*)<\/button>$/); return m ? { attrs: m[1], text: m[2] } : null; };
const opStmt = rows => `<div class="opst">${rows.map(([op, l, v, x]) => { const k = linkAttrs(l); return `<div class="${op === '=' ? 'eq' : ''}${x ? ' ' + x : ''}${k ? ' lk' : ''}" ${k ? k.attrs + ' tabindex="0" role="button"' : ''}><span class="op">${op}</span><span class="olb">${k ? k.text : l}</span><b class="n">${v}</b>${k ? '<span class="chv">›</span>' : ''}</div>`; }).join('')}</div>`;
const h1 = s => `<h1 style="font-family:var(--f-display);font-size:24px">${s}</h1>`;
function supApp(s) {
  if (s.status === 'Pending' || s.status === 'Rejected') return `<div class="fapp" lang="${S.lang}"><div class="fscreen">${sPending(s)}</div></div>`;
  if (S.sv === 'money') S.sv = 'home'; // the Money tab was removed
  if (S.sv === 'advNew') S.sv = 'payNew';
  if (S.sv === 'planNew') S.sv = 'home'; // supply plan removed (1 Dec)
  if (S.sv === 'supply') { S.sv = 'account'; S.seg.acct = 'supd'; } // the Supply tab was removed (30 Nov)
  if (S.sv === 'farmers') { S.sv = 'account'; S.seg.acct = 'farmer'; }
  if (S.sv === 'account' && ['dodla', 'funds'].includes(S.seg.acct)) S.seg.acct = 'own';
  if (S.sv === 'account' && S.seg.acct === 'profile') { S.sv = 'profile'; S.seg.acct = 'farmer'; } // old links to the Farmers tab
  const screens = { home: sHome, farmer: sFarmer, farmerNew: sFarmerNew, advNew: sAdvForm, repNew: sRepForm, srepNew: sSrepForm, flist: sFlist, buys: sBuys, buysMon: sBuysMon, ownNew: sOwnForm, advEdit: sAdvEdit, payNew: sPayForm, supNew: sSupForm, invNew: sInvForm, planNew: sPlanForm, account: sAccount, profile: sProfile };
  if (!screens[S.sv]) S.sv = 'home';
  const nav = [['home', 'home', 'Home'], ['account', 'ledger', 'Ledger']];
  const top = { profile: 'home', farmer: 'account', farmerNew: 'account', advNew: 'home', repNew: 'account', srepNew: 'account', flist: 'account', buys: 'home', buysMon: 'home', ownNew: 'account', advEdit: 'account', payNew: 'home', supNew: 'account', invNew: 'supply', planNew: 'home' }[S.sv] || S.sv;
  const susp = s.status === 'Suspended' ? `<div class="note"><b>${t('Your account is suspended by Dodla.')}</b><br>${esc((s.hist.filter(h => h.status === 'Suspended').pop() || {}).note || '')} ${t('You can view your records, but you cannot add new ones until Dodla reactivates you.')}</div>` : '';
  const showFab = s.status === 'Active' && (S.sv === 'home' || S.sv === 'account');
  return `<div class="fapp" lang="${S.lang}"><div class="fscreen">${susp}${screens[S.sv](s)}</div></div>${showFab ? fab() : ''}
  <nav class="fnav" aria-label="${t('Home')}"><div class="in">${nav.map(([v, i, l]) => `<button data-act="sgo" data-v="${v}" ${top === v ? 'aria-current="page"' : ''}>${ico(i, 22)}${t(l)}</button>`).join('')}</div></nav>`;
}
function sPending(s) {
  const rej = s.status === 'Rejected', last = s.hist[s.hist.length - 1];
  return `<div class="lhero"><div class="heroart">${sprig(false)}<img src="${$('.logo').src}" alt="" class="lhlogo" style="width:76px;height:76px">${sprig(false, 'flip')}</div></div>
  <h1 style="font-family:var(--f-display);font-size:24px;text-align:center">${rej ? t('Registration not approved') : t('Waiting for Dodla’s approval')}</h1>
  ${rej ? `<div class="note"><b>${t('Reason from Dodla:')}</b> ${esc(last.note || '')}<br>${t('Please contact Dodla procurement to register again.')}</div>` : `<p class="muted" style="text-align:center;margin:0">${t('Dodla is checking your details and documents. You can record farmers and supplies once you are approved.')}</p>`}
  <div class="fcard"><div class="steps">
    <div class="done"><i>${ico('check', 14, 3)}</i><span><b>${t('Registration submitted')}</b><small>${fdtL(s.hist[0].at)}</small></span></div>
    <div class="${rej ? 'done' : 'cur'}"><i>2</i><span><b>${t('Dodla reviews GSTIN, PAN, bank and KYC')}</b><small>${rej ? fdtL(last.at) : t('Usually 1 to 2 working days')}</small></span></div>
    <div><i>3</i><span><b>${rej ? t('Not approved') : t('Approved: start adding farmers')}</b></span></div></div></div>
  <div class="fcard"><h3>${t('Your details')}</h3>${kv([[t('Supplier'), esc(s.name)], [t('Trade name'), esc(s.trade)], [t('Contact'), esc(s.contact) + ' · ' + esc(s.mobile)], ['GSTIN', esc(s.gstin || '—')], ['PAN', esc(s.pan || '—')], [t('Bank'), esc(s.bank.name || '—') + ' ' + esc(s.bank.acct || '')]])}</div>`;
}
function sHome(s) {
  const u = util(s.id), fr = farmRoll(s.id);
  const clF = DB.fexp.filter(e => e.supId === s.id && e.status === 'Clarification needed').length, clO = DB.sexp.filter(e => e.supId === s.id && e.status === 'Clarification needed').length, clI = DB.invoices.filter(i => i.supId === s.id && i.status === 'Clarification needed').length;
  const alerts = [
    clI ? ['account', 'supd', t('Dodla asked about invoices: {n}', { n: clI })] : null
  ].filter(Boolean);
  return `<button class="fhead mehead" data-act="sgo" data-v="profile" aria-label="${t('My profile')}"><div><h1>${t('Hello')}, ${esc(s.contact.replace(/^[A-Z]\.\s*/, '').split(' ')[0])}</h1><p>${esc(s.trade)} · ${esc(s.code)}</p></div>${ico('chevr', 20)}</button>
  <section class="bal">${sprig(true, 'balart')}
    <div class="k">${t('Dodla funds still with you')}</div><div class="v n">${inrL(u.avail)}</div>
    <div class="split s3"><div><span>${t('Received from Dodla')}</span><b class="n">${inrL(u.recv)}</b></div><div><span>${t('Given to farmers')}</span><b class="n">${inrL(u.toFarmers)}</b></div><div><span>${t('Own expenses')}</span><b class="n">${inrL(u.ownExp)}</b></div></div>
    ${u.avail < 0 ? `<div class="small" style="margin-top:10px">${t('You have used {a} more than Dodla has sent.', { a: inr(-u.avail) })}</div>` : ''}
  </section>
  ${alerts.map(a => `<button class="alert" data-act="sgo" data-v="${a[0]}" data-seg="${a[1]}"><span class="ic">${ico('alert', 20, 2.6)}</span><span><b>${a[2]}</b><br><span class="small muted">${t('Tap to see')}</span></span></button>`).join('')}
  <div class="fcard"><button class="cardlink" data-act="sgo" data-v="farmers"><h3>${t('Your farmers')}</h3>${ico('chevr', 16)}</button>${stmt([[t('Active farmers'), fr.active + (fr.n > fr.active ? ' · ' + t('{n} inactive', { n: fr.n - fr.active }) : '')], [t('Advances outstanding'), inr(fr.outstanding)], [t('Payable to farmers'), inr(fr.payable)]])}<div class="strow" data-act="sgo" data-v="buys" tabindex="0" role="button"><span>${t('Items bought from farmers')}</span><span><b class="n">${inrL(fr.supVal)}</b><span class="chv">›</span></span></div></div>`;
}
// Ledger → Farmer: the farmer list (tap a farmer for the statement, transactions and actions)
function farmerList(s) {
  const q = S.sfq.trim().toLowerCase(), all = myFarmers();
  const list = all.filter(f => !q || (f.name + ' ' + f.village + ' ' + f.code + ' ' + f.mobile.replace(/\s/g, '')).toLowerCase().includes(q)).sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
  return `<input class="search" style="width:100%" id="sfq" type="search" placeholder="${t('Search name, village, code or mobile')}" value="${esc(S.sfq)}" aria-label="${t('Search farmers')}">
  ${list.length ? `<section class="mcard">${list.map(f => `<button class="mrow one reg" data-act="sgo" data-v="farmer" data-id="${f.id}"><span class="mono">${esc(f.code)}</span><span class="mono">${esc(f.mobile)}</span><b>${esc(f.name)}${f.active ? '' : ` <small>· ${t('Inactive')}</small>`}</b>${ico('chevr', 16)}</button>`).join('')}</section>` : `<div class="empty">${q ? t('No farmer matches.') : t('No farmers yet. Register your first farmer.')}</div>`}`;
}
// farmer transactions as a plain table (date · type · value); tap a row for its details
const fdY = k => { const d = parse(k); return String(d.getDate()).padStart(2, '0') + '-' + monShort(d, S.lang) + '-' + d.getFullYear(); };
const FTYPE = { adv: 'Advance given', sup: 'Material supplied', rep: 'Repayment', pay: 'Payment to farmer' };
function fTxnTable(lg) {
  const rows = lg.rows.slice().reverse();
  if (!rows.length) return `<div class="empty">${t('No advances or supplies yet.')}</div>`;
  return `<table class="keep ltab"><thead><tr><th>${t('Date')}</th><th>${t('Transaction type')}</th><th class="r">${t('Value')}</th></tr></thead><tbody>
    ${rows.map(r => `<tr class="click" data-act="ftxn" data-k="${r.t}" data-id="${r.x.id}" tabindex="0"><td class="d">${fdY(r.x.date)}</td><td>${t(FTYPE[r.t])}</td><td class="r n">${inr(r.t === 'sup' ? r.x.value : r.x.amount)}</td></tr>`).join('')}</tbody></table>`;
}
const flk = (fid, k, l) => `<button class="oplink" data-act="flist" data-k="${k}" data-id="${fid}">${l}</button>`;
const FLIST = { adv: 'Advance given', rep: 'Repaid by farmer', sup: 'Items supplied', pay: 'Paid to farmer' };
// one statement line of a farmer, date-wise, newest first
function sFlist(s) {
  const f = farmer(S.sp); if (!f || f.supId !== s.id) { S.sv = 'account'; return sAccount(s); }
  const k = FLIST[S.flk] ? S.flk : 'adv', src = { adv: DB.fadv, rep: DB.frep, sup: DB.fsup, pay: DB.fpay }[k];
  const L = src.filter(x => x.farmerId === f.id).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts), val = x => k === 'sup' ? x.value : x.amount;
  return `${sBack('farmer', f.id)}${supPage(t(FLIST[k]), esc(f.name) + ' · ' + esc(f.code))}<div class="fcard">${L.length ? `<table class="keep ltab"><thead><tr><th>${t('Date')}</th><th class="r">${t('Value')}</th></tr></thead><tbody>${L.map(x => `<tr class="click" data-act="ftxn" data-k="${k}" data-id="${x.id}" tabindex="0"><td class="d">${fdY(x.date)}</td><td class="r n">${inr(val(x))}</td></tr>`).join('')}<tr class="tot"><td>${t('Total')}</td><td class="r n">${inr(sum(L, val))}</td></tr></tbody></table>` : `<div class="empty">${t('No entries yet.')}</div>`}</div>`;
}
function fTxnDw(k, id) {
  if (k === 'sup') return supBuyDw(id);
  const x = (k === 'adv' ? DB.fadv : k === 'rep' ? DB.frep : DB.fpay).find(y => y.id === id); if (!x || x.supId !== SID()) return;
  DWS = null;
  openDw(`${dwHead(t(FTYPE[k]) + ' · ' + inr(x.amount), esc(farmer(x.farmerId).name) + ' · ' + fdY(x.date))}
  ${kv([[t('Payment mode'), esc(t(x.mode))], x.utr ? [t('Bank reference / UTR'), `<span class="mono">${esc(x.utr)}</span>`] : null, x.purpose ? [t('Purpose'), esc(t(x.purpose))] : null, x.remarks ? [t('Remarks'), esc(x.remarks)] : null])}
  ${k === 'adv' || k === 'pay' ? advLog(x) : ''}
  ${(k === 'adv' || k === 'pay') && sup(SID()).status === 'Active' ? `<button class="btn block" data-act="sgo" data-v="advEdit" data-id="${x.farmerId}" data-edit="${x.id}">${ico('pencil', 16)} ${k === 'pay' ? t('Edit payment') : t('Edit advance')}</button>` : ''}`);
}
// one farmer: the master supplier ↔ farmer ledger (older stacked list, kept for reference)
function fTxnList(lg) {
  const rows = lg.rows.slice().reverse();
  if (!rows.length) return `<div class="empty">${t('No advances or supplies yet.')}</div>`;
  return rows.map(r => {
    const x = r.x, bal = r.bal > 0 ? t('Farmer owes {a}', { a: inr(r.bal) }) : r.bal < 0 ? t('Payable to farmer {a}', { a: inr(-r.bal) }) : t('Settled');
    const head = r.t === 'adv' ? [t('Advance given'), '+' + inr(x.amount), `${esc(t(x.mode))}${x.utr ? ' · ' + esc(x.utr) : ''} · ${esc(t(x.purpose))}`]
      : r.t === 'rep' ? [t('Repayment'), '−' + inr(x.amount), `${esc(t(x.mode))}${x.remarks ? ' · ' + esc(x.remarks) : ''}`]
      : r.t === 'pay' ? [t('Extra amount paid'), '+' + inr(x.amount), `${esc(t(x.mode))}${x.utr ? ' · ' + esc(x.utr) : ''}`]
      : [t('Item supplied'), '−' + inr(x.value), `${qty(x.kg)} ${esc(matsT(x))}${x.ewb ? ' · EWB ' + esc(x.ewb) : ''}<br>${t('{a} recovered against advance', { a: inr(r.adj) })}${r.extra ? ' · ' + t('{a} payable to farmer', { a: inr(r.extra) }) : ''}`];
    return `<div class="txn"><div class="top2"><div><b>${head[0]}</b><div class="small muted">${fdL(x.date)} · ${head[2]}</div></div><span class="n" style="font-weight:700;white-space:nowrap">${head[1]}</span></div><div class="small muted" style="text-align:right">${bal}</div></div>`;
  }).join('');
}
const expCard = (e, who, act) => `<div class="fcard">
  <div class="top2"><div><b>${esc(who)}</b><div class="small muted">${fdL(e.date)}${e.remarks ? ' · ' + esc(e.remarks) : ''}</div></div><span class="amt n">${inr(e.amount)}</span></div>
  <div class="btnrow" style="align-items:center">${chipT(e.status)}${e.photo ? `<button class="st grey nodot" style="border:0" data-act="expimg" data-k="${act}" data-id="${e.id}">${ico('camera', 12)} ${t('Bill')}</button>` : ''}</div>
  ${e.note && (e.status === 'Clarification needed' || e.status === 'Rejected') ? `<div class="note"><b>${t('Dodla says:')}</b> ${esc(e.note)}</div>` : ''}
  ${e.status === 'Clarification needed' ? `<button class="btn" data-act="sgo" data-v="${act}" data-edit="${e.id}">${t('Reply to Dodla')}</button>` : ''}</div>`;
function sFarmer(s) {
  const f = farmer(S.sp); if (!f || f.supId !== s.id) { S.sv = 'account'; S.seg.acct = 'farmer'; return sAccount(s); }
  const lg = fled(f.id), live = s.status === 'Active' && f.active;
  return `${sBack('farmers')}
  <div class="fhead"><div><h1>${esc(f.name)}</h1><p>${esc(f.code)}${f.village ? ' · ' + esc(f.village) : ''} ${f.active ? '' : '· <b>' + t('Inactive') + '</b>'}</p></div><button class="apprlink" data-act="kycT" aria-expanded="false" aria-controls="fkyc">KYC</button></div>
  <div class="fcard"><h3>${t('Statement')}</h3>${opStmt([['', flk(f.id, 'adv', t('Advance given')), inr(lg.adv)], ['−', flk(f.id, 'rep', t('Repaid by farmer')), inr(lg.repaid)], ['−', flk(f.id, 'sup', t('Items supplied')), inr(lg.supVal)], ...(lg.extraPaid ? [['+', flk(f.id, 'pay', t('Paid to farmer')), inr(lg.extraPaid)]] : []), lg.payable > 0 ? ['=', t('Payable to farmer'), inr(lg.payable), 'amb'] : ['=', t('Outstanding'), inr(lg.outstanding)]])}</div>
  ${live ? `<div class="btnrow"><button class="btn pri" data-act="sgo" data-v="payNew" data-id="${f.id}">${t('Pay farmer')}</button><button class="btn" data-act="sgo" data-v="supNew" data-id="${f.id}">${t('Record purchase')}</button>${lg.outstanding > 0 ? `<button class="btn" data-act="sgo" data-v="repNew" data-id="${f.id}">${t('Repayment')}</button>` : ''}</div>` : ''}
  <div class="fcard" id="fkyc" hidden><h3>${t('Farmer details')}</h3>${kv([[t('Mobile'), esc(f.mobile)], ...(f.aadLast4 ? [[t('Aadhaar'), mask(f.aadLast4)]] : []), ...(f.village ? [[t('Village'), esc(f.village)]] : []), [t('City'), esc([f.city || f.district, t(f.state || '')].filter(Boolean).join(', ') || '—')], [t('Bank'), f.bank && (f.bank.name || f.bank.acct) ? esc(f.bank.name || '—') + '<br><span class="mono">' + esc(f.bank.acct || '') + ' · ' + esc(f.bank.ifsc || '') + '</span>' : '—'], [t('Registered'), fdL(f.joined)]])}
    ${f.nameCheck === 'mismatch' ? `<div class="note"><b>${t('Name mismatch accepted:')}</b> ${t('Aadhaar')} “${esc(f.aadName)}”, ${t('passbook')} “${esc(f.passName)}”.${f.nameAck && f.nameAck.note ? ' ' + esc(f.nameAck.note) : ''}</div>` : ''}
    <div class="btnrow">${f.docs && f.docs.aadhaar ? `<button class="btn" data-act="fdoc" data-id="${f.id}" data-k="aadhaar">${ico('idcard', 16)} ${t('Aadhaar copy')}</button>` : ''}${f.docs && f.docs.passbook ? `<button class="btn" data-act="fdoc" data-id="${f.id}" data-k="passbook">${ico('doc', 16)} ${t('Passbook copy')}</button>` : ''}
    ${s.status === 'Active' ? `<button class="btn ${f.active ? 'bad' : ''}" data-act="fActive" data-id="${f.id}">${f.active ? t('Mark inactive') : t('Reactivate')}</button>` : ''}</div></div>`;
}
const opt = s => `<span class="opt">${t(s)}</span>`;
// mobile number is the farmer's ID (client, 1 Dec 2026): no Aadhaar; bank details optional and folded away
function sFarmerNew(s) {
  const st = STATES.includes(s.state) ? s.state : STATES[0];
  return `${sBack('farmers')}${h1(t('Register a farmer'))}
  <form id="sFarmer" novalidate>
    <div class="f"><label for="frMob">${t('Mobile number')}</label><input class="inp n" id="frMob" name="mobile" inputmode="tel" maxlength="14" autocomplete="off" placeholder="98765 43210">
      <div class="small muted">${t('The mobile number is the farmer’s ID, so each farmer needs a different number.')}</div></div>
    <div class="f"><label for="frName">${t('Farmer name')}</label><input class="inp" id="frName" name="name" autocomplete="off"></div>
    <div class="f"><label for="frVil">${t('Village')}</label><input class="inp" id="frVil" name="village" autocomplete="off"></div>
    <div class="row2"><div class="f"><label for="frState">${t('State')}</label><select class="inp" id="frState" name="state">${STATES.map(x => `<option value="${x}" ${x === st ? 'selected' : ''}>${t(x)}</option>`).join('')}</select></div>
      <div class="f"><label for="frCity">${t('City')}</label><select class="inp" id="frCity" name="city">${cityOpts(st, s.district)}</select></div></div>
    <details class="fold"><summary><span>${t('Bank details')} ${opt('optional')}</span>${ico('chevr', 18)}</summary><div class="foldin">${scanBox('pass', 'pass')}${bankFields()}</div></details>
    ${ocrCheck()}
    <button class="btn pri block" type="submit">${t('Register farmer')}</button>
  </form>`;
}
// tap a purchase or an invoice for everything about it
// purchase / invoice sheet: header (date · bill no.), one material table, then two small buttons: Document and Details
const rateTxt = (x, i) => rateMT(i.value, i.kg);
const lineTbl = x => { const L = lineItems(x); return `<section class="mcard"><table class="keep ltab mtbl"><thead><tr><th>${t('Material')}</th><th class="r">${t('Qty')}</th><th class="r">${t('Rate')}</th><th class="r">${t('Value')}</th></tr></thead><tbody>${L.map(i => `<tr><td>${esc(t(mat(i.material).en))}</td><td class="r n">${qty(i.kg)}</td><td class="r n">${rateTxt(x, i)}</td><td class="r n">${i.value ? inr(i.value) : '—'}</td></tr>`).join('')}${L.length > 1 ? `<tr class="tot"><td>${t('Total')}</td><td class="r n">${qty(sum(L, 'kg'))}</td><td></td><td class="r n">${inr(sum(L, 'value'))}</td></tr>` : ''}</tbody></table></section>`; };
const sheetBtns = (docAct, id) => `<div class="shbtns">${docAct ? `<button class="chipbtn" data-act="${docAct}" data-id="${id}">${ico('doc', 15)} ${t('Document')}</button>` : ''}<button class="chipbtn" data-act="dtT" aria-expanded="false" aria-controls="shdt">${ico('info', 15)} ${t('Details')}</button></div>`;
const sheetDetails = rows => `<section class="mcard shdt" id="shdt" hidden>${kv(rows)}</section>`;
function supBuyDw(id) {
  const x = DB.fsup.find(y => y.id === id); if (!x || x.supId !== SID()) return;
  const mono = v => `<span class="mono">${esc(v)}</span>`, dr = [x.ewb ? [t('E-way bill no.'), mono(x.ewb)] : null, x.ewbDate ? [t('Document date'), fdY(x.ewbDate)] : null, x.vehicle ? [t('Vehicle no.'), mono(x.vehicle)] : null, x.consignor ? [t('Supplier / consignor'), esc(x.consignor)] : null, x.remarks ? [t('Remarks'), esc(x.remarks)] : null];
  DWS = null;
  openDw(`${dwHead(esc(farmer(x.farmerId).name), fdY(x.date) + (x.docNo ? ' · ' + t('Bill') + ' ' + esc(x.docNo) : ''))}${lineTbl(x)}
  ${sheetBtns(x.doc ? 'supdoc' : '', x.id)}
  ${sheetDetails(dr.some(Boolean) ? dr : [[t('Remarks'), '—']])}
  ${sup(SID()).status === 'Active' ? `<button class="btn block" data-act="sgo" data-v="supNew" data-id="${x.farmerId}" data-edit="${x.id}">${t('Edit purchase')}</button>` : ''}`);
}
function supInvDw(id) {
  const i = DB.invoices.find(y => y.id === id); if (!i || i.supId !== SID()) return;
  const mono = v => `<span class="mono">${esc(v)}</span>`;
  DWS = null;
  openDw(`${dwHead(mono(i.invNo), fdY(i.date), chipT(i.status))}${lineTbl(i)}
  ${i.note && i.status !== 'Submitted' && (i.status !== 'Accepted' || i.acceptedValue < i.total) ? `<div class="note"><b>${t('Dodla says:')}</b> ${esc(i.note)}</div>` : ''}
  ${sheetBtns(i.doc ? 'supinvdoc' : '', i.id)}
  ${sheetDetails([[t('Taxable value'), inr(i.taxable)], i.gst ? [t('GST amount'), inr(i.gst)] : null, [t('Total invoice value'), inr(i.total)], i.status === 'Accepted' ? [t('Accepted'), qty(i.acceptedKg) + ' · ' + inr(i.acceptedValue)] : null, i.ewb ? [t('E-way bill no.'), mono(i.ewb)] : null, i.vehicle ? [t('Vehicle no.'), mono(i.vehicle)] : null, i.remarks ? [t('Remarks'), esc(i.remarks)] : null])}
  ${i.status === 'Clarification needed' ? `<button class="btn pri block" data-act="sgo" data-v="invNew" data-edit="${i.id}">${t('Update and resend')}</button>` : i.status === 'Submitted' && sup(SID()).status === 'Active' ? `<button class="btn block" data-act="sgo" data-v="invNew" data-edit="${i.id}">${t('Edit invoice')}</button>` : ''}`);
}
// ledger rows shared by the supplier app and the Dodla drawer (Dodla side stays in English: t() returns English for staff)
function l1Rows(sid) {
  const ev = [
    ...DB.funds.filter(f => f.supId === sid).map(f => ({ k: f.kind === 'advance' ? 'fund' : 'set', date: f.date, ts: f.ts, what: f.kind === 'advance' ? t('Funds from Dodla') : t('Settlement payment from Dodla'), ref: 'UTR ' + f.utr + (f.purpose ? ' · ' + f.purpose : ''), dr: f.amount })),
    ...DB.invoices.filter(i => i.supId === sid && i.status === 'Accepted').map(i => ({ k: 'inv', ino: i.invNo, date: i.date, ts: i.ts, what: t('Supply accepted') + ' · ' + i.invNo, ref: qty(i.acceptedKg) + ' ' + matsT(i) + (i.acceptedValue < i.total ? ' · ' + t('invoiced {a}', { a: inr(i.total) }) : ''), cr: i.acceptedValue })),
    ...DB.adjs.filter(a => a.supId === sid).map(a => ({ k: a.dir === 'credit' ? 'adjc' : 'adjd', date: a.date, ts: a.ts, what: a.dir === 'credit' ? t('Credit adjustment') : t('Debit adjustment'), ref: a.reason, cr: a.dir === 'credit' ? a.amount : 0, dr: a.dir === 'debit' ? a.amount : 0 })),
    ...(DB.srep || []).filter(r => r.supId === sid && r.status === 'Approved').map(r => ({ k: 'srep', date: r.date, ts: r.ts, what: t('Repayment to Dodla'), ref: t(r.mode) + (r.utr ? ' · ' + r.utr : ''), cr: r.amount }))
  ].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.ts - b.ts);
  let b = 0; ev.forEach(e => { b += (e.cr || 0) - (e.dr || 0); e.bal = b; }); return ev;
}
const L3TYPE = { fund: 'Funds from Dodla', adv: 'Advance given', rep: 'Repayment', own: 'Own expense' };
function l3RowDw(i) {
  const r = l3Rows(SID())[i]; if (!r) return;
  DWS = null;
  openDw(`${dwHead(esc(t(L3TYPE[r.k])) + ' · ' + (r.inn ? '+' + inr(r.inn) : '−' + inr(r.out)), fdY(r.date))}${kv([[esc(r.what), esc(r.ref)], [t('Available'), inr(r.bal)]])}`);
}
function l3Rows(sid) {
  const ev = [
    ...DB.funds.filter(f => f.supId === sid && f.kind === 'advance').map(f => ({ date: f.date, ts: f.ts, k: 'fund', what: t('Funds from Dodla'), ref: 'UTR ' + f.utr, inn: f.amount })),
    ...DB.fadv.filter(a => a.supId === sid).map(a => ({ date: a.date, ts: a.ts, k: 'adv', fid: a.farmerId, what: t('Advance to {f}', { f: farmer(a.farmerId).name }), ref: t(a.mode) + (a.utr ? ' · ' + a.utr : ''), out: a.amount })),
    ...DB.frep.filter(a => a.supId === sid).map(a => ({ date: a.date, ts: a.ts, k: 'rep', fid: a.farmerId, what: t('Repaid by {f}', { f: farmer(a.farmerId).name }), ref: t(a.mode), inn: a.amount })),
    ...ownExps(sid).map(e => ({ date: e.date, ts: e.ts, k: 'own', cat: e.cat, st: e.status, what: t('Own expense') + ' · ' + scatT(e.cat), ref: e.remarks || '', out: e.amount }))
  ].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.ts - b.ts);
  let b = 0; ev.forEach(e => { b += (e.inn || 0) - (e.out || 0); e.bal = b; }); return ev;
}
const l1Bal = b => Math.abs(b) < 1 ? t('Settled') : b > 0 ? t('Dodla owes {a}', { a: inr(b) }) : t('With supplier {a}', { a: inr(-b) });
function l1Stmt(sid) {
  const st = settle(sid);
  return stmt([[t('Funds received from Dodla'), inr(st.funds)], [t('Settlement payments from Dodla'), inr(st.paid)], [t('Supply accepted by Dodla'), qty(st.accKg) + ' · ' + inr(st.accepted)], ...(st.adjCr || st.adjDr ? [[t('Adjustments (credit − debit)'), inr(st.adjCr - st.adjDr)]] : []), [Math.abs(st.net) < 1 ? t('Position') : st.net > 0 ? t('Dodla owes the supplier') : t('Unadjusted advance with the supplier'), inr(Math.abs(st.net)), true]])
    + (st.pendN ? `<div class="small muted" style="margin-top:6px">${t('Invoices worth {a} ({n}) are not counted until Dodla accepts them.', { a: inr(st.pendVal), n: st.pendN })}</div>` : '');
}
function l3Stmt(sid) {
  const u = util(sid);
  return stmt([[t('Funds received from Dodla'), inr(u.recv)], [t('Advances given to farmers'), inr(u.advGiven)], ...(u.repaid ? [[t('Repaid by farmers'), '+ ' + inr(u.repaid)]] : []), [t('Own expenses'), inr(u.ownExp) + (u.ownPend ? ` <span class="sub">(${t('{a} awaiting approval', { a: inr(u.ownPend) })})</span>` : '')], [t('Available fund balance'), inr(u.avail), true]]);
}
// Ledger: two sub-tabs. Farmer = farmer list; Own account = use of Dodla funds
function sAccount(s) {
  let k = S.seg.acct; if (!['farmer', 'own', 'recv', 'supd', 'repd', 'ownx'].includes(k)) k = S.seg.acct = 'farmer';
  if (k === 'ownx') return ownExpList(s);
  const seg = segBar('acct', [['farmer', t('Farmer')], ['own', t('Own account')]]);
  if (k === 'farmer') return `${supPage(t('Ledger'), esc(s.trade))}${seg}${farmerList(s)}`;
  if (['recv', 'supd', 'repd'].includes(k)) return ownList(s, k);
  const st = settle(s.id), owed = -st.net, lk = (v, l) => `<button class="oplink" data-act="sgo" data-v="account" data-seg="${v}">${l}</button>`;
  let body = `<div class="fcard"><h3>${t('Account with Dodla')}</h3>${opStmt([['', lk('recv', t('Received from Dodla')), inr(st.funds + st.paid)], ['−', lk('supd', t('Supplied to Dodla')), inr(st.accepted)], ['−', lk('repd', t('Repaid to Dodla')), inr(st.repd)], ...(st.adjCr || st.adjDr ? [['−', t('Adjustments (credit − debit)'), inr(st.adjCr - st.adjDr)]] : []), owed >= 1 ? ['=', t('Outstanding to Dodla'), inr(owed)] : owed <= -1 ? ['=', t('Dodla owes you'), inr(-owed), 'amb'] : ['=', t('Settled'), inr(0)]])}
    ${st.pendN ? `<div class="small muted" style="margin-top:8px">${t('Invoices waiting for acceptance: {n} ({a})', { n: st.pendN, a: inr(st.pendVal) })}</div>` : ''}${st.repPendN ? `<div class="small muted">${t('Repayments waiting for approval: {n} ({a})', { n: st.repPendN, a: inr(st.repPendVal) })}</div>` : ''}</div>
    ${s.status === 'Active' && owed >= 1 ? `<button class="btn pri block" data-act="sgo" data-v="srepNew">${t('Repay Dodla')}</button>` : ''}
    ${ownExpCard(s)}`;
  return `${supPage(t('Ledger'), esc(s.trade))}${seg}${body}`;
}
// Own expenses: a separate section under Own account, one line per category; each line opens the date-wise list
const oxk = (k, l) => `<button class="oplink" data-act="ownx" data-k="${k}">${l}</button>`;
function ownExpCard(s) {
  const R = ownByCat(s.id), tot = sum(R, 'v');
  return `<div class="fcard"><h3>${t('Own expenses')}</h3>${opStmt([...R.map((x, i) => [i ? '+' : '', oxk(x.c.id, esc(t(x.c.en))), inr(x.v)]), ['=', oxk('', t('Total own expenses')), inr(tot)]])}
    <div class="small muted" style="margin-top:8px">${t('Your own costs. Kept apart from the account with Dodla.')}</div></div>
    ${s.status === 'Active' ? `<button class="btn block" data-act="sgo" data-v="ownNew">${ico('plus', 18)} ${t('Add own expense')}</button>` : ''}`;
}
function ownExpList(s) {
  const back = `<button class="back" data-act="sgo" data-v="account" data-seg="own">${ico('back', 18, 2.4)}${t('Back')}</button>`;
  const L = ownExps(s.id).filter(e => !S.ownCat || e.cat === S.ownCat).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts);
  return `${back}${supPage(t('Own expenses'), esc(s.trade))}<div class="mctl">${sPick('ownCat', [['', t('All categories')], ...DB.scats.map(c => [c.id, t(c.en)])], t('Category'))}</div>
  <div class="fcard">${L.length ? `<table class="keep ltab"><thead><tr><th>${t('Date')}</th><th></th><th class="r">${t('Value')}</th></tr></thead><tbody>${L.map(e => `<tr class="click" data-act="ownrow" data-k="own" data-id="${e.id}" tabindex="0"><td class="d">${fdY(e.date)}</td><td class="small">${esc(scatT(e.cat))}</td><td class="r n">${inr(e.amount)}</td></tr>`).join('')}<tr class="tot"><td>${t('Total')}</td><td></td><td class="r n">${inr(sum(L, 'amount'))}</td></tr></tbody></table>` : `<div class="empty">${t('No entries yet.')}</div>`}</div>
  ${s.status === 'Active' ? `<button class="btn pri block" data-act="sgo" data-v="ownNew">${t('Add own expense')}</button>` : ''}`;
}
// Own account lines open a date-wise list, newest first; tap a row for its details
function ownList(s, k) {
  const back = `<button class="back" data-act="sgo" data-v="account" data-seg="own">${ico('back', 18, 2.4)}${t('Back')}</button>`;
  const desc = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts;
  const L = k === 'recv' ? DB.funds.filter(f => f.supId === s.id).sort(desc).map(f => ({ act: `data-act="ownrow" data-k="recv" data-id="${f.id}"`, date: f.date, v: f.amount, sub: f.kind === 'advance' ? '' : t('Settlement payment from Dodla') }))
    : k === 'supd' ? DB.invoices.filter(i => i.supId === s.id).sort(desc).map(i => ({ act: `data-act="supinv" data-id="${i.id}"`, date: i.date, v: i.status === 'Accepted' ? i.acceptedValue : i.total, ok: i.status === 'Accepted', sub: esc(i.invNo) + (i.status === 'Accepted' ? '' : ` · <span class="pend">${i.status === 'Clarification needed' ? t('Dodla asked a question') : t(i.status === 'Submitted' ? 'Waiting' : i.status)}</span>`) }))
    : DB.srep.filter(r => r.supId === s.id).sort(desc).map(r => ({ act: `data-act="ownrow" data-k="repd" data-id="${r.id}"`, date: r.date, v: r.amount, sub: r.status === 'Approved' ? '' : `<span class="pend">${t(r.status === 'Submitted' ? 'Waiting' : r.status)}</span>` }));
  const tot = k === 'repd' ? sum(DB.srep.filter(r => r.supId === s.id && r.status === 'Approved'), 'amount') : k === 'supd' ? sum(L.filter(r => r.ok), 'v') : sum(L, 'v');
  const title = { recv: t('Received from Dodla'), supd: t('Supplied to Dodla'), repd: t('Repaid to Dodla') }[k];
  return `${back}${supPage(title, esc(s.trade))}<div class="fcard">${L.length ? `<table class="keep ltab"><thead><tr><th>${t('Date')}</th><th></th><th class="r">${t('Value')}</th></tr></thead><tbody>${L.map(r => `<tr class="click" ${r.act} tabindex="0"><td class="d">${fdY(r.date)}</td><td class="small">${r.sub}</td><td class="r n">${inr(r.v)}</td></tr>`).join('')}<tr class="tot"><td>${t('Total')}</td><td></td><td class="r n">${inr(tot)}</td></tr></tbody></table>` : `<div class="empty">${t('No entries yet.')}</div>`}</div>
  ${k === 'repd' && s.status === 'Active' && -settle(s.id).net >= 1 ? `<button class="btn pri block" data-act="sgo" data-v="srepNew">${t('Repay Dodla')}</button>` : ''}`;
}
function ownRowDw(k, id) {
  const x = (k === 'recv' ? DB.funds : k === 'own' ? DB.sexp : DB.srep).find(y => y.id === id); if (!x || x.supId !== SID()) return;
  DWS = null;
  if (k === 'own') return openDw(`${dwHead(t('Own expense') + ' · ' + inr(x.amount), fdY(x.date))}${kv([[t('Category'), esc(scatT(x.cat))], x.mode ? [t('Payment mode'), esc(t(x.mode))] : null, x.remarks ? [t('Remarks'), esc(x.remarks)] : null])}${x.photo ? `<div class="shbtns"><button class="chipbtn" data-act="expimg" data-k="ownNew" data-id="${x.id}">${ico('doc', 15)} ${t('Bill')}</button></div>` : ''}`);
  if (k === 'recv') return openDw(`${dwHead((x.kind === 'advance' ? t('Funds from Dodla') : t('Settlement payment from Dodla')) + ' · ' + inr(x.amount), fdY(x.date))}${kv([['UTR', `<span class="mono">${esc(x.utr)}</span>`], x.purpose ? [t('Purpose'), esc(x.purpose)] : null])}`);
  openDw(`${dwHead(t('Repayment to Dodla') + ' · ' + inr(x.amount), fdY(x.date), chipT(x.status === 'Submitted' ? 'Waiting for Dodla' : x.status))}${kv([[t('Payment mode'), esc(t(x.mode))], x.utr ? [t('Bank reference / UTR'), `<span class="mono">${esc(x.utr)}</span>`] : null, x.note ? [t('Dodla says:'), esc(x.note)] : null])}`);
}
function sSrepForm(s) {
  const owed = Math.max(0, -settle(s.id).net);
  return `<button class="back" data-act="sgo" data-v="account" data-seg="own">${ico('back', 18, 2.4)}${t('Back')}</button>${h1(t('Repay Dodla'))}
  <div class="small muted">${t('Outstanding to Dodla')}: <b class="n" style="color:var(--ink)">${inr(owed)}</b></div>
  <form id="sSrep" novalidate>
    <div class="row2">${rupeeIn('rdAmt', 'amount', owed || '')}${dateIn('rdDate', 'date', 'Date')}</div>
    ${modeSeg()}
    <div class="f"><label for="rdUtr">${t('Bank reference / UTR')} ${opt('optional')}</label><input class="inp mono" id="rdUtr" name="utr" autocapitalize="characters" autocomplete="off"></div>
    ${photoBox(t('Payment proof'), t('Optional · screenshot or receipt'), 'srep')}
    <button class="btn pri block" type="submit">${t('Send to Dodla for approval')}</button>
    <div class="small muted">${t('Counts against the outstanding only after Dodla approves it.')}</div></form>`;
}
// Items bought from farmers: month summary with Material and Farmer filters; a month opens bill-wise (all materials) or date-wise lines (one material)
const sPick = (key, opts, label) => `<select class="inp" data-filt="${key}" aria-label="${label}">${opts.map(([v, l]) => `<option value="${v}" ${String(S[key] || '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const buyPicks = s => `<div class="mctl">${sPick('byMat', [['', t('All materials')], ...DB.materials.map(m => [m.id, t(m.en)])], t('Material'))}${sPick('byFarm', [['', t('All farmers')], ...myFarmers().map(f => [f.id, f.name + ' · ' + f.code])], t('Farmer'))}</div>`;
const buyList = s => DB.fsup.filter(x => x.supId === s.id && (!S.byFarm || x.farmerId === S.byFarm));
const buyPart = (x, k) => S.byMat ? sum(lineItems(x).filter(i => i.material === S.byMat), i => i[k] || 0) : (k === 'kg' ? x.kg : x.value);
function sBuys(s) {
  const L = buyList(s), cur = monthOf(TODAY), ms = [0, -1, -2, -3, -4, -5].map(o => { const m = addMonths(cur, o), M = L.filter(x => monthOf(x.date) === m); return { m, kg: sum(M, x => buyPart(x, 'kg')), v: sum(M, x => buyPart(x, 'value')) }; });
  return `${sBack('home')}${supPage(t('Items bought from farmers'), esc(s.trade))}${buyPicks(s)}
  <div class="fcard"><table class="keep ltab"><thead><tr><th>${t('Month')}</th><th class="r">${t('Quantity')}</th><th class="r">${t('Value')}</th></tr></thead><tbody>
  ${ms.map(d => `<tr ${d.kg || d.v ? `class="click" data-act="sgo" data-v="buysMon" data-id="${d.m}" tabindex="0"` : ''}><td>${d.kg || d.v ? `${mlL(d.m)}` : mlL(d.m)}</td><td class="r n">${d.kg ? qty(d.kg) : '—'}</td><td class="r n">${d.v ? inrL(d.v) : '—'}</td></tr>`).join('')}
  <tr class="tot"><td>${t('Total')}</td><td class="r n">${qty(sum(ms, 'kg'))}</td><td class="r n">${inrL(sum(ms, 'v'))}</td></tr></tbody></table></div>`;
}
function sBuysMon(s) {
  const m = S.sp; if (!m) { S.sv = 'buys'; return sBuys(s); }
  const L = buyList(s).filter(x => monthOf(x.date) === m && (!S.byMat || lineItems(x).some(i => i.material === S.byMat))).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts);
  const info = id => `<button class="infobtn" data-act="supbuy" data-id="${id}" aria-label="${t('Details')}">${ico('info', 18)}</button>`;
  let tbl;
  if (!S.byMat) tbl = `<table class="keep ltab"><thead><tr><th>${t('Bill no.')}</th><th class="r">${t('Value')}</th><th></th></tr></thead><tbody>${L.map(x => `<tr><td><span class="mono">${esc(x.docNo || '—')}</span><div class="small muted">${fdY(x.date)} · ${esc(farmer(x.farmerId).name)}</div></td><td class="r n">${inr(x.value)}</td><td class="r">${info(x.id)}</td></tr>`).join('')}<tr class="tot"><td>${t('Total')}</td><td class="r n">${inr(sum(L, 'value'))}</td><td></td></tr></tbody></table>`;
  else { const R = L.flatMap(x => lineItems(x).filter(i => i.material === S.byMat).map(i => ({ x, i })));
    tbl = `<table class="keep ltab"><thead><tr><th>${t('Date')}</th><th class="r">${t('Qty')}</th><th class="r">${t('Rate')}</th><th class="r">${t('Value')}</th><th></th></tr></thead><tbody>${R.map(({ x, i }) => `<tr><td class="d">${fdY(x.date)}<div class="small muted">${esc(farmer(x.farmerId).name)}</div></td><td class="r n">${qty(i.kg)}</td><td class="r n">${rateMT(i.value, i.kg)}</td><td class="r n">${inr(i.value || 0)}</td><td class="r">${info(x.id)}</td></tr>`).join('')}<tr class="tot"><td>${t('Total')}</td><td class="r n">${qty(sum(R, r => r.i.kg || 0))}</td><td></td><td class="r n">${inr(sum(R, r => r.i.value || 0))}</td><td></td></tr></tbody></table>`; }
  return `<button class="back" data-act="sgo" data-v="buys">${ico('back', 18, 2.4)}${t('Back')}</button>${supPage(mlL(m), (S.byMat ? esc(t(mat(S.byMat).en)) : t('All materials')) + ' · ' + (S.byFarm ? esc(farmer(S.byFarm).name) : t('All farmers')))}${buyPicks(s)}
  <div class="fcard">${L.length ? tbl : `<div class="empty">${t('Nothing bought this month.')}</div>`}</div>`;
}
// My profile: opened by tapping the name and code on Home
function sProfile(s) {
  let body = '';
    body = `<div class="fcard">${kv([[t('Supplier'), esc(s.name)], [t('Trade name'), esc(s.trade)], [t('Code'), esc(s.code)], [t('Contact'), esc(s.contact) + '<br>' + esc(s.mobile)], [t('Address'), esc(s.address) + ', ' + esc(s.district)], [t('State'), esc(t(s.state))], ['GSTIN', '<span class="mono">' + esc(s.gstin || '—') + '</span>'], ['PAN', '<span class="mono">' + esc(s.pan || '—') + '</span>'], [t('Bank'), esc(s.bank.name || '—') + '<br><span class="mono">' + esc(s.bank.acct || '') + ' · ' + esc(s.bank.ifsc || '') + '</span>']])}</div>
    <div class="fcard"><h3>${t('App language')}</h3>${langButtons()}</div>
    <div class="fcard"><h3>${t('KYC documents')}</h3><div class="btnrow">${s.kyc.map((d, i) => `<button class="btn" data-act="kyc" data-id="${s.id}" data-i="${i}">${ico('doc', 16)} ${esc(t(d.type))}</button>`).join('') || `<span class="sub">${t('None uploaded')}</span>`}</div></div>
    <div class="fcard"><h3>${t('Approval history')}</h3>${histT(s.hist)}</div>`;
  return `${sBack('home')}${supPage(t('My profile'), esc(s.trade) + ' · ' + esc(s.code))}${body}`;
}

/* ---------- master supplier forms ---------- */
const rupeeIn = (id, name, val = '', label = 'Amount') => `<div class="f"><label for="${id}">${t(label)}</label><div class="rupee"><em>₹</em><input class="inp bigin n" id="${id}" name="${name}" inputmode="decimal" autocomplete="off" value="${val}"></div></div>`;
const modeSeg = (cur = 'UPI', modes = ADVMODES) => `<div class="f"><span class="lbl">${t('Payment mode')}</span><div class="seg">${modes.map(m => `<label><input type="radio" name="mode" value="${m}" ${m === cur ? 'checked' : ''}><span>${t(m)}</span></label>`).join('')}</div></div>`;
const dateIn = (id, name, label, val = TODAY) => `<div class="f"><label for="${id}">${t(label)}</label><input class="inp" type="date" id="${id}" name="${name}" value="${val}" max="${TODAY}"></div>`;
function sAdvForm(s) {
  const u = util(s.id), f = farmer(S.sp);
  return `${f ? sBack('farmer', f.id) : sBack('home')}${h1(t('Give an advance'))}
  <div class="small muted">${t('Dodla funds still with you')}: <b class="n" style="color:var(--ink)">${inr(u.avail)}</b></div>
  <form id="sAdv" novalidate>
    <div class="f"><span class="lbl">${t('Farmer')}</span>${farmerSelect(myFarmers(), S.sp)}</div>
    <div class="row2">${rupeeIn('saAmt', 'amount')}${dateIn('saDate', 'date', 'Date')}</div>
    ${modeSeg()}
    <div class="f"><label for="saPur">${t('Purpose')}</label><select class="inp" id="saPur" name="purpose">${PURPOSES.map(p => `<option value="${p}">${t(p)}</option>`).join('')}</select></div>
    <div class="f"><label for="saRem">${t('Remarks')} ${opt('optional')}</label><input class="inp" id="saRem" name="remarks"></div>
    ${photoBox(t('Payment proof'), t('Optional · screenshot or receipt'), 'adv')}
    <button class="btn pri block" type="submit">${t('Save advance')}</button></form>`;
}
// cash the farmer pays back against the advance
function sRepForm(s) {
  const f = farmer(S.sp), o = f ? fled(f.id).outstanding : 0, list = myFarmers().filter(x => fled(x.id).outstanding > 0 || (f && x.id === f.id));
  return `${f ? sBack('farmer', f.id) : sBack('home')}${h1(t('Repayment'))}
  <p class="muted" style="margin:0">${t('Money the farmer pays back against the advance. It reduces what the farmer owes and goes back into your Dodla funds.')}</p>
  <form id="sRep" novalidate>
    <div class="f"><span class="lbl">${t('Farmer')}</span>${farmerSelect(list, f ? f.id : null)}</div>
    <div class="scanstat" id="repInfo" ${f ? '' : 'hidden'}>${f ? t('Advance outstanding: {a}', { a: inr(o) }) : ''}</div>
    <div class="row2">${rupeeIn('srAmt', 'amount', o || '')}${dateIn('srDate', 'date', 'Date')}</div>
    ${modeSeg()}
    <div class="f"><label for="srRem">${t('Remarks')} ${opt('optional')}</label><input class="inp" id="srRem" name="remarks"></div>
    <button class="btn pri block" type="submit">${t('Save repayment')}</button></form>`;
}
// change log of an edited advance, newest last; the supplier and Dodla both see it
const advLog = x => advEdits(x).map(e => `<div class="editlog"><b>${t('Edited')}</b> · ${esc(e.by)} · ${fdY(new Date(e.at).toISOString().slice(0, 10))}<br>${inr(e.from)} → ${inr(e.to)}${e.fromDate && e.fromDate !== e.toDate ? ' · ' + fdY(e.fromDate) + ' → ' + fdY(e.toDate) : ''}<br>“${esc(e.note)}”</div>`).join('');
// correct a wrong farmer advance (amount, date, mode) with a reason
function sAdvEdit(s) {
  const isPay = !DB.fadv.some(a => a.id === S.edit), x = (isPay ? DB.fpay : DB.fadv).find(a => a.id === S.edit && a.supId === s.id); if (!x) { S.sv = 'account'; return sAccount(s); }
  const f = farmer(x.farmerId), modes = ADVMODES.includes(x.mode) ? ADVMODES : [...ADVMODES, x.mode];
  return `${sBack('farmer', f.id)}${h1(isPay ? t('Edit payment') : t('Edit advance'))}
  <div class="small muted">${esc(f.name)} · ${esc(f.code)}${isPay ? ' · ' + t('Paid to farmer') : ''}</div>
  <form id="sAdvEd" data-id="${x.id}" data-k="${isPay ? 'pay' : 'adv'}" novalidate>
    <div class="row2">${rupeeIn('aeAmt', 'amount', x.amount)}${dateIn('aeDate', 'date', 'Date', x.date)}</div>
    ${modeSeg(x.mode, modes)}
    <div class="f"><label for="aeWhy">${t('Reason for the change')}</label><input class="inp" id="aeWhy" name="why" placeholder="${t('e.g. typed 1,00,000 instead of 10,000')}"></div>
    <div class="small muted">${t('Required. Dodla sees this reason.')}</div>
    ${advLog(x)}
    <button class="btn pri block" type="submit">${t('Save changes')}</button></form>`;
}
function sOwnForm(s) {
  const cats = DB.scats.filter(c => c.active !== false);
  return `<button class="back" data-act="sgo" data-v="account" data-seg="own">${ico('back', 18, 2.4)}${t('Back')}</button>${h1(t('Own expense'))}
  <p class="muted" style="margin:0">${t('Your own costs such as JCB, lorry and labour. Shown under Ledger → Own account, apart from the account with Dodla.')}</p>
  <form id="sOwn" novalidate>
    <div class="f"><label for="seCat">${t('Category')}</label><select class="inp" id="seCat" name="cat">${cats.map(c => `<option value="${c.id}" ${c.id === S.ownCat ? 'selected' : ''}>${esc(t(c.en))}</option>`).join('')}</select></div>
    <div class="row2">${rupeeIn('seAmt', 'amount')}${dateIn('seDate', 'date', 'Date')}</div>
    ${modeSeg()}
    <div class="f"><label for="seRem">${t('Remarks')} ${opt('optional')}</label><input class="inp" id="seRem" name="remarks"></div>
    ${photoBox(t('Bill'), t('Optional · photo of the bill'), 'own')}
    <button class="btn pri block" type="submit">${t('Save expense')}</button></form>`;
}
function sPayForm(s) {
  const mine = myFarmers(), f = farmer(S.sp), p = f ? fled(f.id).payable : 0;
  return `${f && S.sp ? sBack('farmer', f.id) : sBack('home')}${h1(t('Pay farmer'))}
  <form id="sPay" novalidate>
    <div class="f"><span class="lbl">${t('Farmer')}</span>${farmerSelect(mine, f ? f.id : null)}</div>
    <div class="scanstat ${p ? 'warn' : ''}" id="payInfo" ${f ? '' : 'hidden'}>${f ? payDueTxt(f.id) : ''}</div>
    <div class="row2">${rupeeIn('spAmt', 'amount', p || '')}${dateIn('spDate', 'date', 'Date')}</div>
    ${modeSeg()}
    <div class="paypv" id="payPrev" hidden></div>
    <div class="f" id="payPur" hidden><label for="spPur">${t('Purpose of advance')} ${opt('optional')}</label><select class="inp" id="spPur" name="purpose">${PURPOSES.map(x => `<option value="${x}">${t(x)}</option>`).join('')}</select></div>
    <div class="f"><label for="spRem">${t('Remarks')} ${opt('optional')}</label><input class="inp" id="spRem" name="remarks"></div>
    ${photoBox(t('Payment proof'), t('Optional'), 'pay')}
    <button class="btn pri block" type="submit">${t('Save payment')}</button></form>`;
}
const payDueTxt = fid => { const p = fled(fid).payable; return p ? t('Owed to farmer for items supplied: {a}', { a: inr(p) }) : t('Nothing is owed to this farmer for supply. The payment will be an advance.'); };
// live preview of how the payment will be recorded
function payPreview() {
  const box = $('#payPrev'); if (!box) return;
  const fid = ($('#dwFarmer') || {}).value, amt = num(($('#spAmt') || {}).value), pur = $('#payPur');
  if (!fid || !amt) { box.hidden = true; if (pur) pur.hidden = true; return; }
  const p = fled(fid).payable, sup = Math.min(p, amt), adv = amt - sup, fundsIn = Math.max(0, util(SID()).avail), over = adv > fundsIn + .5;
  box.hidden = false; if (pur) pur.hidden = !adv;
  box.innerHTML = `<div class="small">${t('This payment will be recorded as')}</div>${sup ? `<div><span>${t('Against items supplied')}</span><b class="n">${inr(sup)}</b></div>` : ''}${adv ? `<div class="adv"><span>${t('New advance (from Dodla funds)')}</span><b class="n">${inr(adv)}</b></div>` : ''}${sup && p - sup >= 1 ? `<div class="adv"><span>${t('Still owed to farmer after this')}</span><b class="n">${inr(p - sup)}</b></div>` : ''}${adv ? `<div class="${over ? 'bad' : 'adv'}"><span>${t('Dodla funds with you')}</span><b class="n">${inr(fundsIn)}</b></div>${over ? `<div class="bad"><span>${fundsIn < 1 ? t('No Dodla funds are with you, so you cannot give an advance. Ask Dodla to send funds first.') : t('Only {a} of Dodla funds is with you. The advance part cannot be more than that.', { a: inr(fundsIn) })}</span></div>` : ''}` : ''}`;
}
// material lines: each has its own material, quantity, unit, rate and value; the first line keeps the ids the scanner fills
const mline = (p, it = {}, first = false) => { const id = k => first ? ` id="${p}${k}"` : ''; return `<div class="mline">
  <div class="mlhead"><select class="inp" name="m_mat"${id('Mat')} aria-label="${t('Raw material')}">${DB.materials.map(m => `<option value="${m.id}" ${it.material === m.id ? 'selected' : ''}>${esc(t(m.en))}</option>`).join('')}</select><button type="button" class="mldel" data-act="mlDel" aria-label="${t('Remove')}">${ico('x', 18)}</button></div>
  <div class="mlgrid"><label>${t('Quantity')}<input class="inp n" name="m_qty"${id('Qty')} inputmode="decimal" value="${it.qty || ''}"></label><label>${t('Unit')}<select class="inp" name="m_unit"${id('Unit')}>${UNITS.map(u => `<option value="${u}" ${it.unit === u ? 'selected' : ''}>${t(u)}</option>`).join('')}</select></label>
  <label>${t('Rate per unit')}<input class="inp n" name="m_rate"${id('Rate')} inputmode="decimal" value="${it.rate || ''}"></label><label>${t('Value ₹')}<input class="inp n" name="m_val"${id('Value')} inputmode="decimal" value="${it.value || ''}" ${it.value && Math.abs(it.value - (it.qty || 0) * (it.rate || 0)) > Math.max(1, it.value * .005) ? 'data-manual="1"' : ''}></label></div></div>`; };
const mlines = (p, items) => `<div class="mlines" id="${p}Lines"><span class="lbl">${t('Materials')}</span>${items.map((it, i) => mline(p, it, i === 0)).join('')}
  <button type="button" class="btn block mladd" data-act="mlAdd" data-p="${p}">${ico('plus', 18)} ${t('Add another material')}</button><div class="mltot" id="${p}Tot" hidden></div></div>`;
// read the lines back; totals are worked out from them
const readLines = form => [...form.querySelectorAll('.mline')].map(l => { const v = n => l.querySelector(`[name=${n}]`).value; const q = num(v('m_qty')), unit = v('m_unit'); return { material: v('m_mat'), qty: q, unit, kg: toKg(q, unit), rate: num(v('m_rate')), value: num(v('m_val')) }; }).filter(x => x.qty || x.value);
function mlRecalc(form) {
  if (!form) return; const L = readLines(form), box = form.querySelector('.mltot'), kg = sum(L, 'kg'), val = sum(L, 'value');
  if (box) { box.hidden = form.querySelectorAll('.mline').length < 2 && !val; box.innerHTML = `<span>${t('Total')}</span><b class="n">${qty(kg)}${val ? ' · ' + inr(val) : ''}</b>`; }
  const tx = form.querySelector('#ivTaxable');
  if (tx && !tx.dataset.manual && val) { tx.value = Math.round(val); const tt = form.querySelector('#ivTotal'); if (tt && !tt.dataset.manual) tt.value = Math.round(val + num(form.querySelector('#ivGst').value)); }
  if (form.id === 'sSup') supPreview();
}
function sSupForm(s) {
  const e = S.edit ? DB.fsup.find(x => x.id === S.edit && x.supId === s.id) : null, f = farmer(e ? e.farmerId : S.sp);
  return `${f ? sBack('farmer', f.id) : sBack('home')}${h1(e ? t('Edit purchase') : t('Record items bought'))}
  <p class="muted" style="margin:0">${e ? t('Change what is wrong and save. The farmer’s statement is worked out again.') : t('Nothing is saved until you check the details and press Save.')}</p>
  <form id="sSup" ${e ? `data-edit="${e.id}"` : ''} novalidate>
    ${e ? '' : `${scanBox('fewb', 'fsup')}<div class="scanstat" id="suMatch" hidden></div>`}
    <div class="f"><span class="lbl">${t('Farmer')}</span>${farmerSelect(myFarmers(), f ? f.id : null)}</div>
    ${dateIn('suDate', 'date', 'Supply date', e ? e.date : TODAY)}
    ${mlines('su', e ? lineItems(e) : [{ material: f && f.crop }])}
    <div class="scanstat" id="supPrev" hidden></div>
    <div class="f"><label for="suRem">${t('Remarks')} ${opt('optional')}</label><input class="inp" id="suRem" name="remarks" value="${e ? esc(e.remarks || '') : ''}"></div>
    ${e ? '' : ocrCheck()}
    <button class="btn pri block" type="submit">${e ? t('Save changes') : t('Save purchase')}</button></form>`;
}
function supPreview() {
  const box = $('#supPrev'); if (!box) return;
  const fid = ($('#dwFarmer') || {}).value, v = sum(readLines($('#sSup')), 'value');
  if (!fid || !v || $('#sSup').dataset.edit) { box.hidden = true; return; }
  const lg = fled(fid), bal = lg.outstanding - lg.payable, adj = Math.min(v, Math.max(bal, 0)), extra = v - adj, f = esc(farmer(fid).name);
  box.hidden = false; box.className = 'scanstat ' + (extra ? 'ok' : '');
  box.innerHTML = (lg.outstanding ? t('{f} has {a} advance outstanding.', { f, a: inr(lg.outstanding) }) : t('{f} has no advance outstanding.', { f }))
    + (lg.payable ? ' ' + t('{a} is already payable.', { a: inr(lg.payable) }) : '')
    + '<br>' + t('This supply recovers {a}.', { a: '<b>' + inr(adj) + '</b>' })
    + (extra ? ' ' + t('{a} becomes payable to the farmer.', { a: '<b>' + inr(extra) + '</b>' }) : '')
    + (bal - v > 0 ? ' ' + t('{a} of the advance stays outstanding.', { a: inr(bal - v) }) : '');
}
function sInvForm(s) {
  let i = S.edit ? DB.invoices.find(x => x.id === S.edit && x.supId === s.id) : null; if (i && !['Submitted', 'Clarification needed'].includes(i.status)) i = null; // accepted or rejected invoices cannot be changed by the supplier
  const v = (k, d = '') => esc(i ? i[k] : d), clar = i && i.status === 'Clarification needed';
  return `${sBack('home')}${h1(clar ? t('Update invoice') : i ? t('Edit invoice') : t('Submit a sales invoice'))}
  ${clar ? `<div class="note"><b>${t('Dodla says:')}</b> ${esc(i.note)}</div>` : i ? `<p class="muted" style="margin:0">${t('You can change the invoice until Dodla accepts it.')}</p>` : `<p class="muted" style="margin:0">${t('For items you sent to Dodla. Attach the invoice, check the details, then submit.')}</p>`}
  <form id="sInv" novalidate>
    ${i ? '' : scanBox('inv', 'inv')}
    <div class="row2"><div class="f"><label for="ivNo">${t('Invoice no.')}</label><input class="inp mono" id="ivNo" name="invNo" value="${v('invNo')}"></div>${dateIn('ivDate', 'date', 'Invoice date', i ? i.date : TODAY)}</div>
    ${mlines('iv', i ? invLines(i) : [{}])}
    <div class="f"><label for="ivRem">${clar ? t('Your reply') : t('Remarks') + ' ' + opt('optional')}</label><input class="inp" id="ivRem" name="remarks" value="${i && !clar ? v('remarks') : ''}"></div>
    ${i ? '' : ocrCheck()}
    <button class="btn pri block" type="submit">${clar ? t('Resend to Dodla') : i ? t('Save changes') : t('Submit to Dodla')}</button></form>`;
}
function sPlanForm(s) {
  return `${sBack('home')}${h1(t('Monthly supply plan'))}
  <p class="muted" style="margin:0">${t('How much you expect to send to Dodla. Saving a plan for the same month and material replaces it.')}</p>
  <form id="sPlan" novalidate>
    <div class="row2"><div class="f"><label for="plM">${t('Month')}</label><input class="inp" type="month" id="plM" name="month" value="${addMonths(monthOf(TODAY), 1)}"></div><div class="f"><label for="plMat">${t('Raw material')}</label><select class="inp" id="plMat" name="material">${DB.materials.map(m => `<option value="${m.id}">${esc(t(m.en))}</option>`).join('')}</select></div></div>
    <div class="f"><label for="plQty">${t('Expected quantity (MT)')}</label><input class="inp bigin n" style="padding-left:14px" id="plQty" name="mt" inputmode="decimal"></div>
    <div class="f"><label for="plNote">${t('Note')} ${opt('optional')}</label><input class="inp" id="plNote" name="note"></div>
    <button class="btn pri block" type="submit">${t('Save plan')}</button></form>`;
}
