-- B.A.B.Y BOQ web edition: accounts, each person's own documents, app control.
-- Rules live on the server: a person reads and writes only their own rows, and only while
-- approved and not blocked. Approval, blocking and admin rights change only through the
-- admin functions below (or by SQL in the dashboard).

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

-- ---------- app_config: one row, readable by everyone ----------
create table public.app_config (
  id int primary key default 1 check (id = 1),
  min_version text not null default '0',
  maintenance boolean not null default false,
  message text not null default '',
  open_signup boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.app_config (id) values (1);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;
grant select on public.app_config to anon, authenticated;
create policy app_config_read on public.app_config for select to anon, authenticated using (true);

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 120),
  approved boolean not null default false,
  blocked boolean not null default false,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;   -- the only column a person may change
create policy profiles_read_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- helpers (not reachable through the API: schema private is not exposed)
create or replace function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.approved and not p.blocked);
$$;
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin and not p.blocked);
$$;
revoke all on function private.is_active() from public, anon;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_active() to authenticated;
grant execute on function private.is_admin() to authenticated;

-- a profile is made for every new account; approved at once only while open_signup is on
create or replace function private.on_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, approved)
  values (new.id,
          left(coalesce(new.raw_user_meta_data->>'name', ''), 120),
          coalesce((select c.open_signup from public.app_config c where c.id = 1), false));
  return new;
end $$;
revoke all on function private.on_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.on_new_user();

-- ---------- documents: the app's storage (Firestore-like paths) ----------
-- parent = the collection the document sits in, so a collection read is one indexed query.
create table public.documents (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  path text not null check (char_length(path) between 1 and 512 and path !~ '(^/|/$|//)'),
  parent text generated always as (regexp_replace(path, '/[^/]*$', '')) stored,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp(),   -- collection reads come in the order documents were made
  updated_at timestamptz not null default now(),
  primary key (owner, path)
);
create index documents_owner_parent on public.documents (owner, parent);
alter table public.documents enable row level security;
revoke all on public.documents from anon, authenticated;
grant select, insert, update, delete on public.documents to authenticated;
create policy documents_select on public.documents for select to authenticated
  using (owner = (select auth.uid()) and (select private.is_active()));
create policy documents_insert on public.documents for insert to authenticated
  with check (owner = (select auth.uid()) and (select private.is_active()));
create policy documents_update on public.documents for update to authenticated
  using (owner = (select auth.uid()) and (select private.is_active()))
  with check (owner = (select auth.uid()) and (select private.is_active()));
create policy documents_delete on public.documents for delete to authenticated
  using (owner = (select auth.uid()) and (select private.is_active()));

create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
create trigger documents_touch before update on public.documents
  for each row execute function private.touch_updated_at();

-- update(): merge top-level fields into a document (made if missing) in one step.
-- security invoker: the documents rules above apply exactly as for a direct write.
create or replace function public.doc_merge(p_path text, p_data jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.documents (owner, path, data) values (auth.uid(), p_path, coalesce(p_data, '{}'::jsonb))
  on conflict (owner, path) do update set data = public.documents.data || excluded.data;
$$;
revoke all on function public.doc_merge(text, jsonb) from public, anon;
grant execute on function public.doc_merge(text, jsonb) to authenticated;

-- ---------- admin functions (the only way the page changes approval, blocking or config) ----------
create or replace function public.admin_list_accounts()
returns table (id uuid, email text, name text, approved boolean, blocked boolean, is_admin boolean,
               created_at timestamptz, last_sign_in_at timestamptz, projects bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select p.id, u.email::text, p.name, p.approved, p.blocked, p.is_admin, p.created_at, u.last_sign_in_at,
           (select count(*) from public.documents d
             where d.owner = p.id and d.parent = 'u/' || p.id::text || '/p')
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at desc;
end $$;

create or replace function public.admin_set_account(target uuid, p_approved boolean default null, p_blocked boolean default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if target = auth.uid() and coalesce(p_blocked, false) then raise exception 'cannot block yourself'; end if;
  update public.profiles
     set approved = coalesce(p_approved, approved), blocked = coalesce(p_blocked, blocked)
   where profiles.id = target;
  if not found then raise exception 'no such account'; end if;
end $$;

create or replace function public.admin_set_config(p_open_signup boolean default null, p_maintenance boolean default null,
                                                   p_message text default null, p_min_version text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.app_config
     set open_signup = coalesce(p_open_signup, open_signup), maintenance = coalesce(p_maintenance, maintenance),
         message = coalesce(p_message, message), min_version = coalesce(p_min_version, min_version), updated_at = now()
   where app_config.id = 1;
end $$;

revoke all on function public.admin_list_accounts() from public, anon;
revoke all on function public.admin_set_account(uuid, boolean, boolean) from public, anon;
revoke all on function public.admin_set_config(boolean, boolean, text, text) from public, anon;
grant execute on function public.admin_list_accounts() to authenticated;
grant execute on function public.admin_set_account(uuid, boolean, boolean) to authenticated;
grant execute on function public.admin_set_config(boolean, boolean, text, text) to authenticated;
