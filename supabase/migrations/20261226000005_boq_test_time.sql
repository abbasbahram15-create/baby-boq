-- B.A.B.Y BOQ, step 2A "test time": the whole server. Every table and every function that touches a saved record is in this file.
-- Stands on migrations 1 to 3 (runs after 4 too) and only on an EMPTY project: it replaces the table documents. Run it as one piece; it changes everything or nothing.
-- Tests: srv/run.sh all (a real PostgreSQL, sign-in service and PostgREST on this computer, never the live project).
--
-- How to read it: people read tables through the policies and write ONLY through functions. The names the page calls stand at the end (schema public, thin); the work is done by the
-- function of the same name in schema private. Every answer is jsonb, so a later step can add a field without touching a function's shape.
-- Refusals: 401 signed_out | 403 choose_password, account_closed, owner_mismatch, not a member, not allowed | 402 plan_limit | 404 NOT_FOUND | 413 record too large, storage limit reached
--   | 409 later (only docs_delete) | 423 project_finished | 426 too_old | 503 maintenance | 400 invalid (a mistake of the caller)
-- What step 2B may do: add tables, columns and functions, and give a new body to the FIVE small functions marked "2B: new body". Nothing else of this file changes (tried with data inside: srv/t4.js).

do $$ begin
  if exists (select 1 from pg_attribute where attrelid = 'public.documents'::regclass and attname = 'company' and not attisdropped) then raise exception 'this step is in already'; end if;
  if exists (select 1 from public.documents) then raise exception 'documents is not empty: this step may only run on the empty project'; end if;
  if exists (select 1 from auth.users) then raise exception 'there are accounts already: they would have no company. Remove them first'; end if;
end $$;
drop function if exists public.doc_merge(text, jsonb); drop function if exists public.doc_merge(text, jsonb, uuid);
drop function public.admin_list_accounts(); drop function private.admin_list_accounts_impl();   -- counts documents by owner; replaced by admin_state
drop table public.documents;
drop policy if exists uploads_select_own on storage.objects; drop policy if exists uploads_insert_own on storage.objects;
drop policy if exists uploads_update_own on storage.objects; drop policy if exists uploads_delete_own on storage.objects;

drop function public.admin_set_config(boolean, boolean, text, text); drop function private.admin_set_config_impl(boolean, boolean, text, text);   -- replaced by admin_config
drop function public.admin_set_account(uuid, boolean, boolean); drop function private.admin_set_account_impl(uuid, boolean, boolean);     -- replaced by admin_account

-- ---------- what every program asks before the sign-in ----------
-- a page is a number (n) that only rises. Changed by admin_config; the four "oldest" only here in SQL, on purpose: they lock people out
create table public.releases (n int primary key check (n > 0), name text not null check (char_length(name) between 1 and 40),
  m text not null, s text not null,                                                   -- the signed note exactly as it was signed, and its signature: the programs check both, not the server
  file text not null unique check (file ~ '^[a-z0-9.-]{8,80}$'), bytes int not null check (bytes between 1 and 8388608), sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  bridge int not null default 1, back boolean not null default false,                 -- back = the last good page once more, for "Go back"
  at timestamptz not null default now(), by uuid);
alter table public.app_config drop column min_version, add column phone text not null default '',             -- the owner's business WhatsApp number (NC-6)
  add column page_newest int references public.releases, add column page_try int references public.releases,  -- the page for everybody (null = the one inside the program) and the one for the owner only
  add column oldest_page int not null default 0, add column oldest_windows int not null default 0, add column oldest_android int not null default 0,   -- older ones must be replaced first (NC-22)
  add column oldest_form int not null default 0,                                      -- the oldest form of the records that doc_save still takes
  add constraint oldest_page_is_there check (oldest_page <= coalesce(page_newest, 0));   -- nobody is locked out without a page to change to

-- ---------- companies, members ----------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null default '' check (char_length(name) <= 160),
  bytes bigint not null default 0,
  created_at timestamptz not null default now()
);   -- 2B adds: solo, plan, extra, trial_from, trial_until, paid_until
create table public.members (
  company uuid not null references public.companies on delete cascade,
  person uuid not null references auth.users on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),   -- step 3 adds the 25 permissions beside it
  active boolean not null default true, created_at timestamptz not null default now(),
  primary key (company, person)
);
create index members_person on public.members (person);
alter table public.profiles add column home uuid references public.companies on delete set null,   -- the company the page opens first
  add column phone text not null default '' check (char_length(phone) <= 40);
grant update (phone) on public.profiles to authenticated;
-- what a person must not read about himself, or at least not change
create table private.accounts (id uuid primary key references auth.users on delete cascade, by_word boolean not null default false, tries int not null default 0, tries_from timestamptz,
  temp_hash text, temp_at timestamptz);        -- temp_hash = the password the OWNER gave; while the account still has it, the server lets this person do nothing but choose his own
create table private.word (id int primary key default 1 check (id = 1), word text not null default '', is_on boolean not null default false, places int not null default 12 check (places between 0 and 200), at timestamptz not null default now());
insert into private.word (id) values (1);
-- the devices of a person, written by my_state: what the owner needs to help him ("he still has page 3, 12 changes are not sent")
create table private.devices (account uuid not null references auth.users on delete cascade, device text not null, kind text not null, program int, page int, unsent int, since timestamptz, seen timestamptz not null, primary key (account, device));   -- since = the oldest change that is not sent
create table public.admin_log (id bigint generated always as identity primary key, at timestamptz not null default now(), by uuid, act text not null, target uuid, reason text not null default '');

-- a new account: his company, his profile, his membership. The invitation word is NOT read here (see invite_use)
create or replace function private.on_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare nm text := left(coalesce(new.raw_user_meta_data->>'name',''),120); c uuid;
begin
  if (select count(*) from public.profiles where not approved and not blocked) >= 200 then raise exception 'too many accounts are waiting'; end if;   -- nobody fills the database with empty accounts
  insert into public.companies (name) values (nm) returning id into c;
  insert into public.profiles (id, name, phone, approved, home) values (new.id, nm, left(coalesce(new.raw_user_meta_data->>'phone',''),40), coalesce((select open_signup from public.app_config where id=1),false), c);
  insert into public.members (company, person, role) values (c, new.id, 'owner');
  insert into private.accounts (id) values (new.id);
  return new;
end $$;

-- ---------- projects: what the server must know of a project (the page writes everything else into its record) ----------
create table public.projects (
  company uuid not null references public.companies on delete cascade, id text collate "C" not null,
  state text not null default 'running' check (state in ('running','finished','deleted')),
  created_by uuid, created_at timestamptz not null default now(),
  chosen_at timestamptz, finished_at timestamptz, deleted_at timestamptz, primary key (company, id)
);

-- ---------- documents ----------
-- path as it is stored:  p/<project>[/...]  = the company's project, whoever made it;  u/<person>[/lib|ph|s|tpl|log|fb|err|names/...] = that person's own things
create sequence private.rev;   -- one row of numbers for all records: a record that was deleted and made again never gets an old number back
create table public.documents (
  company uuid not null references public.companies on delete cascade,
  path text collate "C" not null check (char_length(path) <= 512 and
    path ~ '^(p/[A-Za-z0-9_-]{1,64}(/[^/]+/[^/]+)*|u/[0-9a-f-]{36}(/(lib|ph|s|tpl|log|fb|err|names)/[^/]+)?)$'),
  parent text collate "C" generated always as (regexp_replace(path, '/[^/]*$', '')) stored,
  project text collate "C" generated always as (case when path ~ '^p/' then split_part(path,'/',2) end) stored,
  data jsonb not null default '{}', rev bigint not null, size int generated always as (octet_length(data::text)+120) stored,
  created_at timestamptz not null default clock_timestamp(), created_by uuid, updated_at timestamptz not null default now(), updated_by uuid,
  typed timestamptz not null default now(),   -- when it was made on the device: the time of every field that was never changed since
  primary key (company, path)
);
create index documents_list on public.documents (company, parent, created_at, path);

-- ---------- history: what stood there before ----------
create table public.history (
  id bigint generated always as identity primary key, company uuid not null references public.companies on delete cascade,
  path text collate "C" not null, op text not null, rev bigint not null, who uuid, at timestamptz not null default now(), typed_at timestamptz,
  old jsonb, added text[],                                      -- change: only the changed fields, added = fields that were not there; delete: the whole record
  times jsonb, sign_in uuid,                                    -- change: field (or field, sign 31, line of it) -> the moment its new value was typed; from which sign-in (= device)
  made timestamptz, made_by uuid, step text                     -- delete: who made the record and when, and the step it can be brought back with
);
create index history_path on public.history (company, path, id); create index history_step on public.history (company, step) where step is not null;
create index history_at on public.history using brin (at);
create table public.bin (company uuid not null references public.companies on delete cascade, step text not null, label text not null default '', project text,
  by uuid, at timestamptz not null default now(), n int not null default 0, back_at timestamptz, curs jsonb, primary key (company, step));   -- curs: the currencies the project counted in then

create table private.marks (id int primary key default 1 check (id = 1), history_cut timestamptz not null default '-infinity');   -- the history is complete only after this moment (night() cuts it)
insert into private.marks (id) values (1);
-- what was saved, 14 days long (as long as a page may be opened without the server): when an answer is lost the same change is sent again, and it must never undo what was typed since
create table private.sent (what uuid not null,                  -- finger print of person, record and content
  change text, typed timestamptz not null, at timestamptz not null default now());   -- the page's own number of the change; when it was typed
create index sent_what on private.sent (what);

alter table public.companies enable row level security; alter table public.members enable row level security; alter table public.admin_log enable row level security;
alter table public.projects enable row level security; alter table public.documents enable row level security; alter table public.history enable row level security; alter table public.bin enable row level security;
revoke all on public.companies, public.members, public.projects, public.documents, public.history, public.bin, public.admin_log from public, anon, authenticated;
grant select on public.companies, public.members, public.projects, public.documents, public.bin, public.admin_log to authenticated;   -- no insert, update, delete for anybody; history only through functions

-- ---------- who may ----------
-- Three questions, asked in this order everywhere: is the sign-in alive (401 signed_out), does he still have the password the owner gave (403 choose_password), is the account open (403 account_closed).
-- the sign-in must still exist: after "New password", "sign out everywhere" or a removal the old pass (valid up to 1 hour) opens nothing any more
create function private.session_ok() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.sessions s where s.id = nullif(auth.jwt()->>'session_id','')::uuid); $$;
create function private.must_choose(p uuid) returns boolean language sql stable security definer set search_path = '' as $$   -- the password is still the one the owner gave
  select exists (select 1 from private.accounts a join auth.users u on u.id = a.id where a.id = p and a.temp_hash is not null and a.temp_hash = u.encrypted_password); $$;
