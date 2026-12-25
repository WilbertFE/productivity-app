-- Run ONCE in the Supabase SQL editor (not a migration: it holds your secret).
-- It asks the app every minute to send the reminders that are due.
-- Replace both placeholders first, and never commit the filled-in version.
--   <CRON_SECRET>  the same value as CRON_SECRET in Vercel
--   <APP_URL>      your production address, for example https://my-app.vercel.app

create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('<CRON_SECRET>', 'reminder_cron_secret');

select cron.schedule(
  'task-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url := '<APP_URL>/api/cron/reminders',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'reminder_cron_secret'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

-- To stop it later: select cron.unschedule('task-reminders');
