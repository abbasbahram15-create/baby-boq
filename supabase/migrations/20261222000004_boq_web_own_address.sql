-- B.A.B.Y BOQ web edition: an address that names a person belongs to that person only (3.2.2, faults NC-4 and C2-1).
-- A tab left open by one person could write his work into the rows of the next person who signed in.
-- Run it before the page of 3.2.2 is published. The 3.2.1 page keeps working: p_owner has a default.
-- Running it a second time changes nothing. If a row already stands at another person's address it stops and changes nothing.
-- Check: tests_mr/web_rules_local.sh (a PostgreSQL on this computer, never the live project).

do $$ declare n bigint; begin
  select count(*) into n from public.documents d
   where (d.path = 'u' or starts_with(d.path, 'u/')) and d.path <> 'u/' || d.owner::text and not starts_with(d.path, 'u/' || d.owner::text || '/');
  if n > 0 then raise exception 'documents holds % rows at another person''s address: look at them first', n; end if;
end $$;

-- holds for every way in: insert, upsert, update, doc_merge, SQL of the admin
alter table public.documents drop constraint if exists documents_path_owner;
alter table public.documents add constraint documents_path_owner check (
  not (path = 'u' or starts_with(path, 'u/'))
  or path = 'u/' || owner::text
  or starts_with(path, 'u/' || owner::text || '/'));

-- update(): the page also says for whom it writes; the server refuses when somebody else is signed in, whatever the address is
-- (sh/..., names/...). Direct writes carry the owner already and are checked by documents_insert / documents_update.
-- The old function goes first: with both, a call without p_owner would fit two functions and the API would refuse it.
drop function if exists public.doc_merge(text, jsonb);
create or replace function public.doc_merge(p_path text, p_data jsonb, p_owner uuid default null) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_owner is not null and p_owner is distinct from auth.uid() then
    raise exception 'owner_mismatch' using errcode = '42501';
  end if;
  insert into public.documents (owner, path, data) values (auth.uid(), p_path, coalesce(p_data, '{}'::jsonb))
  on conflict (owner, path) do update set data = public.documents.data || excluded.data;
end $$;
revoke all on function public.doc_merge(text, jsonb, uuid) from public, anon;
grant execute on function public.doc_merge(text, jsonb, uuid) to authenticated;

notify pgrst, 'reload schema';   -- the API learns the new function at once
