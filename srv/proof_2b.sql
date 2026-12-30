-- PROOF ONLY, never for the real project: the plans and payments of step 2B laid on the rules of the test time while they hold data (srv/t4.js). Shows that 2B adds, and gives a new body to five small functions, nothing else
create table public.plans (code text primary key, rank int not null, running int not null, bytes bigint not null,
  usd_year numeric, iqd_year numeric, usd_month numeric);   -- numbers can be changed without a new page
insert into public.plans values ('free',0,1,50*1024^2,0,0,0), ('solo',1,3,500*1024^2,99,155000,10), ('pro',2,10,2048*1024^2::bigint,190,295000,19);

alter table public.companies add column solo boolean not null default true, add column plan text not null default 'free' references public.plans, add column extra int not null default 0 check (extra between 0 and 200),
  add column trial_from timestamptz, add column trial_until timestamptz, add column paid_until timestamptz;
alter table public.profiles add column leaving_at timestamptz;
alter table public.plans enable row level security; revoke all on public.plans from public, anon, authenticated; grant select on public.plans to authenticated; create policy plans_read on public.plans for select to authenticated using (true);
create or replace function private.is_active() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.approved and not p.blocked and p.leaving_at is null) and private.session_ok() and not private.must_choose(auth.uid()); $$;
create or replace function private.plan_at(c public.companies, at timestamptz) returns private.plan_state language sql stable security definer set search_path = '' as $$
  select case
    when at < c.trial_until then (select row('trial', p.running, p.bytes, c.trial_until)::private.plan_state from public.plans p where p.code = 'pro')
    when c.plan = 'free' then (select row('free', p.running, p.bytes, null)::private.plan_state from public.plans p where p.code = 'free')
    else (select row(case when at < c.paid_until then 'paid' when at < c.paid_until + interval '30 days' then 'grace' else 'over' end, p.running + c.extra, p.bytes, c.paid_until)::private.plan_state from public.plans p where p.code = c.plan) end; $$;
create function private.resting(p_company uuid, p_limit int) returns setof text language sql stable security definer set search_path = '' as $$
  select id from (select p.id, row_number() over (order by p.chosen_at desc nulls last, d.updated_at desc nulls last, p.id) as n
    from public.projects p left join public.documents d on d.company = p.company and d.path = 'p/'||p.id where p.company = p_company and p.state = 'running') x where n > p_limit; $$;

create or replace function private.plan_more(c public.companies) returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('plan',c.plan,'rest',(select coalesce(jsonb_agg(r),'[]') from private.resting(c.id,(private.plan_at(c,now())).running) r)); $$;
create or replace function private.plan_rule(c public.companies, p_project text, p_path text, p_day timestamptz, p_live boolean) returns void language plpgsql security definer set search_path = '' as $$ declare st private.plan_state := private.plan_at(c, p_day); begin
  if p_project is null then if st.state = 'over' and split_part(p_path,'/',3) not in ('','fb','err','names') then raise sqlstate 'PT402' using message = 'unpaid'; end if; return; end if;
  if st.state = 'over' then raise sqlstate 'PT402' using message = 'unpaid'; end if;
  if (select count(*) from public.projects where company = c.id and state = 'running') > st.running and exists (select 1 from private.resting(c.id, st.running) r where r = p_project) then raise sqlstate 'PT423' using message = 'project_rests'; end if;
  if p_live and st.state='free' and not exists (select 1 from public.projects where company=c.id and state='running' and chosen_at is not null) then update public.projects set chosen_at=now() where company=c.id and id=p_project; end if; end $$;
create or replace function private.plan_place(c public.companies, p_project text, p_do text) returns boolean language plpgsql stable security definer set search_path = '' as $$ declare st private.plan_state := private.plan_at(c, now()); wait boolean; begin
  wait := st.state <> 'trial' and (select count(*) from public.projects where company = c.id and id <> p_project and chosen_at > now() - interval '7 days') >= st.running;
  if wait and p_do in ('reopen','choose') then raise sqlstate 'PT423' using message = 'wait_7_days'; end if;
  return st.state <> 'over' and not wait and (select count(*) from public.projects x where x.company = c.id and x.state = 'running') < st.running; end $$;
