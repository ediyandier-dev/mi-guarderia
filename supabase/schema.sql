-- =====================================================================
--  MI GUARDERÍA · Esquema de base de datos para Supabase
--  Pega este archivo entero en Supabase → SQL Editor → Run.
--  Se puede ejecutar más de una vez sin romper nada.
--
--  Privacidad (son menores):
--   · Row Level Security en TODAS las tablas.
--   · Una familia solo ve a sus hijos, los avisos de su clase y las
--     fotos en las que sale su hijo.
--   · Las familias no pueden escribir nada salvo: marcar avisos como
--     leídos, firmar autorizaciones y guardar su móvil para las
--     notificaciones (siempre con funciones controladas).
--   · Las fotos y documentos están en almacenamiento PRIVADO.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
--  TABLAS
-- ---------------------------------------------------------------------
create table if not exists public.usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nombre text not null default '',
  rol text not null default 'familia' check (rol in ('direccion','profesora','familia')),
  telefono text not null default '',
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table if not exists public.clases (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text not null default '',
  profesora_id uuid references public.usuarios(id) on delete set null,
  creado_en timestamptz not null default now()
);

create table if not exists public.ninos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  apellidos text not null default '',
  fecha_nacimiento date,
  clase_id uuid references public.clases(id) on delete set null,
  alergias text not null default '',
  notas text not null default '',
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

-- Vincula cada cuenta de familia con su(s) hijo(s)
create table if not exists public.familias (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  nino_id uuid not null references public.ninos(id) on delete cascade,
  parentesco text not null default '',
  creado_en timestamptz not null default now(),
  unique (usuario_id, nino_id)
);

create table if not exists public.avisos (
  id uuid primary key default gen_random_uuid(),
  clase_id uuid references public.clases(id) on delete cascade, -- null = toda la guardería
  titulo text not null check (length(titulo) between 1 and 200),
  cuerpo text not null check (length(cuerpo) <= 8000),
  urgente boolean not null default false,
  adjunto_path text,
  autor_id uuid references public.usuarios(id) on delete set null,
  publicado_en timestamptz not null default now(),
  creado_en timestamptz not null default now()
);

create table if not exists public.lecturas_avisos (
  id uuid primary key default gen_random_uuid(),
  aviso_id uuid not null references public.avisos(id) on delete cascade,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  leido_en timestamptz not null default now(),
  unique (aviso_id, usuario_id)
);

create table if not exists public.eventos_calendario (
  id uuid primary key default gen_random_uuid(),
  clase_id uuid references public.clases(id) on delete cascade,
  fecha date not null,
  fecha_fin date,
  tipo text not null check (tipo in ('cierre','festivo','horario_especial','servicios_minimos','evento')),
  titulo text not null,
  descripcion text not null default '',
  hora_inicio time,
  hora_fin time,
  recordatorio boolean not null default true,
  creado_en timestamptz not null default now(),
  check (fecha_fin is null or fecha_fin >= fecha)
);

create table if not exists public.actividades (
  id uuid primary key default gen_random_uuid(),
  clase_id uuid not null references public.clases(id) on delete cascade,
  fecha date not null default current_date,
  titulo text not null,
  descripcion text not null default '',
  autor_id uuid references public.usuarios(id) on delete set null,
  creado_en timestamptz not null default now()
);

create table if not exists public.actividad_fotos (
  id uuid primary key default gen_random_uuid(),
  actividad_id uuid not null references public.actividades(id) on delete cascade,
  path text not null unique,
  creado_en timestamptz not null default now()
);

-- Qué niños salen en cada foto (decide quién puede verla)
create table if not exists public.foto_ninos (
  id uuid primary key default gen_random_uuid(),
  foto_id uuid not null references public.actividad_fotos(id) on delete cascade,
  nino_id uuid not null references public.ninos(id) on delete cascade,
  unique (foto_id, nino_id)
);

