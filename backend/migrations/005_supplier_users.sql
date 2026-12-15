-- Sub-users of a master supplier (client request, 15 Dec 2026): one main
-- login (the owner's, kept on `suppliers` as before) plus up to three
-- sub-logins for accountants, yard managers, store keepers and the like.
-- Everything a sub-user records belongs to the master supplier, exactly as
-- if the owner had recorded it; the record's by_name says who entered it.
create table supplier_users (
  id            bigserial primary key,
  supplier_id   bigint not null references suppliers(id) on delete cascade,
  name          text not null,                      -- shown as "Entered by"
  job           text,                               -- Accountant, Yard manager ...
  login         text not null,
  mobile        text,                               -- 10 digits; may sign in with it
  password_hash text not null,
  active        boolean not null default true,      -- off: cannot sign in; past entries stay
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index supplier_users_login_uq on supplier_users (lower(login));
create unique index supplier_users_mobile_uq on supplier_users (mobile) where mobile is not null;
-- names tell entries apart, so no two people of one supplier share a name
create unique index supplier_users_name_uq on supplier_users (supplier_id, lower(name));
create index supplier_users_supplier_idx on supplier_users (supplier_id);

-- At most three active sub-users per master supplier. Switched-off users do
-- not count, so a leaver can be replaced. The supplier row is locked so two
-- additions at the same moment cannot both slip under the limit.
create function supplier_users_max3() returns trigger language plpgsql as $$
begin
  if new.active and (tg_op = 'INSERT' or not old.active) then
    perform 1 from suppliers where id = new.supplier_id for update;
    if (select count(*) from supplier_users where supplier_id = new.supplier_id and active and id <> new.id) >= 3 then
      raise exception 'A master supplier can have at most 3 sub-users.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger supplier_users_max3 before insert or update of active on supplier_users
  for each row execute function supplier_users_max3();

-- Sub-users have their own sessions.
alter table sessions drop constraint sessions_kind_check;
alter table sessions add constraint sessions_kind_check check (kind in ('staff', 'supplier', 'supplier_user'));
