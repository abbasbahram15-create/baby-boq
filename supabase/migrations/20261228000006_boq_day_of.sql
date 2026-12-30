-- The one function of ours without a fixed search path: harmless (it reads no table), but the dashboard warns about it.
alter function private.day_of(timestamptz) set search_path = '';