create table if not exists public.diario (
  id uuid primary key default gen_random_uuid(),
  nino_id uuid not null references public.ninos(id) on delete cascade,
  fecha date not null default current_date,
  siestas jsonb not null default '[]',
  panales jsonb not null default '[]',
  animo text check (animo in ('feliz','tranquilo','cansado','inquieto','triste')),
  observaciones text not null default '',
  autor_id uuid references public.usuarios(id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (nino_id, fecha)
);

-- Merienda traída de casa (no hay comedor ni menú)
create table if not exists public.meriendas (
  id uuid primary key default gen_random_uuid(),
  nino_id uuid not null references public.ninos(id) on delete cascade,
  fecha date not null default current_date,
  que_trajo text not null default '',
  cuanto text check (cuanto in ('toda','mitad','poco','nada')),
  observaciones text not null default '',
  autor_id uuid references public.usuarios(id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (nino_id, fecha)
);

-- Mensajes de la profesora a la familia (las familias no pueden responder)
create table if not exists public.mensajes (
  id uuid primary key default gen_random_uuid(),
  nino_id uuid not null references public.ninos(id) on delete cascade,
  autor_id uuid references public.usuarios(id) on delete set null,
  cuerpo text not null check (length(cuerpo) between 1 and 4000),
  creado_en timestamptz not null default now()
);

create table if not exists public.autorizaciones (
  id uuid primary key default gen_random_uuid(),
  nino_id uuid not null references public.ninos(id) on delete cascade,
  tipo text not null check (tipo in ('recogida','excursion','imagen','medicacion')),
  titulo text not null,
  descripcion text not null default '',
  datos jsonb not null default '{}',
  estado text not null default 'pendiente' check (estado in ('pendiente','aceptada','rechazada')),
  origen text not null default 'guarderia' check (origen in ('guarderia','familia')),
  autor_id uuid references public.usuarios(id) on delete set null,
  firma text,                 -- imagen PNG de la firma (data URL)
  firmante_nombre text,
  respondida_por uuid references public.usuarios(id) on delete set null,
  respondida_en timestamptz,
  creado_en timestamptz not null default now()
);

create table if not exists public.pagos (
  id uuid primary key default gen_random_uuid(),
  nino_id uuid not null references public.ninos(id) on delete cascade,
  concepto text not null,
  mes date not null,
  importe numeric(10,2) not null check (importe >= 0),
  estado text not null default 'pendiente' check (estado in ('pendiente','pagado')),
  fecha_pago date,
  recibo_path text,
  notas text not null default '',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  clase_id uuid references public.clases(id) on delete cascade, -- null y nino null = todas las familias
  nino_id uuid references public.ninos(id) on delete cascade,
  titulo text not null,
  descripcion text not null default '',
  path text not null,
  nombre_archivo text not null default '',
  creado_en timestamptz not null default now()
);

create table if not exists public.salud_avisos (
  id uuid primary key default gen_random_uuid(),
  nino_id uuid not null references public.ninos(id) on delete cascade,
  fecha date not null default current_date,
  hora time,
  tipo text not null check (tipo in ('fiebre','medicacion_dada','golpe','otro')),
  temperatura numeric(3,1) check (temperatura is null or temperatura between 30 and 45),
  descripcion text not null default '',
  accion text not null default '',
  autor_id uuid references public.usuarios(id) on delete set null,
  creado_en timestamptz not null default now()
);

create table if not exists public.vacunas (
  id uuid primary key default gen_random_uuid(),
  nino_id uuid not null references public.ninos(id) on delete cascade,
  vacuna text not null,
  fecha date,
  proxima date,
  notas text not null default '',
  creado_en timestamptz not null default now()
);

create table if not exists public.suscripciones_push (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  dispositivo text not null default '',
  creado_en timestamptz not null default now()
);

-- Evita mandar dos veces el mismo recordatorio
create table if not exists public.recordatorios_enviados (
  evento_id uuid not null references public.eventos_calendario(id) on delete cascade,
  fecha date not null,
  enviado_en timestamptz not null default now(),
  primary key (evento_id, fecha)
);

-- Ajustes privados del servidor (URL de la función de avisos y clave). Nadie los lee desde la app.
create table if not exists public.config_servidor (
  clave text primary key,
  valor text not null
);

create index if not exists idx_ninos_clase on public.ninos(clase_id);
create index if not exists idx_familias_usuario on public.familias(usuario_id);
create index if not exists idx_familias_nino on public.familias(nino_id);
create index if not exists idx_avisos_pub on public.avisos(publicado_en desc);
create index if not exists idx_eventos_fecha on public.eventos_calendario(fecha);
create index if not exists idx_act_clase_fecha on public.actividades(clase_id, fecha);
create index if not exists idx_fotos_act on public.actividad_fotos(actividad_id);
create index if not exists idx_foto_ninos_nino on public.foto_ninos(nino_id);
create index if not exists idx_mensajes_nino on public.mensajes(nino_id, creado_en desc);
create index if not exists idx_aut_nino on public.autorizaciones(nino_id);
create index if not exists idx_pagos_nino on public.pagos(nino_id);
create index if not exists idx_salud_nino on public.salud_avisos(nino_id, fecha);
create index if not exists idx_push_usuario on public.suscripciones_push(usuario_id);

-- ---------------------------------------------------------------------
--  FUNCIONES DE AYUDA PARA LOS PERMISOS
-- ---------------------------------------------------------------------
create or replace function public.es_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from usuarios where id = auth.uid() and activo and rol in ('direccion','profesora'));
$$;

create or replace function public.es_direccion() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from usuarios where id = auth.uid() and activo and rol = 'direccion');
$$;

