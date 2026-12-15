-- Audit trail at the level of the individual user (client request, 15 Dec
-- 2026): who created every record, who changed or approved it, and when.
--
-- The API tells the database who is acting: on every connection it uses for
-- a request it sets `app.actor` (JSON: kind, id, login, name), see db.ts.
-- Triggers then do the rest, so no route can forget it:
--   * audit_log gets one row for every insert, change, status change and
--     password change on the tables listed at the end (append-only);
--   * records get created_by_* (and suppliers approved_by_*) stamped.
-- Writes made outside a request (migrations, the first-admin script) are
-- logged with actor kind 'system'.

create function audit_actor() returns jsonb language sql stable as $$
  select nullif(current_setting('app.actor', true), '')::jsonb
$$;

create table audit_log (
  id          bigserial primary key,
  at          timestamptz not null default clock_timestamp(),
  actor_kind  text not null check (actor_kind in ('staff', 'supplier', 'supplier_user', 'system')),
  actor_id    bigint,                 -- staff_users / suppliers (main login) / supplier_users
  actor_login text,                   -- the user ID at the time
  actor_name  text,
  supplier_id bigint,                 -- whose business the record belongs to
  action      text not null,          -- create, edit, status, switch_off, switch_on, password, sign_in, delete
  entity      text not null,          -- table name
  entity_id   text,
  changes     jsonb                   -- create: the record; edit: {field: [before, after]}
);
create index audit_log_supplier_idx on audit_log (supplier_id, at desc);
create index audit_log_actor_idx on audit_log (actor_kind, actor_id, at desc);
create index audit_log_entity_idx on audit_log (entity, entity_id);
create index audit_log_at_idx on audit_log (at desc);

-- append-only: nobody edits or removes history
create function audit_log_readonly() returns trigger language plpgsql as $$
begin
  raise exception 'The audit trail cannot be changed.';
end $$;
create trigger audit_log_readonly before update or delete on audit_log
  for each row execute function audit_log_readonly();
create trigger audit_log_no_truncate before truncate on audit_log
  for each statement execute function audit_log_readonly();

create function audit_row() returns trigger language plpgsql as $$
declare
  a jsonb := audit_actor();
  hidden text[] := array['password_hash', 'updated_at'];
  n jsonb; o jsonb; ch jsonb; act text;
begin
  if tg_op = 'DELETE' then n := to_jsonb(old) - hidden; else n := to_jsonb(new) - hidden; end if;
  if tg_op = 'INSERT' then
    act := 'create'; ch := n;
  elsif tg_op = 'DELETE' then
    act := 'delete'; ch := n;
  else
    o := to_jsonb(old) - hidden;
    select jsonb_object_agg(k, jsonb_build_array(o -> k, n -> k)) into ch
      from jsonb_object_keys(n) k where (o -> k) is distinct from (n -> k);
    if ch is null then
      if (to_jsonb(old) ->> 'password_hash') is distinct from (to_jsonb(new) ->> 'password_hash') then
        act := 'password'; ch := '{}'::jsonb;
      else
        return null;                      -- nothing anyone can see changed
      end if;
    elsif ch ? 'status' then act := 'status';
    elsif ch ? 'active' and (select count(*) from jsonb_object_keys(ch)) = 1 then
      act := case when (n ->> 'active')::boolean then 'switch_on' else 'switch_off' end;
    else act := 'edit';
    end if;
  end if;
  insert into audit_log (actor_kind, actor_id, actor_login, actor_name, supplier_id, action, entity, entity_id, changes)
  values (coalesce(a ->> 'kind', 'system'), (a ->> 'id')::bigint, coalesce(a ->> 'login', current_user), a ->> 'name',
          coalesce((n ->> 'supplier_id')::bigint, case when tg_table_name = 'suppliers' then (n ->> 'id')::bigint end),
          act, tg_table_name, n ->> 'id', ch);
  return null;
end $$;

-- created_by_* on records: stamped from the actor on insert
create function stamp_creator() returns trigger language plpgsql as $$
declare a jsonb := audit_actor();
begin
  if a is not null then
    new.created_by_kind := a ->> 'kind'; new.created_by_id := (a ->> 'id')::bigint; new.created_by_login := a ->> 'login';
  elsif new.created_by_kind is null then
    new.created_by_kind := 'system';
  end if;
  return new;
end $$;

-- Approval of a master supplier: who approved it and when. A supplier that
-- Dodla registers is approved by the same person at once.
create function stamp_approval() returns trigger language plpgsql as $$
declare a jsonb := audit_actor();
begin
  if new.status = 'Active' and (tg_op = 'INSERT' or old.status = 'Pending') then
    new.approved_by_kind := coalesce(a ->> 'kind', 'system'); new.approved_by_id := (a ->> 'id')::bigint;
    new.approved_by_login := a ->> 'login'; new.approved_at := clock_timestamp();
  end if;
  return new;
