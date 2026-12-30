-- An empty database as Supabase gives it: roles and rights as in its own database image
-- (github supabase/postgres: 10000000000000_demote-postgres.sql, 20211115181400_update-auth-permissions.sql, and the default rights of a new project).
create role postgres login createrole createdb bypassrls replication; create role anon; create role authenticated; create role service_role bypassrls;
create role supabase_auth_admin login noinherit createrole; grant anon, authenticated, service_role to postgres;
create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;   -- the data API signs in as this one
alter role anon set statement_timeout = '3s'; alter role authenticated set statement_timeout = '8s'; alter role authenticator set statement_timeout = '8s';
alter database postgres owner to postgres; alter schema public owner to postgres; grant usage on schema public to anon, authenticated, service_role;
create schema auth authorization supabase_auth_admin; alter role supabase_auth_admin set search_path = 'auth'; grant create on database postgres to supabase_auth_admin;
grant usage on schema auth to postgres, anon, authenticated, service_role;
alter default privileges for role supabase_auth_admin in schema auth grant all on tables to postgres; alter default privileges for role supabase_auth_admin in schema auth grant all on routines to postgres;
create schema extensions; grant usage on schema extensions to postgres, anon, authenticated; create extension pgcrypto schema extensions;
-- a new project opens everything that is made later in schema public: a migration has to close it
alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;
create schema storage authorization postgres; grant usage on schema storage to anon, authenticated;
set role postgres;
create table storage.buckets(id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text, owner uuid, owner_id text, metadata jsonb, created_at timestamptz default now(), updated_at timestamptz default now(), unique(bucket_id,name));
alter table storage.objects enable row level security; grant select, insert, update, delete on storage.objects to authenticated, anon;
create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n,'/'))[1:array_length(string_to_array(n,'/'),1)-1] $$;