-- ---------- payments ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(), no text not null unique, company uuid not null references public.companies on delete cascade, by uuid,
  plan text not null references public.plans, months int not null check (months in (3,12)), extra int not null default 0, currency text not null check (currency in ('IQD','USD')), price numeric not null,
  way text not null check (way in ('fib','qi','zaincash','fastpay','bank','cash')), slip text, note text not null default '',
  state text not null default 'open' check (state in ('open','sent','arrived','not_found','ask','cancelled')), answer text not null default '',
  created_at timestamptz not null default now(), sent_at timestamptz, decided_at timestamptz, decided_by uuid
);
create index payments_company on public.payments (company); create index payments_waiting on public.payments (sent_at) where state = 'sent';
-- the book: only lines are added. No reference to the company: the line outlives the account, with the names as they stood on the receipt
create table public.book (
  id bigint generated always as identity primary key, at timestamptz not null default now(), by uuid not null, company uuid not null, customer text not null,
  kind text not null check (kind in ('money','gift','correction','plan')), payment uuid, receipt text unique, corrects bigint unique references public.book,
  plan text, extra int, days int, amount numeric, currency text, way text, reason text not null default '', from_at timestamptz, until_at timestamptz,
  check (kind <> 'money' or (receipt is not null and amount > 0)), check (kind = 'money' or char_length(reason) >= 3)
);
create index book_company on public.book (company, id);
create function private.never() returns trigger language plpgsql as $$ begin raise exception 'the payment book is never changed: add a correction'; end $$;
create trigger book_fixed before update or delete on public.book for each row execute function private.never();
create trigger book_fixed_all before truncate on public.book for each statement execute function private.never();
create table private.receipts (year int primary key, last int not null);   -- a counter, not a sequence: no number is ever missing

-- plan, extra and dates of a company, worked out from the lines that were not corrected
create function private.book_apply(p_company uuid) returns void language plpgsql security definer set search_path = '' as $$
declare b record; pl text := 'free'; ex int := 0; un timestamptz; tr timestamptz; frm timestamptz; p0 numeric; p1 numeric;
begin
  select trial_from + interval '30 days' into tr from public.companies where id = p_company;
  for b in select * from public.book x where x.company = p_company and x.kind <> 'correction' and not exists (select 1 from public.book y where y.corrects = x.id) order by x.id loop
    if b.kind = 'gift' then if pl = 'free' then tr := greatest(tr, b.at) + make_interval(days => b.days); else un := greatest(un, b.at) + make_interval(days => b.days); end if;
    elsif b.kind = 'plan' then pl := b.plan; un := null; ex := 0;
    else
      if pl = b.plan and un is not null and b.at <= un + interval '30 days' then frm := un;                     -- renewed early or in the days of grace: it goes on where the old one ends
      elsif pl <> 'free' and un > b.at then select usd_year into p0 from public.plans where code = pl; select usd_year into p1 from public.plans where code = b.plan;
        frm := b.at + (un - b.at) * (p0 / p1);                                                                -- another plan: what is left of the old one counts by its price
      else frm := greatest(b.at, tr); end if;                                                                 -- nobody loses days of the trial
      pl := b.plan; ex := b.extra; un := frm + make_interval(days => b.days);
    end if;
  end loop;
  update public.companies set plan = pl, extra = ex, paid_until = un, trial_until = tr where id = p_company;
end $$;
-- the 30 days begin when somebody comes in, by the word or by the owner's button: a trigger, so invite_use and admin_account stay as they are
create function private.on_approved() returns trigger language plpgsql security definer set search_path = '' as $$ begin update public.companies set trial_from = now() where id = new.home and trial_from is null; perform private.book_apply(new.home); return new; end $$;
create trigger profiles_approved after update of approved on public.profiles for each row when (new.approved and not old.approved) execute function private.on_approved();
-- the people of the test time: 30 days from today
update public.companies c set trial_from = now(), trial_until = now() + interval '30 days' from public.profiles p where p.home = c.id and p.approved;
create function private.payment_new(p_company uuid, p_person uuid, p_plan text, p_months int, p_extra int, p_currency text, p_way text) returns public.payments language plpgsql security definer set search_path = '' as $$
declare c public.companies := private.gate(p_company, p_person); pl public.plans; pr numeric; x public.payments; a text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; n text;
begin
  if not exists (select 1 from public.members where company = p_company and person = p_person and role = 'owner') then raise exception 'only the owner' using errcode='42501'; end if;
  select * into pl from public.plans where code = p_plan and rank > 0; if not found then raise exception 'invalid plan' using errcode='22023'; end if;
  update public.payments set state = 'cancelled' where company = p_company and state = 'open';                     -- one open request at a time
  pr := case when p_months = 12 then case when p_currency='IQD' then pl.iqd_year else pl.usd_year end else 3 * pl.usd_month * case when p_currency='IQD' then pl.iqd_year/pl.usd_year else 1 end end
      + coalesce(p_extra,0) * 2 * p_months * case when p_currency='IQD' then pl.iqd_year/pl.usd_year else 1 end;
  if p_currency = 'IQD' then pr := ceil(pr/1000)*1000; end if;
  loop select 'B-'||string_agg(substr(a, 1+floor(random()*31)::int, 1), '') into n from generate_series(1,5); exit when not exists (select 1 from public.payments where no = n); end loop;
  insert into public.payments (no,company,by,plan,months,extra,currency,price,way) values (n,p_company,p_person,p_plan,p_months,coalesce(p_extra,0),p_currency,pr,p_way) returning * into x; return x;