-- Niños de la familia que ha iniciado sesión
create or replace function public.mis_ninos() returns setof uuid
language sql stable security definer set search_path = public as $$
  select f.nino_id from familias f
  join usuarios u on u.id = f.usuario_id
  join ninos n on n.id = f.nino_id
  where f.usuario_id = auth.uid() and u.activo and n.activo;
$$;

-- Clases de los hijos de la familia
create or replace function public.mis_clases() returns setof uuid
language sql stable security definer set search_path = public as $$
  select distinct n.clase_id from ninos n where n.id in (select public.mis_ninos()) and n.clase_id is not null;
$$;

-- ¿Es una familia activa con algún niño, o del equipo? (para ver lo que es de toda la guardería)
create or replace function public.es_miembro() returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_staff() or exists (select 1 from public.mis_ninos());
$$;

-- ¿Puede este usuario abrir este archivo privado?
create or replace function public.puede_ver_archivo(p_bucket text, p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_staff() or case
    when p_bucket = 'fotos' then exists (
      select 1 from actividad_fotos f join foto_ninos fn on fn.foto_id = f.id
      where f.path = p_path and fn.nino_id in (select public.mis_ninos()))
    when p_bucket = 'documentos' then
      exists (select 1 from documentos d where d.path = p_path and (
        (d.clase_id is null and d.nino_id is null and public.es_miembro()) or d.clase_id in (select public.mis_clases()) or d.nino_id in (select public.mis_ninos())))
      or exists (select 1 from pagos p where p.recibo_path = p_path and p.nino_id in (select public.mis_ninos()))
      or exists (select 1 from avisos a where a.adjunto_path = p_path and a.publicado_en <= now()
                 and ((a.clase_id is null and public.es_miembro()) or a.clase_id in (select public.mis_clases())))
    else false end;
$$;

-- ---------------------------------------------------------------------
--  TRIGGERS
-- ---------------------------------------------------------------------
-- Al crear una cuenta en Auth se crea su ficha (sin permisos hasta que dirección la vincule)
create or replace function public.crear_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.usuarios (id, email, nombre)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nombre', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users for each row execute function public.crear_usuario();

-- El autor siempre es quien está conectado (no se puede falsear)
create or replace function public.poner_autor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then new.autor_id := auth.uid(); end if;
  return new;
end $$;

-- Marca la fecha de modificación
create or replace function public.poner_actualizado() returns trigger
language plpgsql as $$
begin new.actualizado_en := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['avisos','actividades','diario','meriendas','mensajes','salud_avisos'] loop
    execute format('drop trigger if exists autor_%1$s on public.%1$s', t);
    execute format('create trigger autor_%1$s before insert or update on public.%1$s for each row execute function public.poner_autor()', t);
  end loop;
  foreach t in array array['diario','meriendas','pagos'] loop
    execute format('drop trigger if exists actualizado_%1$s on public.%1$s', t);
    execute format('create trigger actualizado_%1$s before update on public.%1$s for each row execute function public.poner_actualizado()', t);
  end loop;
end $$;

-- Autorizaciones creadas por la guardería: autor = quien la crea
create or replace function public.autor_autorizacion() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.origen = 'guarderia' then
    new.autor_id := auth.uid();
    new.estado := 'pendiente'; new.firma := null; new.firmante_nombre := null; new.respondida_por := null; new.respondida_en := null;
  end if;
  return new;
end $$;
drop trigger if exists autor_autorizaciones on public.autorizaciones;
create trigger autor_autorizaciones before insert on public.autorizaciones for each row execute function public.autor_autorizacion();

-- No se puede etiquetar a un niño en una foto sin autorización de imagen firmada
create or replace function public.comprobar_permiso_foto() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from autorizaciones where nino_id = new.nino_id and tipo = 'imagen' and estado = 'aceptada') then
    raise exception 'Este niño no tiene autorización de uso de fotos.' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists permiso_foto on public.foto_ninos;
