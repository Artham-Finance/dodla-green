# DNP RM (formerly Dodla Green): hand-off note

Updated 26 Nov 2026 (navigation simplified).

## What this is

**Dodla Green** is a clickable prototype for **Dodla Natural Products**. It tracks turmeric farmer advances, expenses and procurement. It is a demo for management and the client, not production software.

- There is no backend. Everything runs in one HTML file, and data is stored in the browser's `localStorage`.
- The sample data is generated from a fixed seed.

### The business model (the "Master Supplier" restructure)

The chain is **Dodla → Master Supplier → Farmers**. Farmers are **not** app users; their master supplier records everything for them.

There are two apps in the same file:

1. **Master Supplier app.** It is a phone-style layout in five languages: English, Hindi, Tamil, Telugu and Malayalam.
   - Tabs: **Home · Ledger** only. Farmers was merged into Ledger and Money removed (27 Nov); Supply removed (30 Nov).
   - The supplier manages its own farmers. It can only ever see its own data.
2. **Dodla staff app.** This is a desktop layout, English only.
   - Tabs: **Overview · Funds position · Reports** (simplified 26 Nov 2026). Every other screen opens from the Reports page or by clicking a number on the Overview.
   - The header has a **bell** icon that opens "Needs attention".
   - For Admin only, the header also has a **gear** icon that opens Users and Masters.

### Key rules already built

- **Supplier lifecycle:** suppliers register and Dodla approves them. Dodla can also reject, suspend or reactivate them. The status history is kept.
- **Farmer master:**
  - Aadhaar is mandatory and unique, and it is shown masked.
  - OCR reads the Aadhaar card and the bank passbook.
  - A name mismatch gives a warning only; it never blocks saving.
- **Farmer expenses** use 11 categories. Each one is either *reported* or *verified* by Dodla.
- **Farmer supplies:**
  - OCR reads the e-way bill and matches the farmer.
  - Nothing is posted until the user ticks the confirmation box.
- **Advance recovery from supply.** Spec example: a ₹1,00,000 advance and a ₹1,20,000 supply give ₹1,00,000 recovered and ₹20,000 payable to the farmer.
- **Three independent ledgers:**
  - Ledger 1, **settlement**, between Dodla and the supplier. `settleOf`: net > 0 means Dodla owes the supplier.
  - Ledger 2, **farmer advance and recovery**: `fledOf`.
  - Ledger 3, **fund use**: `utilOf`. Available = received − farmer advances − own expenses. Farmer expenses are *not* deducted again.
- **Supplier invoices:**
  - Suppliers raise invoices to Dodla, with OCR.
  - Dodla can accept an invoice at a reduced value, and settlement uses the accepted values.
- **Roles (staff):**
  - **Admin** can do everything.
  - **Management** can approve and decide.
  - **Accounts** can pay but cannot accept invoices or expenses.

### Sign-in rules (latest spec)

- **Phone** (installed app, or a touch screen narrower than 820 px): sign in once and stay signed in until **Sign out**.
- **Computer:** sign in once per day. The session expires at midnight, checked every 60 s and when the tab becomes visible again.

### Demo sign-ins

| Who | User ID | Password |
|---|---|---|
| Master suppliers | `murugan.traders`, `lakshmi.agro`, `godavari.tc` | `supplier@123` |
| Pending supplier (signs in to a "waiting for approval" screen only) | `duggirala.agro` | `supplier@123` |
| Suspended supplier (signs in **view-only**: banner, no + button) | `erode.spice` | `supplier@123` |
| Dodla Admin | `anand.r` | `dodla@123` |
| Dodla Management | `priya.s` | `dodla@123` |
| Dodla Accounts | `ravi.k` | `dodla@123` |

Suppliers can also sign in with their registered mobile number instead of the User ID. The farmer **Ramesh Reddy** (Godavari Turmeric Co.) carries the spec's ₹1L / ₹1.2L example.

## Files

| File | What it is |
|---|---|
| `dodla-farm-connect.html` | **The built app.** This is what the dev server serves. |
| `Dodla-Green-Master-Supplier.html` | Shareable copy of the same build. Re-copy it after each build. |
| `src/` | **The source.** Edit these files, not the HTML. |
| `dodla-green-v1-direct-farmer.html` | Old two-party version (Dodla ↔ farmer). **Needed by the build**: it supplies the CSS and some helpers. Do not edit or delete it. |
| `Dodla-Green.html` | Old shareable copy of v1. For reference only. |
| `dodla-logo.jpg` | Logo, already embedded in the HTML. |
| `.claude/launch.json`, `.claude/serve.js` | Dev server. `node .claude/serve.js .` serves on port **5178**; the preview name is `dodla`. |
| `harvest-khata.html` | An unrelated earlier prototype. |

### Source parts (`src/`)

| File | Contents |
|---|---|
| `a_core.js` | Seed data (5 suppliers, 29 farmers), state `S`, `load()` / `save`, sessions (`DEVICE`, `sessionOver`, `startSession`), the three ledgers, `supplyMonth`, `farmRoll`, icons. |
| `b_ui.js` | Shared UI: drawers, photo slots, OCR (`scanBox`, `fillFrom`, `runScan`, `sampleDoc`), `nameWarn`, sign-in screens, `renderShell` (header, tabs, bell and gear), `render()`. |
| `f_i18n.js` | Translation dictionary `TR[english] = [hi, ta, te, ml]` and `t(text, vars)`. Placeholders look like `{x}`. |
| `c_sup.js` | Master Supplier app: all screens and forms. |
| `d_dodla.js` | Dodla staff app: Overview, Suppliers (with drawer), Farmers, Review, Invoices, Procurement, Users, Masters, Needs attention, Settings. |
| `e_events.js` | Excel/CSV exports, click handlers (`data-act=…`), form submit handlers (keyed by form id). |
| `build.js` | Joins the parts plus line ranges from the v1 file, adds extra CSS, and checks the syntax. |
| `keys.js` | Translation checker. |

### Build and check

Run from the project folder:

```powershell
node src/build.js dodla-green-v1-direct-farmer.html dodla-farm-connect.html
```

```powershell
Copy-Item dodla-farm-connect.html Dodla-Green-Master-Supplier.html
```

```powershell
node src/keys.js check
```

- `build.js` prints `ok <size> KB`. It throws if the reused v1 line ranges have moved or the joined script has a syntax error.
- `keys.js check` lists supplier-side text that has no translation. Any new text you add to the **supplier** app must be wrapped in `t('…')` and added to `TR` in all four languages.

### Conventions

- **Code style:** vanilla JS inside one IIFE. Screens are template strings, and `render()` redraws the whole view.
- **Clicks:** elements carry `data-act="name"`, handled in `e_events.js`.
- **Forms:** submit handlers are keyed by the form `id`.
- **Permissions:** checked with `can('master' | 'decide' | 'pay' | 'docs')`.
- **Storage keys:**
  - data: `dodla-green.ms.v2`. Bump the version if the seed changes.
  - preferences: `dodla-green.ms.pref`, holding session, day, device, current view and language.
- **OCR:** Tesseract.js 5.1.0 from jsdelivr, so it needs internet. Every "scan" button can also generate a sample document to test with.
- **Resetting data:** to get clean sample data, clear `localStorage` in the browser.

## Changes made in the last round (all at the client's request)

1. Users and Masters moved behind the **gear** icon (Admin only). Needs attention moved behind the **bell** icon. All three were removed from the tab bar and from the Overview.
2. New sign-in: User ID + password. Phones stay signed in; computers sign in daily. Each supplier record has a User ID and password, and Admin can reset a supplier's password from the supplier drawer.
3. Overview: removed the "Farmers under master suppliers" and "Procurement this month" cards.
4. Removed the **Funds & settlement** tab.
   - Fund actions (Send funds, Pay owed, Add an adjustment) are in each supplier's drawer, and "Send funds to a supplier" is on the Overview.
   - The Overview boxes that linked to the tab now open Master suppliers.
   - (Superseded 26 Nov: `mFunds()` is now the Funds position tab.)
