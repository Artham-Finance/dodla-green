-- 001: sign-in foundation. Staff users, master suppliers (identity and
-- status only for now) and server-side sessions.
-- Written for PostgreSQL 14 (Ubuntu 22.04's default on the prod box).

create table staff_users (
  id            bigserial primary key,
  name          text not null,
  login         text not null,
  role          text not null check (role in ('admin', 'management', 'accounts')),
  active        boolean not null default true,
  password_hash text not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index staff_users_login_uq on staff_users (lower(login));

create table suppliers (
  id            bigserial primary key,
  code          text not null unique,               -- MS-101 ...
  name          text not null,                      -- as on GST / PAN
  trade_name    text,
  contact       text,
  mobile        text not null,                      -- 10 digits, no spaces
  address       text,
  district      text,
  state         text,
  gstin         text,
  pan           text,
  status        text not null default 'Pending'
                check (status in ('Pending', 'Active', 'Rejected', 'Suspended')),
  login         text,
  password_hash text,                               -- null: cannot sign in yet
  self_registered boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index suppliers_login_uq on suppliers (lower(login)) where login is not null;
create unique index suppliers_mobile_uq on suppliers (mobile);

-- Status history (register, approve, reject, suspend, reactivate).
create table supplier_status_history (
  id          bigserial primary key,
  supplier_id bigint not null references suppliers(id) on delete cascade,
  status      text not null,
  by_staff_id bigint references staff_users(id),
  note        text,
  at          timestamptz not null default now()
);

-- Opaque bearer tokens; only their SHA-256 is stored.
-- Phone sessions last until sign-out (expires_at null). Computer sessions
-- expire at midnight IST, the rule the web prototype already follows.
create table sessions (
  token_hash   text primary key,
  kind         text not null check (kind in ('staff', 'supplier')),
  subject_id   bigint not null,
  device       text not null check (device in ('phone', 'computer')),
  expires_at   timestamptz,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index sessions_subject_idx on sessions (kind, subject_id);
