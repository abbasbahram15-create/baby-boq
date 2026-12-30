-- takes away the account of person.sql (and the one that http.js signs up) with everything it made. It touches nothing as soon as anybody else is here.
do $$ begin
  if exists (select 1 from auth.users where email !~ '^probe-[0-9a-f]{16}@') then raise exception 'somebody else is here: nothing was removed'; end if;
  if exists (select 1 from storage.objects) then raise exception 'files are left in the folder: remove them through the API first'; end if;
  update public.app_config set maintenance=false, message='', phone='', page_newest=null, page_try=null where id=1;
  update private.word set word='', is_on=false, places=12 where id=1;
  delete from public.releases where true; delete from public.companies where true; delete from auth.users where email ~ '^probe-[0-9a-f]{16}@';
  delete from public.admin_log where true; delete from private.copies where true; delete from private.back_rows where true; delete from private.sent where true;
end $$;
select (select count(*) from auth.users) as accounts, (select count(*) from public.documents) as records;