5. Procurement: removed the "Expected vs supplied" chart, the "By material" table and "Top farmers by supply".
   - The Overview still has its own "Turmeric to Dodla: expected vs supplied" chart.

## Navigation simplification (26 Nov 2026)

- **Three tabs:** Overview, Funds position, Reports. The bell stays the place for approvals.
- **Overview:** the six cards are all clickable. A new **Month on month** card shows the last 6 months by master supplier, switchable between *Procurement* (bought from farmers) and *Supply to Dodla*, and between quantity and value. Clicking a number, a month heading or a chart bar opens a month panel (`dwMonth`) with the transactions behind it. The "Position by master supplier" table moved to Funds position.
- **Funds position** (`mFunds`, reachable again): cards that filter the supplier table, the supplier position table with clickable figures and Excel/CSV, fund movements with export, adjustments.
- **Reports** (`mReports`): cards for Master suppliers, Farmers, Procurement month by month, Supplies and invoices, Turmeric bought from farmers (`mPurchases`, new, with export), Funds position, Expenses, Supplier ledgers (`mLedgers`, new). Each report has a "← Reports" link. `REPORT_VIEWS` decides when the Reports tab is highlighted.
- **Downloads:** every Excel/CSV pair is now one download icon (`dlBtns` → `<details class="dlmenu">`) that opens an Excel / CSV menu; it closes on a pick, an outside click or Esc.
- **Overview chart** (`supplyChart` + `chartStats`, client request): **actuals only for the last 12 months**. It shows one green bar per month for turmeric supplied to Dodla, with no plan. Only the current month is labelled, and every month shows its details on hover; clicking a month opens its invoices. Above the chart, one quiet row shows this month, the last 12 months and the monthly average. Plan against actual is still shown in the Supply view of the Month on month card. The client rejected two earlier designs: one with plan bars, hatching and coloured pills, and one with plan and supplied bars side by side. The Settlement position and Dodla owes cards are no longer highlighted.
- `.claude/launch.json` and `.claude/serve.js` were missing and have been recreated; the server honours `PORT`.

## Funds month on month (27 Nov 2026)

