-- =====================================================================
--  MI GUARDERÍA · Notificaciones automáticas
--  Ejecuta este archivo DESPUÉS de schema.sql y de desplegar la función "push".
--  Antes de pulsar Run, cambia las DOS líneas marcadas con 👉.
-- =====================================================================
create extension if not exists pg_net;
create extension if not exists pg_cron;

insert into public.config_servidor (clave, valor) values
  ('push_url',    'https://TU-PROYECTO.supabase.co/functions/v1/push'), -- 👉 cambia TU-PROYECTO por el tuyo
  ('push_secret', 'CAMBIA-ESTO-POR-UNA-CLAVE-LARGA')                    -- 👉 la misma que pongas en PUSH_SECRET
on conflict (clave) do update set valor = excluded.valor;

-- Avisa a la función "push" cuando se publica algo nuevo.
-- Solo se envía el tipo y el id: la función lee los datos con permisos de servidor.
create or replace function public.avisar_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_url text; v_secreto text;
begin
  select valor into v_url from config_servidor where clave = 'push_url';
  select valor into v_secreto from config_servidor where clave = 'push_secret';
  if v_url is null or v_url like '%TU-PROYECTO%' then return new; end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('tipo', 'nuevo', 'tabla', TG_TABLE_NAME, 'id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secreto)
  );
  return new;
end $$;

drop trigger if exists push_avisos on public.avisos;
create trigger push_avisos after insert on public.avisos for each row execute function public.avisar_push();
drop trigger if exists push_mensajes on public.mensajes;
create trigger push_mensajes after insert on public.mensajes for each row execute function public.avisar_push();
drop trigger if exists push_salud on public.salud_avisos;
create trigger push_salud after insert on public.salud_avisos for each row execute function public.avisar_push();
drop trigger if exists push_autorizaciones on public.autorizaciones;
create trigger push_autorizaciones after insert on public.autorizaciones for each row
  when (new.origen = 'guarderia') execute function public.avisar_push();

-- Recordatorio del calendario el día antes a las 20:00 (hora de España).
-- Se lanza a las 18:00 y 19:00 UTC; la función solo envía cuando en Madrid son las 20:00
-- (así funciona igual en horario de invierno y de verano).
select cron.schedule(
  'guarderia-recordatorios',
  '0 18,19 * * *',
  $cron$
  select net.http_post(
    url := (select valor from public.config_servidor where clave = 'push_url'),
    body := '{"tipo":"recordatorios"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-push-secret', (select valor from public.config_servidor where clave = 'push_secret'))
  );
  $cron$
);