create or replace function private.is_active() returns boolean language sql stable security definer set search_path = '' as $$   -- 2B: new body (adds "leaving")
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.approved and not p.blocked) and private.session_ok() and not private.must_choose(auth.uid()); $$;
create or replace function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$      -- the second lock: a code from the authenticator in this sign-in
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin and not p.blocked) and coalesce(auth.jwt()->>'aal','') = 'aal2' and private.session_ok() and not private.must_choose(auth.uid()); $$;
create function private.signed_in() returns boolean language plpgsql stable security definer set search_path = '' as $$ begin
  if auth.uid() is null or not private.session_ok() then raise sqlstate 'PT401' using message = 'signed_out'; end if; return true; end $$;
create function private.must_be_open() returns void language plpgsql stable security definer set search_path = '' as $$ begin
  perform private.signed_in();
  if private.must_choose(auth.uid()) then raise exception 'choose_password' using errcode = '42501'; end if;
  if not private.is_active() then raise exception 'account_closed' using errcode = '42501'; end if; end $$;
create function private.must_admin() returns void language plpgsql stable security definer set search_path = '' as $$ begin perform private.signed_in(); if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if; end $$;
create function private.log(p_act text, p_target uuid default null, p_reason text default '') returns void language sql security definer set search_path = '' as $$ insert into public.admin_log (by, act, target, reason) values (auth.uid(), p_act, p_target, left(coalesce(p_reason,''),500)); $$;
-- every policy below goes through this one. It raises instead of answering nothing: an empty list must never mean "you may not", the page would take it for "all deleted"
create function private.my_companies() returns setof uuid language plpgsql stable security definer set search_path = '' as $$ begin
  perform private.must_be_open(); return query select m.company from public.members m where m.person = auth.uid() and m.active; end $$;
create function private.hidden_projects() returns setof text language sql stable security definer set search_path = '' as $$   -- step 3: this becomes "projects I may open"
  select p.id from public.projects p where p.state = 'deleted' and p.company in (select private.my_companies()); $$;

create policy companies_read on public.companies for select to authenticated using (id = any(array(select private.my_companies())));
create policy members_read on public.members for select to authenticated using (company = any(array(select private.my_companies())));
create policy projects_read on public.projects for select to authenticated using (company = any(array(select private.my_companies())));
create policy bin_read on public.bin for select to authenticated using (company = any(array(select private.my_companies())));
create policy documents_read on public.documents for select to authenticated using (
  company = any(array(select private.my_companies()))
  and (project is not null or path = 'u/'||(select auth.uid())::text or starts_with(path, 'u/'||(select auth.uid())::text||'/'))   -- a colleague's own things stay his
  and (project is null or project <> all(array(select private.hidden_projects()))));

-- his own line: an old pass must not change the phone number (a new password is sent to it)
drop policy profiles_read_own on public.profiles; drop policy profiles_update_own on public.profiles;
create policy profiles_read_own on public.profiles for select to authenticated using (id = (select auth.uid()) and (select private.signed_in()));
create function private.is_open() returns boolean language plpgsql stable security definer set search_path = '' as $$ begin perform private.must_be_open(); return true; end $$;   -- refuses with the word, so the page never takes "nothing changed" for "saved"
create policy profiles_update_own on public.profiles for update to authenticated using (id = (select auth.uid()) and (select private.is_open())) with check (id = (select auth.uid()));
create policy admin_log_read on public.admin_log for select to authenticated using ((select private.is_admin()));

-- ---------- the numbers of the test time ----------
create type private.plan_state as (state text, running int, bytes bigint, until timestamptz);
create function private.plan_at(c public.companies, at timestamptz) returns private.plan_state language sql stable security definer set search_path = '' as $$   -- 2B: new body (plans, dates)
  select row('test', 10, 20*1024^2::bigint, null)::private.plan_state; $$;
create function private.plan_rule(c public.companies, p_project text, p_path text, p_day timestamptz, p_live boolean) returns void language sql security definer set search_path = '' as $$ select $$;   -- 2B: new body (unpaid, resting, chosen project)
create function private.plan_more(c public.companies) returns jsonb language sql stable security definer set search_path = '' as $$ select '{}'::jsonb; $$;   -- 2B: new body (what else my_state says about a company: plan, resting projects)
create function private.plan_place(c public.companies, p_project text, p_do text) returns boolean language sql stable security definer set search_path = '' as $$   -- 2B: new body (adds the 7 days)
  select (select count(*) from public.projects x where x.company = c.id and x.state = 'running') < (private.plan_at(c, now())).running; $$;
-- a change is judged by the day it was typed, but never further back than 14 days
create function private.day_of(p_at timestamptz) returns timestamptz language sql stable as $$ select least(now(), greatest(coalesce(p_at, now()), now() - interval '14 days')); $$;
create function private.gate(p_company uuid, p_person uuid) returns public.companies language plpgsql security definer set search_path = '' as $$
declare c public.companies; begin
  perform private.signed_in();
  if p_person is distinct from auth.uid() then raise exception 'owner_mismatch' using errcode = '42501'; end if;   -- a page left open by one person never writes for the next one
  perform private.must_be_open();
  select x.* into c from public.companies x join public.members m on m.company = x.id where x.id = p_company and m.person = p_person and m.active;
  if not found then raise exception 'not a member' using errcode = '42501'; end if;
  if (select maintenance from public.app_config where id = 1) and not private.is_admin() then raise sqlstate 'PT503' using message = 'maintenance'; end if;   -- 503: the waiting list keeps the change and tries again
  return c; end $$;

create function private.form_ok(p_form int) returns void language plpgsql stable security definer set search_path = '' as $$ begin
  if coalesce(p_form,0) < (select oldest_form from public.app_config where id = 1) then raise sqlstate 'PT426' using message = 'too_old'; end if; end $$;   -- the change waits on the device until the new page is there
create function private.may_write(c public.companies, p_path text, p_at timestamptz, p_live boolean) returns private.plan_state language plpgsql security definer set search_path = '' as $$
declare pid text := case when p_path like 'p/%' then split_part(p_path,'/',2) end; pr public.projects;
begin
  if pid is null then
    if split_part(p_path,'/',2) <> auth.uid()::text then raise exception 'owner_mismatch' using errcode = '42501'; end if;
  else
    select * into pr from public.projects where company = c.id and id = pid for share;   -- nobody finishes or deletes it while this record is being saved
    if not found then if p_path <> 'p/'||pid then raise sqlstate 'PT404' using message = 'NOT_FOUND: no such project'; end if;
    elsif pr.state = 'deleted' then raise sqlstate 'PT404' using message = 'NOT_FOUND: the project is deleted';
    elsif pr.state = 'finished' and pr.finished_at <= p_at then raise sqlstate 'PT423' using message = 'project_finished'; end if;
  end if;
  perform private.plan_rule(c, pid, p_path, p_at, p_live);
  return private.plan_at(c, p_at);
end $$;

-- fields the page works out again by itself: no history, and nobody is ever asked about them (OQ_SUMS and OQ_SEEN in oq_core.js)
create function private.is_sum(k text) returns boolean language sql immutable set search_path = '' as $$ select k = any('{grandPair,grandTotal,directTotal,totalArea,roomCount,floorCount,unitCount,updatedAt,updatedBy,moneyAt,progressPct,sum,fxAt,progNote,siteV,concChk,siteChunks,shareChunks,lastSeenAt,lang,errAt,errN}'); $$;

