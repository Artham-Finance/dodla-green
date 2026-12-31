-- Edit and delete for farmer advances, repayments and purchases (client
-- request, 31 Dec 2026). A repayment's corrections are logged like an
-- advance's. A deleted record leaves its table, so every balance is right
-- without it; the whole record, with the reason, stays in the audit trail.

alter table entry_edits drop constraint entry_edits_entry_kind_check;
alter table entry_edits add constraint entry_edits_entry_kind_check check (entry_kind in ('advance', 'payment', 'repayment'));

-- As in 006, plus: on a delete, `app.delete_note` (JSON set by the API for
-- the transaction: reason, farmer name, purchase lines) is kept with the row.
create or replace function audit_row() returns trigger language plpgsql as $$
declare
  a jsonb := audit_actor();
  hidden text[] := array['password_hash', 'updated_at'];
  n jsonb; o jsonb; ch jsonb; act text;
begin
  if tg_op = 'DELETE' then n := to_jsonb(old) - hidden; else n := to_jsonb(new) - hidden; end if;
  if tg_op = 'INSERT' then
    act := 'create'; ch := n;
  elsif tg_op = 'DELETE' then
    act := 'delete'; ch := n || coalesce(nullif(current_setting('app.delete_note', true), '')::jsonb, '{}'::jsonb);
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