- On the Overview, between the flashcards and the procurement "Month on month" card. **`fundCard()`** uses the same layout and behaviour as `momCard()`.
- **Switch:** one three-way switch (`S.seg.fmo`): *Funds disbursed* (funds from Dodla that month), *Funds utilised* (farmer advances plus the supplier's own expenses, except rejected ones) and *Funds available* (the balance at the end of the month).
- **Last column:** for disbursed and utilised it shows the total for the 6 months; for available it shows the balance now.
- **Rule:** the same as the fund-use ledger, so the "Balance now" total equals the *Available with suppliers* card.
- **Clicks:** a number, a month heading or a supplier opens `dwFundMonth(month, supplier, metric)`, which shows the opening, disbursed, utilised and closing figures plus the transactions.
- **Earlier attempt:** a fuller fund movement report on Funds position (with material payments and a chart) was built on 27 Nov and then reverted at the client's request.

## Supplier app: one + button for all add actions (27 Nov 2026)

- **Design principle (client):** keep screens clean and minimal. Show only essential information, avoid buttons that aren't needed, and keep navigation shallow. Apply this to every new screen.
- **Home:** the six action tiles were removed. One round **+** button sits at the bottom right, above the tab bar, on the five main tabs: Home, Farmers, Money, Supply and Ledgers. It is hidden on forms, on the farmer page and for suspended suppliers.
- **The sheet** (client-approved sample): tapping + opens a sheet with a compact list of the six actions in two groups (`ADD` in `c_sup.js`).
  - *Farmer transactions*, in workflow order with green icons: Add a farmer, Give advance, Buy from farmer, Farmer expense.
  - A divider, then *Other transactions* with grey icons: My expense, Invoice to Dodla.
  - Each action is one slim bordered row: icon, label, arrow.
  - The icons are new line icons (`userplus`, `cash`, `plant`, `receiptrs`, `purse`, `fileinv`, `chevr` in `a_core.js`), drawn after Tabler icons (MIT licence). While the sheet is open, the + turns into ×. Tapping outside, pressing Esc or picking an action closes it (`fabToggle` in `e_events.js`).
- **Home also lost** the "Settlement with Dodla" card and the "to pay to farmers" alert (client request). The same figures are still shown under Ledgers and Farmers. Home now shows: greeting, funds still with you, Dodla's queries (only when there are any) and Your farmers.
- **Duplicates removed:** the "add" buttons on the Farmers, Money and Supply tabs were removed because the + covers them.
- **Kept, because they are context actions rather than general adds:**
  - the buttons on a farmer's page, which pre-fill that farmer
  - "Add or change a monthly plan" under Supply plan
  - "Update and resend" on queried invoices

## Supplier app: Farmers merged into Ledger (27 Nov 2026)

- **Bottom bar:** four tabs: Home, Money, Supply, Ledger. The Farmers tab is gone. Any old link to `farmers` (for example Home's "Your farmers" card or a farmer page's Back) now opens Ledger → Farmer.
- **Ledger** (`sAccount`, `S.seg.acct`) has two sub-tabs:
  - **Farmer** (`farmerList`): search, plus one row per farmer showing only the name, the FM code and the masked Aadhaar (`XXXX 8688`). At the client's request it has no amount labels. Tapping a row opens the unchanged farmer page (`sFarmer`): statement, transactions, Give advance, Record purchase, Add expense, Pay balance, expenses, details and documents, Mark inactive.
  - **Own account**: shows the Dodla fund usage statement and its ledger directly (Ledger 3, `l3Stmt` / `l3Rows`).
    - The settlement ledger with Dodla (Ledger 1) is **no longer shown in the supplier app** (client request). It is still in the Dodla staff app.
- **My profile** (`sProfile`, view `profile`) opens when the supplier taps the name and code at the top of Home, which now has a › hint. It shows details, bank, app language, KYC documents and approval history, with Back to Home.
- Farmers are still registered from the + button.
- **Money tab removed** (client request). Its information is now elsewhere:
  - **Farmer advances and farmer expenses:** on each farmer's page.
  - **Funds from Dodla and own expenses:** in the Ledger → Own account fund-use ledger.
  - **Replying to Dodla's questions:**
    - A farmer whose expense Dodla has queried shows "Dodla asked a question" in the farmer list, and the Reply button is on that farmer's page.
    - Own expenses that Dodla has queried appear at the top of Own account with a Reply button.
    - The Home alerts lead to these places.
  - **After saving:** a farmer expense lands on that farmer's page, and an own expense lands on Own account. Forms opened from + go Back to Home.

## Supplier forms simplified, multi-material lines (27 Nov 2026)

- **Add farmer:** the village, district, farm address, crop and acres fields were removed. New farmers are saved with these fields empty, and screens skip empty values. Older sample farmers still show theirs.
- **Give advance:**
  - Payment mode is `ADVMODES` = Cash, UPI, Others.
  - Update 28 Nov: **every** payment mode in the master supplier app (Give advance, Cash repayment, Pay the farmer's balance) shows only these three, in this order, with **UPI selected by default** (`modeSeg()` defaults).
  - The UTR on Pay the farmer's balance is now optional.
  - The staff app's fund forms are unchanged.
  - The UTR and season fields were removed, along with the UTR check.
  - Other payment forms still use `PAYMODES`.
- **Amount fields** (`.rupee .bigin`): normal 16px height, with the figures in bold.
- **Several materials per transaction** in *Buy from farmer* and *Invoice to Dodla*:
  - **Form:** `mlines` / `mline` in `c_sup.js`. Each line has its own material, quantity, unit, rate and value. Value = quantity × rate unless typed by hand.
  - **Editing lines:** "Add another material" adds a line, and × removes one (or clears it when it is the only line). A total row shows the total quantity and value.
  - **Invoice totals:** on invoices, the taxable value fills in from the lines, and the total = taxable + GST, unless typed by hand.
  - **Storage:** records carry `items: [{material, qty, unit, kg, rate, value}]` plus the old totals (`kg`, `value`/`taxable`). `material` holds the first line's material, so existing reports keep working.
  - **Reading items back:** use `lineItems(x)` (handles old one-material records), `matsEn(x)` (staff side) and `matsT(x)` (supplier side, translated).
  - **Staff app:** the invoice and purchase drawers show a *Materials* table when there is more than one line (`itemsTbl`).
  - **Scanning:** still fills the first line, which keeps the ids `suMat` / `suQty` / … and `ivMat` / `ivQty` / ….

## Dodla staff app on a phone (27 Nov 2026, client-approved sample)

- **When it applies:** below 820 px wide (`MOB()` in `d_dodla.js`; `body.dmob`). It re-renders when the window crosses that width. The desktop web app is unchanged and is still to be reviewed by the client.
- **Fixed phone view** (28 Nov 2026, for reviewing in a maximised window): open the app with `?view=phone` and the staff app stays in the phone layout at any width. On a wide window it is centred at 480 px, and sheets rise from the bottom (`body.dforce`).
  - `?view=web` forces the web layout, and `?view=auto` goes back to following the width.
  - The choice is saved in preferences (`S.view`), so it survives reloads until it is changed.
- **Navigation:** two bottom tabs, **Home** and **Reports** (`mNav`).
  - The tab bar, bell and name block are hidden on a phone. The header keeps the gear (Admin only) and Sign out.
  - **Approvals** is an underlined text link with a count, at the top right of Home.
- **Home** (`mHomeM`):
  - Greeting.
  - Two tiles: Funds disbursed and Available with suppliers. *Supply accepted* and *Dodla owes suppliers* were removed on 30 Nov at the client's request.
  - **30 Nov update:** the dropdown is gone. The card is just a bold **Fund position** heading (`.mmtitle`) over the Master supplier · Available table, and the Procurement option was removed from Home (its code in `mmCard` is unused).
  - One table card (`mmCard`, simplified 28 Nov at the client's request) with **two options** (`S.mmK`):
    - **Fund position** (default, no month): Master supplier · Available, plus a total. The Disbursed column was removed on 30 Nov at the client's request; the Funds disbursed tile above still shows the total. Tapping a row opens the supplier page.
    - **Procurement:** a material picker (`S.mmMat`, first material by default) and a **Quantity / Value** switch (`S.seg.mmU`, Quantity by default). It shows the **last three months** of turmeric bought from farmers, by supplier, plus a total. Tapping a figure opens that month's purchases.
    - The month arrows and the five-option picker are gone.
- **Approvals** (`mApprovals`, view `approvals`):
  - Grouped Expenses (supplier expenses Submitted and farmer expenses Reported), Invoices (Submitted) and Suppliers (Pending).
  - Tapping an item opens the existing review sheet with Verify / Approve / Accept / Reject.
- **Reports** (`mReportsM`):
  - A plain list of reports. Since 28 Nov it holds **four only**: Master suppliers, Funds position, Procurement by month, and Supplies and invoices. Farmers, Bought from farmers, Expenses and Supplier ledgers were removed from the phone list at the client's request. Their pages still exist in the web app, and supplier expenses are still approved from Approvals.
  - Each report has its own phone page (`MREP` in `d_dodla.js`, built with `mPage` / `mRow` / `mPick`): a short title and line, at most two pickers, then one row per item showing name, one sub-line and one figure. Tapping a row opens the existing detail sheet.
    - **Master suppliers:** status picker; figure = funds available. A *Register* link is shown for Admin and Management.
    - **Farmers:** search and supplier picker; figure = advance still due (plus "to pay" when the farmer is owed money).
    - **Funds position:** three small totals; one row per supplier with funds available and settlement.
    - **Procurement by month:** last 6 months; bought from farmers, with supplied to Dodla and % of plan.
    - **Supplies and invoices:** status and material pickers; invoice total.
    - **Bought from farmers:** supplier and material pickers; purchase value.
    - **Material picker** (`mMatPick`, `S.matF`, added 28 Nov): shows only entries that include the chosen material. On *Bought from farmers*, the quantity, value and page totals become that material's share (`matPart`). On invoices, the invoice total stays the whole invoice.
    - **Expenses:** whose-expenses and status pickers; amount.
    - **Supplier ledgers:** funds available, settlement and farmer advances.
  - Pickers use `data-filt="key"` (dotted keys allowed, e.g. `seg.review`). The web app's filters share the same state.
- **Not done yet:** the client's message about "founder-level insights" was cut off. Wait for the rest before changing Home again.

## Farmer expenses removed, cash repayment added (28 Nov 2026)

- **Why:** a farmer advance is a recoverable balance, not an expense. Farmer expenses never changed any balance; they were end-use reporting only. The client agreed to drop them.
- **Removed from both apps:**
  - Supplier app: the Farmer expense entry in the + menu, form and save handler; the farmer page's Expenses section and Add expense button; the related Home alert.
  - Staff app: the Expenses report is now supplier expenses only. Farmer expenses are also gone from Needs attention, phone Approvals and the farmer sheet.
  - Old `DB.fexp` records stay in storage but are not shown.
  - Some dead branches (`isF`, `mfexp`) are left in the code and are harmless.
- **New: Repayment** (renamed from "Cash repayment" on 28 Nov; `DB.frep`; `sRepForm` / `sRep`):
  - Opened from the + menu (in place of Farmer expense) and from the farmer page, where it shows only when an advance is outstanding.
  - Fields: farmer, amount (pre-filled with the outstanding amount, cannot exceed it), date, mode (Cash / UPI / Others) and remarks.
  - `load()` adds `frep: []` to older saved data.
- **Where repayments are counted:**
  - **Farmer ledger (`fledOf`):** row type `rep`, which reduces the balance. The statement reads Advances − Recovered from supply − Repaid = Outstanding.
  - **Fund use (`utilOf`):** `advGiven` (gross), `repaid`, and `toFarmers = advGiven − repaid`. Available = Received − toFarmers − Own expenses, so repaid cash returns to the supplier's Dodla funds.
  - **Ledgers and statements:** `l3Rows` shows a "Repaid by …" credit, and `l3Stmt` adds a "Repaid by farmers" line.
  - **Funds month on month:** repayments count as negative utilisation in `fundEntries`.

## Supplier app: compact supply lists (28 Nov 2026)

- **Lists:** Supply → *From farmers* and *To Dodla* no longer use one large card per entry. Each is one compact list (`.mcard` / `.mrow`).
  - Each row shows *material · quantity* with the value on the right, and *date · farmer* underneath. Invoices show *date · invoice no. · status* underneath instead, with "Dodla asked a question" in amber.
  - The summary statement above each list stays.
- **Detail sheets:** tapping a row opens a sheet.
  - **Purchase** (`supBuyDw`): material lines, purchase value, recovered against advance, payable to farmer, e-way bill details and the Document button.
  - **Invoice** (`supInvDw`): status, material lines, values, Dodla's note, and *Update and resend* when Dodla has asked a question.
- **Navigation:** `sGo` now closes any open sheet before moving to another screen.
- **Design rule** from the client: show only the essentials in lists, and put the full details one tap away. Apply this to any new list.
- **One-line rows** (`.mrow.one`, client request): Ledger → Farmer shows each farmer on one line (about 44 px), in register style (`.reg`, approved 28 Nov). Columns: **FM code · masked Aadhaar · name in bold**. The code and Aadhaar sit in fixed-width columns, and the list is sorted by FM code. Thin separators, no cards. Dropdowns elsewhere still sort farmers by name.

## Supplier app: farmer page, transactions table and KYC link (28 Nov 2026, client-approved sample)

- **Statement card:** unchanged (the client was explicit: do not touch it).
- **Advances, supplies and payments** (`fTxnTable`): now a plain three-column table, **Date · Transaction type · Value**, newest first, with dates like `07-Nov-2026` (`fdY`).
  - Types (`FTYPE`): Advance given, **Material supplied** (one row per purchase, whatever the number of materials), Repayment, Payment to farmer. There are no totals under the table.
  - Tapping a row (`ftxn` → `fTxnDw`) opens the purchase sheet for a supply, or a small sheet with mode, UTR, purpose and remarks for the others.
  - The table has the class `keep`, so `cardTables` leaves it as a real table on phones.
- **KYC link:** the Farmer details card (Aadhaar, bank, documents, Mark inactive) is hidden by default.
  - An underlined **KYC** link next to the farmer's name shows it, and the link then reads **Hide KYC** to close it again (`kycT`).
  - The details are hidden again every time the page opens.
- **History:** a first attempt on 28 Nov also replaced the Statement card. It was reverted at the client's request.
- **Own account ledger:** the same compact table replaces the stacked entries under *Ledger* in Own account. The *Use of Dodla funds* statement above it is unchanged.
  - **Columns:** **Date · Transaction type · Value**, with the value signed + for money in and − for money out.
  - **Types** (`L3TYPE`, from the `k` that `l3Rows` now sets): Funds from Dodla, Advance given, Repayment, Own expense. An own expense not yet approved shows "· Waiting" in amber. Funds from Dodla rows are shown entirely in green, #00B050 (client request; class fundin).
  - **Row details:** tapping a row (`l3row` → `l3RowDw`) shows the full particulars, the reference or status, and the available balance after that entry.

## Money shown from each side (28 Nov 2026)

- **Rule:** every screen words money from the side of whoever is signed in. Each transaction is stored once; only the label, sign and colour change.
- **Supplier app:** unchanged. Funds from Dodla is money in (+, green), and advances and own expenses are money out.
- **Dodla staff app:**
  - **Settlement** (Ledger 1, `l1StmtD`, `l1WhatD`, `l1BalD`; the sheet tab is now "Settlement"):
    - Statement lines: Funds sent to supplier (advance), Settlement paid to supplier, Supply accepted (Dodla owes), and Dodla owes the supplier / Advance with the supplier.
    - Entry columns: *Paid out by Dodla · Owed by Dodla · Position*.
  - **Use of Dodla funds** (Ledger 3, `l3StmtD`, `l3WhatD`, `l3RefD`): this is the supplier's wallet watched by Dodla, so it has no In/Out.
    - Lines: Funds sent by Dodla, Used · given to farmers, Returned by farmers, Used · supplier's own expenses, Balance with supplier.
    - Entry columns: *Added to balance · Used · Balance with supplier*.
    - Entries read "Given to Padma Rani", "Returned by …", "Own expense · Labour charges".
  - **Renamed:** "Funds received" → "Funds sent" in tables and downloads. Fund movements show "Paid out", with types "Funds sent (advance)" and "Settlement paid". Funds month on month says "Funds sent by Dodla" and "Returned by …".
  - **Downloads** (Excel/CSV) use the same staff wording.
  - The stale farmer-expense lines were removed from the Ledger 2 summary.
- **Data:** `l1Rows` / `l3Rows` now also carry `k`, `fid`, `cat`, `st` and `ino`, so each app can word an entry itself.

## Dodla phone app: master supplier page (28 Nov 2026, client-approved sample)

- **Opening it:** on the phone layout, any master supplier link (`msup`) opens a full page (`supOpen` → view `supM`, `mSupPage`) instead of the five-tab sheet. *Back* returns to where you came from (`S.supBack`).
- **Header:** supplier name, code and status, with an underlined **KYC** link next to the name. Two sub-tabs (`S.seg.supTab`).
- **Fund position** (default):
  - Four tiles: Funds disbursed by Dodla, Distributed to farmers (with "returned" if any), Self-utilisation (with "awaiting approval"), and **Available balance** (highlighted).
  - Below them, a compact Date · Entry · Amount table (`L3SHORT`). Tapping a row opens `supL3Dw` with full particulars and the balance after that entry.
  - **Send funds** for Accounts and Admin.
- **Supply:**
  - Tiles: Supplied (accepted) and Value accepted.
  - A view picker (`S.supV`): **Month on month** (last 6 months; tap a row for that month's invoices), **Invoice-wise** (tap to accept or reject) and **Date-wise**.
  - A **material** picker (`mMatPick`, shared `S.matF`) narrows all three views and the two tiles to that material. For a mixed invoice, its quantity share and value share are used (`kgSh` / `valSh`). The Settlement line always covers the whole supplier.
  - A "waiting for acceptance" link, then a Settlement line with *Pay ₹x owed* and *Add an adjustment*.
- **KYC page** (`supKyc`, `mSupKyc`):
  - Contact, bank, sign-in reset and status change (`supKycParts`, now shared with the web sheet's Summary), plus KYC documents and approval history.
  - Pending or rejected suppliers (for example from Approvals) open straight on this page.
- **Removed from the phone app:** the Summary, Settlement, Fund use, Farmers and KYC & history tabs. Farmer details are still under Reports → Farmers.
- **Web sheet** (`dwSup`): unchanged.

## QA pass (28 Nov 2026)

- **Translations:** `keys.js check` reports 0 missing.
  - Every supplier screen, form and sheet was opened in en, hi, ta, te and ml (23 screens per language) and scanned for leftover English, `undefined`, `NaN` and unfilled `{placeholders}`. Nothing found apart from data such as names, invoice numbers and GSTIN.
  - **Fixed:** system notes in the approval history ("Registered in the app", "Registered by Dodla", "GSTIN, PAN and bank proof checked") now follow the app language (`histT` translates any note that has a `TR` entry). Notes typed by Dodla staff stay as written.
- **Supplier workflow, end to end (all passed):**
  - Register a farmer; duplicate Aadhaar, a 0-starting Aadhaar and a short mobile are blocked.
  - Advance (UPI is the default mode).
  - Two-material purchase: ₹10,000 recovered and ₹1,600 payable. Then pay the balance.
  - Second advance, then repayment: over-repaying is blocked, and the outstanding amount and available funds reconcile.
  - Own expense, a two-material invoice with GST (duplicate invoice number blocked), and a monthly plan.
- **Dodla workflow (all passed):**
  - Approve the expense: the Approvals count drops.
  - Accept the invoice at a reduced value with a note: the supplier sees "Accepted ₹80,000 · Dodla says …".
  - Send funds: blocked without a UTR. After sending, the supplier's balance rises by the same amount, and it shows green on their side.
  - Pay a settlement: overpaying is blocked; afterwards it reads "Settled".
  - Approve a pending supplier from Approvals.
  - Sign-in checks: wrong password, sign-in by mobile number, suspended view-only.
- **Desktop staff app:** every report, every report's first sheet with all its tabs, Needs attention and Settings opened with no script errors and no `undefined` or `NaN`.
- **Fixed:** the leftover farmer-expense *Expenses* column (Farmers report and the supplier sheet's Farmers tab) and the "Expenses verified" card were removed.
- **Data:** the test data was removed afterwards, and the sample data restored.

## "Item supplied", not "Turmeric supplied" (30 Nov 2026)

- **Reason:** a supply can hold several materials, so no label may assume turmeric. Material names themselves (Fresh / Dried turmeric, Turmeric leaf) are unchanged.
- **Statements now show the value only, with no quantity:**
  - Supplier app: the farmer Statement reads **Item supplied** · ₹ value; the Home "Your farmers" card reads **Items bought from farmers** · ₹ value.
  - Staff app: the farmer sheet's Ledger 2 reads **Item supplied** · ₹; the supplier sheet's Ledger 2 reads **Items bought from farmers** · ₹.
- **Other wording changed in both apps:**
  - Supplier app: "Record items bought", "Items bought from farmers and supplied to Dodla", "For items you sent to Dodla…", "For items supplied above the farmer's advance", "Balance for items supplied" (also in the sample data).
  - Staff app: "Bought from farmers" (report card, title and link), "Supplied to Dodla · last 12 months", and the report descriptions.
  - All new supplier-side text is translated into hi, ta, te and ml.

## Simple statements, Own account = what is owed to Dodla, repayments to Dodla (30 Nov 2026)

- **Farmer statement** (supplier app, `opStmt`): written as a sum.
  - Lines: **Advance given − Repaid by farmer − Items supplied (+ Paid to farmer, only when non-zero) = Outstanding**.
  - When items supplied exceed the advance, the last line reads **Payable to farmer** in amber (client-approved "Ramesh" sample).
  - "Recovered from supply" and the old line layout were dropped.
  - The "Advances, supplies and payments" table was removed from the farmer page (client, 30 Nov). Each statement line is now a link (`flk`) to a date-wise list with a total (view `flist`, `sFlist`), and tapping a row opens its details (`fTxnDw`).
  - The staff app's farmer sheet (Ledger 2) uses the same `opStmt` statement, in English (matched on 30 Nov).
- **Own account** (supplier app): now the account with Dodla. Advances to farmers and own expenses are **not** part of it.
  - **Received from Dodla − Supplied to Dodla − Repaid to Dodla (− adjustments) = Outstanding to Dodla.** If negative, the last line reads "Dodla owes you".
  - "Received" = funds plus settlement payments. "Supplied" = accepted invoice value only; waiting invoices and waiting repayments are shown as notes.
  - **No entries table.** Each statement line is a link (`oplink`) to a date-wise list, newest first, with a total: `ownList` for recv / supd / repd. Tapping a row opens details: `ownRowDw`, or `supInvDw` for invoices.
- **Repay Dodla** (`sSrepForm` / `sSrep`, data `DB.srep`):
  - Fields: amount (cannot exceed what is owed), date, mode (UPI default), optional UTR and proof.
  - Status is *Submitted*, shown as "Waiting".
  - `settleOf` now counts **approved** repayments (`repd`), so they reduce what the supplier owes everywhere.
- **Dodla side:**
  - Approvals has a **Repayments** group. The web bell (Needs attention) has a row too, and Funds position has a *Repayments from master suppliers* table.
  - `dwSrep` shows the details with Approve, or Reject (a note is required to reject); `PERM` is `pay`.
  - The settlement statement adds "Repayments received from supplier", and an approved repayment appears in the Settlement entries as "Repayment received".
- **Unchanged:** the Home card "Dodla funds still with you" (the supplier's cash in hand).
- **Tested** end to end in a separate browser profile: repay, wait, reject without a note (blocked), approve; the figures update in both apps.

## Purchase and invoice sheets, compact (30 Nov 2026, client-approved sample)

- **Supplier app sheets:** `supBuyDw` (purchase from a farmer) and `supInvDw` (invoice to Dodla).
- **Header:** farmer name (or invoice no.), then **date · Bill no.** For invoices, the status chip sits next to it.
- **Material table** (`lineTbl`): one row per material, **Material · Qty · Rate · Value**, plus a Total row when there is more than one. For older one-material records the rate is worked out per kg (`rateTxt`).
- **Two small buttons** (`sheetBtns`): *Document* (`supdoc` / `supinvdoc`) and *Details* (`dtT`, which shows or hides `#shdt`).
  - **Purchase details:** e-way bill no., document date, vehicle no., consignor and remarks.
  - **Invoice details:** taxable value, GST, total invoice value, accepted amount, e-way bill no., vehicle no. and remarks.
- **Removed** from the purchase sheet at the client's request: "Recovered against advance" and "Payable to farmer". These still show in the farmer statement.
- **Kept visible on invoices:** Dodla's note and *Update and resend*.
- **Note for future CSS:** don't use the class names `lb` or `eq` alone. `lb` is the photo lightbox and caused a dark full-screen overlay once (now `olb`).

## Supplier app: Supply tab removed (30 Nov 2026)

- **Bottom bar:** Home and Ledger only. The Supply screen (`sSupply`) was deleted, and old links to `supply` land on Ledger → Own account → *Supplied to Dodla*.
- **Where its contents went:**
  - **Purchases from farmers:** on each farmer's page, under the statement's *Items supplied* link (date-wise list, then the purchase sheet).
  - **Invoices to Dodla:** Own account → **Supplied to Dodla** now lists **every** invoice, newest first.
    - Accepted invoices show the accepted value and count in the total.
    - Waiting, queried ("Dodla asked a question") and rejected invoices are labelled and don't count.
    - Tapping an invoice opens its sheet, including *Update and resend*.
  - **New entries:** still from the + menu. Forms opened from + go Back to Home, and a saved invoice lands on *Supplied to Dodla*.
  - The Home alert for queried invoices opens *Supplied to Dodla*.
- **Monthly supply plan:** now in the **+ menu** under *Other transactions* → "Supply plan" (`planNew`, new `calendar` icon; client choice, 30 Nov). Back and Save return to Home.

## Supplier app: one "Pay farmer" with an automatic split (30 Nov 2026, client-approved sample)

- **Why:** suppliers would not reliably pick "advance" or "against supply", so they never choose. The app decides from the farmer's balance.
- **+ menu** → Farmer transactions: Add a farmer · **Pay farmer** · Buy from farmer · Repayment. *Give advance* is gone, and old `advNew` links open `payNew`.
- **Farmer page:** one **Pay farmer** button (farmer filled in) replaces *Give advance* and the green *Pay ₹x* button.
- **Form** (`sPayForm`): farmer, then a note on what the farmer is owed for supply (`payDueTxt`), amount (prefilled with what's owed), date and mode (UPI default).
  - A live preview (`payPreview`) shows how the payment will be recorded.
  - An optional *Purpose of advance* appears only when part of the payment becomes an advance.
  - Remarks and proof are optional. There is no UTR field.
- **Saving** (`sPay`): the amount first clears what the farmer is owed for supply (an `fpay` record); anything above that becomes an advance (an `fadv` record).
  - Only the advance part uses Dodla funds.
  - Tested: owed ₹20,000 and paid ₹30,000 gives ₹20,000 against supply + ₹10,000 advance, and the supplier's funds drop by ₹10,000; a part payment leaves the rest owed.
- `sAdvForm` / `sAdv` remain in the code but are no longer reachable.

## Supplier own expenses removed (30 Nov 2026)

- **Why:** after the Own account restructure, a supplier's own spending does not change what it owes Dodla, and Dodla no longer wants to monitor it (client decision).
- **Calculation:** `utilOf` now returns `ownExp: 0`, and **funds with the supplier = received − given to farmers (+ returned by farmers)**. Existing `DB.sexp` records stay in storage but are ignored.
- **Supplier app:** "My expense" is gone from the + menu, and old `ownNew` links go Home.
  - The Home card shows only Received from Dodla and Given to farmers.
  - The expense alerts and the "Dodla asked about your expenses" cards are gone.
- **Dodla app:**
  - No Expenses group in Approvals, no expense row in the bell, and no Expenses report card.
  - The Self-utilisation tile is gone from the supplier page; Fund position shows Funds disbursed · Distributed to farmers · Available balance.
  - "Own expenses" columns and notes are removed from Funds position, the fund-use statement, Funds month on month and the settlement export.
  - The phone Funds position tile reads "To farmers".
- **Dead code** (unreachable, harmless): `sOwnForm`, `sOwn`, `mReview`, `MREP.review`, `dwExpGeneric`.

## Dodla phone supplier page: Ledger tab (30 Nov 2026, client-approved sample)

- **Tabs:** **Ledger** · Supply (the first tab was "Fund position"). The tiles for funds disbursed, distributed to farmers and available balance, and the entries table, are gone.
- **Ledger** (`mSupPage`, tab `fund`): the same short sum as the supplier's *Account with Dodla*, worded from Dodla's side:
  - **Funds disbursed (funds + settlement payments) − Items supplied (accepted) − Repaid to Dodla (approved) (− adjustments) = Receivable from supplier**, or **Payable to supplier** in amber. Client's wording.
  - Notes for waiting invoices and repayments.
  - **Buttons:** *Pay ₹x owed* (only when payable), *Send funds*, and an *Add an adjustment* link. These moved here from the Supply tab, which no longer has a settlement line.
- **Each line is a link** (`supLst` → view `supLst`, `mSupList`) to a date-wise list, newest first, with a total.
  - Funds rows open `dwFundRow` (UTR, purpose, paid from, by).
  - Invoice rows open `dwInv`; waiting ones are labelled and not counted.
  - Repayment rows open `dwSrep`.
  - Back returns to the supplier page.
- **Figures:** they always match the supplier app. Godavari shows "Receivable from supplier ₹1,92,938" here and "Outstanding to Dodla ₹1,92,938" on its side.

## Dodla phone supplier page: Supply tab drill-down (30 Nov 2026)

- **Supply tab:** the two tiles (supplied accepted, value accepted), a **material** picker (`S.matF`), and a **month-on-month** table (last 6 months; quantity and value supplied to Dodla).
  - The view picker (month / invoice / date) is gone, and so is the "Bought from farmers" month sheet (`dwMonth`) in this place. Other views keep their bought-from-farmers figures.
- **Tapping a month** (`supMon` → `mSupMonth`) opens that month:
  - **All materials:** invoice-wise, *Invoice no. (with date and status) · Value · ⓘ*, with a total.
  - **One material:** date-wise lines for that material only, *Date · Qty · Rate · Value · ⓘ*, with a total.
  - The material can be switched on the month page too. Back returns to the supplier page.
- **The ⓘ button** (`.infobtn`) opens the full invoice sheet (`dwInv`): invoice no., date, status, materials, values, e-way bill, vehicle, document, accept/reject and history.

## Month format MMM-YY everywhere (30 Nov 2026)

- **Months:** every month label in both apps is **MMM-YY** (Nov-26). This uses `mmy(mk, lang)` in `a_core.js`, and all former `mlabel(...)` calls in `src` now call `mmy`.
  - English months are always three letters (`MMM`, so "Sep", not the browser's "Sept").
  - Other languages use the browser's short month name (Tamil: நவ-26).
- **Dates:** full dates in the supplier tables (`fdY`) use the same month names, for example 19-Sep-2026.
- **Exception:** on narrow screens the web 12-month chart axis drops the year (Sep) so twelve labels fit; wider screens show Sep-26.

## Quantities always in MT (30 Nov 2026)

- **Display:** every quantity in both apps shows in **MT with 2 decimals** (7,450 kg = 7.45 MT, 630 kg = 0.63 MT, 98,540 kg = 98.54 MT).
  - `qty()` in `a_core.js` now does this, and all former `mt()` calls in `src` use `qty()`. Before, `qty` switched between kg and MT at 10,000 kg, so a column could mix units.
  - The staff invoice sheet no longer adds the originally entered unit in brackets.
- **Download:** the purchases download column is now *Quantity (MT)*.
- **Rates:** every rate display is **per MT** (₹32,549/MT, not ₹32.55/kg). `rateMT(value, kg)` in `a_core.js` works it out from the line value and quantity; it is used in the supplier sheets, the Dodla month drill-down, the staff purchase and invoice sheets and the materials table.
- **Unchanged:** entry forms still let users type the quantity and rate in kg, quintal or MT, and data is still stored in kg.

## Summary amounts always in lakhs (30 Nov 2026)

- **Summaries:** every summary amount (home tiles and cards, fund position, month-on-month tables, report lists, totals, charts) shows in **lakhs with 2 decimals**, using `inrL()` in `a_core.js`: ₹2.80 L, ₹14.35 L, ₹40.00 L, −₹0.10 L.
  - All former `inrC()` calls in `src` use `inrL()`. `inrC` used to switch between full rupees, lakhs with 1 or 2 decimals, and crores.
  - The supplier Home headline "Dodla funds still with you" is now in lakhs too.
- **Exact entries:** statements, ledgers, individual transactions, invoice values and forms keep full rupees (`inr()`, e.g. ₹2,42,490), so small amounts stay exact. This was the client's choice.
- **Not yet done:** a few desktop web tables (for example the web Funds position table) still use full rupees in summary columns. Review them with the web app.

## Table headers styled like the total row (30 Nov 2026)

- **Headers:** every compact table (`table.ltab`, used in both apps on the phone layouts: Fund position, Supply months, month drill-downs, ledger lists, purchase and invoice sheets) has its header row styled like the total row: shaded (`--sunk`), bold, dark and the same size as the rows. The old small grey capitals are gone.
- **Alignment:** all rows, the header and the total share an 8 px side inset, so the text lines up.
- **Web tables:** the desktop web app's other tables keep their old header style. Review them with the web app.

## Supplier app: "Items bought from farmers" view (1 Dec 2026, client-approved)

- **Opening it:** on Home, the *Your farmers* card now has two links. The heading "Your farmers ›" (`.cardlink`) opens the farmer list, and the line **Items bought from farmers** opens the new view (`buys` → `sBuys`).
- **Summary:** **Material** and **Farmer** filters (`S.byMat`, `S.byFarm`; `sPick`, translated), then a month table for the last 6 months (*Month · Quantity · Value*, MT and lakhs) with a total. It updates when a filter changes.
- **Tapping a month** (`buysMon` → `sBuysMon`; the month is kept in `S.sp`) opens that month:
  - **All materials:** bill-wise (*Bill no.* with date and farmer · *Value* · ⓘ), with a total.
  - **One material:** date-wise lines (*Date* with farmer · *Qty* · *Rate per MT* · *Value* · ⓘ), with a total.
  - The filters can be changed on the month page too.
- **The ⓘ button** opens the purchase sheet (`supBuyDw`). Back returns to the summary, then to Home.

## Links shown with a chevron (1 Dec 2026, client choice)

- **No more underlined links:** anything that opens a detail is a **whole-row tap with › at the end**.
  - Statement lines: `opStmt` turns an `oplink` label into a row with class `lk` plus `.chv`.
  - The Home card line *Items bought from farmers*: `.strow`.
  - Every tappable table row: `table.ltab tr.click` gets a › after its last cell.
  - `.oplink` / `.mlink` no longer colour or underline text.
- **Applies to both apps:** farmer statement, Own account, the Dodla supplier Ledger, Home, and the month and list tables.
- **Extended to every login** (supplier, Dodla phone, Dodla web), 1 Dec:
  - `.apprlink` (Approvals, KYC, Register) and `.cellbtn` (clickable numbers in web tables) now show a › instead of an underline.
  - `.linkbtn` lost its underline, and links without an arrow got " ›" (supplier names, "all master suppliers", Add an adjustment, Try with a sample).
  - A scan of the supplier, Dodla phone and Dodla web screens found no underlined text left.

## Advances limited to the Dodla funds in hand (1 Dec 2026, client choice)

- **Rule:** in *Pay farmer* (`sPay`), the **advance part** of a payment may not exceed the supplier's Dodla funds in hand (`util().avail`).
  - The part that clears what a farmer is owed for supply is never limited, because it comes from the supplier's own earnings.
- **Before saving:** the live preview shows "Dodla funds with you" and, if the advance part is too big, a red warning. Save is refused with the same message: "Only ₹x of Dodla funds is with you…", or "No Dodla funds are with you, so you cannot give an advance…".
- **Why:** the client spotted supplier *Kumaravel* (MS-106, added 27 Nov) showing −₹0.10 L in Fund position although its Ledger with Dodla is all ₹0. It had given a ₹10,000 farmer advance with no Dodla funds. That record is still in the data; new ones are blocked.

## Month sheet: purchases list removed (1 Dec 2026)

- **Change:** the Dodla month sheet (`dwMonth`, *Bought from farmers* view) no longer lists each purchase (Date · Farmer · Master supplier · Quantity · Value), at the client's request.
- **Still shown:** the month totals (bought from farmers and purchase value) and the *By master supplier* table. The "Farmers who supplied" and "Purchases" counts were removed as well (client, 1 Dec).
- **Affects:** Reports → Procurement by month on the phone, and the web month tables.
- **Supplied to Dodla view** (1 Dec): the *Invoices* list and the *Invoice value* / *Accepted by Dodla* cards were removed too. It now shows Expected (plan), Supplied to Dodla (% of plan) and the *By master supplier* table. Invoices are still reached from the supplier page → Supply → month → ⓘ, and from Reports → Supplies and invoices.

## Dodla staff: no bought-from-farmers figures (1 Dec 2026, client request)

- **Month sheet** (`dwMonth`): always the *Supplied to Dodla* view (`kind` is forced to `sup`), and the Bought from farmers / Supplied to Dodla switch is gone.
- **Phone Reports:** "Procurement by month" is now **Supply by month**. Each row shows the supplied quantity, with the plan and % of plan underneath.
- **Web:**
  - The Overview month-on-month card shows supply to Dodla only (the Procurement switch is removed).
  - The *Bought from farmers* report card and the link to it on the invoices page are removed.
  - The procurement page lost its bought-from-farmers card and columns.
  - The supplier sheet's Ledger 2 lost its "Items bought from farmers" row.
- **Still in the code** (unreachable): `mPurchases`, `MREP.purchases` and the `proc` branches.
- **Supplier app:** still shows its own purchases from farmers.

## Coleus lists, Tamil + English, mobile-keyed farmers, own expenses back (1 Dec 2026, client request)

- **Materials (default):** Coleus Wet Root, Coleus Wet Stem, Coleus Dry Root, Coleus Dry Stem (`MATS0` in a_core.js).
  - Old ids `fresh` / `leaf` / `dried` were kept for the first three, so past records point to a Coleus name; `drystem` is new.
- **Supplier expense categories (default):** JCB, Lorry, Labour charges, Transportation, Other miscellaneous (`SCATS0`).
  - Old records in `load` / `handle` move to Labour charges; `ops` moves to Other miscellaneous.
- **Migration:** `migrate1201()` runs once on saved data (flag `DB.mig1201`).
- **Rename:** Admin → Settings → Masters has a Rename button on every material and category (form `mRen`); the new name shows everywhere.
  - A renamed item has no Tamil translation, so it shows in English on the Tamil screen.
  - The unused "Farmer expense categories" card was hidden from Masters.
- **Languages:** only English and Tamil (`APP_LANGS`). A saved Hindi, Telugu or Malayalam choice falls back to English. The dictionary still holds the other languages.
- **Add farmer:** fields are
  - Mobile: required and unique across all suppliers; it is the farmer's ID.
  - Name, Village, State, City: City is a list of districts for the chosen state (`CITIES`).
  - Bank details: optional, in a fold-out section.

  Aadhaar, date of birth, gender and other information are gone. Farmer rows show FM code · mobile · name. Old farmers still show their masked Aadhaar in KYC.
- **Buy from farmer:** the e-way bill and document details section is removed. The scan button is now "Attach supply bill".
- **Sales invoice:** taxable value, GST, total, e-way bill no. and vehicle no. are removed. The invoice value is the sum of the material lines (`taxable = total`, `gst = 0`). "Scan sales invoice" is now "Attach invoice".
- **Own expenses are back:**
  - The + menu → Other transactions → Own expense (category, amount, date, Cash / UPI / Others, remarks, bill photo). New entries are saved with status `Recorded`; there is no Dodla approval.
  - Ledger → Own account has a separate "Own expenses" section below Account with Dodla: one line per category plus a total. Each line opens a date-wise list with a category filter.
  - The Dodla staff supplier page (Ledger tab) shows the same section, read only.

## Two calculations for own expenses (1 Dec 2026, client rule)

- **Funds still with the supplier:** received from Dodla − given to farmers (net of repayments) − own expenses (`utilOf`: `ownExp` counts every own expense that is not Rejected).
  - Example: 11 L − 8 L − 2 L = 1 L available.
- **What the supplier owes Dodla:** unchanged (`settleOf`). It is received − supplied − repaid, and own expenses never reduce it.
  - Example: still 11 L before any supply.
- Screens changed so their sums still add up:
  - **Supplier Home card:** Received / Given to farmers / Own expenses.
  - **Staff phone Funds position:** four tiles.
  - **Staff web Funds page:** an Own expenses column; the KPI note now reads "after farmer advances and own expenses".
  - **Fund-use statement (`l3StmtD`):** a "Used · own expenses" line.
  - **Month-by-month funds (`fundEntries`) and fund-use rows (`l3Rows`):** now include own expenses.
- **Pay farmer:** the advance block now uses the lower balance automatically.
- **Checked on example data:**
  - Sri Murugan: 11.00 − 8.20 − 0.77 = 2.03 L.
  - All suppliers: 39.00 − 24.35 − 4.02 = 10.63 L on staff Home, Funds position and the month card.
  - Payable / Receivable is unchanged.

## Supply plan removed, purchase and invoice editing (1 Dec 2026, client request)

- **Supply plan:**
  - Removed from the + menu; old `planNew` links go to Home.
  - `supplyMonth().expected` is always 0, and saved `DB.plans` are ignored.
  - Every "plan", "expected" and "% of plan" figure is gone from the staff screens: phone Supply by month (rows now show the invoice value), month sheet, web Procurement page, report card and Overview month card.
  - The month sheet no longer steps into future months.
- **Farmer expense categories:** no longer shown in Masters (`DB.cats` stays only for old data).
- **Supplier edits a purchase:**
  - The purchase sheet has an "Edit purchase" button, which opens the Buy from farmer form filled in (`S.edit`, `form.dataset.edit`).
  - The record is updated in place and stamped `edited: { by, at }`; the farmer statement is worked out again from the records.
  - No scan or preview while editing.
- **Supplier edits an invoice:**
  - "Edit invoice" is shown while the invoice is Submitted; "Update and resend" remains for Clarification needed.
  - Accepted or Rejected invoices cannot be edited (the form and the save both check).
  - History note: "Edited by the supplier".
- **Dodla edits an invoice:** Admin and Management (`decide`) can edit any invoice that is not rejected.
  - Fields: invoice no., date, material lines and a required reason.
  - For an accepted invoice, the accepted quantity and value can be changed too. If it had been accepted in full and those fields are left as they are, they follow the new totals.
  - History note: "Edited by Dodla: reason · old → new value".
- **`invLines()`:** edit forms load older invoices that kept GST apart so their line values add up to the full invoice value, so saving does not drop the GST.
- **Prefilled line values:** these still recalculate when quantity or rate changes, unless they differ from quantity × rate by more than 0.5%.

## Correcting a wrong farmer advance (1 Dec 2026, client approved the sample)

- **The fix is an edit, not a fake repayment.** A repayment would show money that never moved.
- **How the supplier edits:** in the advance sheet (Farmer → Advance given → a row), "Edit advance" opens the `advEdit` screen (form `sAdvEd`).
  - The supplier can change the amount, date and payment mode.
  - A reason is required.
  - The save is refused if nothing changed.
  - Raising an advance is still blocked beyond the Dodla funds with the supplier; lowering it is always allowed.
  - A payment mode outside the three standard ones (e.g. "Bank transfer" on old data) stays selectable.
- **Change log:** every edit is kept in `fadv[].edits` as `{ by, at, from, to, fromDate, toDate, fromMode, toMode, note }`.
  - The supplier sees it on the advance sheet and the edit screen.
  - Dodla sees it under the advance row of the farmer's statement (staff farmer drawer).
- **Figures:** the farmer statement, funds with the supplier and Dodla's Funds position all recalculate from the records.
- **Checked:** Ramesh Reddy's advance ₹1,00,000 → ₹10,000.
  - The statement became Payable ₹1,10,000.
  - Godavari's funds rose from ₹3.26 L to ₹4.16 L on both logins.

## Correcting a payment to a farmer (1 Dec 2026, client request)

- **Where:** "Paid to farmer" entries (`DB.fpay`, the against-supply part of Pay farmer) now have "Edit payment".
  - It uses the same screen and form as Edit advance (`advEdit` / `sAdvEd`, with `data-k="pay"`): amount, date, mode and a required reason, logged in `edits`.
- **Rule:** a payment for supply does not use Dodla funds, so a raise is limited by what is still owed to the farmer for items supplied (`fled().payable`). Lowering is always allowed.
- **Change log:** shown on the payment sheet and in Dodla's farmer statement.
- **Checked:** Lakshmi Devi's payment ₹13,530 → ₹11,530 → ₹13,530.
  - The statement showed Payable ₹2,000, then Outstanding ₹0.
  - A ₹50 lakh raise was refused.
  - Both edits appear on both logins.

## Open points

- **Translations** were written by the developer. They need review by native speakers before the client demo.
- **Instruction to confirm:** "remove from the first user" was read as *take these out of the tab bar and the Overview*. Confirm this with whoever gave the instruction.
- **Prototype limits:**
  - passwords are stored in plain text in `localStorage`
  - there is no server, so nothing is shared between devices
  - OCR runs in the browser

## Edit and delete farmer entries (31 Dec 2026, client)

- Master suppliers (main login and sub-users, while Active) can edit **and** delete advances, repayments and purchases. New: `PATCH /repayments/:id`, `POST /advances|repayments|purchases/:id/delete` with `{ why }`. Payments against items supplied can still only be edited (not requested).
- A delete removes the row, so every balance is worked out without it. The audit trail keeps the whole record with who deleted it, the reason, the farmer and the purchase lines (`app.delete_note`, migration `007`). Attached photos and the edit log are not removed.
- Refused only when the books would not add up: an advance the farmer has repaid (delete or correct the repayment first), and deleting or lowering a repayment whose money has already been used from the Dodla funds. Raising a repayment is capped at the advance outstanding.
- Deleting a purchase the farmer was already paid for is allowed: what was paid shows as owed by the farmer.
- App: the entry sheet has Edit and Delete; Delete opens `ledger/delete-entry.tsx`, which shows the entry and the new balance and asks for the reason.

## Dodla can add sub-users too (16 Dec 2026, client)

- `POST /suppliers/:id/team`, `PATCH /suppliers/:id/team/:userId`, `POST /suppliers/:id/team/:userId/password`: Admin and Management (the `decide` permission), same rules as the main login (3 active at most, free user ID and mobile; not for a Rejected supplier). Accounts can only see the team.
- App: the supplier's KYC page shows the same team cards and Add a person form (`components/team-cards.tsx`, shared with My team). The audit trail shows the Dodla user who added or changed each person.

## Audit trail at the level of each user (15 Dec 2026, client)

- Migration `006`: the API sets `app.actor` (kind, id, user ID, name) on every database connection a request uses (`db.ts`, set when the session is checked in `auth.ts`). Triggers then write `audit_log` for every insert, change, status change, switch off/on and password change on all record tables, masters and users, and stamp `created_by_kind/id/login` on records. Nothing in a route can skip it. Writes outside a request are logged as `system`.
- `audit_log` is append-only: updates, deletes and truncates are refused by the database. Password hashes are never copied into it. Sign-ins are logged too.
- Approval: `suppliers.approved_by_*` and `approved_at` are stamped when a Pending supplier becomes Active (or at once when Dodla registers it). Existing records were filled in from what they held (all supplier entries so far were by the main login; funds by the staff member named).
- `/audit` (filters: supplier, user ID, record type, dates) and `/audit/people`: Dodla staff see everything; a main login sees its own business; sub-users get 403. App: Settings → Audit trail (staff); supplier KYC page → Audit trail for this supplier, plus Registered by / Approved by; My team and My profile → Audit trail (main login). The activity detail shows the user ID of whoever recorded the entry.
- Summaries in the trail are generated in English on the server; only the labels are translated.

## Master supplier team: 1 main login + 3 sub-users (15 Dec 2026, client)

- Each master supplier keeps its main login (the owner's, still on `suppliers`) and may add up to **3 active sub-users** (accountant, yard manager, store keeper …) in `supplier_users` (migration `005`). The limit is enforced in the database by a trigger; switched-off users do not count, so a leaver can be replaced.
- A sub-user signs in on the Master supplier tab with their own user ID or mobile. Their session (`sessions.kind = 'supplier_user'`) resolves to the **master supplier's id**, so every route, balance, report and Home figure works unchanged; `/me` adds `owner`, `userId`, `userName`, `job`.
- Each record's `by_name` is the person who entered it (the main login: the contact name, as before). Recent activity returns it as `by` and filters on it (`?by=`).
- Sub-users can do everything the main login does with transactions. Only the main login manages the team (`/me/team`: add, rename, switch off/on, change password; switching off or changing a password signs them out everywhere), sees **Team activity** (`/activity`, its own entries only) and adds KYC documents.
- App: My profile → My team / Team activity (main login); "Signed in as" for sub-users; Home greets the person signed in. Staff: Recent activity shows "by …"; the supplier KYC page lists sub-users (`/suppliers/:id/team`). User IDs and mobiles are unique across staff, suppliers and sub-users.
- Tamil text for the new screens was written by us: worth a check by a Tamil speaker.

## DNP RM: name, "Material", and no invoices to Dodla (10 Dec 2026, client)

- **Name:** the app is **DNP RM** everywhere users see it (app name, sign-in, header, browser title, privacy page, permission prompts; the test build is "DNP RM (Test)"). The app IDs (`app.artham.dodlagreen`), web addresses and server names are unchanged, so installed phones keep updating.
- **"Material", not "Turmeric":** every visible "Turmeric" / "Raw Material" now reads **Material** (sign-in line: "Material procurement through master suppliers"). Tamil uses பொருள் (and the prototype's Hindi सामग्री, Telugu సరుకు). OCR still recognises "turmeric" on scanned bills.
- **What Dodla tracks:** funds sent to master suppliers, what suppliers pay farmers, what farmers repay, and what suppliers buy from farmers. Own expenses stay.
- **Removed:** Invoice to Dodla, Repay Dodla, the account-with-Dodla / settlement balance, settlement payments and adjustments. Their write routes answer 410; tables and older records stay in the database. Recent activity no longer lists invoices or repayments to Dodla.
- **Built from the 9 Dec commit** on `feat/dnp-rm-drop-invoices` (never pushed), with "Raw Material" changed to "Material" and Recent activity updated.