-- ---------- a field, or one line of it ----------
-- A field can be a list of things with names: a map (consumption per material), words (the watch list), things with an id (own materials). Two devices may each change another line of it.
-- name_of: the name of an entry of a list. lines: name -> entry; null = the field is one piece
create function private.name_of(e jsonb) returns text language sql immutable set search_path = '' as $$ select case jsonb_typeof(e) when 'string' then e#>>'{}' when 'object' then case jsonb_typeof(e->'id') when 'string' then e->>'id' end end $$;
create function private.lines(j jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case jsonb_typeof(j) when 'object' then j when 'array' then (select case when count(*) = count(distinct private.name_of(e)) then coalesce(jsonb_object_agg(private.name_of(e), e) filter (where private.name_of(e) is not null),'{}') end from jsonb_array_elements(j) x(e)) end $$;
create function private.part(j jsonb, l text) returns jsonb language sql immutable set search_path = '' as $$ select case when l is null then j else private.lines(j)->l end $$;
-- the list with this line as given (null = without it)
create function private.put_part(j jsonb, l text, v jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when l is null then v when jsonb_typeof(j) = 'object' then case when v is null then j - l else j || jsonb_build_object(l, v) end
    else (select coalesce(jsonb_agg(z.e order by z.o),'[]') from (select case when private.name_of(x.e) = l then v else x.e end e, x.o from jsonb_array_elements(j) with ordinality x(e,o) where v is not null or private.name_of(x.e) is distinct from l
      union all select v, 1000000000 where v is not null and private.lines(j)->l is null) z) end $$;
-- what stands differently in the two records: field k and line l (null = the whole field), u = how it is called in history.times. What the page works out by itself never counts
create function private.changes(a jsonb, b jsonb) returns table (u text, k text, l text) language sql immutable set search_path = '' as $$
  with f as (select x.k, private.lines(a->x.k) la, private.lines(b->x.k) lb from (select jsonb_object_keys(a || b) k) x where not private.is_sum(x.k) and (a->x.k) is distinct from (b->x.k)),
    s as (select f.k, z.l from f, lateral (select jsonb_object_keys(f.la || f.lb) l) z where f.la is not null and f.lb is not null and jsonb_typeof(a->f.k) = jsonb_typeof(b->f.k) and (f.la->z.l) is distinct from (f.lb->z.l))
  select s.k || chr(31) || s.l, s.k, s.l from s union all select f.k, f.k, null from f where not exists (select 1 from s where s.k = f.k) $$;
-- when this field (this line of it) was typed, as far as this entry of the history knows
create function private.typed_in(p jsonb, k text, l text) returns timestamptz language sql stable set search_path = '' as $$
  select max(value::timestamptz) from jsonb_each_text(p) x where x.key = k or case when l is null then starts_with(x.key, k || chr(31)) else x.key = k || chr(31) || l end $$;

-- ---------- the door ----------
-- which of these records hold something that was typed after t (not on this device within the minute: his clock may have been corrected). Where the history is cut nobody knows, so every record changed since counts
create function private.typed_later(p_company uuid, p_paths text[], t timestamptz, me uuid) returns setof text language sql stable security definer set search_path = '' as $$
  select d.path from public.documents d where d.company = p_company and d.path = any(p_paths) and (d.typed > t or (d.updated_at > t and t < (select history_cut from private.marks where id = 1))
    or exists (select 1 from public.history h, jsonb_each_text(h.times) x where h.company = p_company and h.path = d.path and h.op = 'change' and h.at > t - interval '15 minutes'
      and x.value::timestamptz > t and (h.sign_in is distinct from me or x.value::timestamptz > t + interval '1 minute'))) order by d.path; $$;
create function private.note_sent(p_what uuid, p_change text, p_at timestamptz, t timestamptz) returns void language sql security definer set search_path = '' as $$
  insert into private.sent (what, change, typed) select p_what, p_change, t where p_what is not null and (p_change is not null or p_at is not null) and not exists (select 1 from private.sent where what = p_what and typed = t and change is not distinct from p_change); $$;

-- A line stands in a room, in an apartment or on a floor, a room in an apartment or on a floor, an apartment on a floor: the same order as on the page. where_it: the address of that place, null = the project itself
create function private.where_it(p_path text, d jsonb) returns text language sql immutable set search_path = '' as $$
  select 'p/'||split_part(p_path,'/',2)||'/'||case when split_part(p_path,'/',5) <> '' then null
    when split_part(p_path,'/',3) = 'lineItems' and coalesce(d->>'roomId','') <> '' then 'rooms/'||(d->>'roomId')
    when split_part(p_path,'/',3) in ('lineItems','rooms') and coalesce(d->>'unitId','') <> '' then 'units/'||(d->>'unitId')
    when split_part(p_path,'/',3) in ('lineItems','rooms','units') and coalesce(d->>'floorId','') <> '' then 'floors/'||(d->>'floorId') end $$;
-- that place was deleted: the record would stand nowhere, no page would show it, and the sums would count it. A place that is only not there yet is no obstacle: a copy is written in any order
create function private.place_gone(p_company uuid, p_path text, d jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from (select private.where_it(p_path, d) x) z where z.x is not null and not exists (select 1 from public.documents e where e.company = p_company and e.path = z.x)
    and exists (select 1 from public.history h where h.company = p_company and h.path = z.x and h.op = 'delete')); $$;
-- these records and everything that stands in or on them, also what the page that deletes them has not seen yet
create function private.with_all(p_company uuid, p_project text, p_paths text[]) returns setof text language sql stable security definer set search_path = '' as $$
  with n as (select split_part(x,'/',3) c, split_part(x,'/',4) id from unnest(p_paths) x where split_part(x,'/',5) = ''), d as (select path, split_part(path,'/',4) id, parent, data from public.documents where company = p_company and parent in ('p/'||p_project||'/units','p/'||p_project||'/rooms','p/'||p_project||'/lineItems')),
    f as (select id from n where c = 'floors'), u as (select id from n where c = 'units' union select d.id from d where d.parent like '%/units' and d.data->>'floorId' in (select id from f)),
    r as (select id from n where c = 'rooms' union select d.id from d where d.parent like '%/rooms' and (d.data->>'floorId' in (select id from f) or d.data->>'unitId' in (select id from u)))
  select x from unnest(p_paths) x union select d.path from d where d.parent like '%/units' and d.id in (select id from u) union select d.path from d where d.parent like '%/rooms' and d.id in (select id from r)
    union select d.path from d where d.parent like '%/lineItems' and private.where_it(d.path, d.data) in (select 'p/'||p_project||'/rooms/'||id from r union all select 'p/'||p_project||'/units/'||id from u union all select 'p/'||p_project||'/floors/'||id from f); $$;
-- "typed while online" counts for two minutes. A phone that fell asleep between typing and sending, or an answer he gave without internet, says when it was: what somebody typed after that is not written over
create function private.is_live(p_live boolean, p_at timestamptz) returns boolean language sql stable set search_path = '' as $$ select coalesce(p_live, p_at is null) and (p_at is null or p_at > now() - interval '2 minutes') $$;

-- the pair of currencies a project counts in; one that never named them counts in the first pair (projCurs in app.js)
create function private.curs_of(p_company uuid, p_project text) returns jsonb language sql stable set search_path = '' as $$ select coalesce(nullif(data->'curs','null'), '["IQD","USD"]') from public.documents where company = p_company and path = 'p/'||p_project $$;
-- p_op: set = the whole record, update = only these fields, delete.  p_rev: the number of the record the page knows (null = it did not look).
-- p_at: when it was typed, by the server's clock (null = now); never later than now().  p_live: typed while online: the newest of all, it is saved (is_live: when that is not longer ago than two minutes).  p_form: the form of the records of this page.
-- p_change: the page's own number of this change, the same one every time it is sent: a repetition is then known for sure. Without it the server goes by content and moment.
-- answers: {rev, was, now} = saved (also when it was saved before: then nothing is written). was = the number the record had before that, 0 = there was none: is it another one than the page knows, somebody else has saved in between
--   {no:"changed", rev, data, now} = not saved, the record is another one than p_rev; what stands there comes along, so the page can join both and send again at once
--   {no:"later", fields, rev, data, now} = not saved, not live, and these were typed later elsewhere: the page shows both values. fields = [[field] or [field, line], …], [field] also when the server only knows that something in this list was changed; [] for a delete: something in this record was typed later
create function private.doc_save(p_company uuid, p_person uuid, p_path text, p_op text, p_data jsonb, p_rev bigint, p_at timestamptz, p_live boolean, p_step text, p_label text, p_form int, p_change text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.companies := private.gate(p_company, p_person); t timestamptz := least(coalesce(p_at, now()), now()); live boolean := private.is_live(p_live, p_at); me uuid := (auth.jwt()->>'session_id')::uuid;
  st private.plan_state; cur public.documents; was public.history; nu jsonb; r bigint; ch jsonb; ad text[]; tm jsonb; dsize int := 0; made boolean := false; done jsonb; later jsonb; newer text[]; used bigint; x record;
  wh uuid; known boolean := false; again boolean := false;
begin
  perform private.form_ok(p_form);
  if p_op is null or p_op not in ('set','update','delete') then raise exception 'invalid op' using errcode = '22023'; end if;
  if p_op <> 'delete' and jsonb_typeof(coalesce(p_data,'{}')) <> 'object' then raise exception 'invalid: a record is an object' using errcode = '22023'; end if;
  if octet_length(p_data::text) > 1048576 then raise sqlstate 'PT413' using message = 'record too large'; end if;
  st := private.may_write(c, p_path, private.day_of(t), live);
  select * into cur from public.documents where company = p_company and path = p_path for update;
  -- known = this very change was saved before, by its number; again = one with the same content and moment was (only what stands there since then is kept)
  if p_path !~ '/(log|err)/[^/]+$' then wh := md5(concat_ws('|', p_company, p_person, p_path, p_op, coalesce(p_data,'{}')))::uuid;
    known := p_change is not null and exists (select 1 from private.sent s where s.what = wh and s.change = p_change);
    again := known or p_at is not null and exists (select 1 from private.sent s where s.what = wh and (s.change is null or p_change is null) and abs(extract(epoch from s.typed - t)) < 1); end if;
  if known and cur.path is not null then return jsonb_build_object('rev', cur.rev, 'was', cur.rev, 'now', now()); end if;
  if cur.path is null and p_op <> 'delete' then
    if p_op = 'update' or coalesce(p_rev,0) <> 0 then raise sqlstate 'PT404' using message = 'NOT_FOUND: no such record'; end if;   -- no nameless rooms (NC-10)
    if (not live or again) and exists (select 1 from public.history h where h.company = p_company and h.path = p_path and h.op = 'delete' and (h.typed_at > t or known)) then raise sqlstate 'PT404' using message = 'NOT_FOUND: deleted later elsewhere'; end if;
    if private.place_gone(p_company, p_path, p_data) then raise sqlstate 'PT404' using message = 'NOT_FOUND: its place was deleted'; end if;
    if p_path ~ '^p/[^/]+$' then   -- a new project: one after the other, so two devices never make the eleventh together
      perform 1 from public.companies where id = p_company for update;
      if not exists (select 1 from public.projects where company = p_company and id = split_part(p_path,'/',2)) then
        if (select count(*) from public.projects where company = p_company and state = 'running') >= st.running then raise sqlstate 'PT402' using message = 'plan_limit'; end if;
        insert into public.projects (company, id, created_by) values (p_company, split_part(p_path,'/',2), p_person); end if;
    end if;
    r := nextval('private.rev');
    insert into public.documents (company, path, data, rev, created_by, updated_by, typed) values (p_company, p_path, coalesce(p_data,'{}'), r, p_person, p_person, t)
      on conflict (company, path) do nothing returning size into dsize;
    if found then made := true; else dsize := 0; select * into cur from public.documents where company = p_company and path = p_path for update; end if;   -- somebody was a moment earlier
  end if;
  if not made then
    if cur.path is null then return jsonb_build_object('rev', 0, 'was', 0, 'now', now()); end if;                                   -- delete of what is gone already
    if p_op = 'set' and coalesce(p_data,'{}') = cur.data then perform private.note_sent(wh, p_change, p_at, t); return jsonb_build_object('rev', cur.rev, 'was', cur.rev, 'now', now()); end if;   -- sent twice: it stands there
    if p_op = 'delete' and (again and cur.typed > t or p_step is not null and (exists (select 1 from public.bin b where b.company = p_company and b.step = p_step and b.back_at is not null)
        or exists (select 1 from public.history h where h.company = p_company and h.step = p_step and h.path = p_path and h.op = 'delete'))) then return jsonb_build_object('rev', cur.rev, 'was', cur.rev, 'now', now()); end if;   -- this deletion was done before and somebody brought the record back: it stays
    if p_rev is not null and p_rev <> cur.rev then return jsonb_build_object('no','changed','rev',cur.rev,'data',cur.data,'now',now()); end if;
    if p_op = 'delete' then
      if p_path ~ '^p/[^/]+$' then raise exception 'invalid: use project_set' using errcode = '22023'; end if;
      if not live and exists (select 1 from private.typed_later(p_company, array[p_path], t, me)) then return jsonb_build_object('no','later','fields','[]'::jsonb,'rev',cur.rev,'data',cur.data,'now',now()); end if;
      delete from public.documents where company = p_company and path = p_path; r := nextval('private.rev'); dsize := -cur.size;
      insert into public.history (company,path,op,rev,who,typed_at,old,made,made_by,step,sign_in) values (p_company,p_path,'delete',cur.rev,p_person,t,cur.data,cur.created_at,cur.created_by,p_step,me);
      if p_step is not null then insert into public.bin (company,step,label,project,by,n,curs) values (p_company,p_step,left(coalesce(p_label,''),200),cur.project,p_person,1,private.curs_of(p_company,cur.project)) on conflict (company,step) do update set n = public.bin.n+1; end if;
    else
      nu := case when p_op = 'set' then coalesce(p_data,'{}') else cur.data || coalesce(p_data,'{}') end;
      if p_at is not null and cur.updated_at > t and p_path !~ '/(log|err)/[^/]+$' then   -- something was saved here after this was typed: look at every field that would change
        select jsonb_agg(jsonb_build_array(z.k, z.l)) filter (where z.done), jsonb_agg(distinct case when z.l is null or not z.own then jsonb_build_array(z.k) else jsonb_build_array(z.k, z.l) end) filter (where not z.done and z.later), array_agg(z.u) filter (where z.newer) into done, later, newer from (
          select f.u, f.k, f.l, f.l is null or case when s.at is null then cur.typed > t else not s.blind end as own,   -- not own: the server only knows that the whole list was written (it had no names before that), and only the page can tell whether this line was changed: [field]
            -- done = this very change arrived before (the answer got lost): his own entry of about that moment had this value. Or the same device has sent a newer value of its own since
            coalesce(coalesce(s.at, cur.typed) > t and (again or exists (select 1 from public.history h where h.company = p_company and h.path = p_path and h.op = 'change' and h.who = p_person and h.at > t - interval '15 minutes' and private.typed_in(h.times, f.k, f.l) is not null
                and case when live then h.typed_at = t or abs(extract(epoch from private.typed_in(h.times, f.k, f.l) - t)) < 1 else private.typed_in(h.times, f.k, f.l) > t - interval '2 minutes' end
                and (select private.part(n.old->f.k, f.l) is not distinct from private.part(nu->f.k, f.l) from public.history n where n.company = p_company and n.path = p_path and n.id > h.id and private.typed_in(n.times, f.k, f.l) is not null order by n.id limit 1)))
              or (not live and s.sign_in = me and s.at > t + interval '1 minute' and not s.blind and (f.l is null or jsonb_typeof(private.part(cur.data->f.k, f.l)) is distinct from 'array' or private.lines(private.part(cur.data->f.k, f.l)) is null)), false) as done,   -- not for a line that is a list itself (all walls of a plan): it may be another wall
            -- later = the value that stands there was typed after this one. (Within a minute on the same device the order of arrival counts: his clock may have been corrected in between.) Where the history is cut nobody knows, so it counts as later. A field or line that is not there and never was cannot be later
            coalesce(not live and case when s.at is not null then s.at > t and (s.sign_in is distinct from me or s.at > t + interval '1 minute') and (s.exact or s.blind or private.part(cur.data->f.k, f.l) is not null or private.part(s.old, f.l) is not null) else cur.typed > t and private.part(cur.data->f.k, f.l) is not null or t < (select history_cut from private.marks where id = 1) end, false) as later, coalesce(s.at, cur.typed) > t as newer
          from private.changes(cur.data, nu) f
            left join lateral (select y.*, not y.exact and jsonb_typeof(y.old) = 'array' and private.lines(y.old) is null as blind from (select private.typed_in(h.times, f.k, f.l) as at, h.sign_in, coalesce(h.old->f.k, 'null') as old, f.l is null or (h.times->>f.u)::timestamptz is not distinct from private.typed_in(h.times, f.k, f.l) as exact
              from public.history h where h.company = p_company and h.path = p_path and h.op = 'change' and h.at > t - interval '15 minutes' and private.typed_in(h.times, f.k, f.l) is not null order by 1 desc, h.id desc limit 1) y) s on true) z;
        if later is not null then return jsonb_build_object('no','later','fields',later,'rev',cur.rev,'data',cur.data,'now',now()); end if;
        for x in select e->>0 as k, e->>1 as l from jsonb_array_elements(done) e loop   -- what stands there stays
          nu := case when x.l is null and not cur.data ? x.k then nu - x.k else nu || jsonb_build_object(x.k, private.put_part(nu->x.k, x.l, private.part(cur.data->x.k, x.l))) end; end loop;
      end if;
      if nu = cur.data then perform private.note_sent(wh, p_change, p_at, t); return jsonb_build_object('rev', cur.rev, 'was', cur.rev, 'now', now()); end if;
      if private.where_it(p_path, nu) is distinct from private.where_it(p_path, cur.data) and private.place_gone(p_company, p_path, nu) then raise sqlstate 'PT404' using message = 'NOT_FOUND: its place was deleted'; end if;   -- moved into a room that is gone
      if octet_length(nu::text) > 1048576 then raise sqlstate 'PT413' using message = 'record too large'; end if;
      select jsonb_object_agg(f.k, cur.data->f.k) filter (where cur.data ? f.k), array_agg(distinct f.k) filter (where not cur.data ? f.k), jsonb_object_agg(f.u, case when live and f.u = any(newer) then now() else t end) into ch, ad, tm   -- an older value chosen on purpose ("Use this one") is new from now on
        from private.changes(cur.data, nu) f;
      r := nextval('private.rev');
      update public.documents set data = nu, rev = r, updated_at = greatest(cur.updated_at, now()), updated_by = p_person where company = p_company and path = p_path returning size - cur.size into dsize;
      if tm is not null and p_path !~ '/(log|err)/[^/]+$' then
        select * into was from public.history h where h.company = p_company and h.path = p_path order by id desc limit 1;
        if found and was.op = 'change' and was.who = p_person and was.sign_in is not distinct from me and was.at > now() - interval '10 minutes' then   -- typed on in the same record: one entry, with what stood there first and the newest time of every field
          update public.history set old = coalesce(ch,'{}') || coalesce(old,'{}'), added = (select array_agg(distinct a) from unnest(coalesce(was.added,'{}') || coalesce(ad,'{}')) a where not coalesce(was.old,'{}') ? a),
            times = was.times || (select jsonb_object_agg(key, greatest((value#>>'{}')::timestamptz, (was.times->>key)::timestamptz)) from jsonb_each(tm)) where id = was.id;
        else insert into public.history (company,path,op,rev,who,typed_at,old,added,times,sign_in) values (p_company,p_path,'change',cur.rev,p_person,t,ch,ad,tm,me); end if;
      end if;
    end if;
  end if;
  if dsize <> 0 then   -- counted in the row itself, not from what was read at the beginning: many savings at once stay right
    update public.companies set bytes = greatest(0, bytes + dsize) where id = p_company returning bytes into used;
    if dsize > 0 and used > st.bytes then raise sqlstate 'PT413' using message = 'storage limit reached'; end if; end if;
  perform private.note_sent(wh, p_change, p_at, t);
  return jsonb_build_object('rev', r, 'was', case when made then 0 else cur.rev end, 'now', now());
end $$;

-- a room, apartment or floor with everything on it, in one step: also what the page does not know, because the other device has just put it there. Nobody saves into the project while it runs; what comes after it for one of these places is refused (place_gone). A step deletes a record only once: sent again (the answer was lost) after somebody brought it back, it answers 0 and nothing goes.
-- p_at, p_live, p_form as in doc_save. Typed without internet and one of the records was changed later elsewhere: refused as a whole with 409 "later", in the details the paths of (at most 20 of) them; "Delete it anyway" = p_live true
create function private.docs_delete(p_company uuid, p_person uuid, p_paths text[], p_step text, p_label text, p_at timestamptz, p_live boolean, p_form int) returns int language plpgsql security definer set search_path = '' as $$
declare c public.companies := private.gate(p_company, p_person); t timestamptz := least(coalesce(p_at, now()), now()); live boolean := private.is_live(p_live, p_at); me uuid := (auth.jwt()->>'session_id')::uuid; pid text; k int; b bigint; todo text[]; new text[];
begin
  perform private.form_ok(p_form);
  if cardinality(p_paths) > 20000 or p_step is null then raise exception 'invalid' using errcode = '22023'; end if;
  if coalesce(cardinality(p_paths),0) = 0 then return 0; end if;
  select min(split_part(x,'/',2)) into pid from unnest(p_paths) x; if exists (select 1 from unnest(p_paths) x where x !~ '^p/[^/]+/.' or split_part(x,'/',2) <> pid) then raise exception 'invalid: one project at a time' using errcode = '22023'; end if;
  perform 1 from public.projects where company = p_company and id = pid for update;
  perform private.may_write(c, 'p/'||pid||'/x', private.day_of(t), live);
  if exists (select 1 from public.bin where company = p_company and step = p_step and back_at is not null) then return 0; end if;
  select array_agg(x) into todo from unnest(p_paths) x where not exists (select 1 from public.history h where h.company = p_company and h.step = p_step and h.path = x and h.op = 'delete');
  if todo is not null then select array_agg(x) into todo from private.with_all(p_company, pid, todo) x where not exists (select 1 from public.history h where h.company = p_company and h.step = p_step and h.path = x and h.op = 'delete'); end if;
  if not live then select array_agg(x) into new from (select x from private.typed_later(p_company, todo, t, me) x limit 20) y; if new is not null then raise sqlstate 'PT409' using message = 'later', detail = to_jsonb(new)::text; end if; end if;
  with gone as (delete from public.documents where company = p_company and path = any(todo) returning *),
    h as (insert into public.history (company,path,op,rev,who,typed_at,old,made,made_by,step,sign_in) select company,path,'delete',rev,p_person,t,data,created_at,created_by,p_step,me from gone returning 1)
  select count(*), coalesce(sum(size),0) into k, b from gone;
  if k = 0 then return 0; end if;
  insert into public.bin (company,step,label,project,by,n,curs) values (p_company,p_step,left(coalesce(p_label,''),200),pid,p_person,k,private.curs_of(p_company,pid)) on conflict (company,step) do update set n = public.bin.n + excluded.n;
  update public.companies set bytes = greatest(0, bytes - b) where id = p_company; return k;
end $$;
-- all or nothing: when a part of it is no longer in the history nothing comes back and the line stays. A whole project comes back "finished" when 10 are running: the page asks its state afterwards
create function private.bin_back(p_company uuid, p_person uuid, p_step text, p_form int) returns int language plpgsql security definer set search_path = '' as $$
declare c public.companies := private.gate(p_company, p_person); k int; b bigint; g bigint := 0; pid text; s text; cw jsonb; cn jsonb;
begin
  perform private.form_ok(p_form);
  select project, n, curs into pid, k, cw from public.bin where company = p_company and step = p_step and back_at is null; if not found then return 0; end if;
  if starts_with(p_step, 'project:') then perform private.project_set(p_company, p_person, pid, 'back', p_form); return k; end if;   -- the line of a whole project
  if pid is not null then perform private.may_write(c, 'p/'||pid||'/x', now(), true); end if;
  perform 1 from public.bin where company = p_company and step = p_step and back_at is null for update; if not found then return 0; end if;   -- the project is locked first, then its line: everywhere the same order
  -- its amounts count in the currencies the project had then, and nobody knows the rate they were changed with: such a room does not come back with wrong amounts, the page says what to do. now = null: they are being changed at this moment
  if pid is not null and cw is not null and (k > 1 or exists (select 1 from public.history h where h.company = p_company and h.step = p_step and h.op = 'delete' and split_part(h.path,'/',3) = 'lineItems')) then select case when coalesce(data->'convJob','null') = 'null' then private.curs_of(p_company,pid) end into cn from public.documents where company = p_company and path = 'p/'||pid;
    if cn is distinct from cw then raise sqlstate 'PT409' using message = 'currencies', detail = jsonb_build_object('was',cw,'now',cn)::text; end if; end if;
  if (select count(*) from public.history where company = p_company and step = p_step and op = 'delete') < (select n from public.bin where company = p_company and step = p_step) then raise sqlstate 'PT404' using message = 'NOT_FOUND: not all of it is there any more'; end if;
  -- his own things from before a copy was brought back (admin_back_project): they take the place of today's. Today's get a line of their own, so nothing is lost however often it goes round
  if pid is null and starts_with(p_step, 'back-') then s := 'back-'||gen_random_uuid();
    with gone as (delete from public.documents d using public.history h where h.company = p_company and h.step = p_step and h.op = 'delete' and d.company = p_company and d.path = h.path and d.data is distinct from h.old returning d.*),
      x as (insert into public.history (company,path,op,rev,who,typed_at,old,made,made_by,step) select company,path,'delete',rev,p_person,now(),data,created_at,created_by,s from gone returning 1) select count(*), coalesce(sum(size),0) into k, g from gone;
    if k > 0 then insert into public.bin (company,step,label,by,n) select p_company,s,label,p_person,k from public.bin where company = p_company and step = p_step; end if;
  end if;
  with n as (insert into public.documents (company,path,data,rev,created_at,created_by,updated_by) select company,path,old,nextval('private.rev'),made,made_by,p_person from public.history where company = p_company and step = p_step and op = 'delete'
    on conflict (company,path) do nothing returning size) select count(*), coalesce(sum(size),0) into k, b from n;   -- what was made again in the meantime stays
  if exists (select 1 from public.history h where h.company = p_company and h.step = p_step and h.op = 'delete' and private.place_gone(p_company, h.path, h.old)) then raise sqlstate 'PT404' using message = 'NOT_FOUND: its place was deleted'; end if;   -- the room of a floor that was deleted after it: first the floor
  update public.bin set back_at = now() where company = p_company and step = p_step; update public.companies set bytes = greatest(0, bytes - g + b) where id = p_company; return k;
end $$;
-- finish, open again, choose, delete, bring back a whole project: one row changes, however big the project is. A deleted project takes no space, and its line in the bin names it for 30 days
create function private.project_set(p_company uuid, p_person uuid, p_project text, p_do text, p_form int) returns text language plpgsql security definer set search_path = '' as $$
declare c public.companies := private.gate(p_company, p_person); pr public.projects; free boolean; k int; b bigint;
begin
  perform private.form_ok(p_form);
  if p_do not in ('finish','reopen','choose','delete','back') then raise exception 'invalid' using errcode = '22023'; end if;
  select * into pr from public.projects where company = p_company and id = p_project for update; if not found then raise sqlstate 'PT404' using message = 'NOT_FOUND: no such project'; end if;
  perform 1 from public.companies where id = p_company for update;
  if p_do in ('delete','back') then select count(*), coalesce(sum(size),0) into k, b from public.documents where company = p_company and project = p_project; end if;
  free := private.plan_place(c, p_project, p_do);
  if p_do = 'finish' and pr.state = 'running' then update public.projects set state='finished', finished_at=now() where company=p_company and id=p_project;
  elsif p_do = 'reopen' and pr.state = 'finished' then if not free then raise sqlstate 'PT402' using message = 'plan_limit'; end if;
    update public.projects set state='running', finished_at=null, chosen_at=now() where company=p_company and id=p_project;
  elsif p_do = 'choose' and pr.state = 'running' then update public.projects set chosen_at=now() where company=p_company and id=p_project;
  elsif p_do = 'delete' and pr.state <> 'deleted' then update public.projects set state='deleted', deleted_at=now() where company=p_company and id=p_project;
    insert into public.bin (company,step,label,project,by,n) values (p_company, 'project:'||p_project||':'||nextval('private.rev'), left(coalesce((select data->>'name' from public.documents where company=p_company and path='p/'||p_project),''),200), p_project, p_person, k);
    update public.companies set bytes = greatest(0, bytes - b) where id = p_company;
  elsif p_do = 'back' and pr.state = 'deleted' then
    update public.projects set state=case when free and finished_at is null then 'running' else 'finished' end, finished_at=case when free and finished_at is null then null else coalesce(finished_at, now()) end, chosen_at=case when free and finished_at is null then now() else chosen_at end, deleted_at=null where company=p_company and id=p_project;
    update public.bin set back_at = now() where company=p_company and project=p_project and starts_with(step,'project:') and back_at is null; update public.companies set bytes = bytes + b where id = p_company;
  end if;
  return (select state from public.projects where company=p_company and id=p_project);
end $$;

-- ---------- the invitation word ----------
-- called by the page right after the sign-up, or later from the waiting screen. Answers in | wrong | off | full | later. Never an error, so the count of wrong tries stays.
create function private.word_norm(w text) returns text language sql immutable set search_path = '' as $$ select regexp_replace(upper(translate(coalesce(w,''),'٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789')),'[^0-9A-Z]','','g') $$;   -- spaces, strokes, stars and the marks nobody sees come along when a word is copied
create function private.invite_use(p_word text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); a private.accounts; w private.word;
begin
  perform private.signed_in();
  if exists (select 1 from public.profiles where id = me and approved) then return 'in'; end if;
  if exists (select 1 from public.profiles where id = me and blocked) then return 'off'; end if;
  select * into a from private.accounts where id = me for update;
  if a.tries >= 5 and a.tries_from > now() - interval '1 hour' then return 'later'; end if;
  select * into w from private.word where id = 1 for update;                          -- one after the other: two people never get the same last place
  if not w.is_on or w.word = '' then return 'off'; end if;
  if private.word_norm(p_word) is distinct from private.word_norm(w.word) then
    update private.accounts set tries = case when tries_from > now() - interval '1 hour' then tries + 1 else 1 end, tries_from = case when tries_from > now() - interval '1 hour' then tries_from else now() end where id = me; return 'wrong'; end if;
  if (select count(*) from private.accounts where by_word) >= w.places then return 'full'; end if;
  update public.profiles set approved = true where id = me; update private.accounts set by_word = true, tries = 0 where id = me;
  insert into public.admin_log (by, act, target) values (me, 'came in with the word', me); return 'in';
end $$;

-- ---------- problems (NC-6), saving problems, a page that did not start ----------
create table public.reports (id bigint generated always as identity primary key, person uuid not null references auth.users on delete cascade, kind text not null check (kind in ('problem','save','page')),
  day date not null default current_date, n int not null default 1, text text not null default '' check (char_length(text) <= 4000), info jsonb not null default '{}' check (octet_length(info::text) <= 4000), at timestamptz not null default now(), done_at timestamptz);
create unique index reports_counted on public.reports (person, day, kind, (info->>'code')) where kind in ('save','page');
alter table public.reports enable row level security; revoke all on public.reports from public, anon, authenticated;   -- only the owner reads them, through admin_state
-- works also for a person who is waiting, blocked, or during maintenance: just then he needs it. info of 'save' and 'page': only the words listed here, never contents of a record
create function private.report_send(p_kind text, p_text text, p_info jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare i jsonb := case when jsonb_typeof(p_info) = 'object' and octet_length(p_info::text) <= 4000 then p_info else '{}' end;
begin
  perform private.signed_in();
  if p_kind is null or p_kind not in ('problem','save','page') then raise exception 'invalid: no such kind' using errcode = '22023'; end if;
  if (select count(*) from public.reports where person = auth.uid() and kind = p_kind and at > now() - interval '1 day') >= 20 then return 'full'; end if;
  if p_kind = 'problem' then insert into public.reports (person, kind, text, info) values (auth.uid(), p_kind, left(coalesce(p_text,''),4000), i); return 'ok'; end if;
  insert into public.reports (person, kind, text, info) values (auth.uid(), p_kind, case when p_kind = 'page' then left(coalesce(p_text,''),500) else '' end,
      jsonb_build_object('code', left(coalesce(i->>'code','?'),40)) || (select coalesce(jsonb_object_agg(key, left(value,80)),'{}') from jsonb_each_text(i) where key in ('what','version','device','kind','program','page') and value <> ''))
    on conflict (person, day, kind, (info->>'code')) where kind in ('save','page') do update set n = public.reports.n + 1, at = now(), info = excluded.info, text = coalesce(nullif(excluded.text,''), public.reports.text), done_at = null;
  return 'ok'; end $$;

-- ---------- new versions of the page ----------
-- a public folder: everybody reads by the exact name, nobody lists; only the owner with the second lock adds. A file is never overwritten, so the copies on the way (CDN) are never old
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('app','app',true,8388608,array['application/octet-stream']) on conflict (id) do nothing;
create policy app_add on storage.objects for insert to authenticated with check (bucket_id = 'app' and name ~ '^[a-z0-9.-]{8,80}$' and (select private.is_admin()));
create policy app_see on storage.objects for select to authenticated using (bucket_id = 'app' and (select private.is_admin()));
create policy app_drop on storage.objects for delete to authenticated using (bucket_id = 'app' and (select private.is_admin()));
alter table public.releases enable row level security; revoke all on public.releases from public, anon, authenticated; grant select (n, name, m, s, file, bytes, sha256, bridge, back, at) on public.releases to anon, authenticated;
create policy releases_read on public.releases for select to anon, authenticated using (n = (select c.page_newest from public.app_config c where c.id = 1));   -- a version that is only for the owner is seen by nobody else
revoke all on public.app_config from public, anon, authenticated; grant select (id, maintenance, message, phone, page_newest, oldest_page, oldest_windows, oldest_android, oldest_form) on public.app_config to anon, authenticated;
-- before the sign-in, at every start: which page, what is the oldest allowed, is the app closed, whom to ask
create function public.app_now() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('now', now(), 'maintenance', c.maintenance, 'message', c.message, 'phone', c.phone, 'page', (select jsonb_build_object('m', r.m, 's', r.s) from public.releases r where r.n = c.page_newest),
    'oldest', jsonb_build_object('page', c.oldest_page, 'windows', c.oldest_windows, 'android', c.oldest_android, 'form', c.oldest_form)) from public.app_config c where c.id = 1; $$;

-- ---------- one question at the start, every 5 minutes and after a refusal ----------
create function private.num(p jsonb) returns int language sql immutable set search_path = '' as $$ select case when jsonb_typeof(p) = 'number' and p::text ~ '^[0-9]{1,9}$' then p::text::int end; $$;   -- a whole number or nothing
create function private.device_seen(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare d text := left(btrim(p->>'device'),80); s timestamptz;
begin
  if coalesce(d,'') = '' or current_setting('transaction_read_only') = 'on' then return; end if;
  begin if p->>'since' ~ '^[0-9]{4}-' then s := (p->>'since')::timestamptz; end if; exception when others then s := null; end;
  insert into private.devices as x values (auth.uid(), d, case when p->>'kind' in ('windows','android') then p->>'kind' else 'browser' end, private.num(p->'program'), private.num(p->'page'), private.num(p->'unsent'), s, clock_timestamp())
    on conflict (account, device) do update set kind = excluded.kind, program = excluded.program, page = excluded.page, unsent = excluded.unsent, since = excluded.since, seen = excluded.seen
    where x.seen < excluded.seen - interval '1 minute' or (x.kind, x.program, x.page, x.unsent, x.since) is distinct from (excluded.kind, excluded.program, excluded.page, excluded.unsent, excluded.since);
  delete from private.devices where account = auth.uid() and device in (select device from private.devices where account = auth.uid() order by seen desc offset 20);
exception when others then null; end $$;   -- the answer of my_state is worth more than this line
-- phone = the owner's number, as in app_now; my_phone = the person's own. It never refuses: also somebody who is signed out, waiting or blocked gets his answer
create function private.my_state(p_info jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := case when private.session_ok() then auth.uid() end; p public.profiles; who text; cf public.app_config;
begin
  select * into p from public.profiles where id = me; select * into cf from public.app_config where id = 1;
  who := case when p.id is null then 'signed_out' when p.blocked then 'blocked' when private.must_choose(me) then 'choose_password' when not private.is_active() then 'waiting' else 'open' end;
  if p.id is not null and jsonb_typeof(p_info) = 'object' then perform private.device_seen(p_info); end if;
  return public.app_now() || jsonb_build_object('person', who, 'name', p.name, 'my_phone', p.phone, 'home', p.home, 'owner', coalesce(p.is_admin,false), 'unlocked', private.is_admin(),
    'factor', exists (select 1 from auth.mfa_factors f where f.user_id = me and f.status = 'verified'),
    'companies', (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'role',m.role,'state',s.state,'until',s.until,'may',s.running,'space',s.bytes,'used',c.bytes,
        'running',(select count(*) from public.projects x where x.company=c.id and x.state='running')) || private.plan_more(c)),'[]')
      from public.members m join public.companies c on c.id=m.company cross join lateral private.plan_at(c,now()) s where who = 'open' and m.person = me and m.active),
    -- for the owner, also before the code: the version that only he tries, and the line on his first page
    'try', (select jsonb_build_object('m', r.m, 's', r.s) from public.releases r where p.is_admin and not p.blocked and r.n = cf.page_try and r.n > coalesce(cf.page_newest,0)),
    'note', case when p.is_admin and not p.blocked then jsonb_build_object('copy_at', (select max(at) from private.copies), 'waiting', (select count(*) from public.profiles where not approved and not blocked),
      'problems', (select count(*) from public.reports where done_at is null and kind in ('problem','page')), 'db_bytes', pg_database_size(current_database())) end); end $$;

-- ---------- the owner's page ----------
create table private.copies (id bigint generated always as identity primary key, at timestamptz not null default now(), info jsonb not null default '{}');
-- people, devices, numbers. No name of a project and no record: what they build is theirs
create function private.admin_state() returns jsonb language plpgsql stable security definer set search_path = '' as $$ begin perform private.must_admin();
  return jsonb_build_object('now', now(), 'config', (select to_jsonb(c) from public.app_config c where id=1), 'word', (select to_jsonb(w) - 'id' || jsonb_build_object('used', (select count(*) from private.accounts where by_word)) from private.word w where id=1),
    'copy', (select jsonb_build_object('at',at,'info',info) from private.copies order by id desc limit 1), 'database_bytes', pg_database_size(current_database()), 'history_bytes', pg_total_relation_size('public.history'),
    'releases', (select coalesce(jsonb_agg(to_jsonb(r) order by r.n desc),'[]') from (select * from public.releases order by n desc limit 50) r),
    'reports', (select coalesce(jsonb_agg(to_jsonb(r) order by r.at desc),'[]') from (select * from public.reports where done_at is null and kind in ('problem','page') order by at desc limit 200) r),
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'email',u.email,'phone',p.phone,'approved',p.approved,'blocked',p.blocked,'owner',p.is_admin,'by_word',a.by_word,'must_choose',private.must_choose(p.id),
        'made',p.created_at,'seen',greatest((select max(greatest(s.created_at, s.refreshed_at at time zone 'UTC')) from auth.sessions s where s.user_id=p.id),(select max(d.seen) from private.devices d where d.account=p.id)),
        'devices',(select coalesce(jsonb_agg(to_jsonb(d) - 'account' order by d.seen desc),'[]') from private.devices d where d.account=p.id),'company',p.home,'bytes',c.bytes,'space',(private.plan_at(c,now())).bytes,
        'running',(select count(*) from public.projects x where x.company=p.home and x.state='running'),'finished',(select count(*) from public.projects x where x.company=p.home and x.state='finished'),
        'save_problems',(select coalesce(sum(r.n),0) from public.reports r where r.person=p.id and r.kind='save' and r.day > current_date-7)) order by p.created_at desc),'[]')
      from public.profiles p join auth.users u on u.id=p.id left join private.accounts a on a.id=p.id left join public.companies c on c.id=p.home)); end $$;
create function private.admin_account(p_target uuid, p_do text) returns void language plpgsql security definer set search_path = '' as $$ begin perform private.must_admin();
  if p_target = auth.uid() then raise exception 'invalid: not yourself' using errcode='22023'; end if;
  if not exists (select 1 from public.profiles where id = p_target) then raise exception 'invalid: no such account' using errcode='22023'; end if;
  case p_do when 'approve' then update public.profiles set approved = true where id = p_target;
    when 'block' then update public.profiles set blocked = true where id = p_target; when 'unblock' then update public.profiles set blocked = false where id = p_target;
    when 'remove' then      -- for good. Only somebody who waits or is blocked: two steps, never by a slip of the finger
      if exists (select 1 from public.profiles where id = p_target and approved and not blocked) then raise exception 'invalid: block first' using errcode='22023'; end if;
      delete from public.companies c using public.members m where m.company = c.id and m.person = p_target and not exists (select 1 from public.members o where o.company = c.id and o.person <> p_target);
      delete from auth.users where id = p_target;
    else raise exception 'invalid' using errcode='22023'; end case;
  perform private.log(p_do, p_target); end $$;
create function private.random_word(n int) returns text language sql volatile set search_path = '' as $$   -- letters nobody mixes up, from the safe source
  select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + get_byte(b, i) % 31, 1) || case when i % 4 = 3 and i < n-1 then '-' else '' end, '' order by i) from (select extensions.gen_random_bytes(n) b) x, generate_series(0, n-1) i; $$;
create function private.admin_word(p_on boolean, p_new boolean, p_places int) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform private.must_admin();
  update private.word set is_on = coalesce(p_on, is_on), word = case when p_new or (p_on and word = '') then private.random_word(8) else word end, places = coalesce(p_places, places), at = now() where id = 1;
  perform private.log('word '||concat_ws(' ', case p_on when true then 'on' when false then 'off' end, case when p_new then 'new' end, 'places '||p_places)); return (select to_jsonb(w) - 'id' from private.word w where id = 1); end $$;
-- p holds only what is to change: maintenance, message, phone, page_newest (for everybody, only upwards), page_try (for me; null = nothing to try). "Go back" is the older page once more under a higher number
create function private.admin_config(p jsonb) returns void language plpgsql security definer set search_path = '' as $$ declare c public.app_config; k text; n int; y int; begin perform private.must_admin();
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'invalid' using errcode='22023'; end if;
  select key into k from jsonb_object_keys(p) key where key not in ('maintenance','message','phone','page_newest','page_try') limit 1; if found then raise exception 'invalid: unknown setting %', k using errcode='22023'; end if;
  select * into c from public.app_config where id = 1 for update; n := c.page_newest; y := c.page_try;
  if p ? 'page_newest' then n := private.num(p->'page_newest');
    if not exists (select 1 from public.releases r where r.n = private.num(p->'page_newest')) then raise exception 'invalid: no such version' using errcode='22023'; end if;
    if n < c.page_newest then raise exception 'invalid: lower than the version for everybody' using errcode='22023'; end if; end if;
  if p ? 'page_try' then y := private.num(p->'page_try');
    if p->'page_try' <> 'null' and not exists (select 1 from public.releases r where r.n = private.num(p->'page_try')) then raise exception 'invalid: no such version' using errcode='22023'; end if;
    if y < n then raise exception 'invalid: lower than the version for everybody' using errcode='22023'; end if; end if;
  update public.app_config set maintenance = coalesce((p->>'maintenance')::boolean, maintenance), message = left(coalesce(p->>'message', message),500), phone = left(coalesce(p->>'phone', phone),40), page_newest = n, page_try = y, updated_at = now() where id = 1;
  perform private.log('settings', null, p::text); end $$;
-- p = {m, s}. The file is put into the folder first; the numbers come from the signed note itself, so what the programs read and what stands here is the same
create function private.admin_release(p jsonb) returns void language plpgsql security definer set search_path = '' as $$ declare j jsonb; v int; begin perform private.must_admin();
  begin j := (p->>'m')::jsonb; exception when others then j := null; end; v := private.num(j->'n');
  if jsonb_typeof(j) is distinct from 'object' or j->>'app' is distinct from 'boq' or char_length(p->>'m') > 4000 then raise exception 'invalid: not a note of this app' using errcode='22023'; end if;
  if coalesce(char_length(p->>'s'),0) not between 20 and 500 then raise exception 'invalid: the signature is missing' using errcode='22023'; end if;
  lock table public.releases in share row exclusive mode;   -- two at once: one after the other
  if v is null or v < 1 or v <= (select max(n) from public.releases) then raise exception 'invalid: the number must be higher than every one before' using errcode='22023'; end if;
  if coalesce(j->>'file','') !~ '^[a-z0-9.-]{8,80}$' then raise exception 'invalid: the name of the file' using errcode='22023'; end if;
  if coalesce(private.num(j->'bytes'),0) not between 1 and 8388608 then raise exception 'invalid: the size, at most 8 MB' using errcode='22023'; end if;
  if coalesce(j->>'sha256','') !~ '^[0-9a-f]{64}$' or coalesce(char_length(j->>'name'),0) not between 1 and 40 then raise exception 'invalid: the check sum or the name' using errcode='22023'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'app' and name = j->>'file') then raise exception 'invalid: the file is not in the folder' using errcode='22023'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'app' and name = j->>'file' and metadata ? 'size' and metadata->>'size' <> j->>'bytes') then raise exception 'invalid: the file in the folder has another size' using errcode='22023'; end if;
  if exists (select 1 from public.releases where file = j->>'file') then raise exception 'invalid: this file belongs to another version' using errcode='22023'; end if;
  insert into public.releases (n, name, m, s, file, bytes, sha256, bridge, back, by) values (v, j->>'name', p->>'m', p->>'s', j->>'file', private.num(j->'bytes'), j->>'sha256', coalesce(private.num(j->'bridge'),1), coalesce(j->'back' = 'true',false), auth.uid());
  perform private.log('release', null, v||' '||(j->>'name')); end $$;
