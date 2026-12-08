-- Clears the test data out of a Dodla Green database before go-live.
--
-- Removes every master supplier and everything recorded under them (farmers,
-- advances, payments, purchases, expenses, invoices, funds, adjustments,
-- repayments, documents), every staff user except the first Admin and the
-- Google Play review account (dodla.review), and every
-- session. Keeps the Admin account and the master lists (materials,
-- categories, bank accounts).
--
-- Preview (changes nothing, prints what would go):
--   cd /tmp && sudo -u postgres psql dodla < ~/clear-test-data.sql
-- Do it (take a backup first: sudo /etc/cron.daily/dodla-backup):
--   cd /tmp && sudo -u postgres psql dodla -v confirm=1 < ~/clear-test-data.sql
-- Then delete the uploaded test files:
--   sudo find /var/lib/dodla/uploads -type f -delete
--
-- Keeps the staff user whose login is :keep (default dodla.admin):
--   ... -v keep=some.login ...
\set ON_ERROR_STOP on
\if :{?keep}
\else
  \set keep dodla.admin
\endif

begin;

select count(*) = 1 as admin_found from staff_users where login = :'keep' \gset
\if :admin_found
\else
  \echo 'No staff user with login' :'keep' '- stopping, nothing changed.'
  rollback;
  \quit
\endif

\echo '── Staff users that will be removed'
select id, login, name, role from staff_users where login not in (:'keep', 'dodla.review') order by id;
\echo '── Master suppliers that will be removed (with all their records)'
select s.id, s.name, s.login, s.status,
       (select count(*) from farmers f where f.supplier_id = s.id) as farmers
  from suppliers s order by s.id;
\echo '── Rows per table'
select 'farmers' as t, count(*) from farmers union all
select 'farmer_advances', count(*) from farmer_advances union all
select 'farmer_payments', count(*) from farmer_payments union all
select 'farmer_repayments', count(*) from farmer_repayments union all
select 'purchases', count(*) from purchases union all
select 'own_expenses', count(*) from own_expenses union all
select 'invoices', count(*) from invoices union all
select 'funds', count(*) from funds union all
select 'adjustments', count(*) from adjustments union all
select 'supplier_repayments', count(*) from supplier_repayments union all
select 'attachments', count(*) from attachments union all
select 'supplier_documents', count(*) from supplier_documents union all
select 'sessions', count(*) from sessions;

truncate suppliers, supplier_documents, supplier_status_history, farmers,
  farmer_advances, farmer_payments, farmer_repayments, entry_edits,
  purchases, purchase_lines, own_expenses, invoices, invoice_lines,
  invoice_history, funds, adjustments, supplier_repayments,
  supplier_repayment_history, attachments, sessions
  restart identity cascade;
delete from staff_users where login not in (:'keep', 'dodla.review');

\if :{?confirm}
  commit;
  \echo '✓ Test data removed. Everyone, including the Admin, must sign in again.'
\else
  rollback;
  \echo 'Preview only, nothing changed. Run again with -v confirm=1 to remove it.'
\endif
