
/* ======================= DODLA (management, accounts, admin) ======================= */
const liveSup = () => DB.suppliers.filter(x => x.status === 'Active' || x.status === 'Suspended');
const supRow = x => ({ s: x, u: util(x.id), st: settle(x.id), fr: farmRoll(x.id) });
const posCell = st => !st.funds && !st.paid && !st.accepted && !st.adjCr && !st.adjDr ? '<span class="sub">No transactions yet</span>' : posChip(st.net);
const filt = (key, opts) => `<div class="chips">${opts.map(([v, l, n]) => `<button class="fchip" data-act="filt" data-k="${key}" data-v="${v}" aria-pressed="${S[key] === v}">${l}${n != null ? ' · ' + n : ''}</button>`).join('')}</div>`;
const dlBtns = (what, id = '') => `<details class="dlmenu"><summary class="btn dlbtn" aria-label="Download" title="Download">${ico('download', 18)}</summary><div class="dlpop" role="menu"><button role="menuitem" data-act="dl" data-w="${what}" data-id="${id}" data-f="xlsx">Excel <span>.xlsx</span></button><button role="menuitem" data-act="dl" data-w="${what}" data-id="${id}" data-f="csv">CSV <span>.csv</span></button></div></details>`;
const supSelect = (sel, name = 'sid', list = liveSup()) => `<select class="inp" name="${name}" id="dwSup">${list.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.name)} · ${esc(x.code)}${x.status !== 'Active' ? ' (' + x.status.toLowerCase() + ')' : ''}</option>`).join('')}</select>`;

// everything waiting on Dodla staff, shown from the bell in the header
function attnItems() {
  const R = liveSup().map(supRow), cnt = st => DB.suppliers.filter(x => x.status === st).length, owes = R.filter(x => x.st.net >= 1);
  const cur = monthOf(TODAY), dd = parse(TODAY).getDate() / new Date(parse(TODAY).getFullYear(), parse(TODAY).getMonth() + 1, 0).getDate();
  const behind = DB.suppliers.filter(x => x.status === 'Active').map(x => ({ x, m: supplyMonth(cur, x.id) })).filter(o => o.m.expected && o.m.supplied < o.m.expected * dd * .6);
  const invS = DB.invoices.filter(i => i.status === 'Submitted'), sexS = DB.sexp.filter(e => e.status === 'Submitted'), fexR = DB.fexp.filter(e => e.status === 'Reported');
  const attn = [
    [cnt('Pending'), 'var(--amber)', 'Master supplier registrations', 'waiting for approval', 'Check GSTIN, PAN, bank and KYC documents', 'suppliers', 'data-ms="Pending"'],
    [DB.srep.filter(r => r.status === 'Submitted').length, 'var(--accent)', 'Repayments from master suppliers', 'waiting for approval', inr(sum(DB.srep.filter(r => r.status === 'Submitted'), 'amount')) + ' to confirm against bank credit', 'funds', ''],
    [invS.length, 'var(--accent)', 'Sales invoices', 'waiting for acceptance', inr(sum(invS, 'total')) + ' invoiced, not yet in the settlement', 'invoices', ''],
    [0, '', '', '', '', '', ''],
    [behind.length, 'var(--bad)', 'Supply plans', 'behind this month', behind.map(o => o.x.trade).join(', '), 'procurement', ''],
    [owes.length, 'var(--warn)', 'Settlements', owes.length === 1 ? 'supplier is owed money by Dodla' : 'suppliers are owed money by Dodla', inr(sum(owes, x => x.st.net)) + ' for accepted supply above funds sent', 'funds', 'data-fp="owes"']
  ].filter(a => a[0]);
  return attn;
}
function attnDw() {
  const attn = attnItems();
  openDw(`${dwHead('Needs attention', attn.length ? plural(sum(attn, a => a[0]), 'item waiting', 'items waiting') : 'Nothing waiting on you')}<section class="card"><div class="attn">${attn.length ? attn.map(a => `<button data-act="tab" data-v="${a[5]}" ${a[6]} aria-label="${a[2]}: ${a[0]} ${a[3]}"><span class="dot" style="background:${a[1]}"></span><span class="mid"><span class="albl">${a[2]}</span><span class="awhat"><b class="n">${a[0]}</b> ${a[3]}</span><span class="sub">${esc(a[4])}</span></span><span class="chev" aria-hidden="true">›</span></button>`).join('') : '<div class="empty">Nothing waiting on you.</div>'}</div></section>`);
}
function settingsDw() {
  openDw(`${dwHead('Settings', 'Admin only')}
  <button class="fcard" data-act="tab" data-v="users"><div class="top2"><div><b style="font-size:16px">${ico('users', 18)} Users</b><div class="small muted">Dodla staff accounts, roles and passwords</div></div><span class="chev">›</span></div></button>
  <button class="fcard" data-act="tab" data-v="masters"><div class="top2"><div><b style="font-size:16px">${ico('ledger', 18)} Masters</b><div class="small muted">Raw materials, expense categories, Dodla bank accounts</div></div><span class="chev">›</span></div></button>`);
}
const REPORT_VIEWS = ['reports', 'suppliers', 'farmers', 'review', 'invoices', 'procurement', 'purchases', 'ledgers'];
const crumb = () => `<button class="back" data-act="tab" data-v="reports">${ico('back', 18, 2.4)}Reports</button>`;
const cb = (v, attrs) => `<button class="cellbtn" ${attrs}>${v}</button>`;
function mOverview() {
  const R = liveSup().map(supRow), cnt = st => DB.suppliers.filter(x => x.status === st).length;
  const disb = sum(R, x => x.u.recv), toF = sum(R, x => x.u.toFarmers), own = sum(R, x => x.u.ownExp), avail = sum(R, x => x.u.avail), paid = sum(R, x => x.st.paid);
  const acc = sum(R, x => x.st.accepted), accKg = sum(R, x => x.st.accKg), pend = sum(R, x => x.st.pendVal);
  const owes = R.filter(x => x.st.net >= 1), withS = R.filter(x => x.st.net <= -1), fr = farmRoll(null);
  const cur = monthOf(TODAY), mc = supplyMonth(cur);
  return `
  <div class="pagehead"><div><h2>Good ${new Date().getHours() < 12 ? 'morning' : 'afternoon'}, ${esc(me().name.split(' ')[0])}</h2><p>${cb(plural(cnt('Active'), 'active master supplier', 'active master suppliers'), 'data-act="tab" data-v="suppliers" data-ms="Active"')} · ${cb(plural(fr.active, 'farmer', 'farmers') + ' under them', 'data-act="tab" data-v="farmers"')} · ${fd(TODAY)}</p></div>
    ${can('pay') ? '<div class="btnrow"><button class="btn pri" data-act="mform" data-form="fund" data-kind="advance">Send funds to a supplier</button></div>' : ''}</div>
  <div class="kpis">
    <button class="kpi" data-act="tab" data-v="suppliers"><div class="k">Master suppliers</div><div class="v n">${DB.suppliers.length}</div><div class="s">${cnt('Active')} active · ${cnt('Pending')} waiting · ${cnt('Suspended') + cnt('Rejected')} inactive</div></button>
    <button class="kpi" data-act="tab" data-v="funds"><div class="k">Funds disbursed</div><div class="v n">${inrL(disb)}</div><div class="s">${paid ? '+ ' + inrL(paid) + ' settlement payments' : 'lump-sum advances'}</div></button>
    <button class="kpi" data-act="tab" data-v="funds"><div class="k">Given to farmers</div><div class="v n">${inrL(toF)}</div></button>
    <button class="kpi" data-act="tab" data-v="funds"><div class="k">Available with suppliers</div><div class="v n">${inrL(avail)}</div><div class="s">after farmer advances and own expenses</div></button>
    <button class="kpi" data-act="tab" data-v="invoices" data-inv="Accepted"><div class="k">Supply accepted by Dodla</div><div class="v n">${inrL(acc)}</div><div class="s">${qty(accKg)}${pend ? ' · ' + inrL(pend) + ' awaiting acceptance' : ''}</div></button>
    <button class="kpi" data-act="tab" data-v="funds" data-fp="${withS.length ? 'with' : 'all'}"><div class="k">Settlement position</div><div class="v n">${inrL(sum(withS, x => -x.st.net))}</div><div class="s">advance still with ${plural(withS.length, 'supplier', 'suppliers')}${owes.length ? ` · Dodla owes ${inrL(sum(owes, x => x.st.net))} to ${owes.length}` : ''}</div></button>
  </div>
  ${fundCard()}
  ${momCard()}
  <section class="card chart"><div class="card-h chart-h"><div><h3>Supplied to Dodla · last 12 months</h3><span class="sub">Actuals in MT. Hover for details, click a month for its invoices</span></div>${chartStats()}</div>${supplyChart()}</section>
  `;
}
/* ---------- funds month on month (same rule as the fund-use ledger: available = funds − farmer advances − own expenses) ---------- */
const FUNDK = { disb: 'Funds disbursed', util: 'Funds utilised', avail: 'Funds available' };
function fundEntries(sid) {
  const ok = x => !sid || x.supId === sid;
  return [
    ...DB.funds.filter(f => ok(f) && f.kind === 'advance').map(f => ({ k: 'disb', date: f.date, ts: f.ts, amt: f.amount, supId: f.supId, what: 'Funds sent by Dodla', ref: 'UTR ' + f.utr + (f.purpose ? ' · ' + f.purpose : ''), act: `data-act="msup" data-id="${f.supId}" data-t="l3"` })),
    ...DB.fadv.filter(ok).map(a => ({ k: 'util', date: a.date, ts: a.ts, amt: a.amount, supId: a.supId, what: 'Advance to ' + farmer(a.farmerId).name, ref: a.mode + (a.utr ? ' · ' + a.utr : ''), act: `data-act="mfarmer" data-id="${a.farmerId}"` })),
    ...DB.frep.filter(ok).map(a => ({ k: 'util', date: a.date, ts: a.ts, amt: -a.amount, supId: a.supId, what: 'Returned by ' + farmer(a.farmerId).name, ref: a.mode, act: `data-act="mfarmer" data-id="${a.farmerId}"` })),
    ...(DB.sexp || []).filter(e => ok(e) && e.status !== 'Rejected').map(e => ({ k: 'util', date: e.date, ts: e.ts, amt: e.amount, supId: e.supId, what: 'Own expense · ' + scat(e.cat).en, ref: e.remarks || '', act: `data-act="msup" data-id="${e.supId}" data-t="l3"` }))
  ];
}
function fundMonth(m, sid, E = fundEntries(sid)) {
  const inM = e => monthOf(e.date) === m, disb = sum(E.filter(e => e.k === 'disb' && inM(e)), 'amt'), util = sum(E.filter(e => e.k === 'util' && inM(e)), 'amt');
  const avail = sum(E.filter(e => monthOf(e.date) <= m), e => e.k === 'disb' ? e.amt : -e.amt);
  return { m, disb, util, avail, open: avail - disb + util };
}
// same layout and behaviour as the month-on-month procurement card, with one three-way switch
function fundCard() {
  const cur = monthOf(TODAY), ms = [-5, -4, -3, -2, -1, 0].map(o => addMonths(cur, o)), k = FUNDK[S.seg.fmo] ? S.seg.fmo : 'disb', isA = k === 'avail';
  const cell = (d, sid) => { const v = d[k]; return `<td class="r">${v ? cb(inrL(v), `data-act="fundm" data-m="${d.m}" data-id="${sid || ''}" data-k="${k}"`) : '<span class="sub">—</span>'}</td>`; };
  // disbursed and utilised add up over the months; available is a balance, so the last column is the balance now
  const totOf = ds => isA ? ds[ds.length - 1].avail : sum(ds, k);
  const line = (label, sid, ds, cls = '') => { const tot = totOf(ds); return `<tr class="${cls}"><td class="nm">${label}</td>${ds.map(d => cell(d, sid)).join('')}<td class="r"><b ${tot < 0 ? 'style="color:var(--bad)"' : ''}>${tot ? inrL(tot) : '—'}</b></td></tr>`; };
  const rows = liveSup().map(x => { const E = fundEntries(x.id); return line(cb(esc(x.trade), `data-act="msup" data-id="${x.id}" data-t="l3"`), x.id, ms.map(m => fundMonth(m, x.id, E))); });
  const E0 = fundEntries(null);
  const desc = { disb: 'Funds Dodla sent to each master supplier', util: 'Given to farmers as advances plus suppliers’ own expenses', avail: 'Balance of Dodla funds still with each master supplier at the end of the month' }[k];
  return `<section class="card"><div class="card-h mom-h"><div><h3>Funds month on month</h3><span class="sub">${desc}. Click a number for its transactions.</span></div>
    <div class="btnrow mom-ctl">${segBar('fmo', [['disb', 'Funds disbursed'], ['util', 'Funds utilised'], ['avail', 'Funds available']])}</div></div>
    <div class="tablewrap"><table class="mom"><thead><tr><th>Master supplier</th>${ms.map(m => `<th class="r">${cb(mmy(m) + (m === cur ? ' · now' : ''), `data-act="fundm" data-m="${m}" data-k="${k}"`)}</th>`).join('')}<th class="r">${isA ? 'Balance now' : '6 months'}</th></tr></thead><tbody>
    ${rows.join('')}${line('All master suppliers', '', ms.map(m => fundMonth(m, null, E0)), 'tot')}</tbody></table></div>
    <div class="btnrow" style="margin-top:10px"><button class="linkbtn" data-act="tab" data-v="funds">Full funds position ›</button><button class="linkbtn" data-act="tab" data-v="ledgers">Supplier ledgers ›</button></div></section>`;
}
// drill-down for one month: all suppliers or one supplier
function dwFundMonth(m, sid, k = 'disb') {
  DWS = ['fundm', m, k, sid];
  const s = sid ? sup(sid) : null, E = fundEntries(sid), d = fundMonth(m, sid, E), byDate = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts;
  const seg = `<div class="portal segbar" role="group">${Object.entries(FUNDK).map(([kk, l]) => `<button data-act="fundm" data-m="${m}" data-id="${sid || ''}" data-k="${kk}" aria-pressed="${k === kk}">${l}</button>`).join('')}</div>`;
  const nav = `<div class="btnrow" style="justify-content:space-between;flex-direction:row">${[addMonths(m, -1), addMonths(m, 1)].map((mm, i) => `<button class="linkbtn" data-act="fundm" data-m="${mm}" data-id="${sid || ''}" data-k="${k}">${i ? mmy(mm, 'en', true) + ' ›' : '‹ ' + mmy(mm, 'en', true)}</button>`).join('')}</div>`;
  const list = E.filter(e => monthOf(e.date) === m && (k === 'avail' || e.k === k)).sort(byDate);
  let body = k === 'avail' ? kv([['Available at the start of the month', inr(d.open)], ['+ Funds disbursed', inr(d.disb)], ['− Funds utilised', inr(d.util)], ['Available at the end of the month', `<span ${d.avail < 0 ? 'style="color:var(--bad)"' : ''}>${inr(d.avail)}</span>`]])
    : kv([[FUNDK[k], inr(d[k])], ['Entries', String(list.length)]]);
  if (!sid) body += `<section class="card"><div class="card-h"><h3>By master supplier</h3></div><div class="tablewrap"><table><thead><tr><th>Master supplier</th><th class="r">Disbursed</th><th class="r">Utilised</th><th class="r">Available</th></tr></thead><tbody>${liveSup().map(x => { const dd = fundMonth(m, x.id); return `<tr class="click" data-act="fundm" data-m="${m}" data-id="${x.id}" data-k="${k}" tabindex="0"><td class="nm">${esc(x.name)}</td><td class="r">${inr(dd.disb)}</td><td class="r">${inr(dd.util)}</td><td class="r" ${dd.avail < 0 ? 'style="color:var(--bad)"' : ''}>${inr(dd.avail)}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  body += `<section class="card"><div class="card-h"><h3>Transactions</h3></div><div class="tablewrap"><table><thead><tr><th>Date</th>${sid ? '' : '<th>Master supplier</th>'}<th>Entry</th><th class="r">Disbursed</th><th class="r">Utilised</th></tr></thead><tbody>${list.map(e => `<tr class="click" ${e.act} tabindex="0"><td>${fd(e.date)}</td>${sid ? '' : `<td>${esc(sup(e.supId).trade)}</td>`}<td class="nm">${esc(e.what)}<div class="sub">${esc(e.ref)}</div></td><td class="r">${e.k === 'disb' ? inr(e.amt) : ''}</td><td class="r">${e.k === 'util' ? inr(e.amt) : ''}</td></tr>`).join('') || `<tr><td colspan="${sid ? 4 : 5}" class="empty">No transactions this month.</td></tr>`}</tbody></table></div></section>`;
  const sub = s ? `<button class="linkbtn" data-act="msup" data-id="${s.id}" data-t="l3">${esc(s.name)} ›</button> · <button class="linkbtn" data-act="fundm" data-m="${m}" data-k="${k}">all master suppliers ›</button>` : 'All master suppliers';
  openDw(`${dwHead(mmy(m, 'en', true) + ' · funds', sub)}${seg}${nav}${body}`, true);
}
// month-on-month table by master supplier: procurement (bought from farmers) or supply (sent to Dodla)
function momCard() {
  const cur = monthOf(TODAY), ms = [-5, -4, -3, -2, -1, 0].map(o => addMonths(cur, o)), isP = false, isV = S.seg.momU === 'val', k = isP ? 'proc' : 'sup';
  const val = d => isP ? (isV ? d.procVal : d.procKg) : (isV ? d.invVal : d.supplied);
  const fmt = v => isV ? inrL(v) : qty(v);
  const cell = (d, sid) => { const v = val(d), p = !isP && d.expected ? `<div class="sub">${pct(d.supplied, d.expected)}% of plan</div>` : ''; return `<td class="r">${v ? cb(fmt(v), `data-act="mmonth" data-m="${d.m}" data-id="${sid || ''}" data-k="${k}"`) : '<span class="sub">—</span>'}${p}</td>`; };
  const line = (label, sid, ds, cls = '') => { const tot = sum(ds, val); return `<tr class="${cls}"><td class="nm">${label}</td>${ds.map(d => cell(d, sid)).join('')}<td class="r"><b>${tot ? fmt(tot) : '—'}</b></td></tr>`; };
  const rows = liveSup().map(x => line(cb(esc(x.trade), `data-act="msup" data-id="${x.id}"`), x.id, ms.map(m => supplyMonth(m, x.id))));
  return `<section class="card"><div class="card-h mom-h"><div><h3>Month on month</h3><span class="sub">${isP ? 'Bought by master suppliers from their farmers' : 'Supplied to Dodla'}. Click a number for its transactions.</span></div>
    <div class="btnrow mom-ctl">${segBar('momU', [['kg', 'Quantity'], ['val', 'Value']])}</div></div>
    <div class="tablewrap"><table class="mom"><thead><tr><th>Master supplier</th>${ms.map(m => `<th class="r">${cb(mmy(m) + (m === cur ? ' · now' : ''), `data-act="mmonth" data-m="${m}" data-k="${k}"`)}</th>`).join('')}<th class="r">6 months</th></tr></thead><tbody>
    ${rows.join('')}${line('All master suppliers', '', ms.map(m => supplyMonth(m)), 'tot')}</tbody></table></div>
    <div class="btnrow" style="margin-top:10px"><button class="linkbtn" data-act="tab" data-v="procurement">Full procurement report ›</button>${isP ? '<button class="linkbtn" data-act="tab" data-v="purchases">All purchases from farmers ›</button>' : '<button class="linkbtn" data-act="tab" data-v="invoices" data-inv="all">All invoices to Dodla ›</button>'}</div></section>`;
}
// drill-down for one month, for all suppliers or one supplier
function dwMonth(m, sid, kind = 'sup') {
  kind = 'sup'; // Dodla staff no longer see bought-from-farmers figures (client, 1 Dec)
  DWS = ['month', m, kind, sid];
  const s = sid ? sup(sid) : null, d = supplyMonth(m, sid), cur = monthOf(TODAY), byDate = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts;
  const seg = '', segOld = `<div class="portal segbar" role="group">${[['proc', 'Bought from farmers'], ['sup', 'Supplied to Dodla']].map(([k, l]) => `<button data-act="mmonth" data-m="${m}" data-id="${sid || ''}" data-k="${k}" aria-pressed="${kind === k}">${l}</button>`).join('')}</div>`;
  const nav = `<div class="btnrow" style="justify-content:space-between;flex-direction:row">${[addMonths(m, -1), addMonths(m, 1)].map((mm, i) => i && mm > monthOf(TODAY) ? '<span></span>' : `<button class="linkbtn" data-act="mmonth" data-m="${mm}" data-id="${sid || ''}" data-k="${kind}">${i ? mmy(mm, 'en', true) + ' ›' : '‹ ' + mmy(mm, 'en', true)}</button>`).join('')}</div>`;
  let body = '';
  if (kind === 'proc') {
    const list = DB.fsup.filter(x => monthOf(x.date) === m && (!sid || x.supId === sid)).sort(byDate);
    body = kv([['Bought from farmers', qty(d.procKg)], ['Purchase value', inr(d.procVal)]]);
    if (!sid) body += `<section class="card"><div class="card-h"><h3>By master supplier</h3></div><div class="tablewrap"><table><thead><tr><th>Master supplier</th><th class="r">Quantity</th><th class="r">Value</th></tr></thead><tbody>${liveSup().map(x => { const dd = supplyMonth(m, x.id); return `<tr class="click" data-act="mmonth" data-m="${m}" data-id="${x.id}" data-k="proc" tabindex="0"><td class="nm">${esc(x.name)}</td><td class="r">${qty(dd.procKg)}</td><td class="r">${inr(dd.procVal)}</td></tr>`; }).join('')}</tbody></table></div></section>`;
    // the purchase-by-purchase list was removed at the client's request (1 Dec); totals and the by-supplier table stay
  } else {
    const list = DB.invoices.filter(i => monthOf(i.date) === m && (!sid || i.supId === sid)).sort(byDate), acc = list.filter(i => i.status === 'Accepted');
    body = kv([['Supplied to Dodla', qty(d.supplied)]]);
    if (!sid) body += `<section class="card"><div class="card-h"><h3>By master supplier</h3></div><div class="tablewrap"><table><thead><tr><th>Master supplier</th><th class="r">Supplied</th><th class="r">Invoice value</th></tr></thead><tbody>${liveSup().map(x => { const dd = supplyMonth(m, x.id); return `<tr class="click" data-act="mmonth" data-m="${m}" data-id="${x.id}" data-k="sup" tabindex="0"><td class="nm">${esc(x.name)}</td><td class="r">${qty(dd.supplied)}</td><td class="r">${inr(dd.invVal)}</td></tr>`; }).join('')}</tbody></table></div></section>`;
    // the invoice-by-invoice list and the invoice value / accepted cards were removed at the client's request (1 Dec)
  }
  const sub = s ? `<button class="linkbtn" data-act="msup" data-id="${s.id}">${esc(s.name)} ›</button> · <button class="linkbtn" data-act="mmonth" data-m="${m}" data-k="${kind}">all master suppliers ›</button>` : 'All master suppliers';
  openDw(`${dwHead(mmy(m, 'en', true), sub)}${seg}${nav}${body}`, true);
}

/* ---------- reports: one page that lists every detailed report ---------- */
function mReports() {
  const cur = monthOf(TODAY), mc = supplyMonth(cur), cnt = st => DB.suppliers.filter(x => x.status === st).length;
  const pendE = DB.sexp.filter(e => e.status === 'Submitted').length, pendI = DB.invoices.filter(i => i.status === 'Submitted').length;
  const card = (v, title, desc, stat, warn) => `<button class="rcard" data-act="tab" data-v="${v}"><span class="mid"><b>${title}</b><span class="small muted">${desc}</span></span><span class="rstat n${warn ? ' warn' : ''}">${stat}</span><span class="chev" aria-hidden="true">›</span></button>`;
  const group = (h, cards) => `<section class="rgroup"><h3>${h}</h3><div class="rgrid">${cards.join('')}</div></section>`;
  return `<div class="pagehead"><div><h2>Reports</h2><p>Every detailed report in one place. Items waiting for a decision are also under the bell at the top.</p></div></div>
  ${group('Master suppliers and farmers', [
    card('suppliers', 'Master suppliers', 'Registrations, approval, status, KYC, sign-in', plural(cnt('Active'), 'active', 'active') + (cnt('Pending') ? ' · ' + cnt('Pending') + ' waiting' : ''), cnt('Pending')),
    card('farmers', 'Farmers', 'Every farmer’s advance, supplies, recovery and expenses', plural(DB.farmers.length, 'farmer', 'farmers'))])}
  ${group('Procurement and supply', [
    card('procurement', 'Procurement month by month', 'Supplied to Dodla, month by month', qty(mc.supplied) + ' this month'),
    card('invoices', 'Supplies and invoices', 'Sales invoices to Dodla and what was accepted', pendI ? pendI + ' waiting' : 'Nothing waiting', pendI)])}
  ${group('Money', [
    card('funds', 'Funds position and fund movements', 'Funds sent, use of funds, settlement, adjustments', plural(DB.funds.length, 'movement', 'movements')),
    card('ledgers', 'Supplier ledgers', 'Settlement, fund use and farmer ledgers by supplier', plural(liveSup().length, 'supplier', 'suppliers'))])}`;
}
function mPurchases() {
  const cur = monthOf(TODAY), months = [...new Set(DB.fsup.map(x => monthOf(x.date)))].sort().reverse();
  const list = DB.fsup.filter(x => (!S.supF || x.supId === S.supF) && (!S.pmF || monthOf(x.date) === S.pmF)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts);
  return `${crumb()}<div class="pagehead"><div><h2>Bought from farmers</h2><p>Recorded by master suppliers with the farmer’s e-way bill or supply bill. Each purchase is first recovered against the farmer’s advance.</p></div>${dlBtns('purchases')}</div>
  <div class="kpis">
    <div class="kpi"><div class="k">Quantity</div><div class="v n">${qty(sum(list, 'kg'))}</div><div class="s">${plural(list.length, 'purchase', 'purchases')}</div></div>
    <div class="kpi"><div class="k">Purchase value</div><div class="v n">${inrL(sum(list, 'value'))}</div><div class="s">paid or adjusted against advances</div></div>
    <div class="kpi"><div class="k">Farmers</div><div class="v n">${new Set(list.map(x => x.farmerId)).size}</div><div class="s">who supplied</div></div>
  </div>
  <div class="btnrow" style="align-items:center"><select class="sel" id="supF" aria-label="Master supplier"><option value="">All master suppliers</option>${liveSup().map(x => `<option value="${x.id}" ${S.supF === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><select class="sel" id="pmF" aria-label="Month"><option value="">All months</option>${months.map(m => `<option value="${m}" ${S.pmF === m ? 'selected' : ''}>${mmy(m, 'en', true)}${m === cur ? ' · now' : ''}</option>`).join('')}</select></div>
  <section class="card"><div class="tablewrap"><table><thead><tr><th>Date</th><th>Farmer</th><th>Master supplier</th><th class="r">Quantity</th><th class="r">Value</th><th>E-way bill</th></tr></thead><tbody>
  ${list.map(x => `<tr class="click" data-act="mfsup" data-id="${x.id}" tabindex="0"><td>${fd(x.date)}</td><td class="nm">${esc(farmer(x.farmerId).name)}<div class="sub">${esc(farmer(x.farmerId).village)}</div></td><td>${esc(sup(x.supId).trade)}</td><td class="r">${qty(x.kg)}<div class="sub">${esc(matsEn(x))}</div></td><td class="r">${inr(x.value)}</td><td class="mono">${esc(x.ewb || '—')}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No purchases match.</td></tr>'}
  </tbody></table></div></section>`;
}
function mLedgers() {
  return `${crumb()}<div class="pagehead"><div><h2>Supplier ledgers</h2><p>Three separate ledgers for each master supplier. Click a figure to open that ledger.</p></div></div>
  <section class="card"><div class="tablewrap"><table><thead><tr><th>Master supplier</th><th>1 · Settlement with Dodla</th><th class="r">3 · Funds available</th><th class="r">2 · Outstanding farmer advances</th><th class="r">Payable to farmers</th></tr></thead><tbody>
  ${liveSup().map(supRow).map(x => `<tr class="click" data-act="msup" data-id="${x.s.id}" tabindex="0"><td class="nm">${esc(x.s.name)}<div class="sub">${esc(x.s.code)}</div></td><td>${cb(posCell(x.st), `data-act="msup" data-id="${x.s.id}" data-t="l1"`)}</td><td class="r">${cb(inr(x.u.avail), `data-act="msup" data-id="${x.s.id}" data-t="l3"`)}</td><td class="r">${cb(inr(x.fr.outstanding), `data-act="msup" data-id="${x.s.id}" data-t="farmers"`)}</td><td class="r">${cb(inr(x.fr.payable), `data-act="msup" data-id="${x.s.id}" data-t="farmers"`)}</td></tr>`).join('')}
  </tbody></table></div></section>`;
}
let chartSeen = false; // bars grow in only the first time the chart is drawn
const chartMonths = () => { const cur = monthOf(TODAY); return Array.from({ length: 12 }, (_, i) => supplyMonth(addMonths(cur, i - 11))); };
// actual turmeric supplied to Dodla, last 12 months; this month is labelled, the rest show on hover
function supplyChart() {
  const cur = monthOf(TODAY), data = chartMonths();
  const maxT = Math.max(1, ...data.map(d => d.supplied / 1000));
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(s => s >= maxT / 4) || 1000, top = Math.ceil(maxT * 1.12 / step) * step;
  const narrow = innerWidth < 640, W = narrow ? 360 : 720, H = narrow ? 220 : 250, Lp = narrow ? 28 : 36, R = 4, T0 = 22, B = 30, ph = H - T0 - B, band = (W - Lp - R) / data.length;
  const bw = Math.max(10, Math.min(30, band * .5)), y = v => T0 + ph - v / top * ph, base = T0 + ph, r1 = v => (Math.round(v * 10) / 10).toLocaleString('en-IN');
  const bar = (x, v) => { const yy = y(v), hh = base - yy; if (hh < .5) return ''; const r = Math.min(4, hh, bw / 2); return `<path class="grow" d="M${x} ${base}V${yy + r}Q${x} ${yy} ${x + r} ${yy}H${x + bw - r}Q${x + bw} ${yy} ${x + bw} ${yy + r}V${base}Z" fill="var(--c-deliv)"/>`; };
  let g = '';
  for (let v = step; v <= top; v += step) g += `<line x1="${Lp}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1" stroke-opacity=".7"/><text class="ax" x="${Lp - 8}" y="${y(v) + 4}" text-anchor="end">${v.toLocaleString('en-IN')}</text>`;
  g += `<text class="ax" x="${Lp - 8}" y="${base + 4}" text-anchor="end">0</text>`;
  data.forEach((d, i) => {
    const cx = Lp + band * i + band / 2, sp = d.supplied / 1000, isCur = d.m === cur;
    const tip = `<b>${mmy(d.m, 'en', true)}</b><div class="r"><span><i style="background:var(--c-deliv)"></i>Supplied to Dodla</span><b>${qty(d.supplied)}</b></div><div class="r"><span>Invoice value</span><b>${inrL(d.invVal)}</b></div><div class="r muted"><span>Bought from farmers</span><span>${qty(d.procKg)}</span></div>${d.supplied ? '<div class="r muted"><span>Click for the invoices</span><span></span></div>' : ''}`;
    g += `<rect class="hit" data-act="mmonth" data-m="${d.m}" data-k="sup" x="${Lp + band * i}" y="${T0 - 18}" width="${band}" height="${ph + 18 + B}" data-tip="${esc(tip)}" tabindex="0" aria-label="${mmy(d.m, 'en', true)}: ${qty(d.supplied)} supplied"/>`;
    g += `<rect class="band${isCur ? ' cur' : ''}" x="${Lp + band * i + 2}" y="${T0 - 18}" width="${band - 4}" height="${ph + 18 + B - 2}" rx="8" pointer-events="none"/>`;
    g += `<g pointer-events="none">${bar(cx - bw / 2, sp)}`;
    if (isCur && sp) g += `<text class="cap" x="${cx}" y="${y(sp) - 8}" text-anchor="middle">${r1(sp)} MT</text>`;
    g += `<text class="mo${isCur ? ' cur' : ''}" x="${cx}" y="${base + 18}" text-anchor="middle">${narrow ? mmy(d.m).slice(0, 3) : mmy(d.m)}</text></g>`;
  });
  g += `<line x1="${Lp}" x2="${W - R}" y1="${base}" y2="${base}" stroke="var(--muted)" stroke-opacity=".6" stroke-width="1"/>`;
  const anim = chartSeen ? '' : ' anim'; chartSeen = true;
  return `<div class="chartwrap${anim}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Turmeric supplied to Dodla by month, last 12 months, in metric tonnes">${g}</svg></div>`;
}
// one quiet line of headline figures above the chart
function chartStats() {
  const cur = monthOf(TODAY), data = chartMonths(), mc = data[data.length - 1], tot = sum(data, 'supplied'), active = data.filter(d => d.supplied).length;
  const st = (lbl, v, s, attrs = '') => `<${attrs ? 'button' : 'div'} class="cstat" ${attrs}><span>${lbl}</span><b class="n">${v}</b><em>${s}</em></${attrs ? 'button' : 'div'}>`;
  return `<div class="cstats">
    ${st('This month', qty(mc.supplied), inrL(mc.invVal) + ' invoiced', `data-act="mmonth" data-m="${cur}" data-k="sup"`)}
    ${st('Last 12 months', qty(tot), inrL(sum(data, 'invVal')) + ' invoiced')}
    ${st('Monthly average', qty(active ? tot / active : 0), `over ${plural(active, 'month', 'months')} with supply`)}
  </div>`;
}

/* ---------- master suppliers ---------- */
function mSuppliers() {
  const q = S.fq.trim().toLowerCase(), cnt = st => DB.suppliers.filter(x => x.status === st).length;
  const list = DB.suppliers.filter(x => (S.msF === 'All' || x.status === S.msF) && (!q || (x.name + x.trade + x.code + x.district + x.mobile + x.gstin + x.contact).toLowerCase().includes(q))).sort((a, b) => (a.status === 'Pending' ? 0 : 1) - (b.status === 'Pending' ? 0 : 1));
  return `${crumb()}<div class="pagehead"><div><h2>Master suppliers</h2><p>Dodla deals only with approved master suppliers. Each one registers and manages its own farmers. Approve, suspend or reactivate here; past records are never changed.</p></div>${can('decide') ? '<button class="btn pri" data-act="mform" data-form="supNew">Register a master supplier</button>' : ''}</div>
  <div class="btnrow" style="justify-content:space-between;align-items:center">${filt('msF', [['All', 'All', DB.suppliers.length], ['Pending', 'Waiting for approval', cnt('Pending')], ['Active', 'Active', cnt('Active')], ['Suspended', 'Suspended', cnt('Suspended')], ['Rejected', 'Rejected', cnt('Rejected')]])}<input class="search" id="fq" type="search" placeholder="Search name, code, GSTIN, mobile" value="${esc(S.fq)}" aria-label="Search master suppliers"></div>
  <section class="card"><div class="tablewrap"><table><thead><tr><th>Master supplier</th><th>Contact</th><th class="r">Farmers</th><th class="r">Funds sent</th><th class="r">Available</th><th>Settlement</th><th>Status</th></tr></thead><tbody>
  ${list.map(x => { const u = util(x.id), st = settle(x.id), fr = farmRoll(x.id); return `<tr class="click" data-act="msup" data-id="${x.id}" tabindex="0"><td class="nm">${esc(x.name)}<div class="sub">${esc(x.code)} · ${esc(x.district)}, ${esc(x.state)}</div></td><td>${esc(x.contact)}<div class="sub">${esc(x.mobile)}</div></td><td class="r">${fr.active}</td><td class="r">${inr(u.recv)}</td><td class="r">${inr(u.avail)}</td><td>${x.status === 'Pending' ? '<span class="sub">—</span>' : posCell(st)}</td><td>${supChip(x)}</td></tr>`; }).join('') || '<tr><td colspan="7" class="empty">No master supplier matches.</td></tr>'}
  </tbody></table></div></section>`;
}
// contact, bank, sign-in reset and status change for one master supplier (sheet Summary and phone KYC page)
function supKycParts(id) {
  const s = sup(id);
    const statBtns = { Pending: [['Active', 'Approve', 'good'], ['Rejected', 'Reject', 'bad']], Active: [['Suspended', 'Suspend', 'bad']], Suspended: [['Active', 'Reactivate', 'good']], Rejected: [['Active', 'Approve', 'good']] }[s.status] || [];
  return `${kv([['Contact', esc(s.contact) + '<br>' + esc(s.mobile)], ['Address', esc(s.address) + ', ' + esc(s.district) + ', ' + esc(s.state)], ['GSTIN', '<span class="mono">' + esc(s.gstin || '—') + '</span>'], ['PAN', '<span class="mono">' + esc(s.pan || '—') + '</span>'], ['Bank', esc(s.bank.name || '—') + '<br><span class="mono">' + esc(s.bank.acct || '') + ' · ' + esc(s.bank.ifsc || '') + '</span>'], ['Registered', fd(s.joined) + (s.selfReg ? ' · self' : ' · by Dodla')]])}
    ${can('master') && s.status !== 'Rejected' ? `<form id="mSupPw" data-id="${id}" class="card" novalidate><h3>Sign-in</h3><div class="sub">User ID <span class="mono">${esc(s.login || '—')}</span>. Forgot the password? Set a new one and share it with the supplier.</div><div class="btnrow" style="flex-direction:row"><input class="inp" name="pw" placeholder="New password" style="flex:1;min-width:0" aria-label="New password"><button class="btn" type="submit">Reset password</button></div></form>` : ''}
    ${can('decide') && statBtns.length ? `<form id="mSupStat" data-id="${id}" class="card" novalidate><h3>${s.status === 'Pending' ? 'Approve this registration?' : 'Change status'}</h3><div class="f"><label for="ssNote">Note <span class="opt">${s.status === 'Pending' ? 'required to reject' : 'required'}</span></label><input class="inp" id="ssNote" name="note" placeholder="${s.status === 'Pending' ? 'e.g. GSTIN and bank proof checked' : 'Reason, kept in the history'}"></div><div class="btnrow">${statBtns.map(([v, l, c]) => `<button class="btn ${c}" type="submit" name="d" value="${v}">${l}</button>`).join('')}</div></form>` : ''}
`;
}
function dwSup(id, tab = 'summary') {
  const s = sup(id), u = util(id), st = settle(id), fr = farmRoll(id); DWS = ['sup', id, tab];
  const tabs = `<div class="portal segbar" role="group">${[['summary', 'Summary'], ['l1', 'Settlement'], ['l3', 'Fund use'], ['farmers', 'Farmers'], ['docs', 'KYC & history']].map(([k, l]) => `<button data-act="msup" data-id="${id}" data-t="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'summary') {
    body = `${supKycParts(id)}
    ${s.status !== 'Pending' && s.status !== 'Rejected' ? `
    <section class="card"><div class="card-h"><h3>Ledger 1 · Settlement</h3></div>${l1StmtD(id)}
      <div class="btnrow" style="margin-top:10px">${can('pay') && s.status === 'Active' ? `<button class="btn pri" data-act="mform" data-form="fund" data-kind="advance" data-sid="${id}">Send funds</button>` : ''}${can('pay') && st.net >= 1 ? `<button class="btn good" data-act="mform" data-form="fund" data-kind="settlement" data-sid="${id}">Pay ${inr(st.net)} owed</button>` : ''}${can('decide') ? `<button class="btn" data-act="mform" data-form="adj" data-sid="${id}">Add an adjustment</button>` : ''}</div></section>
    <section class="card"><div class="card-h"><h3>Ledger 3 · Use of Dodla funds</h3></div>${l3StmtD(id)}</section>
    <section class="card"><div class="card-h"><h3>Ledger 2 · Farmers (all ${fr.n})</h3><button class="btn" data-act="msup" data-id="${id}" data-t="farmers">Farmer-wise</button></div>${stmt([['Advances given to farmers', inr(fr.adv)], ['Recovered from supplies', inr(fr.recovered)], ['Extra paid to farmers', inr(fr.extraPaid)], ['Outstanding farmer advances', inr(fr.outstanding)], ['Payable to farmers', inr(fr.payable)]])}</section>` : ''}`;
  } else if (tab === 'l1') {
    const rows = l1Rows(id);
    body = `<section class="card">${l1StmtD(id)}</section><section class="card"><div class="card-h"><h3>Entries</h3>${dlBtns('l1', id)}</div><div class="tablewrap"><table><thead><tr><th>Date</th><th>Particulars</th><th class="r">Paid out by Dodla</th><th class="r">Owed by Dodla</th><th class="r">Position</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${fd(r.date)}</td><td>${esc(l1WhatD(r))}<div class="sub">${esc(r.ref)}</div></td><td class="r">${r.dr ? inr(r.dr) : ''}</td><td class="r">${r.cr ? inr(r.cr) : ''}</td><td class="r">${l1BalD(r.bal)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No entries yet.</td></tr>'}</tbody></table></div></section>`;
  } else if (tab === 'l3') {
    const rows = l3Rows(id);
    body = `<section class="card">${l3StmtD(id)}</section><section class="card"><div class="card-h"><h3>Entries</h3>${dlBtns('l3', id)}</div><div class="tablewrap"><table><thead><tr><th>Date</th><th>Particulars</th><th class="r">Added to balance</th><th class="r">Used</th><th class="r">Balance with supplier</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${fd(r.date)}</td><td>${esc(l3WhatD(r))}<div class="sub">${esc(l3RefD(r))}</div></td><td class="r">${r.inn ? inr(r.inn) : ''}</td><td class="r">${r.out ? inr(r.out) : ''}</td><td class="r">${inr(r.bal)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No entries yet.</td></tr>'}</tbody></table></div></section>`;
  } else if (tab === 'farmers') {
    const fs = DB.farmers.filter(f => f.supId === id);
    body = `<section class="card"><div class="tablewrap"><table><thead><tr><th>Farmer</th><th class="r">Advance</th><th class="r">Supplied</th><th class="r">Outstanding</th><th class="r">Payable</th></tr></thead><tbody>
      ${fs.map(f => { const lg = fled(f.id); return `<tr class="click" data-act="mfarmer" data-id="${f.id}" tabindex="0"><td class="nm">${esc(f.name)}<div class="sub">${esc(f.code)} · ${esc(f.village)} · ${esc(f.mobile)}${f.active ? '' : ' · inactive'}</div></td><td class="r">${inr(lg.adv)}</td><td class="r">${inr(lg.supVal)}<div class="sub">${qty(lg.supKg)}</div></td><td class="r">${inr(lg.outstanding)}</td><td class="r">${lg.payable ? `<b style="color:var(--amber)">${inr(lg.payable)}</b>` : inr(0)}</td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">No farmers registered yet.</td></tr>'}</tbody></table></div></section>`;
  } else {
    body = `<section class="card"><div class="card-h"><h3>KYC documents</h3></div><div class="btnrow">${s.kyc.map((d, i) => `<button class="btn" data-act="kyc" data-id="${id}" data-i="${i}">${ico('doc', 16)} ${esc(d.type)}</button>`).join('') || '<span class="sub">None uploaded</span>'}${s.bank.proof ? '' : ''}</div></section>
    <section class="card"><div class="card-h"><h3>Approval history</h3></div>${histList(s.hist)}</section>`;
  }
  openDw(`${dwHead(esc(s.name), `${esc(s.code)} · ${esc(s.trade)}`, supChip(s))}${tabs}${body}`, true);
}

/* ---------- farmers (all master suppliers, view) ---------- */
function mFarmers() {
  const q = S.fq.trim().toLowerCase();
  const list = DB.farmers.filter(f => (!S.supF || f.supId === S.supF) && (!q || (f.name + ' ' + f.village + ' ' + f.code + ' ' + f.mobile.replace(/\s/g, '') + ' ' + f.aadLast4).toLowerCase().includes(q)));
  const L2 = list.map(f => ({ f, lg: fled(f.id) }));
  return `${crumb()}<div class="pagehead"><div><h2>Farmers</h2><p>Registered and managed by master suppliers. Dodla sees every farmer’s advances, expenses and supplies through its master supplier. Aadhaar numbers are masked.</p></div></div>
  <div class="kpis">
    <div class="kpi"><div class="k">Farmers</div><div class="v n">${list.length}</div><div class="s">${list.filter(f => f.active).length} active</div></div>
    <div class="kpi"><div class="k">Advances to farmers</div><div class="v n">${inrL(sum(L2, x => x.lg.adv))}</div><div class="s">by master suppliers</div></div>
    <div class="kpi"><div class="k">Outstanding advances</div><div class="v n">${inrL(sum(L2, x => x.lg.outstanding))}</div><div class="s">after supply recoveries</div></div>
    <div class="kpi"><div class="k">Payable to farmers</div><div class="v n">${inrL(sum(L2, x => x.lg.payable))}</div><div class="s">supply above advance, unpaid</div></div>
  </div>
  <div class="btnrow" style="justify-content:space-between;align-items:center"><select class="sel" id="supF" aria-label="Master supplier"><option value="">All master suppliers</option>${DB.suppliers.filter(x => x.status !== 'Pending').map(x => `<option value="${x.id}" ${S.supF === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><input class="search" id="fq" type="search" placeholder="Search name, village, code, last 4 of Aadhaar" value="${esc(S.fq)}" aria-label="Search farmers"></div>
  <section class="card"><div class="tablewrap"><table><thead><tr><th>Farmer</th><th>Master supplier</th><th class="r">Advance</th><th class="r">Supplied</th><th class="r">Outstanding</th><th class="r">Payable</th></tr></thead><tbody>
  ${L2.map(({ f, lg }) => `<tr class="click" data-act="mfarmer" data-id="${f.id}" tabindex="0"><td class="nm">${esc(f.name)}<div class="sub">${esc(f.code)} · ${esc(f.village)} · ${esc(f.mobile)}${f.active ? '' : ' · inactive'}</div></td><td>${esc(sup(f.supId).trade)}</td><td class="r">${inr(lg.adv)}</td><td class="r">${inr(lg.supVal)}<div class="sub">${qty(lg.supKg)}</div></td><td class="r">${inr(lg.outstanding)}</td><td class="r">${lg.payable ? `<b style="color:var(--amber)">${inr(lg.payable)}</b>` : inr(0)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No farmer matches.</td></tr>'}
  </tbody></table></div></section>`;
}
function dwFarmer(fid) {
  const f = farmer(fid), s = sup(f.supId), lg = fled(fid); DWS = ['farmer', fid];
  openDw(`${dwHead(esc(f.name), `${esc(f.code)}${f.village ? ' · ' + esc(f.village) : ''} · <button class="linkbtn" data-act="msup" data-id="${s.id}" data-t="farmers">${esc(s.name)} ›</button>`, f.active ? '' : '<span class="st grey">Inactive</span>')}
  ${kv([['Mobile', esc(f.mobile)], ...(f.aadLast4 ? [['Aadhaar', mask(f.aadLast4)]] : []), ['Village · city', esc([f.village, f.city || f.district, f.state].filter(Boolean).join(', '))], ['Bank', esc(f.bank.name || '—') + '<br><span class="mono">' + esc(f.bank.acct || '') + ' · ' + esc(f.bank.ifsc || '') + '</span>'], ...(f.address ? [['Farm address', esc(f.address)]] : []), ...(f.crop ? [['Crop', esc(mat(f.crop).en) + (f.acres ? ' · ' + f.acres + ' acres' : '')]] : []), ['Registered', fd(f.joined) + ' by ' + esc(f.by)]])}
  ${f.nameCheck === 'mismatch' ? `<div class="note"><b>Name mismatch accepted by the master supplier:</b> Aadhaar “${esc(f.aadName)}”, passbook “${esc(f.passName)}”.${f.nameAck && f.nameAck.note ? ' ' + esc(f.nameAck.note) : ''}</div>` : ''}
  ${can('docs') ? `<div class="btnrow">${f.docs && f.docs.aadhaar ? `<button class="btn" data-act="fdoc" data-id="${f.id}" data-k="aadhaar">${ico('idcard', 16)} Aadhaar copy</button>` : ''}${f.docs && f.docs.passbook ? `<button class="btn" data-act="fdoc" data-id="${f.id}" data-k="passbook">${ico('doc', 16)} Passbook copy</button>` : ''}</div>` : '<div class="sub">Aadhaar and passbook copies are visible to management only.</div>'}
  <section class="card"><div class="card-h"><h3>Ledger 2 · ${esc(s.trade)} and this farmer</h3></div>${opStmt([['', 'Advance given', inr(lg.adv)], ['−', 'Repaid by farmer', inr(lg.repaid)], ['−', 'Items supplied', inr(lg.supVal)], ...(lg.extraPaid ? [['+', 'Paid to farmer', inr(lg.extraPaid)]] : []), lg.payable > 0 ? ['=', 'Payable to farmer', inr(lg.payable), 'amb'] : ['=', 'Outstanding', inr(lg.outstanding)]])}</section>
  <section class="card"><div class="card-h"><h3>Transactions</h3></div><div class="tablewrap"><table><thead><tr><th>Date</th><th>Entry</th><th class="r">Advance / paid</th><th class="r">Supply / repaid</th><th class="r">Balance</th></tr></thead><tbody>
    ${lg.rows.map(r => `<tr><td>${fd(r.x.date)}</td><td>${r.t === 'adv' ? 'Advance · ' + esc(r.x.mode) : r.t === 'rep' ? 'Repayment · ' + esc(r.x.mode) : r.t === 'pay' ? 'Extra amount paid' : `Supply · ${qty(r.x.kg)} ${esc(matsEn(r.x).toLowerCase())}`}<div class="sub">${r.t === 'sup' ? `${inr(r.adj)} recovered${r.extra ? ' · ' + inr(r.extra) + ' payable' : ''}${r.x.ewb ? ' · EWB ' + esc(r.x.ewb) : ''}` : esc(r.x.utr || '')}</div>${r.t === 'adv' || r.t === 'pay' ? advEdits(r.x).map(e => `<div class="editlog"><b>Edited</b> by ${esc(e.by)} · ${fd(new Date(e.at).toISOString().slice(0, 10))}: ${inr(e.from)} → ${inr(e.to)} · “${esc(e.note)}”</div>`).join('') : ''}</td><td class="r">${r.dr ? inr(r.dr) : ''}</td><td class="r">${r.cr ? inr(r.cr) : ''}</td><td class="r">${r.bal > 0 ? 'Owes ' + inr(r.bal) : r.bal < 0 ? 'Payable ' + inr(-r.bal) : 'Settled'}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No transactions yet.</td></tr>'}</tbody></table></div></section>`, true);
}

/* ---------- expense review: farmer expenses and master suppliers' own expenses, kept apart ---------- */
function mReview() {
  const isF = false, src = DB.sexp, openSt = isF ? ['Reported', 'Clarification needed'] : ['Submitted', 'Clarification needed'], okSt = isF ? 'Verified' : 'Approved';
  const by = { open: e => openSt.includes(e.status), ok: e => e.status === okSt, Rejected: e => e.status === 'Rejected', all: () => true };
  const list = src.filter(by[S.expF] || by.open).sort((a, b) => b.ts - a.ts);
  return `${crumb()}<div class="pagehead"><div><h2>Expenses</h2><p>Master suppliers’ own expenses. Approved and waiting expenses reduce their available Dodla funds.</p></div></div>
  ${filt('expF', [['open', 'Waiting', src.filter(by.open).length], ['ok', okSt], ['Rejected', 'Rejected'], ['all', 'All']])}
  <section class="card"><div class="tablewrap"><table><thead><tr><th>Date</th>${isF ? '<th>Farmer</th>' : ''}<th>Master supplier</th><th>Category</th><th class="r">Amount</th><th>Bill</th><th>Status</th></tr></thead><tbody>
  ${list.map(e => `<tr class="click" data-act="${isF ? 'mfexp' : 'msexp'}" data-id="${e.id}" tabindex="0"><td>${fd(e.date)}</td>${isF ? `<td class="nm">${esc(farmer(e.farmerId).name)}<div class="sub">${esc(farmer(e.farmerId).code)}</div></td>` : ''}<td>${esc(sup(e.supId).trade)}</td><td>${esc((isF ? cat(e.cat) : scat(e.cat)).en)}${e.remarks ? `<div class="sub">${esc(e.remarks)}</div>` : ''}</td><td class="r">${inr(e.amount)}</td><td>${e.photo ? 'Yes' : '<span class="sub">No bill</span>'}</td><td>${chip(e.status)}</td></tr>`).join('') || `<tr><td colspan="${isF ? 7 : 6}" class="empty">Nothing here.</td></tr>`}
  </tbody></table></div></section>`;
}
function dwExpGeneric(kind, id) {
  const isF = kind === 'f', e = (isF ? DB.fexp : DB.sexp).find(x => x.id === id), s = sup(e.supId), f = isF ? farmer(e.farmerId) : null; DWS = [isF ? 'fexp' : 'sexp', id];
  const lg = f ? fled(f.id) : null, u = util(s.id);
  const btns = isF ? [['Verified', 'Verify', 'good'], ['Clarification needed', 'Ask for details', ''], ['Rejected', 'Reject', 'bad']] : [['Approved', 'Approve', 'good'], ['Clarification needed', 'Ask for details', ''], ['Rejected', 'Reject', 'bad']];
  const open = isF ? ['Reported', 'Clarification needed'].includes(e.status) : ['Submitted', 'Clarification needed'].includes(e.status);
  openDw(`${dwHead(inr(e.amount) + ' · ' + esc((isF ? cat(e.cat) : scat(e.cat)).en), isF ? `Farmer expense · ${esc(f.name)} (${esc(f.code)}) · ${esc(s.trade)}` : `Master supplier’s own expense · ${esc(s.name)}`, chip(e.status))}
  ${kv([['Date', fd(e.date)], ['Recorded by', esc(e.hist[0].by) + ' · ' + fdt(e.hist[0].at)], ['Remarks', esc(e.remarks || '—')], isF ? ['Farmer so far', `Advance ${inr(lg.adv)} · reported ${inr(lg.expRep)} · verified ${inr(lg.expVer)}`] : ['Supplier funds', `Available ${inr(u.avail)} · own expenses ${inr(u.ownExp)}`]])}
  ${e.photo ? `<img class="thumb" alt="Bill photo" data-act="imgsrc" src="${imgSrc(e.photo, 'BILL / RECEIPT', (isF ? cat(e.cat) : scat(e.cat)).en, inr(e.amount))}">` : '<div class="note">No bill photo attached.</div>'}
  ${can('decide') && open ? `<form id="mExpRev" data-k="${kind}" data-id="${e.id}" class="card" novalidate><h3>Your decision</h3><div class="f"><label for="erNote">Note <span class="opt">required to ask for details or reject</span></label><textarea class="inp" id="erNote" name="note"></textarea></div><div class="btnrow">${btns.map(([v, l, c]) => `<button class="btn ${c}" type="submit" name="d" value="${v}">${l}</button>`).join('')}</div></form>` : !can('decide') && open ? '<div class="note">View only. Management decides on expenses.</div>' : ''}
  <section class="card"><div class="card-h"><h3>History</h3></div>${histList(e.hist)}</section>`);
}

/* ---------- supplies & invoices ---------- */
function mInvoices() {
  const by = { open: i => i.status === 'Submitted' || i.status === 'Clarification needed', Accepted: i => i.status === 'Accepted', Rejected: i => i.status === 'Rejected', all: () => true };
  const list = DB.invoices.filter(by[S.invF] || by.open).sort((a, b) => b.date < a.date ? -1 : b.date > a.date ? 1 : b.ts - a.ts);
  const acc = DB.invoices.filter(by.Accepted), op = DB.invoices.filter(by.open);
  return `${crumb()}<div class="pagehead"><div><h2>Supplies and invoices</h2><p>Master suppliers submit sales invoices and e-way bills for items sent to Dodla. Only the value Dodla accepts counts in the settlement, not the uploaded document.</p></div></div>
  <div class="kpis">
    <button class="kpi" data-act="filt" data-k="invF" data-v="all"><div class="k">Invoiced to Dodla</div><div class="v n">${inrL(sum(DB.invoices.filter(i => i.status !== 'Rejected'), 'total'))}</div><div class="s">${qty(sum(DB.invoices.filter(i => i.status !== 'Rejected'), 'kg'))}</div></button>
    <button class="kpi" data-act="filt" data-k="invF" data-v="Accepted"><div class="k">Accepted</div><div class="v n">${inrL(sum(acc, 'acceptedValue'))}</div><div class="s">${qty(sum(acc, 'acceptedKg'))}</div></button>
    <button class="kpi hl" data-act="filt" data-k="invF" data-v="open"><div class="k">Waiting for acceptance</div><div class="v n">${op.length}</div><div class="s">${inrL(sum(op, 'total'))}</div></button>
  </div>
  ${filt('invF', [['open', 'Waiting', op.length], ['Accepted', 'Accepted'], ['Rejected', 'Rejected'], ['all', 'All']])}
  <section class="card"><div class="tablewrap"><table><thead><tr><th>Invoice</th><th>Master supplier</th><th>Material</th><th class="r">Quantity</th><th class="r">Invoice value</th><th class="r">Accepted</th><th>Status</th></tr></thead><tbody>
  ${list.map(i => `<tr class="click" data-act="minv" data-id="${i.id}" tabindex="0"><td class="nm mono">${esc(i.invNo)}<div class="sub">${fd(i.date)}${i.ewb ? ' · EWB ' + esc(i.ewb) : ''}</div></td><td>${esc(sup(i.supId).trade)}</td><td>${esc(matsEn(i))}</td><td class="r">${qty(i.kg)}</td><td class="r">${inr(i.total)}${i.gst ? `<div class="sub">GST ${inr(i.gst)}</div>` : ''}</td><td class="r">${i.status === 'Accepted' ? inr(i.acceptedValue) : '—'}</td><td>${chip(i.status)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">Nothing here.</td></tr>'}
  </tbody></table></div></section>`;
}
function dwInv(id) {
  const i = DB.invoices.find(x => x.id === id), s = sup(i.supId), open = i.status === 'Submitted' || i.status === 'Clarification needed'; DWS = ['inv', id];
  openDw(`${dwHead('<span class="mono">' + esc(i.invNo) + '</span>', `${esc(s.name)} · ${fd(i.date)}`, chip(i.status))}
  ${kv([['Material', esc(matsEn(i))], ['Quantity', qty(i.kg)], ['Taxable value', inr(i.taxable)], ['GST', inr(i.gst)], ['Total invoice value', '<span style="font-size:17px">' + inr(i.total) + '</span>'], ['E-way bill · vehicle', '<span class="mono">' + esc(i.ewb || '—') + '</span><br>' + esc(i.vehicle || '')], i.status === 'Accepted' ? ['Accepted', qty(i.acceptedKg) + ' · ' + inr(i.acceptedValue)] : null, i.ocr ? ['Entry', 'Read from the document, checked by the supplier'] : null])}
  ${itemsTbl(i)}
  ${i.doc ? `<img class="thumb" alt="Invoice document" data-act="imgsrc" src="${imgSrc(i.doc, 'TAX INVOICE', i.invNo, inr(i.total))}">` : ''}
  ${can('decide') && open ? `<form id="mInvRev" data-id="${i.id}" class="card" novalidate><h3>Accept into the settlement</h3>
    <div class="row2"><div class="f"><label for="iaKg">Accepted quantity (kg)</label><input class="inp n" id="iaKg" name="kg" inputmode="decimal" value="${i.kg}"></div><div class="f"><label for="iaVal">Accepted value ₹</label><input class="inp n" id="iaVal" name="value" inputmode="decimal" value="${i.total}"></div></div>
    <div class="f"><label for="iaNote">Note <span class="opt">required if you change the value, ask for details or reject</span></label><textarea class="inp" id="iaNote" name="note" placeholder="e.g. weighbridge 8,140 kg, moisture 11%"></textarea></div>
    <div class="btnrow"><button class="btn good" type="submit" name="d" value="Accepted">Accept</button><button class="btn" type="submit" name="d" value="Clarification needed">Ask for details</button><button class="btn bad" type="submit" name="d" value="Rejected">Reject</button></div></form>` : !can('decide') && open ? '<div class="note">View only. Management accepts invoices.</div>' : ''}
  ${can('decide') && i.status !== 'Rejected' ? `<button class="btn block" data-act="invEdit" data-id="${i.id}">Edit invoice</button>` : ''}
  <section class="card"><div class="card-h"><h3>History</h3></div>${histList(i.hist)}</section>`);
}
// Dodla edits an invoice: number, date and material lines; for an accepted invoice also the accepted quantity and value
function dwInvEdit(id) {
  const i = DB.invoices.find(x => x.id === id), s = sup(i.supId), acc = i.status === 'Accepted'; DWS = ['inv', id];
  openDw(`${dwHead('Edit invoice', `${esc(s.name)} · ${chip(i.status)}`)}
  <form id="mInvEdit" data-id="${i.id}" novalidate>
    <div class="row2"><div class="f"><label for="ieNo">Invoice no.</label><input class="inp mono" id="ieNo" name="invNo" value="${esc(i.invNo)}"></div><div class="f"><label for="ieDate">Invoice date</label><input class="inp" type="date" id="ieDate" name="date" value="${i.date}" max="${TODAY}"></div></div>
    ${mlines('ie', invLines(i))}
    ${acc ? `<div class="row2"><div class="f"><label for="ieAKg">Accepted quantity (MT)</label><input class="inp n" id="ieAKg" name="akg" inputmode="decimal" value="${Math.round(i.acceptedKg / 10) / 100}" data-full="${Math.abs(i.acceptedKg - i.kg) < .5 && Math.abs(i.acceptedValue - i.total) < .5 ? 1 : ''}"></div><div class="f"><label for="ieAVal">Accepted value ₹</label><input class="inp n" id="ieAVal" name="aval" inputmode="decimal" value="${i.acceptedValue}"></div></div>
    <div class="small muted">If the whole invoice was accepted and you leave these as they are, they follow the new totals.</div>` : ''}
    <div class="f"><label for="ieWhy">Reason for the change</label><input class="inp" id="ieWhy" name="why" placeholder="e.g. quantity corrected after weighment"></div>
    <div class="btnrow"><button class="btn pri" type="submit">Save changes</button><button class="btn" type="button" data-act="minv" data-id="${i.id}">Cancel</button></div></form>`);
}
const itemsTbl = x => x.items && x.items.length > 1 ? `<section class="card"><div class="card-h"><h3>Materials</h3></div><div class="tablewrap"><table><thead><tr><th>Material</th><th class="r">Quantity</th><th class="r">Rate</th><th class="r">Value</th></tr></thead><tbody>${x.items.map(it => `<tr><td>${esc(mat(it.material).en)}</td><td class="r">${qty(it.kg)}</td><td class="r">${rateMT(it.value, it.kg)}</td><td class="r">${it.value ? inr(it.value) : '—'}</td></tr>`).join('')}</tbody></table></div></section>` : '';
function dwFsup(id) {
  const x = DB.fsup.find(y => y.id === id), f = farmer(x.farmerId), s = sup(x.supId), r = fled(f.id).rows.find(y => y.x.id === id) || {}; DWS = ['fsup', id];
  openDw(`${dwHead(qty(x.kg) + ' ' + esc(matsEn(x).toLowerCase()), `${esc(f.name)} → ${esc(s.name)} · ${fd(x.date)}`)}
  ${kv([['Purchase value', inr(x.value) + (x.value && x.kg ? ` <span class="sub">@ ${rateMT(x.value, x.kg)}</span>` : '')], ['Against advance', inr(r.adj || 0) + (r.extra ? ` · <b style="color:var(--amber)">${inr(r.extra)} payable</b>` : '')], ['E-way bill', '<span class="mono">' + esc(x.ewb || '—') + '</span>' + (x.ewbDate ? ' · ' + fd(x.ewbDate) : '')], ['Vehicle', esc(x.vehicle || '—')], ['Consignor', esc(x.consignor || '—')], ['Consignee', esc(x.consignee || '—')], ['Document no.', esc(x.docNo || '—')], ['Entry', x.ocr ? 'Read from the document, checked by the supplier' : 'Typed by the supplier']])}
  ${itemsTbl(x)}
  ${x.doc ? `<img class="thumb" alt="Supply document" data-act="imgsrc" src="${imgSrc(x.doc, 'E-WAY BILL', x.ewb ? 'No. ' + x.ewb : 'Supply bill', qty(x.kg))}">` : ''}
  <button class="btn" data-act="mfarmer" data-id="${f.id}">Open ${esc(f.name)}’s ledger</button>`);
}

/* ---------- funds & settlement ---------- */
function mFunds() {
  const all = liveSup().map(supRow), owes = all.filter(x => x.st.net >= 1), withS = all.filter(x => x.st.net <= -1);
  const R = S.fpF === 'owes' ? owes : S.fpF === 'with' ? withS : all;
  const mv = DB.funds.filter(f => !S.fundSup || f.supId === S.fundSup).sort((a, b) => b.date < a.date ? -1 : b.date > a.date ? 1 : b.ts - a.ts);
  const go = (v, id, t2) => cb(v, `data-act="msup" data-id="${id}" data-t="${t2}"`);
  return `<div class="pagehead"><div><h2>Funds position</h2><p>Money Dodla has sent to each master supplier, how they have used it, and where the settlement stands against the supply Dodla has accepted.</p></div>
    <div class="btnrow">${can('pay') ? '<button class="btn pri" data-act="mform" data-form="fund" data-kind="advance">Send funds</button><button class="btn" data-act="mform" data-form="fund" data-kind="settlement">Record settlement payment</button>' : ''}${can('decide') ? '<button class="btn" data-act="mform" data-form="adj">Add an adjustment</button>' : ''}</div></div>
  <div class="kpis">
    <button class="kpi" data-act="filt" data-k="fpF" data-v="all"><div class="k">Funds disbursed</div><div class="v n">${inrL(sum(all, x => x.st.funds))}</div><div class="s">${sum(all, x => x.st.paid) ? '+ ' + inrL(sum(all, x => x.st.paid)) + ' settlement payments' : 'lump-sum advances'}</div></button>
    <button class="kpi" data-act="filt" data-k="fpF" data-v="all"><div class="k">Given to farmers</div><div class="v n">${inrL(sum(all, x => x.u.toFarmers))}</div></button>
    <button class="kpi" data-act="filt" data-k="fpF" data-v="all"><div class="k">Available with suppliers</div><div class="v n">${inrL(sum(all, x => x.u.avail))}</div><div class="s">after farmer advances and own expenses</div></button>
    <button class="kpi" data-act="filt" data-k="fpF" data-v="with"><div class="k">Advance with suppliers</div><div class="v n">${inrL(sum(withS, x => -x.st.net))}</div><div class="s">${plural(withS.length, 'supplier', 'suppliers')} · to be adjusted by supply</div></button>
    <button class="kpi" data-act="filt" data-k="fpF" data-v="owes"><div class="k">Dodla owes suppliers</div><div class="v n">${inrL(sum(owes, x => x.st.net))}</div><div class="s">${plural(owes.length, 'supplier', 'suppliers')} · accepted supply above funds</div></button>
  </div>
  <section class="card"><div class="card-h"><div><h3>Position by master supplier</h3><span class="sub">Click a supplier for its ledgers, or a figure for that ledger</span></div>${dlBtns('supsum')}</div>
    ${filt('fpF', [['all', 'All', all.length], ['with', 'Advance with supplier', withS.length], ['owes', 'Dodla owes', owes.length]])}
    <div class="tablewrap"><table><thead><tr><th>Master supplier</th><th class="r">Farmers</th><th class="r">Funds sent</th><th class="r">To farmers</th><th class="r">Own expenses</th><th class="r">Available</th><th class="r">Accepted supply</th><th>Settlement</th></tr></thead><tbody>
    ${R.map(x => `<tr class="click" data-act="msup" data-id="${x.s.id}" tabindex="0"><td class="nm">${esc(x.s.name)}<div class="sub">${esc(x.s.code)} · ${esc(x.s.district)}${x.s.status !== 'Active' ? ' · ' + x.s.status : ''}</div></td><td class="r">${go(x.fr.active, x.s.id, 'farmers')}</td><td class="r">${go(inr(x.u.recv), x.s.id, 'l3')}${x.st.paid ? `<div class="sub">+ ${inr(x.st.paid)} settlement</div>` : ''}</td><td class="r">${go(inr(x.u.toFarmers), x.s.id, 'l3')}</td><td class="r">${go(inr(x.u.ownExp), x.s.id, 'l3')}</td><td class="r" ${x.u.avail < 0 ? 'style="color:var(--bad)"' : ''}>${go(inr(x.u.avail), x.s.id, 'l3')}</td><td class="r">${go(inr(x.st.accepted), x.s.id, 'l1')}<div class="sub">${qty(x.st.accKg)}${x.st.pendN ? ' · ' + inr(x.st.pendVal) + ' waiting' : ''}</div></td><td>${go(posCell(x.st), x.s.id, 'l1')}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">No master supplier in this group.</td></tr>'}
    ${R.length > 1 ? `<tr class="tot"><td class="nm">Total</td><td class="r">${sum(R, x => x.fr.active)}</td><td class="r">${inr(sum(R, x => x.u.recv))}</td><td class="r">${inr(sum(R, x => x.u.toFarmers))}</td><td class="r">${inr(sum(R, x => x.u.ownExp))}</td><td class="r">${inr(sum(R, x => x.u.avail))}</td><td class="r">${inr(sum(R, x => x.st.accepted))}</td><td></td></tr>` : ''}
  </tbody></table></div></section>
  ${DB.srep.length ? `<section class="card"><div class="card-h"><h3>Repayments from master suppliers</h3></div><div class="tablewrap"><table><thead><tr><th>Date</th><th>Master supplier</th><th class="r">Amount</th><th>Mode · UTR</th><th>Status</th></tr></thead><tbody>${DB.srep.slice().sort((x, y) => x.date < y.date ? 1 : -1).map(r => `<tr class="click" data-act="msrep" data-id="${r.id}" tabindex="0"><td>${fd(r.date)}</td><td class="nm">${esc(sup(r.supId).name)}</td><td class="r">${inr(r.amount)}</td><td>${esc(r.mode)}${r.utr ? ' · <span class="mono">' + esc(r.utr) + '</span>' : ''}</td><td>${chip(r.status === 'Submitted' ? 'Waiting for approval' : r.status)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
  <section class="card" id="fundmv"><div class="card-h"><h3>Fund movements</h3><div class="btnrow" style="align-items:center"><select class="sel" id="fundSup" aria-label="Master supplier"><option value="">All master suppliers</option>${liveSup().map(x => `<option value="${x.id}" ${S.fundSup === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${dlBtns('funds')}</div></div><div class="tablewrap"><table><thead><tr><th>Date</th><th>Master supplier</th><th>Type</th><th class="r">Paid out</th><th>UTR</th><th>Paid from</th><th>By</th></tr></thead><tbody>
    ${mv.map(f => `<tr class="click" data-act="msup" data-id="${f.supId}" data-t="l1" tabindex="0"><td>${fd(f.date)}</td><td class="nm">${esc(sup(f.supId).name)}</td><td>${f.kind === 'advance' ? 'Funds sent (advance)' : 'Settlement paid'}<div class="sub">${esc(f.purpose || '')}</div></td><td class="r">${inr(f.amount)}</td><td class="mono">${esc(f.utr)}</td><td>${esc(f.acct)}</td><td>${esc(f.by)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">No fund movements.</td></tr>'}
  </tbody></table></div></section>
  ${DB.adjs.length ? `<section class="card"><div class="card-h"><h3>Adjustments</h3></div><div class="tablewrap"><table><thead><tr><th>Date</th><th>Master supplier</th><th>Type</th><th class="r">Amount</th><th>Reason</th><th>By</th></tr></thead><tbody>${DB.adjs.slice().reverse().map(a => `<tr><td>${fd(a.date)}</td><td>${esc(sup(a.supId).name)}</td><td>${a.dir === 'credit' ? 'Credit to supplier' : 'Debit to supplier'}</td><td class="r">${inr(a.amount)}</td><td>${esc(a.reason)}</td><td>${esc(a.by)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`;
}

/* ---------- procurement ---------- */
function mProcurement() {
  const cur = monthOf(TODAY), months = [-5, -4, -3, -2, -1, 0, 1, 2].map(o => supplyMonth(addMonths(cur, o))), mc = supplyMonth(cur);
  const inv = DB.invoices.filter(i => i.status !== 'Rejected'), acc = DB.invoices.filter(i => i.status === 'Accepted');
  const pastPlan = sid => { const ms = [-3, -2, -1, 0].map(o => supplyMonth(addMonths(cur, o), sid)); return { e: sum(ms, 'expected'), s: sum(ms, 'supplied') }; };
  return `${crumb()}<div class="pagehead"><div><h2>Procurement month by month</h2><p>What master suppliers supplied to Dodla, month by month.</p></div></div>
  <div class="kpis">
    <div class="kpi"><div class="k">Invoiced to Dodla</div><div class="v n">${qty(sum(inv, 'kg'))}</div><div class="s">${inrL(sum(inv, 'total'))}</div></div>
    <div class="kpi"><div class="k">Accepted by Dodla</div><div class="v n">${qty(sum(acc, 'acceptedKg'))}</div><div class="s">${inrL(sum(acc, 'acceptedValue'))}</div></div>
  </div>
  <section class="card"><div class="card-h"><h3>Month by month</h3></div><div class="tablewrap"><table><thead><tr><th>Month</th><th class="r">Supplied to Dodla</th><th class="r">Invoice value</th></tr></thead><tbody>
    ${months.map(m => `<tr><td class="nm">${mmy(m.m, 'en', true)}${m.m === cur ? ' · now' : ''}</td><td class="r">${qty(m.supplied)}</td><td class="r">${inr(m.invVal)}</td></tr>`).join('')}</tbody></table></div></section>
  <section class="card"><div class="card-h"><h3>By master supplier</h3><span class="sub">All time</span></div><div class="tablewrap"><table><thead><tr><th>Master supplier</th><th class="r">Farmers</th><th class="r">Supplied to Dodla</th><th class="r">Accepted</th></tr></thead><tbody>
    ${liveSup().map(x => { const fs = DB.fsup.filter(y => y.supId === x.id), st = settle(x.id), pp = pastPlan(x.id); return `<tr class="click" data-act="msup" data-id="${x.id}" tabindex="0"><td class="nm">${esc(x.name)}</td><td class="r">${DB.farmers.filter(f => f.supId === x.id && f.active).length}</td><td class="r">${qty(st.invKg)}<div class="sub">${inr(st.invoiced)}</div></td><td class="r">${qty(st.accKg)}<div class="sub">${inr(st.accepted)}</div></td></tr>`; }).join('')}</tbody></table></div></section>`;
}

/* ---------- users and masters (Admin) ---------- */
function mUsers() {
  return `<div class="pagehead"><div><h2>Dodla users</h2><p>Only an Admin creates Dodla staff accounts. Master suppliers register themselves and are approved under Master suppliers.</p></div></div>
  <div class="grid2"><section class="card"><div class="tablewrap"><table><thead><tr><th>Name</th><th>User ID</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>
    ${DB.users.map(u => `<tr><td class="nm">${esc(u.name)}</td><td class="mono">${esc(u.login)}</td><td><select class="sel" data-act="userRole" data-id="${u.id}" aria-label="Role of ${esc(u.name)}">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td><td>${u.active === false ? '<span class="st grey">Inactive</span>' : '<span class="st green">Active</span>'}</td><td><div class="btnrow"><button class="btn" data-act="userPwAsk" data-id="${u.id}">Reset password</button><button class="btn ${u.active === false ? '' : 'bad'}" data-act="userToggle" data-id="${u.id}">${u.active === false ? 'Reactivate' : 'Deactivate'}</button></div>
      ${S.pwFor === u.id ? `<form id="mPw" data-id="${u.id}" class="btnrow" style="margin-top:8px;flex-direction:row" novalidate><input class="inp" name="pw" type="text" placeholder="New password" style="width:180px" aria-label="New password"><button class="btn pri" type="submit">Set</button></form>` : ''}</td></tr>`).join('')}
  </tbody></table></div></section>
  <section class="card"><div class="card-h"><h3>Add a Dodla user</h3></div><form id="mUser" novalidate>
    <div class="f"><label for="nuN">Name</label><input class="inp" id="nuN" name="name"></div>
    <div class="row2"><div class="f"><label for="nuL">User ID</label><input class="inp" id="nuL" name="login" autocapitalize="none"></div><div class="f"><label for="nuP">Temporary password</label><input class="inp" id="nuP" name="pw"></div></div>
    <div class="f"><span class="lbl">Role</span><div class="seg">${Object.entries(ROLES).map(([k, l], i) => `<label><input type="radio" name="role" value="${k}" ${i === 1 ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
    <div class="sub">Admin: everything. Management: approves suppliers, expenses and invoices. Accounts: sends funds and settlement payments.</div>
    <button class="btn pri" type="submit">Add user</button></form></section></div>`;
}
function mMasters() {
  const list = (title, arr, kind) => `<section class="card"><div class="card-h"><h3>${title}</h3></div>${arr.map(c => S.renFor === (kind || 'materials') + ':' + c.id
    ? `<form id="mRen" class="toggle renrow" data-k="${kind || 'materials'}" data-id="${c.id}" novalidate><input class="inp" name="en" value="${esc(c.en)}" aria-label="New name for ${esc(c.en)}"><button class="btn pri" type="submit">Save</button><button class="btn" type="button" data-act="renCancel">Cancel</button></form>`
    : `<div class="toggle"><span>${esc(c.en)}</span><span class="renact"><button class="linkbtn" data-act="renAsk" data-k="${kind || 'materials'}" data-id="${c.id}" aria-label="Rename ${esc(c.en)}">Rename</button>${kind ? `<input type="checkbox" data-act="catToggle" data-k="${kind}" data-id="${c.id}" ${c.active !== false ? 'checked' : ''} aria-label="Show ${esc(c.en)}">` : ''}</span></div>`).join('')}
    <form id="mMaster" data-k="${kind || 'mat'}" class="btnrow" style="flex-direction:row;margin-top:8px" novalidate><input class="inp" name="en" placeholder="Add new" style="flex:1;min-width:0" aria-label="New ${title}"><button class="btn" type="submit">Add</button></form></section>`;
  return `<div class="pagehead"><div><h2>Masters</h2><p>Lists used across the app. Rename changes the name everywhere, past records included. Turning a category off hides it from new entries; past records keep it.</p></div></div>
  <div class="grid2 even">${list('Raw materials', DB.materials, '')}${list('Master supplier expense categories', DB.scats, 'scats')}</div>
  <div class="grid2 even">
    <section class="card"><div class="card-h"><h3>Dodla bank accounts</h3></div>${DB.bankAccts.map(a => `<div class="toggle"><span>${esc(a)}</span></div>`).join('')}<form id="mBankAcct" class="btnrow" style="flex-direction:row;margin-top:8px" novalidate><input class="inp" name="acct" placeholder="e.g. SBI Current ••••1234" style="flex:1;min-width:0" aria-label="New bank account"><button class="btn" type="submit">Add</button></form></section></div>`;
}

/* ---------- Dodla forms (drawer) ---------- */
const MFORMS = {
  fund({ sid, kind }) {
    const list = DB.suppliers.filter(x => x.status === 'Active' || (kind === 'settlement' && x.status === 'Suspended')), cur = sup(sid) || list[0], st = cur ? settle(cur.id) : null;
    openDw(`${dwHead(kind === 'advance' ? 'Send funds to a master supplier' : 'Record a settlement payment', kind === 'advance' ? 'Lump-sum advance for farmer advances and operating costs' : 'Payment for accepted supply above the funds already sent')}
    <form id="mFund" data-kind="${kind}" novalidate>
      <div class="f"><label for="dwSup">Master supplier</label>${supSelect(cur && cur.id, 'sid', list)}</div>
      <div class="scanstat" id="fundInfo">${cur ? fundInfo(cur.id) : ''}</div>
      <div class="row2"><div class="f"><label for="mfAmt">Amount ₹</label><input class="inp n" id="mfAmt" name="amount" inputmode="decimal" value="${kind === 'settlement' && st && st.net > 0 ? Math.round(st.net) : ''}" autofocus></div><div class="f"><label for="mfDate">Date</label><input class="inp" type="date" id="mfDate" name="date" value="${TODAY}" max="${TODAY}"></div></div>
      <div class="row2"><div class="f"><label for="mfUtr">UTR / payment reference</label><input class="inp mono" id="mfUtr" name="utr" autocapitalize="characters" autocomplete="off"></div><div class="f"><label for="mfAcct">Paid from</label><select class="inp" id="mfAcct" name="acct">${DB.bankAccts.map(a => `<option>${esc(a)}</option>`).join('')}</select></div></div>
      <div class="f"><label for="mfPur">Purpose</label><input class="inp" id="mfPur" name="purpose" value="${kind === 'advance' ? 'Advance for farmer procurement' : 'Settlement for accepted supplies'}"></div>
      <div class="f"><label for="mfRem">Remarks <span class="opt">optional</span></label><input class="inp" id="mfRem" name="remarks"></div>
      ${photoBox('Payment proof', 'Optional · bank advice or screenshot', 'fund')}
      <button class="btn pri block" type="submit">Save</button></form>`);
  },
  adj({ sid }) {
    openDw(`${dwHead('Add a settlement adjustment', 'For approved items outside invoices, e.g. a quality deduction or an approved reimbursement')}
    <form id="mAdj" novalidate>
      <div class="f"><label for="dwSup">Master supplier</label>${supSelect(sid)}</div>
      <div class="f"><span class="lbl">Type</span><div class="seg"><label><input type="radio" name="dir" value="credit" checked><span>Credit to supplier (Dodla owes more)</span></label><label><input type="radio" name="dir" value="debit"><span>Debit to supplier (Dodla owes less)</span></label></div></div>
      <div class="row2"><div class="f"><label for="maAmt">Amount ₹</label><input class="inp n" id="maAmt" name="amount" inputmode="decimal" autofocus></div><div class="f"><label for="maDate">Date</label><input class="inp" type="date" id="maDate" name="date" value="${TODAY}" max="${TODAY}"></div></div>
      <div class="f"><label for="maWhy">Reason and approval reference</label><textarea class="inp" id="maWhy" name="reason"></textarea></div>
      <button class="btn pri block" type="submit">Save adjustment</button></form>`);
  },
  supNew() {
    LG.prefill = '';
    openDw(`${dwHead('Register a master supplier', 'Registered by Dodla and approved straight away. The supplier signs in with this mobile number.')}<form id="mSupNew" novalidate>${supFields()}<button class="btn pri block" type="submit">Register and approve</button></form>`);
  }
};
function fundInfo(sid) { const st = settle(sid), u = util(sid); return `${posText(st.net)} · funds available with supplier ${inr(u.avail)}${st.pendN ? ' · ' + inr(st.pendVal) + ' invoices awaiting acceptance' : ''}`; }

/* ======================= DODLA STAFF · PHONE LAYOUT ======================= */
const MOB = () => S.view === 'phone' || (S.view !== 'web' && matchMedia('(max-width: 820px)').matches);
// what waits on Dodla: new suppliers, invoices to accept, expenses to review
const apprLists = () => ({
  exp: [...[],
    ].sort((a, b) => a.date < b.date ? 1 : -1),
  inv: DB.invoices.filter(i => i.status === 'Submitted').map(i => ({ act: 'minv', id: i.id, who: i.invNo, what: sup(i.supId).trade + ' · ' + qty(i.kg), amt: i.total })),
  sup: DB.suppliers.filter(x => x.status === 'Pending').map(x => ({ act: 'msup', id: x.id, who: x.trade, what: 'New registration · ' + x.district })),
  rep: DB.srep.filter(r => r.status === 'Submitted').map(r => ({ act: 'msrep', id: r.id, who: sup(r.supId).trade, what: 'Repayment to Dodla · ' + r.mode, amt: r.amount }))
});
const apprCount = () => { const L = apprLists(); return L.exp.length + L.inv.length + L.sup.length + L.rep.length; };
// Home table, two options only (client, 28 Nov): Fund position (no month) or Procurement (material, Qty/Value, last 3 months)
function mmCard() {
  const k = 'fund'; // Home shows Fund position only (client, 30 Nov); the Procurement option was removed
  const pick = '<h3 class="mmtitle">Fund position</h3>';
  if (k === 'fund') {
    const R = liveSup().map(x => ({ x, u: util(x.id) }));
    return `<section class="mcard"><div class="mmctl">${pick}</div><table class="keep ltab"><thead><tr><th>Master supplier</th><th class="r">Available</th></tr></thead><tbody>
      ${R.map(({ x, u }) => `<tr class="click" data-act="msup" data-id="${x.id}" tabindex="0"><td>${esc(x.trade)}</td><td class="r n" ${u.avail < 0 ? 'style="color:var(--bad)"' : ''}>${u.avail ? inrL(u.avail) : '—'}</td></tr>`).join('')}
      <tr class="tot"><td>All master suppliers</td><td class="r n">${inrL(sum(R, r => r.u.avail))}</td></tr></tbody></table></section>`;
  }
  if (!DB.materials.some(m => m.id === S.mmMat)) S.mmMat = DB.materials[0].id;
  const isV = S.seg.mmU === 'val', cur = monthOf(TODAY), ms = [-2, -1, 0].map(o => addMonths(cur, o));
  const cell = (sid, m) => sum(DB.fsup.filter(x => (!sid || x.supId === sid) && monthOf(x.date) === m).flatMap(lineItems).filter(i => i.material === S.mmMat), i => isV ? i.value || 0 : i.kg || 0);
  const fmt = v => v ? (isV ? inrL(v) : qty(v)) : '—';
  const row = (label, sid, cls = '') => `<tr class="${cls}">${cls ? `<td>${label}</td>` : `<td>${label}</td>`}${ms.map(m => { const v = cell(sid, m); return `<td class="r n${v ? ' click' : ''}" ${v ? `data-act="mmonth" data-m="${m}" data-id="${sid || ''}" data-k="proc"` : ''}>${fmt(v)}</td>`; }).join('')}</tr>`;
  return `<section class="mcard"><div class="mmctl">${pick}</div><div class="mmctl mm2">${mPick('mmMat', DB.materials.map(m => [m.id, m.en]), 'Material')}${segBar('mmU', [['kg', 'Quantity'], ['val', 'Value']])}</div>
    <table class="keep ltab"><thead><tr><th>Master supplier</th>${ms.map(m => `<th class="r">${mmy(m).replace(/ .*/, '')}</th>`).join('')}</tr></thead><tbody>
    ${liveSup().map(x => row(esc(x.trade), x.id)).join('')}${row('All master suppliers', null, 'tot')}</tbody></table>
    <div class="small muted" style="padding:2px 0 8px">Bought by master suppliers from farmers${isV ? ', value' : ', quantity'}. Tap a figure for its purchases.</div></section>`;
}
function mHomeM() {
  const R = liveSup().map(supRow), n = apprCount(), owes = sum(R.filter(x => x.st.net >= 1), x => x.st.net), fr = farmRoll(null);
  const tile = (label, v, attrs) => `<button class="mtile" data-act="tab" ${attrs}><span>${label}</span><b class="n">${v}</b></button>`;
  return `<div class="mhead"><div><h2>Good ${new Date().getHours() < 12 ? 'morning' : 'afternoon'}, ${esc(me().name.split(' ')[0])}</h2><p>${plural(liveSup().length, 'master supplier', 'master suppliers')} · ${plural(fr.n, 'farmer', 'farmers')}</p></div>
    <button class="apprlink" data-act="tab" data-v="approvals">Approvals${n ? `<em>${n}</em>` : ''}</button></div>
  <div class="mtiles">${tile('Funds disbursed', inrL(sum(R, x => x.u.recv)), 'data-v="funds"')}${tile('Available with suppliers', inrL(sum(R, x => x.u.avail)), 'data-v="funds"')}</div>
  ${mmCard()}`;
}
function mApprovals() {
  const L = apprLists(), n = L.exp.length + L.inv.length + L.sup.length + L.rep.length;
  const grp = (h, items) => items.length ? `<section class="mcard"><div class="mgh">${h} · ${items.length}</div>${items.map(x => `<button class="mrow" data-act="${x.act}" data-id="${x.id}"><span>${esc(x.who)}<small>${esc(x.what)}</small></span><b class="n">${x.amt ? inr(x.amt) : ''}</b>${ico('chevr', 16)}</button>`).join('')}</section>` : '';
  return `<button class="back" data-act="tab" data-v="overview">${ico('back', 18, 2.4)}Home</button><div class="mhead"><div><h2>Approvals</h2><p>${n ? plural(n, 'item waiting', 'items waiting') + '. Tap one to see it, then approve or reject.' : 'Nothing is waiting for you.'}</p></div></div>
  ${grp('Repayments', L.rep)}${grp('Expenses', L.exp)}${grp('Invoices', L.inv)}${grp('Suppliers', L.sup)}`;
}
function mReportsM() {
  // phone Reports: four only (client, 28 Nov); farmers, purchases, expenses and supplier ledgers stay in the web app
  const R = [['suppliers', 'users', 'Master suppliers'], ['funds', 'cash', 'Funds position'], ['procurement', 'box', 'Supply by month'], ['invoices', 'fileinv', 'Supplies and invoices']];
  return `<div class="mhead"><div><h2>Reports</h2></div></div><section class="mcard">${R.map(([v, i, l]) => `<button class="mrow" data-act="tab" data-v="${v}" ${v === 'invoices' ? 'data-inv="all"' : ''}><span class="ml"><span class="mic">${ico(i, 18, 1.8)}</span>${l}</span>${ico('chevr', 16)}</button>`).join('')}</section>`;
}
const mNav = () => { const rep = S.mv === 'reports' || S.mv === 'funds' || S.mv === 'supM' || S.mv === 'supKyc' || S.mv === 'supLst' || S.mv === 'supMon' || REPORT_VIEWS.includes(S.mv), act = S.mv === 'activity', on = k => k === 'reports' ? rep : k === 'activity' ? act : !rep && !act; return `<nav class="fnav dnav" aria-label="Main"><div class="in">${[['overview', 'home', 'Home'], ['activity', 'activity', 'Activity'], ['reports', 'ledger', 'Reports']].map(([v, i, l]) => `<button data-act="tab" data-v="${v}" ${on(v) ? 'aria-current="page"' : ''}>${ico(i, 22)}${l}</button>`).join('')}</div></nav>`; };

/* ---------- report pages on a phone: a title, at most two pickers, and one row per item (tap for details) ---------- */
const mPick = (key, opts, label) => `<select class="inp" data-filt="${key}" aria-label="${label}">${opts.map(([v, l]) => `<option value="${v}" ${String(key.split('.').reduce((o, k) => o[k], S)) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const mMatPick = () => mPick('matF', [['', 'All materials'], ...DB.materials.map(m => [m.id, m.en])], 'Material');
const hasMat = x => !S.matF || lineItems(x).some(i => i.material === S.matF);
const matPart = (x, k) => S.matF ? sum(lineItems(x).filter(i => i.material === S.matF), k) : (k === 'kg' ? x.kg : x.value || x.taxable);
const mSupPick = () => mPick('supF', [['', 'All master suppliers'], ...liveSup().map(x => [x.id, x.trade])], 'Master supplier');
const mRow = (attrs, name, sub, fig, figStyle = '') => `<button class="mrow" ${attrs}><span>${name}${sub ? `<small>${sub}</small>` : ''}</span>${fig ? `<b class="n" ${figStyle}>${fig}</b>` : ''}${ico('chevr', 16)}</button>`;
const mPage = (title, sub, ctl, rows, empty = 'Nothing to show.', link = '') => `${crumb()}<div class="mhead"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${link}</div>${ctl ? `<div class="mctl">${ctl}</div>` : ''}<section class="mcard">${rows.length ? rows.join('') : `<div class="empty">${empty}</div>`}</section>`;
const stShort = st => st.net >= 1 ? 'Dodla owes ' + inrL(st.net) : st.net <= -1 ? 'Advance with supplier ' + inrL(-st.net) : 'Settled';
const MREP = {
  suppliers() {
    const cnt = st => DB.suppliers.filter(x => x.status === st).length;
    const list = DB.suppliers.filter(x => S.msF === 'All' || x.status === S.msF).sort((a, b) => (a.status === 'Pending' ? 0 : 1) - (b.status === 'Pending' ? 0 : 1));
    return mPage('Master suppliers', 'Funds still available with each', mPick('msF', [['All', 'All · ' + DB.suppliers.length], ['Pending', 'Waiting for approval · ' + cnt('Pending')], ['Active', 'Active · ' + cnt('Active')], ['Suspended', 'Suspended · ' + cnt('Suspended')], ['Rejected', 'Rejected · ' + cnt('Rejected')]], 'Status'),
      list.map(x => mRow(`data-act="msup" data-id="${x.id}"`, esc(x.trade), esc(x.code + (x.district && x.district !== '—' ? ' · ' + x.district : '')) + (x.status === 'Active' ? '' : ' · <b>' + (x.status === 'Pending' ? 'Waiting for approval' : x.status) + '</b>'), x.status === 'Pending' || x.status === 'Rejected' ? '' : inrL(util(x.id).avail))),
      'No master suppliers here.', can('decide') ? '<button class="apprlink" data-act="mform" data-form="supNew">Register</button>' : '');
  },
  farmers() {
    const q = S.fq.trim().toLowerCase(), list = DB.farmers.filter(f => (!S.supF || f.supId === S.supF) && (!q || (f.name + ' ' + f.code + ' ' + f.mobile.replace(/\s/g, '') + ' ' + f.aadLast4).toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
    return mPage('Farmers', 'Advance still due from each farmer', `<input class="search" id="fq" type="search" placeholder="Search name, code or mobile" value="${esc(S.fq)}" aria-label="Search farmers">${mSupPick()}`,
      list.map(f => { const lg = fled(f.id); return mRow(`data-act="mfarmer" data-id="${f.id}"`, esc(f.name), esc(f.code + ' · ' + sup(f.supId).trade) + (lg.payable > 0 ? ' · <b style="color:var(--amber)">to pay ' + inr(lg.payable) + '</b>' : ''), lg.outstanding ? inr(lg.outstanding) : '—'); }), 'No farmer matches.');
  },
  funds() {
    const R = liveSup().map(supRow);
    return mPage('Funds position', 'Dodla funds still with each master supplier',
      `<div class="mtiles"><div class="mtile"><span>Disbursed</span><b class="n">${inrL(sum(R, x => x.u.recv))}</b></div><div class="mtile"><span>To farmers</span><b class="n">${inrL(sum(R, x => x.u.toFarmers))}</b></div><div class="mtile"><span>Own expenses</span><b class="n">${inrL(sum(R, x => x.u.ownExp))}</b></div><div class="mtile"><span>Available</span><b class="n">${inrL(sum(R, x => x.u.avail))}</b></div></div>`,
      R.map(x => mRow(`data-act="msup" data-id="${x.s.id}" data-t="l3"`, esc(x.s.trade), stShort(x.st), inrL(x.u.avail), x.u.avail < 0 ? 'style="color:var(--bad)"' : '')));
  },
  procurement() {
    const cur = monthOf(TODAY), ms = [0, -1, -2, -3, -4, -5].map(o => supplyMonth(addMonths(cur, o)));
    return mPage('Supply by month', 'Supplied to Dodla, month by month', '',
      ms.map(d => mRow(`data-act="mmonth" data-m="${d.m}" data-k="sup"`, mmy(d.m, 'en', true) + (d.m === cur ? ' · now' : ''), d.invVal ? 'Invoice value ' + inrL(d.invVal) : 'No invoices', qty(d.supplied))));
  },
  invoices() {
    const by = { open: i => i.status === 'Submitted' || i.status === 'Clarification needed', Accepted: i => i.status === 'Accepted', Rejected: i => i.status === 'Rejected', all: () => true }, n = k => DB.invoices.filter(by[k]).length;
    const list = DB.invoices.filter(i => (by[S.invF] || by.open)(i) && hasMat(i)).sort((a, b) => b.date < a.date ? -1 : b.date > a.date ? 1 : b.ts - a.ts);
    return mPage('Supplies and invoices', 'Invoices from master suppliers for items sent to Dodla', mPick('invF', [['open', 'Waiting for acceptance · ' + n('open')], ['Accepted', 'Accepted · ' + n('Accepted')], ['Rejected', 'Rejected · ' + n('Rejected')], ['all', 'All · ' + n('all')]], 'Status') + mMatPick(),
      list.map(i => mRow(`data-act="minv" data-id="${i.id}"`, `<span class="mono">${esc(i.invNo)}</span>`, esc(sup(i.supId).trade) + ' · ' + qty(matPart(i, 'kg')) + ' · ' + fd(i.date) + (S.invF === 'all' ? ' · ' + i.status : ''), inrL(i.total))), 'No invoices here.');
  },
  purchases() {
    const list = DB.fsup.filter(x => (!S.supF || x.supId === S.supF) && hasMat(x)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts);
    return mPage('Bought from farmers', qty(sum(list, x => matPart(x, 'kg'))) + ' · ' + inrL(sum(list, x => matPart(x, 'value'))) + ' in ' + plural(list.length, 'purchase', 'purchases'), mSupPick() + mMatPick(),
      list.map(x => mRow(`data-act="mfsup" data-id="${x.id}"`, esc(farmer(x.farmerId).name), qty(matPart(x, 'kg')) + ' ' + esc((S.matF ? mat(S.matF).en : matsEn(x)).toLowerCase()) + ' · ' + fd(x.date) + (S.supF ? '' : ' · ' + esc(sup(x.supId).trade)), inrL(matPart(x, 'value')))), 'No purchases yet.');
  },
  review() {
    const isF = false, src = DB.sexp, openSt = isF ? ['Reported', 'Clarification needed'] : ['Submitted', 'Clarification needed'], okSt = isF ? 'Verified' : 'Approved';
    const by = { open: e => openSt.includes(e.status), ok: e => e.status === okSt, Rejected: e => e.status === 'Rejected', all: () => true }, n = k => src.filter(by[k]).length;
    const list = src.filter(by[S.expF] || by.open).sort((a, b) => b.ts - a.ts);
    return mPage('Expenses', '', mPick('expF', [['open', 'Waiting · ' + n('open')], ['ok', okSt + ' · ' + n('ok')], ['Rejected', 'Rejected · ' + n('Rejected')], ['all', 'All · ' + n('all')]], 'Status'),
      list.map(e => mRow(`data-act="${isF ? 'mfexp' : 'msexp'}" data-id="${e.id}"`, esc(isF ? farmer(e.farmerId).name : sup(e.supId).trade), esc((isF ? cat(e.cat).en + ' · ' + sup(e.supId).trade : scat(e.cat).en) + ' · ' + fd(e.date)) + (S.expF === 'all' || e.status === 'Clarification needed' ? ' · ' + e.status : ''), inr(e.amount))), 'No expenses here.');
  },
  ledgers() {
    return mPage('Supplier ledgers', 'Funds available and settlement with Dodla', '',
      liveSup().map(supRow).map(x => mRow(`data-act="msup" data-id="${x.s.id}" data-t="l3"`, esc(x.s.trade), stShort(x.st) + (x.fr.outstanding ? ' · farmer advances ' + inrL(x.fr.outstanding) : ''), inrL(x.u.avail), x.u.avail < 0 ? 'style="color:var(--bad)"' : '')));
  }
};

/* ---------- money from Dodla's side (the supplier app words the same entries from the supplier's side) ---------- */
// settlement: what Dodla has paid out, and what it owes for supply it accepted
function l1StmtD(sid) {
  const st = settle(sid);
  return stmt([['Funds sent to supplier (advance)', inr(st.funds)], ['Settlement paid to supplier', inr(st.paid)], ['Supply accepted (Dodla owes)', qty(st.accKg) + ' · ' + inr(st.accepted)], ...(st.repd ? [['Repayments received from supplier', inr(st.repd)]] : []), ...(st.adjCr || st.adjDr ? [['Adjustments (credit − debit to supplier)', inr(st.adjCr - st.adjDr)]] : []), [Math.abs(st.net) < 1 ? 'Settled' : st.net > 0 ? 'Dodla owes the supplier' : 'Advance with the supplier, to be adjusted', inr(Math.abs(st.net)), true]])
    + (st.pendN ? `<div class="sub" style="margin-top:6px">Invoices worth ${inr(st.pendVal)} (${st.pendN}) are not counted until Dodla accepts them.</div>` : '');
}
const l1WhatD = r => ({ srep: 'Repayment received', fund: 'Funds sent (advance)', set: 'Settlement paid', inv: 'Supply accepted · ' + (r.ino || ''), adjc: 'Credit to supplier', adjd: 'Debit to supplier' }[r.k] || r.what);
const l1BalD = b => Math.abs(b) < 1 ? 'Settled' : b > 0 ? 'Dodla owes ' + inr(b) : 'With supplier ' + inr(-b);
// use of Dodla funds: the supplier's wallet, watched by Dodla; no In/Out, only sent, used and the balance left
function l3StmtD(sid) {
  const u = util(sid);
  return stmt([['Funds sent by Dodla', inr(u.recv)], ['Used · given to farmers', inr(u.advGiven)], ...(u.repaid ? [['Returned by farmers', '+ ' + inr(u.repaid)]] : []), ...(u.ownExp ? [['Used · own expenses', inr(u.ownExp)]] : []), ['Balance with supplier', inr(u.avail), true]]);
}
const l3WhatD = r => ({ fund: 'Funds sent by Dodla', adv: 'Given to ' + (r.fid ? farmer(r.fid).name : 'farmer'), rep: 'Returned by ' + (r.fid ? farmer(r.fid).name : 'farmer'), own: 'Own expense · ' + (r.cat ? scat(r.cat).en : '') }[r.k] || r.what);
const l3RefD = r => r.ref;

/* ---------- phone: one master supplier = Fund position | Supply, with KYC behind a link ---------- */
const L3SHORT = { fund: 'Funds disbursed', adv: 'To farmer', rep: 'Returned by farmer', own: 'Own expense' };
function mSupPage() {
  const s = sup(S.supPg); if (!s) { S.mv = 'reports'; return mReportsM(); }
  const id = s.id, tab = S.seg.supTab === 'supply' ? 'supply' : 'fund';
  const head = `<button class="back" data-act="supBack">${ico('back', 18, 2.4)}Back</button><div class="mhead"><div><h2>${esc(s.trade)}</h2><p>${esc(s.code)} · ${esc(s.status)}</p></div><button class="apprlink" data-act="supKyc">KYC</button></div>${segBar('supTab', [['fund', 'Ledger'], ['supply', 'Supply']])}`;
  if (tab === 'fund') {
    const st = settle(id), lk = (k, l) => `<button class="oplink" data-act="supLst" data-k="${k}">${l}</button>`;
    return head + `<section class="mcard"><div class="mgh">Ledger</div>${opStmt([['', lk('recv', 'Funds disbursed'), inr(st.funds + st.paid)], ['−', lk('supd', 'Items supplied'), inr(st.accepted)], ['−', lk('repd', 'Repaid to Dodla'), inr(st.repd)], ...(st.adjCr || st.adjDr ? [['−', 'Adjustments (credit − debit)', inr(st.adjCr - st.adjDr)]] : []), st.net >= 1 ? ['=', 'Payable to supplier', inr(st.net), 'amb'] : st.net <= -1 ? ['=', 'Receivable from supplier', inr(-st.net)] : ['=', 'Settled', inr(0)]])}
      ${st.pendN ? `<div class="small muted" style="padding:6px 0 4px">${plural(st.pendN, 'invoice', 'invoices')} waiting for acceptance (${inr(st.pendVal)})</div>` : ''}${st.repPendN ? `<div class="small muted" style="padding:0 0 6px">${plural(st.repPendN, 'repayment', 'repayments')} waiting for approval (${inr(st.repPendVal)})</div>` : ''}</section>
    ${(() => { const R = ownByCat(id).filter(x => x.v); return R.length ? `<section class="mcard"><div class="mgh">Own expenses <span class="sub">recorded by the supplier</span></div>${opStmt([...R.map((x, i) => [i ? '+' : '', esc(x.c.en), inr(x.v)]), ['=', 'Total own expenses', inr(sum(R, 'v'))]])}</section>` : ''; })()}
    ${can('pay') && st.net >= 1 ? `<button class="btn good block" data-act="mform" data-form="fund" data-kind="settlement" data-sid="${id}">Pay ${inr(st.net)} owed</button>` : ''}
    ${can('pay') && s.status === 'Active' ? `<button class="btn ${st.net >= 1 ? '' : 'pri'} block" data-act="mform" data-form="fund" data-kind="advance" data-sid="${id}">Send funds</button>` : ''}
    ${can('decide') ? `<button class="linkbtn" data-act="mform" data-form="adj" data-sid="${id}">Add an adjustment ›</button>` : ''}`;
  }
  const st = settle(id), cur = monthOf(TODAY), v = ['month', 'inv', 'date'].includes(S.supV) ? S.supV : 'month';
  const kgSh = i => S.matF && i.kg ? matPart(i, 'kg') / i.kg : 1, valSh = i => { if (!S.matF) return 1; const all = sum(lineItems(i), 'value'); return all ? matPart(i, 'value') / all : kgSh(i); };
  const invs = DB.invoices.filter(i => i.supId === id && i.status !== 'Rejected' && hasMat(i)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts), pend = invs.filter(i => i.status === 'Submitted' || i.status === 'Clarification needed');
  // month on month only, with the material filter; tap a month for its invoices (all materials) or its dated lines (one material)
  const ms = [0, -1, -2, -3, -4, -5].map(o => { const m = addMonths(cur, o), L = invs.filter(i => monthOf(i.date) === m); return { m, kg: sum(L, i => matPart(i, 'kg')), val: sum(L, i => i.total * valSh(i)) }; });
  const accL = invs.filter(i => i.status === 'Accepted');
  return head + `<div class="mtiles"><div class="mtile"><span>Supplied (accepted)</span><b class="n">${qty(sum(accL, i => i.acceptedKg * kgSh(i)))}</b></div><div class="mtile"><span>Value accepted</span><b class="n">${inrL(sum(accL, i => i.acceptedValue * valSh(i)))}</b></div></div>
    <div class="mctl">${mMatPick()}</div>
    <section class="mcard"><table class="keep ltab"><thead><tr><th>Month</th><th class="r">Quantity</th><th class="r">Value</th></tr></thead><tbody>${ms.map(d => `<tr ${d.kg || d.val ? `class="click" data-act="supMon" data-m="${d.m}" tabindex="0"` : ''}><td>${mmy(d.m, 'en', true)}</td><td class="r n">${d.kg ? qty(d.kg) : '—'}</td><td class="r n">${d.val ? inrL(d.val) : '—'}</td></tr>`).join('')}</tbody></table></section>
    ${pend.length ? `<div class="small muted">${plural(pend.length, 'invoice', 'invoices')} waiting for acceptance · ${inr(sum(pend, 'total'))}</div>` : ''}`;
}
// one month of supply to Dodla: all materials = invoice-wise; one material = date-wise lines; ⓘ opens the invoice
function mSupMonth() {
  const sp = sup(S.supPg), m = S.supMon; if (!sp || !m) { S.mv = 'supM'; return mSupPage(); }
  const desc = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts;
  const invs = DB.invoices.filter(i => i.supId === sp.id && i.status !== 'Rejected' && monthOf(i.date) === m && hasMat(i)).sort(desc);
  const info = id => `<button class="infobtn" data-act="minv" data-id="${id}" aria-label="Invoice details">${ico('info', 18)}</button>`;
  let tbl;
  if (!S.matF) {
    tbl = `<table class="keep ltab"><thead><tr><th>Invoice no.</th><th class="r">Value</th><th></th></tr></thead><tbody>${invs.map(i => `<tr><td><span class="mono">${esc(i.invNo)}</span><div class="small muted">${fd(i.date)}${i.status === 'Accepted' ? '' : ' · <span class="pend">' + (i.status === 'Submitted' ? 'Waiting' : esc(i.status)) + '</span>'}</div></td><td class="r n">${inr(i.total)}</td><td class="r">${info(i.id)}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td class="r n">${inr(sum(invs, 'total'))}</td><td></td></tr></tbody></table>`;
  } else {
    const L = invs.flatMap(i => lineItems(i).filter(x => x.material === S.matF).map(x => ({ i, x })));
    const rate = ({ x }) => rateMT(x.value, x.kg);
    tbl = `<table class="keep ltab"><thead><tr><th>Date</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Value</th><th></th></tr></thead><tbody>${L.map(r => `<tr><td class="d">${fd(r.i.date)}</td><td class="r n">${qty(r.x.kg)}</td><td class="r n">${rate(r)}</td><td class="r n">${r.x.value ? inr(r.x.value) : '—'}</td><td class="r">${info(r.i.id)}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td class="r n">${qty(sum(L, r => r.x.kg))}</td><td></td><td class="r n">${inr(sum(L, r => r.x.value || 0))}</td><td></td></tr></tbody></table>`;
  }
  return `<button class="back" data-act="supToPage">${ico('back', 18, 2.4)}${esc(sp.trade)}</button><div class="mhead"><div><h2>${mmy(m, 'en', true)}</h2><p>${esc(sp.trade)} · ${S.matF ? esc(mat(S.matF).en) : 'All materials'} · supplied to Dodla</p></div></div>
  <div class="mctl">${mMatPick()}</div>
  <section class="mcard">${invs.length ? tbl : '<div class="empty">Nothing supplied this month.</div>'}</section>`;
}
function supL3Dw(i) {
  const r = l3Rows(S.supPg)[i]; if (!r) return;
  DWS = null;
  openDw(`${dwHead((L3SHORT[r.k] || 'Entry') + ' · ' + (r.inn ? '+' + inr(r.inn) : '−' + inr(r.out)), fd(r.date))}${kv([[esc(l3WhatD(r)), esc(l3RefD(r))], ['Balance with supplier after this', inr(r.bal)]])}`);
}
function mSupKyc() {
  const s = sup(S.supPg); if (!s) { S.mv = 'reports'; return mReportsM(); }
  const open = s.status === 'Pending' || s.status === 'Rejected';
  return `<button class="back" data-act="supKycBack">${ico('back', 18, 2.4)}${open ? 'Back' : esc(s.trade)}</button><div class="mhead"><div><h2>KYC</h2><p>${esc(s.name)} · ${esc(s.code)} · ${esc(s.status)}</p></div></div>
  <div class="mkyc">${supKycParts(s.id)}</div>
  <section class="mcard"><div class="mgh">KYC documents</div><div class="btnrow" style="padding:4px 0 12px">${s.kyc.map((d, i) => `<button class="btn" data-act="kyc" data-id="${s.id}" data-i="${i}">${ico('doc', 16)} ${esc(d.type)}</button>`).join('') || '<span class="sub">None uploaded</span>'}</div></section>
  <section class="mcard"><div class="mgh">Approval history</div>${histList(s.hist)}</section>`;
}
function supOpen(id) {
  if (S.mv !== 'supM' && S.mv !== 'supKyc') S.supBack = S.mv;
  const s = sup(id); S.supPg = id; S.mv = s && (s.status === 'Pending' || s.status === 'Rejected') ? 'supKyc' : 'supM';
  closeDw(); render(); window.scrollTo(0, 0);
}

/* ---------- repayments from master suppliers to Dodla ---------- */
function dwSrep(id) {
  const r = DB.srep.find(x => x.id === id); if (!r) return; const s = sup(r.supId), st = settle(r.supId); DWS = null;
  openDw(`${dwHead('Repayment received · ' + inr(r.amount), esc(s.name) + ' · ' + fd(r.date), chip(r.status === 'Submitted' ? 'Waiting for approval' : r.status))}
  ${kv([['Payment mode', esc(r.mode)], ['Reference / UTR', '<span class="mono">' + esc(r.utr || '—') + '</span>'], ['Recorded by', esc(r.by) + ' · ' + fdt(r.ts)], ['Supplier position now', posText(st.net)], r.note ? ['Note', esc(r.note)] : null])}
  ${r.proof ? `<img class="thumb" alt="Payment proof" data-act="imgsrc" src="${imgSrc(r.proof, 'PAYMENT', 'UTR ' + (r.utr || ''), inr(r.amount))}">` : ''}
  ${r.status === 'Submitted' && can('pay') ? `<form id="mSrepRev" data-id="${r.id}" class="card" novalidate><h3>Has Dodla received this money?</h3><div class="f"><label for="srNote">Note <span class="opt">required to reject</span></label><input class="inp" id="srNote" name="note" placeholder="e.g. credited on 26 Nov, bank statement checked"></div><div class="btnrow"><button class="btn good" type="submit" name="d" value="Approved">Approve</button><button class="btn bad" type="submit" name="d" value="Rejected">Reject</button></div></form>` : ''}`);
}

function mSupList() {
  const sp = sup(S.supPg); if (!sp) { S.mv = 'reports'; return mReportsM(); }
  const k = ['recv', 'supd', 'repd'].includes(S.supLk) ? S.supLk : 'recv', desc = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts;
  const L = k === 'recv' ? DB.funds.filter(f => f.supId === sp.id).sort(desc).map(f => ({ act: `data-act="fundrow" data-id="${f.id}"`, date: f.date, v: f.amount, ok: true, sub: f.kind === 'advance' ? '' : 'Settlement paid' }))
    : k === 'supd' ? DB.invoices.filter(i => i.supId === sp.id).sort(desc).map(i => ({ act: `data-act="minv" data-id="${i.id}"`, date: i.date, v: i.status === 'Accepted' ? i.acceptedValue : i.total, ok: i.status === 'Accepted', sub: esc(i.invNo) + (i.status === 'Accepted' ? '' : ` · <span class="pend">${i.status === 'Submitted' ? 'Waiting' : esc(i.status)}</span>`) }))
    : DB.srep.filter(x => x.supId === sp.id).sort(desc).map(x => ({ act: `data-act="msrep" data-id="${x.id}"`, date: x.date, v: x.amount, ok: x.status === 'Approved', sub: x.status === 'Approved' ? '' : `<span class="pend">${x.status === 'Submitted' ? 'Waiting' : esc(x.status)}</span>` }));
  const title = { recv: 'Funds disbursed', supd: 'Items supplied', repd: 'Repaid to Dodla' }[k];
  return `<button class="back" data-act="supToPage">${ico('back', 18, 2.4)}${esc(sp.trade)}</button><div class="mhead"><div><h2>${title}</h2><p>${esc(sp.trade)} · ${esc(sp.code)}</p></div></div>
  <section class="mcard">${L.length ? `<table class="keep ltab"><thead><tr><th>Date</th><th></th><th class="r">Amount</th></tr></thead><tbody>${L.map(x => `<tr class="click" ${x.act} tabindex="0"><td class="d">${fdY(x.date)}</td><td class="small">${x.sub}</td><td class="r n">${inr(x.v)}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td></td><td class="r n">${inr(sum(L.filter(x => x.ok), 'v'))}</td></tr></tbody></table>` : '<div class="empty">No entries yet.</div>'}</section>`;
}
function dwFundRow(id) {
  const f = DB.funds.find(x => x.id === id); if (!f) return; DWS = null;
  openDw(`${dwHead((f.kind === 'advance' ? 'Funds sent' : 'Settlement paid') + ' · ' + inr(f.amount), esc(sup(f.supId).name) + ' · ' + fd(f.date))}${kv([['UTR', '<span class="mono">' + esc(f.utr) + '</span>'], f.purpose ? ['Purpose', esc(f.purpose)] : null, f.acct ? ['Paid from', esc(f.acct)] : null, f.remarks ? ['Remarks', esc(f.remarks)] : null, ['Recorded by', esc(f.by || '—')]])}`);
}

/* ---------- Recent activity: every entry master suppliers record, newest first (10 Dec 2026) ---------- */
// Each record is stored once in its own list; this only gathers them, so new entries show here automatically.
const ACT_TYPES = [['farmer', 'Farmer added'], ['pay', 'Payment to farmer'], ['buy', 'Purchase from farmer'], ['fund', 'Funds received from Dodla'], ['own', 'Own expenses'], ['frep', 'Repayment by farmer'], ['srep', 'Repayment to Dodla'], ['inv', 'Invoice to Dodla'], ['plan', 'Supply plan']];
const ACT_LABEL = Object.fromEntries(ACT_TYPES);
function actEntries() {
  const E = [], add = (k, x, o) => E.push({ k, id: x.id, supId: x.supId, farmerId: x.farmerId || '', date: x.date, ts: x.ts || 0, amount: null, ...o });
  DB.farmers.forEach(f => add('farmer', f, { date: f.joined, act: 'mfarmer', desc: `${f.code} · ${f.mobile}${f.city || f.village ? ' · ' + [f.village, f.city].filter(Boolean).join(', ') : ''}` }));
  DB.fadv.forEach(x => add('pay', x, { amount: x.amount, act: 'actdw', kind: 'fadv', desc: 'Advance · ' + x.mode + (x.purpose ? ' · ' + x.purpose : '') }));
  DB.fpay.forEach(x => add('pay', x, { amount: x.amount, act: 'actdw', kind: 'fpay', desc: 'Against items supplied · ' + x.mode }));
  DB.fsup.forEach(x => add('buy', x, { amount: x.value, act: 'mfsup', desc: qty(x.kg) + ' · ' + matsEn(x) + (x.ewb ? ' · EWB ' + x.ewb : '') }));
  DB.funds.forEach(x => add('fund', x, { amount: x.amount, act: 'fundrow', desc: (x.kind === 'advance' ? 'Funds sent (advance)' : 'Settlement paid') + (x.utr ? ' · UTR ' + x.utr : '') }));
  (DB.sexp || []).forEach(x => add('own', x, { amount: x.amount, act: 'actdw', kind: 'sexp', desc: scat(x.cat).en + ' · ' + x.status }));
  DB.frep.forEach(x => add('frep', x, { amount: x.amount, act: 'actdw', kind: 'frep', desc: 'Advance repaid · ' + x.mode }));
  DB.srep.forEach(x => add('srep', x, { amount: x.amount, act: 'msrep', desc: x.mode + ' · ' + (x.status === 'Submitted' ? 'Waiting for approval' : x.status) }));
  DB.invoices.forEach(x => add('inv', x, { amount: x.total, act: 'minv', desc: x.invNo + ' · ' + qty(x.kg) + ' ' + matsEn(x) + ' · ' + x.status }));
  DB.plans.forEach(x => add('plan', x, { date: x.month + '-01', act: 'actdw', kind: 'plan', desc: mmy(x.month) + ' · ' + mat(x.material).en + ' · ' + qty(x.kg) }));
  // newest first: by date, then by when it was recorded
  return E.filter(e => sup(e.supId)).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts);
}
const actFiltered = () => actEntries().filter(e => (!S.raSup || e.supId === S.raSup) && (!S.raType || e.k === S.raType));
const actSupOpts = () => [['', 'All master suppliers'], ...DB.suppliers.filter(x => x.status !== 'Pending' && x.status !== 'Rejected').map(x => [x.id, esc(x.name)])];
const actTypeOpts = () => [['', 'All transactions'], ...ACT_TYPES];
const actPick = (key, opts, label) => `<select class="sel" data-filt="${key}" aria-label="${label}">${opts.map(([v, l]) => `<option value="${v}" ${(S[key] || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const actAttrs = e => `data-act="${e.act}" data-id="${e.id}"${e.kind ? ` data-k="${e.kind}"` : ''}`;
const actWhen = e => e.ts ? 'Recorded ' + fdt(e.ts) : '';
function mActivity() {
  const all = actFiltered(), n = S.raN || 100, list = all.slice(0, n);
  const more = all.length > n ? `<button class="btn block" data-act="actMore">Show ${Math.min(100, all.length - n)} more · ${all.length - n} not shown</button>` : '';
  const ctl = `${actPick('raSup', actSupOpts(), 'Master supplier')}${actPick('raType', actTypeOpts(), 'Transaction type')}`;
  const sub = `${plural(all.length, 'entry', 'entries')}${S.raSup ? ' · ' + esc(sup(S.raSup).name) : ' · all master suppliers'}`;
  if (MOB()) return `<div class="mhead"><div><h2>Recent activity</h2><p>${sub}</p></div></div><div class="mctl">${ctl}</div>
    <section class="mcard">${list.length ? list.map(e => mRow(actAttrs(e), `${ACT_LABEL[e.k]}${e.farmerId && farmer(e.farmerId) ? ' · ' + esc(farmer(e.farmerId).name) : ''}`, `${fdY(e.date)} · ${esc(sup(e.supId).trade)}<br>${esc(e.desc)}`, e.amount != null ? inr(e.amount) : '')).join('') : '<div class="empty">No activity matches.</div>'}</section>${more}`;
  return `<div class="pagehead"><div><h2>Recent activity</h2><p>Everything master suppliers record, newest first. Click an entry for its full details.</p></div></div>
  <div class="btnrow" style="align-items:center">${ctl}<span class="sub">${sub}</span></div>
  <section class="card"><div class="tablewrap"><table><thead><tr><th>Date</th><th>Master supplier</th><th>Transaction type</th><th>Farmer</th><th class="r">Amount</th><th>Description</th></tr></thead><tbody>
  ${list.map(e => `<tr class="click" ${actAttrs(e)} tabindex="0"><td>${fd(e.date)}${e.ts ? `<div class="sub">${actWhen(e)}</div>` : ''}</td><td>${esc(sup(e.supId).trade)}<div class="sub">${esc(sup(e.supId).code)}</div></td><td>${ACT_LABEL[e.k]}</td><td class="nm">${e.farmerId && farmer(e.farmerId) ? esc(farmer(e.farmerId).name) + `<div class="sub">${esc(farmer(e.farmerId).code)}</div>` : '<span class="sub">—</span>'}</td><td class="r">${e.amount != null ? inr(e.amount) : '<span class="sub">—</span>'}</td><td class="small">${esc(e.desc)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No activity matches.</td></tr>'}
  </tbody></table></div></section>${more}`;
}
// full details for the entries that have no detail sheet of their own in the staff app
function dwAct(kind, id) {
  const L = { fadv: DB.fadv, fpay: DB.fpay, frep: DB.frep, sexp: DB.sexp || [], plan: DB.plans }[kind], x = L && L.find(y => y.id === id); if (!x) return;
  const s = sup(x.supId), f = x.farmerId && farmer(x.farmerId); DWS = null;
  const supLink = `<button class="linkbtn" data-act="msup" data-id="${s.id}">${esc(s.name)} ›</button>`;
  const farmLink = f ? ['Farmer', `<button class="linkbtn" data-act="mfarmer" data-id="${f.id}">${esc(f.name)} · ${esc(f.code)} ›</button>`] : null;
  const rec = x.ts ? ['Recorded', esc(x.by || s.contact || s.name) + ' · ' + fdt(x.ts)] : null;
  const pic = (src, a, b, c) => src ? `<img class="thumb" alt="${a}" data-act="imgsrc" src="${imgSrc(src, a.toUpperCase(), b, c)}">` : '';
  const edits = advEdits(x).map(e => `<div class="editlog"><b>Edited</b> by ${esc(e.by)} · ${fdt(e.at)}: ${inr(e.from)} → ${inr(e.to)}${e.fromDate !== e.toDate ? ' · date ' + fd(e.fromDate) + ' → ' + fd(e.toDate) : ''}${e.fromMode !== e.toMode ? ' · mode ' + esc(e.fromMode) + ' → ' + esc(e.toMode) : ''} · “${esc(e.note)}”</div>`).join('');
  let head, rows;
  if (kind === 'fadv' || kind === 'fpay') {
    head = 'Payment to farmer · ' + inr(x.amount);
    rows = [farmLink, ['Payment date', fd(x.date)], ['Amount', inr(x.amount)], ['Paid as', kind === 'fadv' ? 'Advance (from Dodla funds)' : 'Against items supplied'], ['Payment mode', esc(x.mode || '—')], x.utr ? ['UTR', '<span class="mono">' + esc(x.utr) + '</span>'] : null, x.purpose ? ['Purpose', esc(x.purpose)] : null, x.season ? ['Season', esc(x.season)] : null, ['Remarks', esc(x.remarks || '—')], rec];
  } else if (kind === 'frep') {
    head = 'Repayment by farmer · ' + inr(x.amount);
    rows = [farmLink, ['Date', fd(x.date)], ['Amount', inr(x.amount)], ['Payment mode', esc(x.mode || '—')], ['Remarks', esc(x.remarks || '—')], rec];
  } else if (kind === 'sexp') {
    head = 'Own expense · ' + inr(x.amount);
    rows = [['Category', esc(scat(x.cat).en)], ['Date', fd(x.date)], ['Amount', inr(x.amount)], ['Payment mode', esc(x.mode || '—')], ['Description', esc(x.remarks || '—')], ['Status', chip(x.status)], x.note ? ['Dodla’s note', esc(x.note)] : null, rec];
  } else {
    head = 'Supply plan · ' + mmy(x.month);
    rows = [['Month', mmy(x.month)], ['Material', esc(mat(x.material).en)], ['Planned quantity', qty(x.kg)], ['Note', esc(x.note || '—')], x.ts ? ['Last updated', fdt(x.ts)] : null];
  }
  openDw(`${dwHead(head, supLink + (x.date ? ' · ' + fd(x.date) : ''))}${kv(rows)}${edits}
  ${pic(x.proof, 'Payment proof', x.mode || '', inr(x.amount || 0))}${pic(x.photo, 'Bill', scat(x.cat || '').en, inr(x.amount || 0))}
  ${x.hist && x.hist.length ? `<section class="card"><div class="card-h"><h3>History</h3></div>${histList(x.hist)}</section>` : ''}`);
}