create function private.admin_report_done(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$ begin perform private.must_admin(); update public.reports set done_at = now() where id = p_id; end $$;

-- "New password": one step in one transaction: a random password, every sign-in of that person ends, he must choose his own, one line in the log. The password is shown once and stored nowhere in clear
create function private.set_password(p_target uuid, p_pw text) returns void language plpgsql security definer set search_path = '' as $$ declare h text := extensions.crypt(p_pw, extensions.gen_salt('bf',10)); begin
  update auth.users set encrypted_password = h, recovery_token = '', updated_at = now() where id = p_target; if not found then raise exception 'no such account' using errcode='22023'; end if;
  delete from auth.sessions where user_id = p_target;                                   -- the refresh tokens go with it (on delete cascade)
  insert into private.accounts (id, temp_hash, temp_at) values (p_target, h, now()) on conflict (id) do update set temp_hash = h, temp_at = now(); end $$;
create function private.admin_password(p_target uuid) returns text language plpgsql security definer set search_path = '' as $$ declare pw text := private.random_word(12); begin perform private.must_admin();
  if exists (select 1 from public.profiles where id = p_target and is_admin) then raise exception 'invalid: the owner changes his own password himself' using errcode='22023'; end if;
  perform private.set_password(p_target, pw); perform private.log('new password', p_target); return pw; end $$;
-- ONLY from the SQL Editor of the Supabase dashboard (nobody may call them through the app). They take the number of the account (Authentication, Users, UID), never an e-mail address:
--   select private.make_owner('00000000-0000-0000-0000-000000000000');
-- His page then asks him to set up the authenticator; until he has given a code every function of the owner refuses.
create function private.make_owner(p_account uuid) returns text language plpgsql security definer set search_path = '' as $$ begin
  update public.profiles set is_admin = true, approved = true, blocked = false where id = p_account; if not found then return 'no such account'; end if;
  perform private.log('owner', p_account, 'dashboard'); return 'ok'; end $$;
-- phone lost or password forgotten: every sign-in and every authenticator goes, the answer is a password he must change at once. He stays the owner, but nothing of it opens before the new authenticator gives a code
create function private.rescue_owner(p_account uuid) returns text language plpgsql security definer set search_path = '' as $$ declare pw text := private.random_word(12); begin
  if not exists (select 1 from public.profiles where id = p_account and is_admin) then raise exception 'invalid: not the owner' using errcode='22023'; end if;
  delete from auth.mfa_factors where user_id = p_account; perform private.set_password(p_account, pw); perform private.log('rescue', p_account, 'dashboard'); return pw; end $$;

-- ---------- the copy for the owner's PC ----------
-- a piece = one project, or the own things of the people of a company (project ''). Read in ONE statement: always one moment, however much is being typed. sig changes with every change: an unchanged piece need not be fetched again
create function private.admin_copy_list() returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '60s' as $$ begin perform private.must_admin();
  return jsonb_build_object('form', 1, 'at', now(),
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'email',u.email,'name',p.name,'phone',p.phone,'approved',p.approved,'blocked',p.blocked,'owner',p.is_admin,'by_word',a.by_word,'home',p.home,'made',p.created_at)),'[]') from public.profiles p join auth.users u on u.id=p.id left join private.accounts a on a.id=p.id where p.approved),
    'companies', (select coalesce(jsonb_agg(to_jsonb(c)),'[]') from public.companies c where exists (select 1 from public.members m join public.profiles p on p.id=m.person where m.company=c.id and p.approved)), 'members', (select coalesce(jsonb_agg(to_jsonb(m)),'[]') from public.members m),
    'config', (select to_jsonb(c) from public.app_config c where id=1),
    'pieces', (select coalesce(jsonb_agg(jsonb_build_object('company',d.company,'project',d.pid,'row',to_jsonb(p),'n',d.n,'bytes',d.b,'sig',d.n||'-'||d.r) order by d.company, d.pid),'[]')
       from (select company, coalesce(project,'') pid, count(*) n, sum(size) b, max(rev) r from public.documents group by 1,2) d left join public.projects p on p.company=d.company and p.id=d.pid)); end $$;
