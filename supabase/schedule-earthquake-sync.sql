-- Optional scheduled sync setup (run only after deploying the Edge Function and storing secrets).
-- In Supabase Dashboard -> Project Settings -> Vault, create:
--   earthquake_sync_secret = the same random value as Edge Function secret EARTHQUAKE_SYNC_SECRET
-- Replace YOUR_PROJECT_REF with your Supabase project ref if using this SQL directly.
-- Requires pg_cron and pg_net extensions (enable them in Database -> Extensions).
select cron.schedule(
  'smartkbu-earthquake-sync-every-5-minutes',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://rblamsobpketfkuenesr.supabase.co/functions/v1/earthquake-sync',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'x-earthquake-sync-secret',(select decrypted_secret from vault.decrypted_secrets where name='earthquake_sync_secret' limit 1)
    ),
    body := '{}'::jsonb
  );
  $$
);
