-- 002: supplier registration and approval, KYC documents, master lists.

-- ── Suppliers: the rest of the registration form ─────────────────────────
alter table suppliers
  add column bank_name        text,
  add column bank_acct_last4  text check (bank_acct_last4 ~ '^\d{4}$'),
  add column bank_ifsc        text,
  add column bank_holder      text,
  add column city             text;
create sequence supplier_code_seq start 101;
create unique index suppliers_gstin_uq on suppliers (gstin) where gstin is not null and gstin <> '';

-- Who made a status change: a staff member, or the supplier's own contact
-- person when they registered themselves.
alter table supplier_status_history add column by_name text not null default '';
alter table supplier_status_history
  add constraint supplier_status_history_status_ck
  check (status in ('Submitted', 'Approved', 'Rejected', 'Suspended', 'Reactivated'));

-- ── KYC and bank-proof documents (files live on disk, see storage.ts) ─────
create table supplier_documents (
  id            bigserial primary key,
  supplier_id   bigint not null references suppliers(id) on delete cascade,
  type          text not null check (type in ('GST certificate', 'PAN card', 'Cancelled cheque or ID proof', 'Bank proof')),
  stored_name   text not null unique,
  original_name text,
  mime          text not null,
  size_bytes    integer not null,
  uploaded_by_kind text not null check (uploaded_by_kind in ('staff', 'supplier')),
  uploaded_by_id   bigint not null,
  created_at    timestamptz not null default now()
);
create index supplier_documents_supplier_idx on supplier_documents (supplier_id);

-- ── Master lists (Admin maintains them) ──────────────────────────────────
create table materials (
  id        text primary key,
  en        text not null,
  hsn       text not null default '',
  gst_pct   numeric(5,2) not null default 0,
  rate_min  numeric(12,2) not null default 0,
  rate_max  numeric(12,2) not null default 0,
  active    boolean not null default true,
  sort      serial
);
create unique index materials_en_uq on materials (lower(en));

-- kind 'farm': farmer expense categories; 'supplier': master supplier's own expenses
create table categories (
  kind   text not null check (kind in ('farm', 'supplier')),
  id     text not null,
  en     text not null,
  active boolean not null default true,
  sort   serial,
  primary key (kind, id)
);
create unique index categories_en_uq on categories (kind, lower(en));

create table bank_accounts (
  id     bigserial primary key,
  label  text not null,
  active boolean not null default true
);
create unique index bank_accounts_label_uq on bank_accounts (lower(label));

-- The lists the client agreed (web app, 1 Dec 2026). No bank accounts: the
-- Admin adds Dodla's real ones.
insert into materials (id, en, hsn, gst_pct, rate_min, rate_max) values
  ('fresh',   'Coleus Wet Root', '1211', 0, 24, 32),
  ('leaf',    'Coleus Wet Stem', '1211', 0, 6, 10),
  ('dried',   'Coleus Dry Root', '1211', 5, 110, 140),
  ('drystem', 'Coleus Dry Stem', '1211', 5, 30, 45);

insert into categories (kind, id, en) values
  ('farm', 'land',   'Land preparation and ploughing'),
  ('farm', 'plant',  'Planting and sowing expenses'),
  ('farm', 'seed',   'Seeds and seedlings'),
  ('farm', 'labour', 'Labour charges'),
  ('farm', 'fert',   'Fertilizer expenses'),
  ('farm', 'pest',   'Pesticides and crop protection'),
  ('farm', 'irr',    'Irrigation and water charges'),
  ('farm', 'harv',   'Harvesting expenses'),
  ('farm', 'trans',  'Transportation and loading'),
  ('farm', 'equip',  'Equipment and machinery rental'),
  ('farm', 'other',  'Other expenses'),
  ('supplier', 'jcb',    'JCB'),
  ('supplier', 'lorry',  'Lorry'),
  ('supplier', 'labour', 'Labour charges'),
  ('supplier', 'trans',  'Transportation'),
  ('supplier', 'misc',   'Other miscellaneous');