create function private.admin_copy_piece(p_company uuid, p_project text, p_after text, p_bytes int) returns jsonb language plpgsql stable security definer set search_path = '' set statement_timeout = '60s' as $$ begin perform private.must_admin(); return (
  with a as materialized (select path, size, rev from public.documents where company = p_company and coalesce(project,'') = p_project),
    b as (select path, sum(size) over (order by path) s from a where path > coalesce(p_after,'')), t as (select path from b where s - p_bytes <= 0 or path = (select min(path) from b))
  select jsonb_build_object('sig', (select count(*)||'-'||max(rev) from a), 'next', case when (select count(*) from t) < (select count(*) from b) then (select max(path) from t) end,
    'rows', coalesce(jsonb_agg(jsonb_build_array(d.path, d.data, d.created_at, d.created_by, d.updated_at, d.updated_by) order by d.path),'[]')) from public.documents d join t on t.path = d.path where d.company = p_company); end $$;
-- what is past its 30 days goes for good. The changed values take at most 100 MB, the oldest go first; what was deleted stays its 30 days, because "Deleted in the last 30 days" offers it
create function private.night() returns void language plpgsql security definer set search_path = '' as $$ declare a timestamptz; b timestamptz; begin
  with x as (delete from public.history where at < now() - interval '30 days' returning at) select max(at) into a from x;
  with x as (delete from public.history h using (select id, sum(pg_column_size(old)) over (order by id desc) s from public.history where op <> 'delete') x where x.id = h.id and x.s > 100*1024^2 returning h.at) select max(at) into b from x;
  update private.marks set history_cut = greatest(history_cut, a + interval '10 minutes', b + interval '10 minutes') where id = 1;   -- (an entry is written on for up to 10 minutes)
  delete from public.bin where at < now() - interval '30 days'; delete from private.back_rows where at < now() - interval '2 days'; delete from private.sent where at < now() - interval '14 days';
  with x as (delete from public.projects where state='deleted' and deleted_at < now() - interval '30 days' returning company,id)
  delete from public.documents d using x where d.company=x.company and d.project=x.id; end $$;   -- their space was given back when they were deleted