end $$;
create function private.payment_send(p_id uuid, p_slip text, p_note text) returns void language plpgsql security definer set search_path = '' as $$ begin
  update public.payments set state='sent', sent_at=now(), slip=coalesce(p_slip,slip), note=left(coalesce(p_note,''),500) where id=p_id and state in ('open','ask','not_found') and company in (select private.my_companies());
  if not found then raise exception 'invalid: not open' using errcode='22023'; end if; end $$;
-- the owner's buttons
create function private.admin_arrived(p_id uuid, p_amount numeric, p_currency text) returns text language plpgsql security definer set search_path = '' as $$
declare x public.payments; y int := extract(year from now() at time zone 'Asia/Baghdad'); n int; bid bigint; r text;
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode='42501'; end if;
  select * into x from public.payments where id = p_id for update; if not found or x.state = 'arrived' then raise exception 'invalid: already booked' using errcode='22023'; end if;
  insert into private.receipts values (y,1) on conflict (year) do update set last = private.receipts.last+1 returning last into n; r := y||'-'||lpad(n::text,4,'0');
  insert into public.book (by,company,customer,kind,payment,receipt,plan,extra,days,amount,currency,way) values (auth.uid(),x.company,(select name from public.companies where id=x.company),'money',x.id,r,x.plan,x.extra,case x.months when 12 then 365 else 91 end,coalesce(p_amount,x.price),coalesce(p_currency,x.currency),x.way) returning id into bid;
  update public.payments set state='arrived', decided_at=now(), decided_by=auth.uid() where id=p_id; perform private.book_apply(x.company); return r;
end $$;
create function private.admin_answer(p_id uuid, p_state text, p_answer text) returns void language plpgsql security definer set search_path = '' as $$ begin
  if not private.is_admin() then raise exception 'not allowed' using errcode='42501'; end if; if p_state not in ('not_found','ask') then raise exception 'invalid' using errcode='22023'; end if;
  update public.payments set state=p_state, answer=left(p_answer,500), decided_at=now(), decided_by=auth.uid() where id=p_id and state='sent'; end $$;
create function private.admin_gift(p_company uuid, p_days int, p_reason text) returns void language plpgsql security definer set search_path = '' as $$ begin
  if not private.is_admin() then raise exception 'not allowed' using errcode='42501'; end if; if p_days not between 1 and 400 then raise exception 'invalid' using errcode='22023'; end if;
  insert into public.book (by,company,customer,kind,days,reason) values (auth.uid(),p_company,(select name from public.companies where id=p_company),'gift',p_days,p_reason); perform private.book_apply(p_company); end $$;
create function private.admin_correct(p_line bigint, p_reason text) returns void language plpgsql security definer set search_path = '' as $$ declare b public.book; begin
  if not private.is_admin() then raise exception 'not allowed' using errcode='42501'; end if; select * into b from public.book where id=p_line and kind<>'correction'; if not found then raise exception 'invalid' using errcode='22023'; end if;
  insert into public.book (by,company,customer,kind,corrects,amount,currency,reason) values (auth.uid(),b.company,b.customer,'correction',b.id,-b.amount,b.currency,p_reason);
  update public.payments set state='sent' where id=b.payment; perform private.book_apply(b.company); end $$;
create function private.go_free(p_company uuid, p_person uuid) returns void language plpgsql security definer set search_path = '' as $$ declare c public.companies := private.gate(p_company,p_person); begin
  if (private.plan_at(c,now())).state <> 'over' then raise exception 'invalid' using errcode='22023'; end if;
  insert into public.book (by,company,customer,kind,plan,reason) values (p_person,p_company,c.name,'plan','free','chosen by the customer'); perform private.book_apply(p_company); end $$;