create trigger permiso_foto before insert or update on public.foto_ninos for each row execute function public.comprobar_permiso_foto();

-- ---------------------------------------------------------------------
--  FUNCIONES QUE PUEDEN USAR LAS FAMILIAS
-- ---------------------------------------------------------------------
create or replace function public.marcar_leido(p_aviso uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sesión caducada'; end if;
  if not (public.es_staff() or exists (
      select 1 from avisos a where a.id = p_aviso and a.publicado_en <= now()
      and ((a.clase_id is null and public.es_miembro()) or a.clase_id in (select public.mis_clases())))) then
    raise exception 'Aviso no disponible';
  end if;
  insert into lecturas_avisos (aviso_id, usuario_id) values (p_aviso, auth.uid())
  on conflict (aviso_id, usuario_id) do nothing;
  return true;
end $$;

create or replace function public.firmar_autorizacion(p_id uuid, p_aceptar boolean, p_firma text, p_nombre text) returns boolean
language plpgsql security definer set search_path = public as $$
declare a autorizaciones;
begin
  select * into a from autorizaciones where id = p_id for update;
  if not found or a.nino_id not in (select public.mis_ninos()) then raise exception 'Autorización no disponible'; end if;
  if a.estado <> 'pendiente' then raise exception 'Esta autorización ya está respondida'; end if;
  if coalesce(length(trim(p_nombre)), 0) < 3 then raise exception 'Escribe tu nombre completo'; end if;
  if p_firma is null or p_firma not like 'data:image/png;base64,%' or length(p_firma) > 300000 then raise exception 'Firma no válida'; end if;
  update autorizaciones set estado = case when p_aceptar then 'aceptada' else 'rechazada' end,
    firma = p_firma, firmante_nombre = left(trim(p_nombre), 100), respondida_por = auth.uid(), respondida_en = now()
  where id = p_id;
  return true;
end $$;

-- La familia autoriza una recogida o una medicación (queda firmada)
create or replace function public.solicitar_autorizacion(p_nino uuid, p_tipo text, p_titulo text, p_datos jsonb, p_firma text, p_nombre text) returns uuid
language plpgsql security definer set search_path = public as $$
declare nuevo uuid;
begin
  if p_nino not in (select public.mis_ninos()) then raise exception 'No puedes hacer esto para este niño'; end if;
  if p_tipo not in ('recogida','medicacion') then raise exception 'Tipo no permitido'; end if;
  if coalesce(length(trim(p_nombre)), 0) < 3 then raise exception 'Escribe tu nombre completo'; end if;
  if p_firma is null or p_firma not like 'data:image/png;base64,%' or length(p_firma) > 300000 then raise exception 'Firma no válida'; end if;
  if length(p_datos::text) > 4000 then raise exception 'Datos demasiado largos'; end if;
  insert into autorizaciones (nino_id, tipo, titulo, datos, estado, origen, autor_id, firma, firmante_nombre, respondida_por, respondida_en)
  values (p_nino, p_tipo, left(p_titulo, 200), coalesce(p_datos, '{}'), 'aceptada', 'familia', auth.uid(), p_firma, left(trim(p_nombre), 100), auth.uid(), now())
  returning id into nuevo;
  return nuevo;
end $$;

-- Guarda el móvil para las notificaciones (si el móvil era de otra cuenta, pasa a esta)
create or replace function public.guardar_suscripcion(p_endpoint text, p_p256dh text, p_auth text, p_dispositivo text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sesión caducada'; end if;
  if p_endpoint not like 'https://%' then raise exception 'Suscripción no válida'; end if;
  insert into suscripciones_push (usuario_id, endpoint, p256dh, auth, dispositivo)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(coalesce(p_dispositivo, ''), 150))
  on conflict (endpoint) do update set usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth, dispositivo = excluded.dispositivo;
  return true;
end $$;

revoke execute on function public.marcar_leido(uuid), public.firmar_autorizacion(uuid, boolean, text, text),
  public.solicitar_autorizacion(uuid, text, text, jsonb, text, text), public.guardar_suscripcion(text, text, text, text) from public, anon;
grant execute on function public.marcar_leido(uuid), public.firmar_autorizacion(uuid, boolean, text, text),
  public.solicitar_autorizacion(uuid, text, text, jsonb, text, text), public.guardar_suscripcion(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------
--  ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['usuarios','clases','ninos','familias','avisos','lecturas_avisos','eventos_calendario','actividades',
    'actividad_fotos','foto_ninos','diario','meriendas','mensajes','autorizaciones','pagos','documentos','salud_avisos','vacunas',
    'suscripciones_push','recordatorios_enviados','config_servidor'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    -- borra políticas anteriores para poder volver a ejecutar el archivo
    perform 1;
  end loop;
end $$;

do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- usuarios: cada uno se ve a sí mismo; las familias ven al equipo (nombres de profesoras)
create policy usuarios_ver on public.usuarios for select to authenticated
  using (id = auth.uid() or public.es_staff() or (rol <> 'familia' and public.es_miembro()));
create policy usuarios_editar on public.usuarios for update to authenticated
  using (public.es_direccion()) with check (public.es_direccion());

-- clases y niños
create policy clases_ver on public.clases for select to authenticated using (public.es_staff() or id in (select public.mis_clases()));
create policy clases_escribir on public.clases for all to authenticated using (public.es_direccion()) with check (public.es_direccion());
create policy ninos_ver on public.ninos for select to authenticated using (public.es_staff() or id in (select public.mis_ninos()));
create policy ninos_escribir on public.ninos for all to authenticated using (public.es_direccion()) with check (public.es_direccion());
create policy familias_ver on public.familias for select to authenticated using (public.es_staff() or usuario_id = auth.uid());
create policy familias_escribir on public.familias for all to authenticated using (public.es_direccion()) with check (public.es_direccion());

-- avisos
create policy avisos_ver on public.avisos for select to authenticated using (
  public.es_staff() or (publicado_en <= now() and ((clase_id is null and public.es_miembro()) or clase_id in (select public.mis_clases()))));
create policy avisos_escribir on public.avisos for all to authenticated using (public.es_staff()) with check (public.es_staff());
create policy lecturas_ver on public.lecturas_avisos for select to authenticated using (public.es_staff() or usuario_id = auth.uid());

-- calendario
create policy eventos_ver on public.eventos_calendario for select to authenticated using (
  public.es_staff() or (clase_id is null and public.es_miembro()) or clase_id in (select public.mis_clases()));
create policy eventos_escribir on public.eventos_calendario for all to authenticated using (public.es_staff()) with check (public.es_staff());

-- actividades y fotos
create policy actividades_ver on public.actividades for select to authenticated using (public.es_staff() or clase_id in (select public.mis_clases()));
create policy actividades_escribir on public.actividades for all to authenticated using (public.es_staff()) with check (public.es_staff());
create policy fotos_ver on public.actividad_fotos for select to authenticated using (
  public.es_staff() or exists (select 1 from public.foto_ninos fn where fn.foto_id = actividad_fotos.id and fn.nino_id in (select public.mis_ninos())));
create policy fotos_escribir on public.actividad_fotos for all to authenticated using (public.es_staff()) with check (public.es_staff());
-- la familia solo ve la etiqueta de SU hijo (no sabe qué otros niños salen)
create policy foto_ninos_ver on public.foto_ninos for select to authenticated using (public.es_staff() or nino_id in (select public.mis_ninos()));
create policy foto_ninos_escribir on public.foto_ninos for all to authenticated using (public.es_staff()) with check (public.es_staff());

-- datos de cada niño: diario, meriendas, mensajes, salud, vacunas
do $$
declare t text;
begin
  foreach t in array array['diario','meriendas','mensajes','salud_avisos','vacunas'] loop
    execute format('create policy %1$s_ver on public.%1$s for select to authenticated using (public.es_staff() or nino_id in (select public.mis_ninos()))', t);
    execute format('create policy %1$s_escribir on public.%1$s for all to authenticated using (public.es_staff()) with check (public.es_staff())', t);
  end loop;
end $$;

-- autorizaciones: el equipo crea o borra; nadie puede retocar una firma
create policy aut_ver on public.autorizaciones for select to authenticated using (public.es_staff() or nino_id in (select public.mis_ninos()));
create policy aut_crear on public.autorizaciones for insert to authenticated with check (public.es_staff() and origen = 'guarderia');
create policy aut_borrar on public.autorizaciones for delete to authenticated using (public.es_staff() and estado = 'pendiente');

-- pagos: solo consulta para familias; solo dirección los gestiona
create policy pagos_ver on public.pagos for select to authenticated using (public.es_staff() or nino_id in (select public.mis_ninos()));
create policy pagos_escribir on public.pagos for all to authenticated using (public.es_direccion()) with check (public.es_direccion());

-- documentos
create policy docs_ver on public.documentos for select to authenticated using (
  public.es_staff() or (clase_id is null and nino_id is null and public.es_miembro()) or clase_id in (select public.mis_clases()) or nino_id in (select public.mis_ninos()));
create policy docs_escribir on public.documentos for all to authenticated using (public.es_staff()) with check (public.es_staff());

-- suscripciones push: cada uno las suyas (se guardan con guardar_suscripcion)
create policy push_ver on public.suscripciones_push for select to authenticated using (usuario_id = auth.uid());
create policy push_borrar on public.suscripciones_push for delete to authenticated using (usuario_id = auth.uid());

-- recordatorios_enviados y config_servidor: sin políticas = nadie desde la app

-- ---------------------------------------------------------------------
--  ALMACENAMIENTO PRIVADO (fotos y documentos)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 8388608, array['image/jpeg','image/png','image/webp']),
       ('documentos', 'documentos', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "guarderia_leer" on storage.objects;
drop policy if exists "guarderia_subir" on storage.objects;
drop policy if exists "guarderia_borrar" on storage.objects;
create policy "guarderia_leer" on storage.objects for select to authenticated
  using (bucket_id in ('fotos','documentos') and public.puede_ver_archivo(bucket_id, name));
create policy "guarderia_subir" on storage.objects for insert to authenticated
  with check (bucket_id in ('fotos','documentos') and public.es_staff());
create policy "guarderia_borrar" on storage.objects for delete to authenticated
  using (bucket_id in ('fotos','documentos') and public.es_staff());

-- ---------------------------------------------------------------------
--  TIEMPO REAL (la app se actualiza sola)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['avisos','mensajes','diario','meriendas','actividades','eventos_calendario','autorizaciones','salud_avisos'] loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', t);
      exception when duplicate_object then null;
      end;
    end loop;
  end if;
end $$;
