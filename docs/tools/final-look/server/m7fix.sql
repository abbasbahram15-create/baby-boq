-- B.A.B.Y BOQ, step 2A: nobody fills the database alone. The free plan ends at 500 MB; then the database only reads: nobody can save, and the owner cannot even block the one who did it.
-- Stands on migrations 5 and 6. It changes no saved record and may run while people work. Tests: srv/run.sh tf

-- ---------- what a person says about himself when he signs up (name, phone): the sign-in service takes any amount, also from somebody who only waits ----------
create function private.meta_small() returns trigger language plpgsql set search_path = '' as $$ begin
  if octet_length(coalesce(new.raw_user_meta_data, '{}')::text) > 4000 then raise exception 'too long'; end if; return new; end $$;
create trigger meta_small before insert or update of raw_user_meta_data on auth.users for each row execute function private.meta_small();

-- ---------- as in migration 5, only the last condition is new: 200 false sign-ups shut the door for one day, not until somebody has removed them ----------
create or replace function private.on_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare nm text := left(coalesce(new.raw_user_meta_data->>'name',''),120); c uuid;
begin
  if (select count(*) from public.profiles where not approved and not blocked and created_at > now() - interval '1 day') >= 200 then raise exception 'too many accounts are waiting'; end if;   -- nobody fills the database with empty accounts
  insert into public.companies (name) values (nm) returning id into c;
  insert into public.profiles (id, name, phone, approved, home) values (new.id, nm, left(coalesce(new.raw_user_meta_data->>'phone',''),40), coalesce((select open_signup from public.app_config where id=1),false), c);
  insert into public.members (company, person, role) values (c, new.id, 'owner');
  insert into private.accounts (id) values (new.id);
  return new;
end $$;

-- ---------- what was deleted stays 30 days and does not count as used space. So it has a limit of its own: twice the space of the account, for single records and for whole projects each. The oldest goes first ----------
create index history_gone on public.history (company, id) where op = 'delete' and old is not null;
create function private.trim_gone(p_company uuid) returns void language plpgsql security definer set search_path = '' as $$
declare lim bigint; ids bigint[]; steps text[]; busy text[]; begin
  perform 1 from public.companies where id = p_company for no key update;   -- two at the same moment: one after the other
  select 2 * (private.plan_at(c, now())).bytes into lim from public.companies c where c.id = p_company;
  select array_agg(x.id), array_agg(distinct x.step) filter (where x.step is not null) into ids, steps
    from (select h.id, h.step, sum(pg_column_size(h.old)) over (order by h.id desc) s from public.history h where h.company = p_company and h.op = 'delete' and h.old is not null) x where x.s > lim;
  if ids is null then return; end if;
  -- a step comes back whole or not at all: its line goes with its first part. One that is being brought back at this very moment stays as it is (skip locked)
  with l as (select b.step from public.bin b where b.company = p_company and b.step = any(steps) and b.back_at is null for update skip locked) delete from public.bin b using l where b.company = p_company and b.step = l.step;
  select array_agg(b.step) into busy from public.bin b where b.company = p_company and b.step = any(steps) and b.back_at is null;
  update public.history set old = null where id = any(ids) and (busy is null or step is null or step <> all(busy)); end $$;   -- the entry itself stays: a late change from another device must still hear that this was deleted
create function private.trim_projects(p_company uuid) returns void language plpgsql security definer set search_path = '' as $$
declare lim bigint; ids text[]; begin
  perform 1 from public.companies where id = p_company for no key update;
  select 2 * (private.plan_at(c, now())).bytes into lim from public.companies c where c.id = p_company;
  with s as (select p.id, p.deleted_at, (select coalesce(sum(d.size),0) from public.documents d where d.company = p_company and d.project = p.id) b from public.projects p where p.company = p_company and p.state = 'deleted'),
    x as (select z.id from (select s.id, sum(s.b) over (order by s.deleted_at desc, s.id) t from s) z where z.t > lim),
    l as (select p.id from public.projects p join x on x.id = p.id where p.company = p_company and p.state = 'deleted' for update of p skip locked)
  select array_agg(l.id) into ids from l;
  if ids is null then return; end if;   -- the same as after 30 days (night)
  delete from public.bin where company = p_company and project = any(ids); delete from public.projects where company = p_company and id = any(ids); delete from public.documents where company = p_company and project = any(ids); end $$;
create function private.after_delete() returns trigger language plpgsql security definer set search_path = '' as $$ declare c uuid; begin
  for c in select distinct n.company from nu n where n.op = 'delete' loop perform private.trim_gone(c); end loop; return null; end $$;
create trigger after_delete after insert on public.history referencing new table as nu for each statement execute function private.after_delete();
create function private.after_project() returns trigger language plpgsql security definer set search_path = '' as $$ begin perform private.trim_projects(new.company); return null; end $$;
create trigger after_project after update of state on public.projects for each row when (new.state = 'deleted' and old.state is distinct from new.state) execute function private.after_project();

-- ---------- a version whose form of the records the server does not take any more would shut everybody out, the owner too ----------
create function private.form_of(p_n int) returns int language sql stable security definer set search_path = '' as $$ select coalesce(private.num(r.m::jsonb->'form'), 1)::int from public.releases r where r.n = p_n $$;
create function private.form_fits() returns trigger language plpgsql security definer set search_path = '' as $$ begin
  if private.form_of(new.page_newest) < new.oldest_form or private.form_of(new.page_try) < new.oldest_form then raise exception 'invalid: this version has an older form of the records than the server takes' using errcode = '22023'; end if;
  if new.oldest_form > old.oldest_form and exists (select 1 from public.releases r where r.back and r.n > coalesce(new.page_newest, 0) and private.form_of(r.n) < new.oldest_form) then
    raise exception 'invalid: the way back has an older form of the records. First a version whose way back has the new one' using errcode = '22023'; end if;
  return new; end $$;
create trigger form_fits before update of page_newest, page_try, oldest_form on public.app_config for each row execute function private.form_fits();

revoke all on function private.meta_small(), private.trim_gone(uuid), private.trim_projects(uuid), private.after_delete(), private.after_project(), private.form_of(int), private.form_fits() from public, anon, authenticated;
