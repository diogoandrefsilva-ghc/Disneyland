-- =====================================================================
-- O cron da vigia: de 5 em 5 minutos, de 8 a 14 de dezembro (o pg_cron
-- conta em UTC). Antes da viagem só há horários e obras para vigiar; de 10
-- a 13 entra tudo o resto. Depois da viagem: unschedule (senão volta em 2027).
-- Corre DEPOIS de publicar a Edge Function `disney-vigia`.
-- Usa a `service_role_key` do cofre (Vault), a mesma do goals-push-retry e
-- do garrafeira-push-retry.
-- Para desligar: SELECT cron.unschedule('disney-vigia');
-- =====================================================================
SELECT cron.schedule(
  'disney-vigia',
  '*/5 * 8-14 12 *',
  $$
  SELECT net.http_post(
    url     := 'https://gjweqwfbnkgnibhajldc.supabase.co/functions/v1/disney-vigia',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key')),
    body    := '{"acao":"vigiar"}'::jsonb,
    timeout_milliseconds := 30000);
  $$
);
