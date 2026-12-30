-- how many of everything: only counting, nothing of anybody is read. Before the new rules and after the trials: all 0
select jsonb_build_object('accounts',(select count(*) from auth.users),'sign_ins',(select count(*) from auth.sessions),'files',(select count(*) from storage.objects),
  'tables',(select jsonb_object_agg(n, (xpath('/row/c/text()', query_to_xml('select count(*) c from '||n, false, true, '')))[1]::text::bigint) from (select c.oid::regclass::text n from pg_class c
     where c.relkind='r' and c.relnamespace in (select oid from pg_namespace where nspname in ('public','private'))) x)) as counted;
