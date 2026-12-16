-- =====================================================================
--  MI GUARDERÍA · Datos de ejemplo para el modo real (opcional)
--  Crea: 1 clase, 3 niños, avisos, el calendario de Navidad 2026-2027
--  y las autorizaciones de uso de fotos pendientes de firma.
--  Las familias se dan de alta desde la app (Más → Gestión → Familias y equipo).
--  Ejecútalo una sola vez, después de schema.sql.
-- =====================================================================
do $$
declare
  c uuid := gen_random_uuid();
  n1 uuid := gen_random_uuid(); n2 uuid := gen_random_uuid(); n3 uuid := gen_random_uuid();
  texto_fotos text := 'Autorizo a la guardería a hacer fotos de mi hijo/a durante las actividades y a compartirlas SOLO con su familia a través de esta app. No se publicarán en redes sociales ni webs.';
begin
  insert into public.clases (id, nombre, descripcion) values (c, 'Los Ositos', '1 a 2 años');

  insert into public.ninos (id, nombre, apellidos, fecha_nacimiento, clase_id, alergias) values
    (n1, 'Lucas',   'García', '2025-03-10', c, ''),
    (n2, 'Martina', 'Ruiz',   '2024-11-02', c, 'Proteína de leche de vaca'),
    (n3, 'Hugo',    'Pérez',  '2025-01-20', c, '');

  -- Calendario de Navidad
  insert into public.eventos_calendario (fecha, fecha_fin, tipo, titulo, descripcion, hora_inicio, hora_fin) values
    ('2026-12-22', '2027-01-07', 'servicios_minimos', 'Servicios mínimos', 'La guardería funciona con servicios mínimos durante las fiestas.', null, null),
    ('2026-12-24', null, 'horario_especial', 'Nochebuena: horario reducido', '', '09:00', '14:00'),
    ('2026-12-25', null, 'cierre', 'Navidad: cerrado', '', null, null),
    ('2026-12-31', null, 'horario_especial', 'Nochevieja: horario reducido', '', '09:00', '14:00'),
    ('2027-01-01', null, 'cierre', 'Año Nuevo: cerrado', '', null, null),
    ('2027-01-05', null, 'horario_especial', 'Víspera de Reyes: horario reducido', '', '09:00', '14:00'),
    ('2027-01-06', null, 'cierre', 'Reyes: cerrado', '', null, null);

  insert into public.avisos (clase_id, titulo, cuerpo, urgente) values
    (null, 'Horario de Navidad', E'Os recordamos el horario de estas fiestas:\n\n• Desde el 22 de diciembre: servicios mínimos.\n• 24 y 31 de diciembre y 5 de enero: abrimos de 9:00 a 14:00.\n• 25 de diciembre, 1 y 6 de enero: cerrado.\n\nEl día antes de cada fecha os llegará un recordatorio a las 20:00.', true),
    (c, 'Ropa de cambio en la mochila', 'Con el frío, necesitamos que cada peque tenga en la mochila un cambio completo: body, pantalón, calcetines y una sudadera. Marcad todo con su nombre, por favor.', false),
    (c, 'Fiesta de Navidad en clase', 'Haremos una pequeña fiesta en clase. Si podéis, traed a vuestro peque con algo rojo o verde. ¡No hace falta comprar nada!', false);

  insert into public.autorizaciones (nino_id, tipo, titulo, descripcion, origen) values
    (n1, 'imagen', 'Uso de fotos en la app', texto_fotos, 'guarderia'),
    (n2, 'imagen', 'Uso de fotos en la app', texto_fotos, 'guarderia'),
    (n3, 'imagen', 'Uso de fotos en la app', texto_fotos, 'guarderia');
end $$;
