-- Everything the rules do inside the sign-in service, tried once by the database's own user and undone as a whole: the last line is an error on purpose, so nothing of it stays.
-- The answer stands in the message after "UNDONE:".
do $$
declare i uuid := gen_random_uuid(); s uuid := gen_random_uuid(); r jsonb := '{}'; em text := 'probe-'||left(i::text,8)||'@example.com'; h text; n int; c uuid; j jsonb;
begin
  insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',i,'authenticated','authenticated',em,extensions.crypt('first-password',extensions.gen_salt('bf',10)),now(),'{"provider":"email","providers":["email"]}','{"name":"Probe","phone":"9647500000000"}',now(),now(),'','','','');
  insert into auth.identities (id,provider_id,user_id,identity_data,provider,last_sign_in_at,created_at,updated_at) values (gen_random_uuid(),i::text,i,jsonb_build_object('sub',i,'email',em,'email_verified',true),'email',now(),now(),now());
  select home into c from public.profiles where id=i; r := r || jsonb_build_object('company made', c is not null, 'waits', (select not approved from public.profiles where id=i), 'member', (select role from public.members where person=i and company=c), 'phone', (select phone from public.profiles where id=i));
  insert into auth.sessions (id,user_id,created_at,updated_at,aal) values (s,i,now(),now(),'aal1');
  insert into auth.refresh_tokens (id,instance_id,token,user_id,revoked,created_at,updated_at,session_id) values (-1,'00000000-0000-0000-0000-000000000000',left(md5(random()::text),12),i::text,false,now(),now(),s);
  insert into auth.mfa_factors (id,user_id,friendly_name,factor_type,status,created_at,updated_at,secret) values (gen_random_uuid(),i,'probe','totp','verified',now(),now(),'JBSWY3DPEHPK3PXP');
  r := r || jsonb_build_object('made the owner', private.make_owner(i));
  -- as the page asks: a sign-in without and with the code
  perform set_config('request.jwt.claims', jsonb_build_object('sub',i,'role','authenticated','aal','aal1','session_id',s)::text, true); set local role authenticated;
  j := public.my_state('{"device":"probe","kind":"windows","page":1}'); r := r || jsonb_build_object('person', j->>'person', 'owner', j->'owner', 'open without the code', j->'unlocked', 'has a code', j->'factor', 'may', j#>'{companies,0,may}', 'space', j#>'{companies,0,space}');
  j := public.doc_save(c,i,'p/V1','set','{"name":"Villa"}'); r := r || jsonb_build_object('saved', j ? 'rev'); select count(*) into n from public.documents; r := r || jsonb_build_object('reads', n);
  begin perform public.admin_state(); r := r || '{"owner page without the code":"OPEN"}'; exception when others then r := r || jsonb_build_object('owner page without the code', sqlstate||' '||sqlerrm); end;
  perform set_config('request.jwt.claims', jsonb_build_object('sub',i,'role','authenticated','aal','aal2','session_id',s)::text, true);
  j := public.admin_state(); r := r || jsonb_build_object('owner page with the code', jsonb_array_length(j->'accounts'), 'size of the database', (j->>'database_bytes')::bigint between 1 and 300000000); reset role;
  -- a new password: the sign-ins and what hangs on them must go
  select encrypted_password into h from auth.users where id=i; r := r || jsonb_build_object('rescue gives a password', char_length(private.rescue_owner(i)));
  r := r || jsonb_build_object('other password', (select encrypted_password<>h from auth.users where id=i), 'sign-ins left', (select count(*) from auth.sessions where user_id=i), 'passes left', (select count(*) from auth.refresh_tokens where user_id=i::text), 'codes left', (select count(*) from auth.mfa_factors where user_id=i), 'must choose', private.must_choose(i));
  -- gone with everything
  delete from public.companies where id=c; delete from auth.users where id=i;
  r := r || jsonb_build_object('left of him', (select count(*) from public.profiles where id=i)+(select count(*) from public.members where person=i)+(select count(*) from public.documents where company=c)+(select count(*) from public.projects where company=c)+(select count(*) from private.accounts where id=i)+(select count(*) from auth.identities where user_id=i));
  raise exception 'UNDONE: %', r;
end $$;
