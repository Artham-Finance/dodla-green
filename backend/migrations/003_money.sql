-- 003: the money records. One table per kind of record in the web app
-- (src/a_core.js DB.*); the three ledgers are computed from them
-- (src/money/ledger.ts), never stored.
-- created_at uses clock_timestamp() so two records written in one
-- transaction (Pay farmer's split) keep their order.

-- ── farmers (registered by their master supplier; not app users) ─────────
create sequence farmer_code_seq start 2001;
create table farmers (
  id             bigserial primary key,
  supplier_id    bigint not null references suppliers(id),
  code           text not null unique,                    -- FM-2001 ...
  name           text not null,
  mobile         text not null unique,                    -- the farmer's ID, unique across suppliers
  village        text not null,
  city           text not null,
  state          text not null,
  bank_name      text,
  bank_acct_last4 text check (bank_acct_last4 ~ '^\d{4}$'),
  bank_ifsc      text,
  bank_holder    text,
  active         boolean not null default true,
  by_name        text not null,
  created_at     timestamptz not null default clock_timestamp()
);
create index farmers_supplier_idx on farmers (supplier_id);

-- modes: farmer side uses Cash / UPI / Others; older data may hold others
create table farmer_advances (
  id          bigserial primary key,
  supplier_id bigint not null references suppliers(id),
  farmer_id   bigint not null references farmers(id),
  date        date not null,
  amount      numeric(14,2) not null check (amount > 0),
  mode        text not null,
  purpose     text,
  remarks     text,
  by_name     text not null,
  created_at  timestamptz not null default clock_timestamp()
);
create index farmer_advances_farmer_idx on farmer_advances (farmer_id);
create index farmer_advances_supplier_idx on farmer_advances (supplier_id);

-- payments to a farmer against items supplied (the against-supply part of Pay farmer)
create table farmer_payments (
  id          bigserial primary key,
  supplier_id bigint not null references suppliers(id),
  farmer_id   bigint not null references farmers(id),
  date        date not null,
  amount      numeric(14,2) not null check (amount > 0),
  mode        text not null,
  remarks     text,
  by_name     text not null,
  created_at  timestamptz not null default clock_timestamp()
);
create index farmer_payments_farmer_idx on farmer_payments (farmer_id);

-- a farmer repaying an advance in cash / UPI
create table farmer_repayments (
  id          bigserial primary key,
  supplier_id bigint not null references suppliers(id),
  farmer_id   bigint not null references farmers(id),
  date        date not null,
  amount      numeric(14,2) not null check (amount > 0),
  mode        text not null,
  remarks     text,
  by_name     text not null,
  created_at  timestamptz not null default clock_timestamp()
);
create index farmer_repayments_farmer_idx on farmer_repayments (farmer_id);
create index farmer_repayments_supplier_idx on farmer_repayments (supplier_id);

-- corrections to an advance or a payment, always with a reason (1 Dec 2026)
create table entry_edits (
  id          bigserial primary key,
  entry_kind  text not null check (entry_kind in ('advance', 'payment')),
  entry_id    bigint not null,
  by_name     text not null,
  at          timestamptz not null default clock_timestamp(),
  from_amount numeric(14,2) not null, to_amount numeric(14,2) not null,
  from_date   date not null,          to_date   date not null,
  from_mode   text not null,          to_mode   text not null,
  note        text not null
);
create index entry_edits_entry_idx on entry_edits (entry_kind, entry_id);

-- items bought from a farmer (one or more material lines)
create table purchases (
  id          bigserial primary key,
  supplier_id bigint not null references suppliers(id),
  farmer_id   bigint not null references farmers(id),
  date        date not null,
  value       numeric(14,2) not null check (value > 0),
  kg          numeric(14,3) not null check (kg > 0),
  remarks     text,
  by_name     text not null,
  created_at  timestamptz not null default clock_timestamp(),
  edited_by   text,
  edited_at   timestamptz
);
create index purchases_farmer_idx on purchases (farmer_id);
create index purchases_supplier_idx on purchases (supplier_id);

create table purchase_lines (
  id          bigserial primary key,
  purchase_id bigint not null references purchases(id) on delete cascade,
  material_id text not null references materials(id),
  qty         numeric(14,3) not null check (qty > 0),
  unit        text not null check (unit in ('kg', 'quintal', 'MT')),
  kg          numeric(14,3) not null check (kg > 0),
  rate        numeric(12,2) not null default 0,
  value       numeric(14,2) not null check (value > 0)
);
create index purchase_lines_purchase_idx on purchase_lines (purchase_id);

-- the supplier's own expenses: no Dodla approval (status Recorded), they
-- reduce the Dodla funds in hand but not what is owed to Dodla
create table own_expenses (
  id          bigserial primary key,
  supplier_id bigint not null references suppliers(id),
  category_id text not null,
  date        date not null,
  amount      numeric(14,2) not null check (amount > 0),
  mode        text not null,
  remarks     text,
  status      text not null default 'Recorded' check (status in ('Recorded', 'Rejected')),
  by_name     text not null,
  created_at  timestamptz not null default clock_timestamp()
);
create index own_expenses_supplier_idx on own_expenses (supplier_id);

-- ── supplier ↔ Dodla ─────────────────────────────────────────────────────
create table invoices (
  id             bigserial primary key,
  supplier_id    bigint not null references suppliers(id),
  inv_no         text not null,
  date           date not null,
  total          numeric(14,2) not null check (total > 0),
  kg             numeric(14,3) not null check (kg > 0),
  status         text not null default 'Submitted'
                 check (status in ('Submitted', 'Clarification needed', 'Accepted', 'Rejected')),
  accepted_kg    numeric(14,3) not null default 0,
  accepted_value numeric(14,2) not null default 0,
  note           text not null default '',
  remarks        text,
  created_at     timestamptz not null default clock_timestamp()
);
create unique index invoices_no_uq on invoices (supplier_id, lower(inv_no));
create index invoices_status_idx on invoices (status);

create table invoice_lines (
  id          bigserial primary key,
  invoice_id  bigint not null references invoices(id) on delete cascade,
  material_id text not null references materials(id),
  qty         numeric(14,3) not null check (qty > 0),
  unit        text not null check (unit in ('kg', 'quintal', 'MT')),
  kg          numeric(14,3) not null check (kg > 0),
  rate        numeric(12,2) not null default 0,
  value       numeric(14,2) not null check (value > 0)
);
create index invoice_lines_invoice_idx on invoice_lines (invoice_id);

create table invoice_history (
  id         bigserial primary key,
  invoice_id bigint not null references invoices(id) on delete cascade,
  status     text not null,
  by_name    text not null,
  at         timestamptz not null default clock_timestamp(),
  note       text not null default ''
);
create index invoice_history_invoice_idx on invoice_history (invoice_id);

-- money from Dodla: 'advance' = funds sent ahead; 'settlement' = payment for accepted supply
create table funds (
  id           bigserial primary key,
  supplier_id  bigint not null references suppliers(id),
  kind         text not null check (kind in ('advance', 'settlement')),
  date         date not null,
  amount       numeric(14,2) not null check (amount > 0),
  utr          text not null check (utr <> ''),
  bank_account text,
  purpose      text,
  remarks      text,
  by_staff_id  bigint not null references staff_users(id),
  by_name      text not null,
  created_at   timestamptz not null default clock_timestamp()
);
create index funds_supplier_idx on funds (supplier_id);

-- credit / debit notes on the settlement, with the reason and approval reference
create table adjustments (
  id          bigserial primary key,
  supplier_id bigint not null references suppliers(id),
  dir         text not null check (dir in ('credit', 'debit')),
  amount      numeric(14,2) not null check (amount > 0),
  date        date not null,
  reason      text not null check (reason <> ''),
  by_staff_id bigint not null references staff_users(id),
  by_name     text not null,
  created_at  timestamptz not null default clock_timestamp()
);
create index adjustments_supplier_idx on adjustments (supplier_id);

-- a supplier repaying Dodla; counts once Dodla approves it
create table supplier_repayments (
  id          bigserial primary key,
  supplier_id bigint not null references suppliers(id),
  date        date not null,
  amount      numeric(14,2) not null check (amount > 0),
  mode        text not null,
  utr         text,
  status      text not null default 'Submitted' check (status in ('Submitted', 'Approved', 'Rejected')),
  note        text not null default '',
  by_name     text not null,
  created_at  timestamptz not null default clock_timestamp()
);
create index supplier_repayments_supplier_idx on supplier_repayments (supplier_id);

create table supplier_repayment_history (
  id            bigserial primary key,
  repayment_id  bigint not null references supplier_repayments(id) on delete cascade,
  status        text not null,
  by_name       text not null,
  at            timestamptz not null default clock_timestamp(),
  note          text not null default ''
);

-- ── photos and PDFs attached to records (bills, proofs, passbooks) ───────
create table attachments (
  id            bigserial primary key,
  owner_type    text not null check (owner_type in ('farmer', 'advance', 'payment', 'purchase', 'own_expense', 'invoice', 'supplier_repayment', 'fund')),
  owner_id      bigint not null,
  supplier_id   bigint not null references suppliers(id),
  stored_name   text not null unique,
  mime          text not null,
  size_bytes    integer not null,
  uploaded_by_kind text not null check (uploaded_by_kind in ('staff', 'supplier')),
  uploaded_by_id   bigint not null,
  created_at    timestamptz not null default clock_timestamp()
);
create index attachments_owner_idx on attachments (owner_type, owner_id);
