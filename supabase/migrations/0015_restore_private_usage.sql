-- 0010 revoked usage on schema private from authenticated to hide private.secrets. That also broke
-- every organizer function that runs with the caller's rights and calls private.* (create_tournament,
-- record_visit, save_results, ...): they failed with "permission denied for schema private".
-- Give the schema back (as 0003 had it) and keep the secrets table closed explicitly.

grant usage on schema private to authenticated;
revoke all on table private.secrets from public, anon, authenticated;