end $$;

-- the creator columns, with today's records filled in from what they already
-- hold: every supplier-side record so far was entered by the main login
-- (sub-users are new), funds and adjustments by the staff member named.
do $$
declare t text;
begin
  foreach t in array array['farmers', 'farmer_advances', 'farmer_payments', 'farmer_repayments', 'purchases', 'own_expenses',
                           'funds', 'adjustments', 'suppliers', 'supplier_users', 'attachments', 'supplier_documents'] loop
    execute format('alter table %I add column created_by_kind text, add column created_by_id bigint, add column created_by_login text', t);
  end loop;
end $$;

update farmers x set created_by_kind = 'supplier', created_by_id = x.supplier_id, created_by_login = s.login from suppliers s where s.id = x.supplier_id;
update farmer_advances x set created_by_kind = 'supplier', created_by_id = x.supplier_id, created_by_login = s.login from suppliers s where s.id = x.supplier_id;
update farmer_payments x set created_by_kind = 'supplier', created_by_id = x.supplier_id, created_by_login = s.login from suppliers s where s.id = x.supplier_id;
update farmer_repayments x set created_by_kind = 'supplier', created_by_id = x.supplier_id, created_by_login = s.login from suppliers s where s.id = x.supplier_id;
update purchases x set created_by_kind = 'supplier', created_by_id = x.supplier_id, created_by_login = s.login from suppliers s where s.id = x.supplier_id;
update own_expenses x set created_by_kind = 'supplier', created_by_id = x.supplier_id, created_by_login = s.login from suppliers s where s.id = x.supplier_id;
update supplier_users x set created_by_kind = 'supplier', created_by_id = x.supplier_id, created_by_login = s.login from suppliers s where s.id = x.supplier_id;
update funds x set created_by_kind = 'staff', created_by_id = x.by_staff_id, created_by_login = u.login from staff_users u where u.id = x.by_staff_id;
update adjustments x set created_by_kind = 'staff', created_by_id = x.by_staff_id, created_by_login = u.login from staff_users u where u.id = x.by_staff_id;
update attachments x set created_by_kind = x.uploaded_by_kind, created_by_id = x.uploaded_by_id,
  created_by_login = case when x.uploaded_by_kind = 'staff' then (select login from staff_users where id = x.uploaded_by_id) else (select login from suppliers where id = x.uploaded_by_id) end;
update supplier_documents x set created_by_kind = x.uploaded_by_kind, created_by_id = x.uploaded_by_id,
  created_by_login = case when x.uploaded_by_kind = 'staff' then (select login from staff_users where id = x.uploaded_by_id) else (select login from suppliers where id = x.uploaded_by_id) end;
-- a supplier was created by the staff member who registered it, or by itself
update suppliers x set created_by_kind = coalesce(case when h.by_staff_id is not null then 'staff' end, 'supplier'),
  created_by_id = coalesce(h.by_staff_id, x.id), created_by_login = coalesce(u.login, x.login)
  from supplier_status_history h left join staff_users u on u.id = h.by_staff_id
  where h.supplier_id = x.id and h.status = 'Submitted';

alter table suppliers add column approved_by_kind text, add column approved_by_id bigint,
  add column approved_by_login text, add column approved_at timestamptz;
update suppliers x set approved_by_kind = 'staff', approved_by_id = h.by_staff_id, approved_by_login = u.login, approved_at = h.at
  from supplier_status_history h left join staff_users u on u.id = h.by_staff_id
  where h.supplier_id = x.id and h.status = 'Approved' and x.status in ('Active', 'Suspended')
    and h.at = (select max(at) from supplier_status_history where supplier_id = x.id and status = 'Approved');

-- sub-users can add attachments to records
alter table attachments drop constraint attachments_uploaded_by_kind_check;
alter table attachments add constraint attachments_uploaded_by_kind_check check (uploaded_by_kind in ('staff', 'supplier', 'supplier_user'));

do $$
declare t text;
begin
  foreach t in array array['farmers', 'farmer_advances', 'farmer_payments', 'farmer_repayments', 'purchases', 'own_expenses',
                           'funds', 'adjustments', 'suppliers', 'supplier_users', 'attachments', 'supplier_documents'] loop
    execute format('create trigger %I before insert on %I for each row execute function stamp_creator()', t || '_creator', t);
  end loop;
  -- everything people create or change
  foreach t in array array['farmers', 'farmer_advances', 'farmer_payments', 'farmer_repayments', 'purchases', 'own_expenses',
                           'funds', 'adjustments', 'suppliers', 'supplier_users', 'attachments', 'supplier_documents',
                           'staff_users', 'materials', 'categories', 'bank_accounts'] loop
    execute format('create trigger %I after insert or update or delete on %I for each row execute function audit_row()', t || '_audit', t);
  end loop;
end $$;
create trigger suppliers_approval before insert or update of status on suppliers for each row execute function stamp_approval();