create function private.admin_copy_done(p_info jsonb) returns void language plpgsql security definer set search_path = '' as $$ begin perform private.must_admin();   -- the clean-up runs only after a copy is safe on the PC: no timer in the database
  insert into private.copies (info) values (p_info); delete from private.copies where id < (select max(id) from private.copies) - 60; perform private.night(); end $$;

-- the owner has opened a copy: names of all projects stand in it, so it is written down, with the moment the copy was made
create function private.admin_copy_opened(p_at timestamptz) returns void language plpgsql security definer set search_path = '' as $$ begin perform private.must_admin(); perform private.log('copy opened', null, 'copy of '||to_char(p_at at time zone 'Asia/Baghdad', 'YYYY-MM-DD HH24:MI')); end $$;

-- ---------- bringing back ----------
create table private.back_rows (step text not null, n int not null, rows jsonb not null, at timestamptz not null default now(), primary key (step, n));
create function private.admin_back_put(p_step text, p_n int, p_rows jsonb) returns void language plpgsql security definer set search_path = '' as $$ begin perform private.must_admin(); insert into private.back_rows values (p_step, p_n, p_rows) on conflict (step, n) do update set rows = excluded.rows, at = now(); end $$;
-- one person: his account with the same number as before (or the one he has made again with the same address), his company, his membership. Without a password: afterwards "New password"
-- Has he begun to work again, his company of today stays as it is and he gets no second one: his old projects are then brought into that one (admin_state names it: accounts[].company)
create function private.admin_back_account(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$ declare i uuid := (p->>'id')::uuid; c uuid := (p->>'home')::uuid; em text := lower(p->>'email'); was uuid; begin perform private.must_admin();
  if exists (select 1 from auth.users where email = em) then select id into i from auth.users where email = em;
  elsif not exists (select 1 from auth.users where id = i) then   -- his number is there with another address: it was put right after the copy was made, he keeps it
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
      values ('00000000-0000-0000-0000-000000000000',i,'authenticated','authenticated',em,'',now(),'{"provider":"email","providers":["email"]}',jsonb_build_object('name',p->>'name','phone',p->>'phone'),now(),now(),'','','','');
    insert into auth.identities (id,provider_id,user_id,identity_data,provider,last_sign_in_at,created_at,updated_at) values (gen_random_uuid(),i::text,i,jsonb_build_object('sub',i,'email',em,'email_verified',true),'email',now(),now(),now()); end if;
  select home into was from public.profiles where id = i;
  if was is distinct from c and exists (select 1 from public.documents where company = was) then update public.profiles set approved = true where id = i; perform private.log('account brought back', i, 'he works in another company already'); return i; end if;
  insert into public.companies (id, name) values (c, coalesce(p->>'company', p->>'name', '')) on conflict (id) do nothing;
  insert into public.members (company, person, role) values (c, i, 'owner') on conflict do nothing;
  update public.profiles set name = p->>'name', phone = coalesce(p->>'phone',''), approved = true, blocked = coalesce((p->>'blocked')::boolean,false), home = c where id = i;
  update private.accounts set by_word = coalesce((p->>'by_word')::boolean,false) where id = i;
  if was is distinct from c then delete from public.companies x where x.id = was and not exists (select 1 from public.members where company = was and person <> i); end if;
  perform private.log('account brought back', i); return i; end $$;
-- one project out of a copy. It ALWAYS becomes a project of its own with a new number, beside whatever stands there now; the limit of 10 does not refuse it. Answer: the new number.
-- p_from = its number in the copy; or 'u/<person>' = that person's own things (prices, templates): they take the place of what p_person has now, which goes into the bin first
create function private.admin_back_project(p_step text, p_company uuid, p_from text, p_name text, p_person uuid) returns text language plpgsql security definer set search_path = '' set statement_timeout = '60s' as $$
declare k int := 0; b bigint; g bigint := 0; own boolean := starts_with(p_from,'u/'); o text := case when starts_with(p_from,'u/') then p_from else 'p/'||p_from end; id text; m text; begin perform private.must_admin();
  if not exists (select 1 from public.members where company = p_company and person = p_person) then raise exception 'invalid: not a member of that company' using errcode='22023'; end if;
  if not exists (select 1 from private.back_rows where step = p_step) then raise exception 'invalid: no records were sent' using errcode='22023'; end if;
  if exists (select 1 from private.back_rows r, jsonb_array_elements(r.rows) x where r.step = p_step and not (x->>0 = o or starts_with(x->>0, o||'/'))) then raise exception 'invalid: a record of something else' using errcode='22023'; end if;
  if not own and not exists (select 1 from private.back_rows r, jsonb_array_elements(r.rows) x where r.step = p_step and x->>0 = o) then raise exception 'invalid: the record of the project itself is missing' using errcode='22023'; end if;
  perform 1 from public.companies where companies.id = p_company for update;
  if own and exists (select 1 from public.bin where company = p_company and step = p_step) then delete from private.back_rows where step = p_step; return p_from; end if;   -- sent again because the answer was lost: they are there already, and what he typed since stays
  if own then m := 'u/'||p_person;
    with gone as (delete from public.documents where company = p_company and (path = m or starts_with(path, m||'/')) returning *),
      h as (insert into public.history (company,path,op,rev,who,typed_at,old,made,made_by,step) select company,path,'delete',rev,auth.uid(),now(),data,created_at,created_by,p_step from gone returning 1) select count(*), coalesce(sum(size),0) into k, g from gone;
    if k > 0 then insert into public.bin (company,step,label,by,n) values (p_company,p_step,'before the copy was brought back',auth.uid(),k) on conflict do nothing; end if;
  else id := (select string_agg(substr('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 1 + get_byte(z, i) % 62, 1), '') from (select extensions.gen_random_bytes(20) z) q, generate_series(0,19) i); m := 'p/'||id;
    insert into public.projects (company, id, created_by, chosen_at) values (p_company, id, p_person, now()); end if;
  with n as (insert into public.documents (company,path,data,rev,created_at,created_by,updated_at,updated_by,typed)
    select p_company, m||substr(x->>0, length(o)+1), case when not own and x->>0 = o and nullif(btrim(p_name),'') is not null then (x->1) || jsonb_build_object('name', left(btrim(p_name),200)) else x->1 end,
      nextval('private.rev'), (x->>2)::timestamptz, (x->>3)::uuid, (x->>4)::timestamptz, (x->>5)::uuid, (x->>4)::timestamptz from private.back_rows r, jsonb_array_elements(r.rows) x where r.step = p_step returning size)
    select count(*), coalesce(sum(size),0) into k, b from n;
  update public.companies set bytes = greatest(0, bytes - g + b) where companies.id = p_company; delete from private.back_rows where step = p_step;
  perform private.log('brought back', p_person, k||' records'); return case when own then p_from else id end; end $$;

-- ---------- the names the page calls (thin, as in migration 3) ----------
create function public.doc_save(p_company uuid, p_person uuid, p_path text, p_op text, p_data jsonb default null, p_rev bigint default null, p_at timestamptz default null, p_live boolean default null, p_step text default null, p_label text default null, p_form int default null, p_change text default null) returns jsonb language sql security invoker set search_path = '' as $$ select private.doc_save(p_company,p_person,p_path,p_op,p_data,p_rev,p_at,p_live,p_step,p_label,p_form,p_change); $$;
create function public.docs_delete(p_company uuid, p_person uuid, p_paths text[], p_step text, p_label text default '', p_at timestamptz default null, p_live boolean default null, p_form int default null) returns int language sql security invoker set search_path = '' as $$ select private.docs_delete(p_company,p_person,p_paths,p_step,p_label,p_at,p_live,p_form); $$;
create function public.bin_back(p_company uuid, p_person uuid, p_step text, p_form int default null) returns int language sql security invoker set search_path = '' as $$ select private.bin_back(p_company,p_person,p_step,p_form); $$;
create function public.project_set(p_company uuid, p_person uuid, p_project text, p_do text, p_form int default null) returns text language sql security invoker set search_path = '' as $$ select private.project_set(p_company,p_person,p_project,p_do,p_form); $$;
create function public.my_state(p_info jsonb default '{}') returns jsonb language sql security invoker set search_path = '' as $$ select private.my_state(p_info); $$;
create function public.invite_use(p_word text) returns text language sql security invoker set search_path = '' as $$ select private.invite_use(p_word); $$;
create function public.report_send(p_kind text, p_text text default '', p_info jsonb default '{}') returns text language sql security invoker set search_path = '' as $$ select private.report_send(p_kind,p_text,p_info); $$;
create function public.admin_state() returns jsonb language sql security invoker set search_path = '' as $$ select private.admin_state(); $$;
create function public.admin_account(p_target uuid, p_do text) returns void language sql security invoker set search_path = '' as $$ select private.admin_account(p_target,p_do); $$;
create function public.admin_word(p_on boolean default null, p_new boolean default false, p_places int default null) returns jsonb language sql security invoker set search_path = '' as $$ select private.admin_word(p_on,p_new,p_places); $$;
create function public.admin_config(p jsonb) returns void language sql security invoker set search_path = '' as $$ select private.admin_config(p); $$;
create function public.admin_password(p_target uuid) returns text language sql security invoker set search_path = '' as $$ select private.admin_password(p_target); $$;
create function public.admin_release(p jsonb) returns void language sql security invoker set search_path = '' as $$ select private.admin_release(p); $$;
create function public.admin_report_done(p_id bigint) returns void language sql security invoker set search_path = '' as $$ select private.admin_report_done(p_id); $$;
create function public.admin_copy_list() returns jsonb language sql security invoker set search_path = '' set statement_timeout = '60s' as $$ select private.admin_copy_list(); $$;
create function public.admin_copy_piece(p_company uuid, p_project text, p_after text default null, p_bytes int default 4000000) returns jsonb language sql security invoker set search_path = '' set statement_timeout = '60s' as $$ select private.admin_copy_piece(p_company,p_project,p_after,p_bytes); $$;
create function public.admin_copy_done(p_info jsonb) returns void language sql security invoker set search_path = '' set statement_timeout = '60s' as $$ select private.admin_copy_done(p_info); $$;
create function public.admin_copy_opened(p_at timestamptz) returns void language sql security invoker set search_path = '' as $$ select private.admin_copy_opened(p_at); $$;
create function public.admin_back_put(p_step text, p_n int, p_rows jsonb) returns void language sql security invoker set search_path = '' as $$ select private.admin_back_put(p_step,p_n,p_rows); $$;
create function public.admin_back_account(p jsonb) returns uuid language sql security invoker set search_path = '' as $$ select private.admin_back_account(p); $$;
create function public.admin_back_project(p_step text, p_company uuid, p_from text, p_name text, p_person uuid) returns text language sql security invoker set search_path = '' set statement_timeout = '60s' as $$ select private.admin_back_project(p_step,p_company,p_from,p_name,p_person); $$;

-- ---------- who may call what ----------
-- first everything is closed, then the list is opened. A function that is made later is open to nobody by itself (Supabase opens every new one in schema public): step 2B must open its own ones here in the same way
revoke all on all functions in schema private from public, anon, authenticated; revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated; revoke all on all sequences in schema private from public, anon, authenticated; revoke all on all sequences in schema public from public, anon, authenticated;
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke all on functions from anon, authenticated; alter default privileges in schema public revoke all on tables from anon, authenticated; alter default privileges in schema public revoke all on sequences from anon, authenticated;
grant execute on function public.app_now() to anon, authenticated;
grant execute on function private.is_active(), private.is_admin(), private.session_ok(), private.signed_in(), private.my_companies(), private.hidden_projects(), private.is_open() to authenticated;   -- the policies ask these
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace in ('public'::regnamespace,'private'::regnamespace) and p.proname in   -- the page's names, and the body behind each
    ('my_state','invite_use','doc_save','docs_delete','bin_back','project_set','report_send','admin_state','admin_account','admin_word','admin_config','admin_password','admin_release','admin_report_done',
     'admin_copy_list','admin_copy_piece','admin_copy_done','admin_copy_opened','admin_back_put','admin_back_account','admin_back_project') loop execute format('grant execute on function %s to authenticated', f.sig); end loop; end $$;
notify pgrst, 'reload schema';   -- the API learns the new names at once
