-- New functions in public were executable by anon and authenticated (Supabase's default
-- privileges, kept from the baseline) and by PUBLIC (Postgres's), and Supabase serves every
-- function at /rest/v1/rpc. 0320 removed the table and sequence defaults but not these.
-- Grant execute explicitly to api_app on any non-trigger function the API calls. Trigger
-- functions need no grant: privileges are checked when the trigger is created, not when it fires.
-- Existing functions keep their grants; this only changes functions created from now on.
alter default privileges in schema public revoke execute on functions from anon, authenticated;
-- PUBLIC's execute is a global default, which a per-schema revoke can't remove.
alter default privileges revoke execute on functions from public;
