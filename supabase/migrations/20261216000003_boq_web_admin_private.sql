-- Security advisor 0029 (signed-in users can execute SECURITY DEFINER functions in the API schema):
-- the admin functions' bodies move to schema private (not exposed by the API); the API keeps thin
-- SECURITY INVOKER entry points with the same names and arguments. The admin check is unchanged and
-- stays inside the privileged body, so only an approved, unblocked is_admin account can use them.

alter function public.admin_list_accounts() set schema private;
alter function public.admin_set_account(uuid, boolean, boolean) set schema private;
alter function public.admin_set_config(boolean, boolean, text, text) set schema private;
alter function private.admin_list_accounts() rename to admin_list_accounts_impl;
alter function private.admin_set_account(uuid, boolean, boolean) rename to admin_set_account_impl;
alter function private.admin_set_config(boolean, boolean, text, text) rename to admin_set_config_impl;
revoke all on function private.admin_list_accounts_impl() from public, anon;
revoke all on function private.admin_set_account_impl(uuid, boolean, boolean) from public, anon;
revoke all on function private.admin_set_config_impl(boolean, boolean, text, text) from public, anon;
grant execute on function private.admin_list_accounts_impl() to authenticated;
grant execute on function private.admin_set_account_impl(uuid, boolean, boolean) to authenticated;
grant execute on function private.admin_set_config_impl(boolean, boolean, text, text) to authenticated;

create function public.admin_list_accounts()
returns table (id uuid, email text, name text, approved boolean, blocked boolean, is_admin boolean,
               created_at timestamptz, last_sign_in_at timestamptz, projects bigint)
language sql stable security invoker set search_path = '' as $$ select * from private.admin_list_accounts_impl(); $$;
create function public.admin_set_account(target uuid, p_approved boolean default null, p_blocked boolean default null)
returns void language sql security invoker set search_path = '' as $$ select private.admin_set_account_impl(target, p_approved, p_blocked); $$;
create function public.admin_set_config(p_open_signup boolean default null, p_maintenance boolean default null,
                                        p_message text default null, p_min_version text default null)
returns void language sql security invoker set search_path = '' as $$ select private.admin_set_config_impl(p_open_signup, p_maintenance, p_message, p_min_version); $$;
revoke all on function public.admin_list_accounts() from public, anon;
revoke all on function public.admin_set_account(uuid, boolean, boolean) from public, anon;
revoke all on function public.admin_set_config(boolean, boolean, text, text) from public, anon;
grant execute on function public.admin_list_accounts() to authenticated;
grant execute on function public.admin_set_account(uuid, boolean, boolean) to authenticated;
grant execute on function public.admin_set_config(boolean, boolean, text, text) to authenticated;
