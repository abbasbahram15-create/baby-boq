-- one account for the check over the internet, with the rights of the owner; it is removed by clean.sql. EMAIL and PASSWORD are put in by hand (random, used once).
-- It stops when anybody is here already.
do $$ declare i uuid := gen_random_uuid(); begin
  if exists (select 1 from auth.users) then raise exception 'somebody is here already'; end if;
  insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',i,'authenticated','authenticated','EMAIL',extensions.crypt('PASSWORD',extensions.gen_salt('bf',10)),now(),'{"provider":"email","providers":["email"]}','{"name":"Probe","phone":"9647500000000"}',now(),now(),'','','','');
  insert into auth.identities (id,provider_id,user_id,identity_data,provider,last_sign_in_at,created_at,updated_at) values (gen_random_uuid(),i::text,i,jsonb_build_object('sub',i,'email','EMAIL','email_verified',true),'email',now(),now(),now());
  perform private.make_owner(i); end $$;
select count(*) as accounts from auth.users;
