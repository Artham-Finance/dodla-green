const fs = require('fs'), path = require('path');
const [src, out] = process.argv.slice(2);
const L = fs.readFileSync(src, 'utf8').split('\n');
const lines = (a, b) => L.slice(a - 1, b).join('\n');
const part = n => fs.readFileSync(path.join(__dirname, n), 'utf8');
const sub = (s, k, v) => { if (!s.includes(k)) throw new Error('missing ' + k); return s.split(k).join(v); };
// sanity: the line ranges we reuse
const expect = { 389: 'const $ =', 413: 'const daysBetween', 478: '/* ---------------- icons', 498: 'const ico =', 780: '/* ---------------- turmeric artwork', 806: 'const imgSrc', 1578: 'function loadScript', 1593: '}', 1610: '// Bill total in words', 1655: '}', 1701: 'function shrinkImage', 1705: '}', 1923: 'const tipEl', 1929: "document.addEventListener('scroll'", 362: '</style>', 386: "'use strict';" };
for (const [n, s] of Object.entries(expect)) if (!L[n - 1].trim().startsWith(s)) throw new Error('line ' + n + ' is: ' + L[n - 1].slice(0, 60));
const css = `
/* ---------- master supplier model ---------- */
.fapp{max-width:520px}
.fnav .in{max-width:520px}
.bal .split.s3{grid-template-columns:repeat(3,minmax(0,1fr))}
.bal .split.s3 b{font-size:14.5px}
.bal .split span,.kv span,.stmt span{overflow-wrap:anywhere}
html[lang=ta] .fnav button,html[lang=ml] .fnav button{font-size:9.5px;letter-spacing:-.02em}
.bal .split.s3 > div{min-width:0}
html[lang=ta] .bal .split.s3 span,html[lang=ml] .bal .split.s3 span{font-size:11px}
.segbar{flex-wrap:wrap;flex:none}
.segbar button{flex:1 1 auto}
.txn{padding:10px 0;border-top:1px dashed var(--line);display:flex;flex-direction:column;gap:3px}
.fcard > h3 + .txn{border-top:0}
.big4 .bigbtn{min-height:108px}
/* + button (bottom right) with the sheet of add actions */
.fnav .in{grid-template-columns:repeat(2,1fr)}
.rupee .bigin{font-family:inherit;font-size:16px;font-weight:700;padding:10px 14px 10px 32px}
.rupee em{font-size:16px;left:13px}
.mlines{display:flex;flex-direction:column;gap:10px}
.mline{background:var(--sunk);border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px}
.mlhead{display:flex;gap:8px;align-items:center}
.mlhead select{flex:1;min-width:0}
.mldel{border:0;background:none;color:var(--muted);width:40px;height:40px;display:grid;place-items:center;border-radius:10px;flex:none}
.mlgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mlgrid label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--muted);font-weight:600;min-width:0}
.mlgrid .inp{font-weight:700;color:var(--ink)}
.mltot{display:flex;justify-content:space-between;align-items:center;padding:4px 4px 0;font-size:15px}
.mltot b{font-size:16px}
.fold{background:var(--sunk);border-radius:14px;padding:0 14px}
.fold > summary{list-style:none;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:14px 0;font-weight:700;cursor:pointer}
.fold > summary::-webkit-details-marker{display:none}
.fold > summary .opt{font-weight:500;color:var(--muted);font-size:13px}
.fold > summary svg{color:var(--muted);transition:transform .15s}
.fold[open] > summary svg{transform:rotate(90deg)}
.fold .foldin{display:flex;flex-direction:column;gap:12px;padding-bottom:14px}
.editlog{background:var(--amber-bg,#fdf3e1);color:#7a4a00;border-radius:10px;padding:8px 10px;font-size:12.5px;line-height:1.5;margin-top:6px}
.renact{display:flex;align-items:center;gap:14px;flex:none}
.renrow{gap:8px}
.renrow .inp{flex:1;min-width:0}
.mehead{width:100%;border:0;background:none;padding:0;text-align:left;color:inherit;cursor:pointer}
.mehead > svg{color:var(--muted);flex:none}
.fcard.frow{flex-direction:row;align-items:center;justify-content:space-between;gap:12px;text-align:left}
.fcard.frow > div{flex:1;min-width:0}
.fcard.frow b{font-size:16px}
.fcard.frow > svg{color:var(--muted);flex:none}
/* Dodla staff on a phone */
body.dmob .ws.mws{padding-bottom:96px;display:flex;flex-direction:column;gap:14px}
body.dmob .dlmenu{display:none}
.dnav .in{grid-template-columns:repeat(2,1fr)!important;max-width:520px}
/* phone layout on a wide window (?view=phone): keep it phone-width and centred */
body.dforce .top-in,body.dforce .ws.mws{max-width:480px}
body.dforce .ws.mws{margin:0 auto}
body.dforce .dnav .in{max-width:480px}
body.dforce .dw{justify-content:center;align-items:flex-end}
body.dforce .dw .panel{width:min(480px,100%);height:auto;max-height:94%;border-radius:22px 22px 0 0}
.mhead{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.mhead h2{font-family:var(--f-display);font-size:22px;margin:0}
.mhead p{margin:2px 0 0;color:var(--muted);font-size:14px}
.apprlink{border:0;background:none;padding:4px 0;font-weight:700;font-size:15px;color:var(--accent);text-decoration:none;white-space:nowrap;display:inline-flex;align-items:center;gap:5px}
.apprlink em{font-style:normal;background:var(--bad);color:#fff;border-radius:10px;font-size:12px;padding:1px 7px;text-decoration:none}
.mtiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.mtile small{font-size:12px;color:var(--muted)}
.mtile.hl{border-color:var(--good);background:var(--good-soft)}
.mtile.hl.neg b{color:var(--bad)}
.mkyc{display:flex;flex-direction:column;gap:12px}
.mkyc .kv{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:6px 14px}
body.dmob .ws.mws > .linkbtn{align-self:flex-start}
.mtiles.m3{grid-template-columns:repeat(3,minmax(0,1fr))}
.mtiles.m3 .mtile b{font-size:16px}
.mctl{display:flex;flex-direction:column;gap:8px}
.mctl .search{width:100%}
.mctl:has(.mtiles){display:block}
.mcard .empty{padding:18px 0}
.fapp .mcard{padding:2px 14px}
.fapp .mrow{padding:10px 0;font-size:15px}
.dw .mcard{margin:4px 0}
.dw div.mrow{cursor:default}
/* one-line list rows: name in bold, the rest lighter, same size */
.mrow.one{gap:8px;padding:11px 0}
/* statements written as a sum: + / − / = on each line */
.opst > div{display:grid;grid-template-columns:18px 1fr auto;align-items:baseline;gap:6px;padding:8px 0;border-bottom:1px dashed var(--line);font-size:15px}
.opst > div:last-child{border-bottom:0}
.opst .op{color:var(--muted);font-weight:700}
.opst b{font-size:15px}
.opst > div.eq{border-top:2px solid var(--ink);border-bottom:0;margin-top:2px;padding-top:10px}
.opst > div.eq .olb,.opst > div.eq b{font-weight:800;font-size:16px}
.opst > div.amb b,.opst > div.amb .olb{color:var(--amber)}
.oplink{border:0;background:none;padding:0;font:inherit;color:inherit;text-align:left;cursor:pointer}
table.ltab tr.tot td{font-weight:800;border-bottom:0}
.cardlink{display:flex;justify-content:space-between;align-items:center;width:100%;border:0;background:none;padding:0;color:inherit;text-align:left;cursor:pointer}
.cardlink h3{margin:0}
.cardlink > svg{color:var(--muted)}
.mlink{color:inherit}
/* tappable rows show a chevron › at the end instead of underlined text (client, 1 Dec) */
.apprlink::after{content:"›";color:var(--muted);font-weight:700;margin-left:6px}
.linkbtn{text-decoration:none}
.cellbtn::after{content:"›";color:var(--muted);font-weight:700;margin-left:4px;font-size:.9em}
.chv{color:var(--muted);font-weight:700;margin-left:8px}
.opst > div.lk{grid-template-columns:18px 1fr auto 14px;cursor:pointer}
.opst > div.lk:active{background:var(--sunk)}
.opst > div:not(.lk){grid-template-columns:18px 1fr auto 14px}
.strow{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0;border-top:1px dashed var(--line);font-size:14px;cursor:pointer}
.strow b{font-variant-numeric:tabular-nums}
.strow:active{background:var(--sunk)}
table.ltab tr.click td:last-child::after{content:'›';color:var(--muted);font-weight:700;margin-left:8px}
.infobtn{border:0;background:none;color:var(--accent);width:32px;height:32px;display:inline-grid;place-items:center;border-radius:8px;padding:0;cursor:pointer}
.infobtn:active{background:var(--sunk)}
/* purchase / invoice sheet */
table.mtbl{font-size:14px}
table.mtbl td{padding:9px 0}
table.mtbl td + td,table.mtbl th + th{padding-left:8px}
.shbtns{display:flex;gap:8px;flex-wrap:wrap}
/* Pay farmer: how the payment will be recorded */
.paypv{background:var(--good-soft);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:5px;color:var(--good);font-size:14.5px}
.paypv > div{display:flex;justify-content:space-between;gap:10px}
.paypv .adv{color:var(--ink)}
.paypv .bad{color:var(--bad);font-weight:600}
.scanstat.warn{background:var(--amber-soft);color:var(--amber)}
.chipbtn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--surface);color:var(--accent);border-radius:20px;padding:7px 14px;font-size:14px;font-weight:600}
.chipbtn.on{background:var(--good-soft);border-color:var(--good)}
.shdt .kv{display:grid;grid-template-columns:1fr;gap:0}
.shdt .kv > div{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border:0;border-bottom:1px solid var(--line);background:none;border-radius:0}
.shdt .kv > div:last-child{border-bottom:0}
.shdt .kv span{color:var(--muted);font-size:14px}
.shdt .kv b{font-size:14px;text-align:right}
/* farmer transactions: a plain three-column table, kept as a table on phones */
table.ltab{width:100%;border-collapse:collapse;font-size:14.5px}
table.ltab th{font-size:12.5px;color:var(--muted);font-weight:600;text-align:left;padding:4px 0 6px;border-bottom:1px solid var(--line)}
table.ltab td{padding:10px 0;border-bottom:1px solid var(--line);vertical-align:middle}
table.ltab tr:last-child td{border-bottom:0}
table.ltab .d{color:var(--muted);white-space:nowrap;width:1%;padding-right:12px}
table.ltab .r{text-align:right;white-space:nowrap}
table.ltab tr.click{cursor:pointer}
/* Own account: funds received from Dodla stand out in green (client colour #00B050) */
table.ltab tr.fundin td{color:#00B050}
table.ltab .pend{color:var(--amber);font-weight:600;font-size:13px}
table.ltab tr.click:active td{background:var(--sunk)}
.fhead .apprlink{align-self:flex-start;margin-top:6px}
.mrow.one > b{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:55%;flex:none}
.mrow.one > span{flex:1;min-width:0;display:block;color:var(--muted);font-size:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* register style: FM code and Aadhaar in fixed columns, then the name */
.mrow.one.reg{display:grid;grid-template-columns:68px 82px minmax(0,1fr) 16px;gap:8px}
.mrow.one.reg > span{flex:none;font-size:13.5px}
.mrow.one.reg > b{max-width:none;min-width:0}
.mrow.one.reg small{font-weight:400;color:var(--muted);font-size:inherit}
.mtile{border:1px solid var(--line);background:var(--surface);border-radius:14px;padding:12px;text-align:left;display:flex;flex-direction:column;gap:4px}
.mtile span{font-size:13px;color:var(--muted);line-height:1.3}
.mtile b{font-size:19px}
.mcard{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:6px 14px;display:flex;flex-direction:column}
.mcard > .small{padding:2px 0 4px}
.mgh{font-size:13px;color:var(--muted);font-weight:700;padding:8px 0 4px}
.mrow{display:flex;align-items:center;gap:10px;width:100%;border:0;border-top:1px solid var(--line);background:none;padding:12px 0;text-align:left;font-size:15px;color:var(--ink)}
.mgh + .mrow,.mmctl + .mrow,.mcard > .small + .mrow,.mcard > .mrow:first-child{border-top:0}
.mrow > span{flex:1;min-width:0;display:flex;flex-direction:column}
.mrow small{font-size:12.5px;color:var(--muted)}
.mrow > b{font-size:15px;white-space:nowrap}
.mrow > svg{color:var(--muted);flex:none}
.mrow.tot span{font-weight:700}
.mrow .ml{flex-direction:row;align-items:center;gap:10px}
.mic{width:32px;height:32px;border-radius:9px;background:var(--good-soft);color:var(--good);display:grid;place-items:center;flex:none}
.mmctl{display:flex;gap:8px;align-items:center;padding:8px 0}
.mmctl select{flex:1;min-width:0}
.mmctl.mm2{padding-top:0}
.mmtitle{margin:4px 0 2px;font-size:17px;font-weight:800;color:var(--ink);text-transform:none;letter-spacing:0}
.mmctl .segbar{flex:none}
/* material picker and Quantity/Value switch share one height */
.mmctl.mm2{align-items:stretch}
.mmctl.mm2 select,.mmctl.mm2 .segbar{height:39px;box-sizing:border-box}
.mmctl.mm2 select{padding-top:0;padding-bottom:0;font-size:14px;border-radius:10px}
.mmctl.mm2 .segbar{align-items:stretch}
.mmctl.mm2 .segbar button{display:flex;align-items:center;justify-content:center}
.mcard table.ltab tr.tot td{font-weight:700;border-bottom:0}
/* table headers look like the total row: shaded, bold, dark, same size as the rows (client, 30 Nov) */
table.ltab thead th{background:var(--sunk);color:var(--ink);font-weight:700;font-size:inherit;text-transform:none;letter-spacing:0;padding:10px 0;border-bottom:0}
table.ltab thead th:first-child,table.ltab td:first-child{padding-left:8px}
table.ltab thead th:last-child,table.ltab td:last-child{padding-right:8px}
.mcard table.ltab td.click{cursor:pointer}
.mmstep{display:flex;align-items:center;gap:2px;font-size:14px;font-weight:700;white-space:nowrap}
.mmstep button{border:0;background:none;width:32px;height:40px;font-size:20px;color:var(--ink)}
.mmstep button:disabled{color:var(--line)}
.fab{--fr:max(16px,calc((100vw - 520px) / 2 + 16px))}
.fabbtn{position:fixed;right:var(--fr);bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:41;width:60px;height:60px;border-radius:50%;border:0;background:var(--accent);color:#fff;display:grid;place-items:center;box-shadow:0 6px 18px rgba(20,40,25,.28),0 1px 3px rgba(0,0,0,.18);transition:transform .2s ease,background .2s}
.fabbtn:active{transform:scale(.94)}
.fab.open .fabbtn{transform:rotate(45deg);background:var(--ink)}
.fabback{position:fixed;inset:0;z-index:40;background:rgba(15,25,18,.38);opacity:0;pointer-events:none;transition:opacity .18s}
.fabsheet{position:fixed;left:50%;bottom:calc(156px + env(safe-area-inset-bottom,0px));z-index:41;width:min(488px,calc(100vw - 32px));transform:translate(-50%,12px);opacity:0;pointer-events:none;visibility:hidden;background:var(--bg);border-radius:22px;padding:16px;box-shadow:0 12px 36px rgba(0,0,0,.22);transition:opacity .18s,transform .18s,visibility .18s}
.fabsheet h3{margin:2px 4px 12px;font-size:16px}
.fabsheet h3{margin:2px 4px 10px;font-size:17px;text-transform:none;letter-spacing:0;color:var(--ink)}
.addgrp{display:flex;flex-direction:column;gap:6px}
.addgrp + .addgrp{border-top:1px solid var(--line);margin-top:14px;padding-top:12px}
.addlbl{font-size:13px;color:var(--muted);margin:0 4px 2px}
.additem{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:8px 12px 8px 10px;border:1px solid var(--line);border-radius:14px;background:var(--surface);text-align:left;font-size:16px;color:var(--ink)}
.additem:active{background:var(--sunk)}
.additem .lbl{flex:1;min-width:0}
.additem .ic{width:40px;height:40px;border-radius:11px;display:grid;place-items:center;flex:none;background:var(--good-soft);color:var(--good)}
.addgrp.oth .ic{background:var(--grey-soft);color:var(--ink)}
.additem > svg{color:var(--muted);flex:none}
.fab.open .fabback{opacity:1;pointer-events:auto}
.fab.open .fabsheet{opacity:1;transform:translate(-50%,0);pointer-events:auto;visibility:visible}
@media (prefers-reduced-motion:reduce){.fabbtn,.fabback,.fabsheet{transition:none}}
.scanrow{display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:24px}
.scanthumb{height:54px;max-width:96px;object-fit:cover;border-radius:8px;border:1px solid var(--line);cursor:zoom-in}
.lhero p{font-size:14px}
.kv b .sub{font-weight:500}
.dw-h .linkbtn{font-size:12.5px;padding:0}
.top .hbtn{width:40px;height:40px;border-radius:12px;color:var(--muted)}
.top .hbtn:hover,.top .hbtn[aria-current]{color:var(--accent);border-color:var(--accent)}
.top .hbtn em{top:-6px;right:-6px}
/* ---------- simplified staff navigation ---------- */
.cellbtn{border:0;background:none;padding:0;font:inherit;color:inherit;cursor:pointer;text-align:inherit;text-decoration:none;}
.cellbtn:hover,.cellbtn:focus-visible{color:var(--accent)}
.kpi.hl .cellbtn,.pagehead p .cellbtn{text-decoration-color:currentColor}
th .cellbtn{font-weight:inherit;letter-spacing:inherit;text-transform:inherit}
tr.tot td{font-weight:700;border-top:2px solid var(--line);background:var(--sunk)}
.chart .hit{cursor:pointer}
.mom-h{align-items:flex-start;flex-wrap:wrap;gap:12px}
.mom-ctl{flex-direction:row;gap:8px;flex-wrap:wrap}
.mom-ctl .segbar button{padding:6px 12px;font-size:13px}
table.mom td,table.mom th{white-space:nowrap}
table.mom td .sub{font-size:11.5px}
.rgroup{display:flex;flex-direction:column;gap:10px}
.rgroup h3{margin:6px 0 0;font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.rgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.rcard{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:14px;text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px 18px;cursor:pointer;color:var(--ink)}
.rcard:hover,.rcard:focus-visible{border-color:var(--accent)}
.rcard .mid{display:flex;flex-direction:column;gap:3px;min-width:0}
.rcard b{font-size:15.5px}
.rstat{font-size:13px;font-weight:700;white-space:nowrap;color:var(--muted)}
.rstat.warn{color:var(--amber)}
.rcard .chev{color:var(--muted);font-size:20px}
/* one download button with an Excel / CSV menu */
.dlmenu{position:relative;flex:none}
.dlmenu summary{list-style:none}
.dlmenu summary::-webkit-details-marker{display:none}
.dlbtn{width:40px;height:40px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:12px;cursor:pointer}
.dlmenu[open] .dlbtn{border-color:var(--accent);color:var(--accent)}
.dlpop{position:absolute;right:0;top:calc(100% + 6px);z-index:40;min-width:160px;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow);padding:6px;display:flex;flex-direction:column}
.dlpop button{border:0;background:none;text-align:left;padding:9px 12px;border-radius:8px;font:inherit;font-weight:600;color:var(--ink);cursor:pointer;display:flex;justify-content:space-between;gap:16px}
.dlpop button span{color:var(--muted);font-weight:500;font-size:12.5px}
.dlpop button:hover,.dlpop button:focus-visible{background:var(--sunk);color:var(--accent)}
/* plan vs supplied chart */
.chart .ax{font-size:10.5px;fill:var(--muted)}
.chart .cap{font-size:12px;font-weight:700;fill:var(--ink)}
.chart .cap.mut{fill:var(--muted);font-weight:600}
.chart .mo{font-size:11.5px;font-weight:600;fill:var(--ink)}
.chart .mo.cur{fill:var(--accent);font-weight:800}
.chart .pc{font-size:10.5px;fill:var(--muted)}
.chart .hit{cursor:pointer}
.chart .band{fill:var(--sunk);opacity:0;transition:opacity .12s}
.chart .band.cur{opacity:.6}
.chart .hit:hover + .band,.chart .hit:focus + .band{opacity:1}
.cstats{display:flex;gap:28px;flex-wrap:wrap;margin:2px 0 12px;padding-bottom:12px;border-bottom:1px solid var(--line)}
.cstat{display:flex;flex-direction:column;gap:1px;text-align:left;background:none;border:0;padding:0;color:var(--ink);font:inherit}
button.cstat{cursor:pointer}
button.cstat:hover b,button.cstat:focus-visible b{color:var(--accent)}
.cstat span{font-size:11.5px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}
.cstat b{font-family:var(--f-display);font-size:20px;letter-spacing:-.02em}
.cstat em{font-style:normal;font-size:12px;color:var(--muted)}
.chartwrap.anim .grow{transform-box:fill-box;transform-origin:50% 100%;animation:barUp .6s cubic-bezier(.2,.8,.2,1) both}
@keyframes barUp{from{transform:scaleY(0)}}
@media (prefers-reduced-motion:reduce){.chartwrap.anim .grow{animation:none}}
@media (max-width:640px){.cstats{gap:16px}}
.chart-h{align-items:flex-start;flex-wrap:wrap;gap:12px 24px}
.chart-h .cstats{margin:0 0 0 auto;padding:0;border:0;gap:28px;text-align:right}
.chart-h .cstat{align-items:flex-end;text-align:right}
@media (max-width:640px){.chart-h .cstats{margin:0;gap:16px;text-align:left}.chart-h .cstat{align-items:flex-start;text-align:left}}
`;
let head = lines(1, 361) + css + lines(362, 386);
head = sub(head, '<small>Advances · Expenses · Procurement</small>', '<small>Master suppliers · Farmers · Procurement</small>');
head = sub(head, '<title>Dodla Green</title>', '<title>DNP RM</title>');
head = sub(head, '<b>Dodla Green</b>', '<b>DNP RM</b>');
let a = part('a_core.js'); a = sub(a, '@@HELPERS@@', lines(389, 413)); a = sub(a, '@@ICONS@@', lines(478, 498)); a = sub(a, '@@SPRIG@@', lines(780, 806));
let b = part('b_ui.js'); b = sub(b, '@@SHRINK@@', lines(1701, 1705)); b = sub(b, '@@OCR@@', lines(1578, 1593)); b = sub(b, '@@AMOUNT@@', lines(1610, 1655));
let e = part('e_events.js'); e = sub(e, '@@TIP@@', lines(1923, 1929));
const html = [head, a, b, part('f_i18n.js'), part('c_sup.js'), part('d_dodla.js'), e, 'load(); render();\n})();\n</script>\n</body>\n</html>\n'].join('\n');
fs.writeFileSync(out, html);
// syntax check of the script block
const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
new Function(js);
console.log('ok', (html.length / 1024).toFixed(0) + ' KB');
