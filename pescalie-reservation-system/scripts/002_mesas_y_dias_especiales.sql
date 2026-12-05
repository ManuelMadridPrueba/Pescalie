-- =============================================================================
-- El Pirata · Reservas · Migración 002
-- Aforo por mesas (20 mesas de 4), cada reserva ocupa la mesa 2 horas,
-- horario por días de la semana y días especiales (festivos que abrimos,
-- días que cerramos).
--
-- Cómo aplicarla: pega este archivo entero en el editor SQL de Supabase y
-- ejecútalo una vez. No borra datos. Las funciones antiguas siguen existiendo
-- para que la web publicada no se rompa mientras se despliega la nueva; al
-- final hay un bloque comentado para retirarlas cuando la nueva esté en línea.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Datos nuevos en la tabla de reservas
-- -----------------------------------------------------------------------------
alter table public.reservations add column if not exists tables_needed integer;
update public.reservations
  set tables_needed = greatest(1, ceil(party_size / 4.0)::int)
  where tables_needed is null;
alter table public.reservations alter column tables_needed set not null;
alter table public.reservations alter column tables_needed set default 1;

alter table public.reservations add column if not exists lang text not null default 'es';
alter table public.reservations add column if not exists tags text[] not null default '{}';

-- -----------------------------------------------------------------------------
-- 2. Ajustes del restaurante (una sola fila)
-- -----------------------------------------------------------------------------
create table if not exists public.booking_settings (
  id boolean primary key default true check (id),
  total_tables integer not null default 20 check (total_tables > 0),
  seats_per_table integer not null default 4 check (seats_per_table > 0),
  duration_minutes integer not null default 120 check (duration_minutes between 30 and 300),
  max_online_party integer not null default 8 check (max_online_party > 0),
  first_slot text not null default '12:00',
  last_slot text not null default '22:00',
  slot_step_minutes integer not null default 30,
  -- Días que abre normalmente (ISO: 1 = lunes … 7 = domingo).
  open_weekdays integer[] not null default '{3,4,5,6,7}'
);
insert into public.booking_settings (id) values (true) on conflict (id) do nothing;

alter table public.booking_settings enable row level security;
drop policy if exists "settings_read_all" on public.booking_settings;
create policy "settings_read_all" on public.booking_settings for select to anon, authenticated using (true);
drop policy if exists "settings_update_staff" on public.booking_settings;
create policy "settings_update_staff" on public.booking_settings for update to authenticated using (true) with check (true);

-- -----------------------------------------------------------------------------
-- 3. Días especiales: abrir un festivo que cae en lunes o martes, o cerrar un día
-- -----------------------------------------------------------------------------
create table if not exists public.special_days (
  day date primary key,
  is_open boolean not null,
  note text,
  created_at timestamptz not null default now()
);

alter table public.special_days enable row level security;
drop policy if exists "special_days_read_all" on public.special_days;
create policy "special_days_read_all" on public.special_days for select to anon, authenticated using (true);
drop policy if exists "special_days_write_staff" on public.special_days;
create policy "special_days_write_staff" on public.special_days for all to authenticated using (true) with check (true);

-- Festivos nacionales que caen en lunes o martes (comprobados).
-- Añade aquí o desde el panel los festivos de Canarias y de San Bartolomé de Tirajana.
insert into public.special_days (day, is_open, note) values
  ('2026-12-08', true, 'Inmaculada Concepción'),
  ('2027-08-16', true, 'Asunción (trasladado)'),
  ('2027-10-12', true, 'Fiesta Nacional'),
  ('2027-11-01', true, 'Todos los Santos'),
  ('2027-12-06', true, 'Día de la Constitución')
on conflict (day) do nothing;

-- -----------------------------------------------------------------------------
-- 4. Funciones
-- -----------------------------------------------------------------------------
create or replace function public.hhmm_to_min(p text)
returns integer language sql immutable set search_path = '' as $$
  select split_part(p, ':', 1)::int * 60 + split_part(p, ':', 2)::int;
$$;

-- ¿Abre el restaurante ese día?
create or replace function public.is_open_day(p_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select sd.is_open from public.special_days sd where sd.day = p_date),
    extract(isodow from p_date)::int = any ((select s.open_weekdays from public.booking_settings s limit 1)::int[])
  );
$$;

-- Días abiertos entre dos fechas (máximo 120 días).
create or replace function public.open_days(p_from date, p_to date)
returns setof date language sql stable security definer set search_path = '' as $$
  select d::date
  from generate_series(p_from, least(p_to, p_from + 120), interval '1 day') d
  where public.is_open_day(d::date);
$$;

-- Disponibilidad de un día: por cada hora de reserva, cuántas mesas quedan
-- libres durante las 2 horas que ocuparía la mesa. No revela reservas ajenas.
create or replace function public.day_availability(p_date date)
returns json language plpgsql stable security definer set search_path = '' as $$
declare
  s public.booking_settings;
  v_now timestamp := (now() at time zone 'Atlantic/Canary');
  v_slots json;
begin
  select * into s from public.booking_settings limit 1;

  if not public.is_open_day(p_date) or p_date < v_now::date then
    return json_build_object('open', false, 'slots', '[]'::json);
  end if;

  with slots as (
    select g as start_min
    from generate_series(public.hhmm_to_min(s.first_slot), public.hhmm_to_min(s.last_slot), s.slot_step_minutes) g
  ),
  booked as (
    select public.hhmm_to_min(r.reservation_time) as start_min, r.tables_needed
    from public.reservations r
    where r.reservation_date = p_date and r.status = 'confirmada'
  ),
  -- Mesas ocupadas en cada punto de la rejilla (incluye minutos tras el último turno).
  grid as (
    select g as at_min,
      coalesce((select sum(b.tables_needed) from booked b
                where b.start_min <= g and g < b.start_min + s.duration_minutes), 0) as used
    from generate_series(public.hhmm_to_min(s.first_slot),
                         public.hhmm_to_min(s.last_slot) + s.duration_minutes - s.slot_step_minutes,
                         s.slot_step_minutes) g
  )
  select json_agg(json_build_object(
           'time', lpad((sl.start_min / 60)::text, 2, '0') || ':' || lpad((sl.start_min % 60)::text, 2, '0'),
           'free_tables', greatest(0, s.total_tables - (
               select coalesce(max(gr.used), 0) from grid gr
               where gr.at_min >= sl.start_min and gr.at_min < sl.start_min + s.duration_minutes))
         ) order by sl.start_min)
  into v_slots
  from slots sl
  -- Hoy no se ofrecen horas que ya han pasado (margen de 30 minutos).
  where p_date > v_now::date
     or sl.start_min > extract(hour from v_now)::int * 60 + extract(minute from v_now)::int + 30;

  return json_build_object(
    'open', true,
    'tables_total', s.total_tables,
    'seats_per_table', s.seats_per_table,
    'max_online_party', s.max_online_party,
    'slots', coalesce(v_slots, '[]'::json)
  );
end;
$$;

-- Crea una reserva comprobando, de forma atómica, que hay mesas libres
-- durante toda su duración. Devuelve JSON: { ok, id?, error?, free_tables? }
create or replace function public.create_booking(
  p_date date,
  p_time text,
  p_party_size integer,
  p_name text,
  p_phone text,
  p_email text,
  p_notes text,
  p_tags text[],
  p_lang text
)
returns json language plpgsql security definer set search_path = '' as $$
declare
  s public.booking_settings;
  v_tables int;
  v_start int;
  v_free int;
  v_id uuid;
  v_now timestamp := (now() at time zone 'Atlantic/Canary');
begin
  select * into s from public.booking_settings limit 1;

  if p_party_size is null or p_party_size < 1 or p_party_size > s.max_online_party then
    return json_build_object('ok', false, 'error', 'party_size_invalid');
  end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = '' or coalesce(trim(p_email), '') = '' then
    return json_build_object('ok', false, 'error', 'missing_fields');
  end if;
  if p_time !~ '^\d{2}:\d{2}$' then
    return json_build_object('ok', false, 'error', 'slot_invalid');
  end if;

  v_start := public.hhmm_to_min(p_time);
  if v_start < public.hhmm_to_min(s.first_slot) or v_start > public.hhmm_to_min(s.last_slot)
     or (v_start - public.hhmm_to_min(s.first_slot)) % s.slot_step_minutes <> 0 then
    return json_build_object('ok', false, 'error', 'slot_invalid');
  end if;
  if not public.is_open_day(p_date) then
    return json_build_object('ok', false, 'error', 'closed');
  end if;
  if (p_date + make_interval(mins => v_start)) <= v_now then
    return json_build_object('ok', false, 'error', 'past');
  end if;

  v_tables := greatest(1, ceil(p_party_size::numeric / s.seats_per_table)::int);

  -- Una reserva a la vez por día: el recuento no puede quedarse viejo.
  perform pg_advisory_xact_lock(hashtextextended('booking|' || p_date::text, 0));

  select s.total_tables - coalesce(max(used), 0) into v_free
  from (
    select g, (select coalesce(sum(r.tables_needed), 0) from public.reservations r
               where r.reservation_date = p_date and r.status = 'confirmada'
                 and public.hhmm_to_min(r.reservation_time) <= g
                 and g < public.hhmm_to_min(r.reservation_time) + s.duration_minutes) as used
    from generate_series(v_start, v_start + s.duration_minutes - s.slot_step_minutes, s.slot_step_minutes) g
  ) t;

  if v_tables > v_free then
    return json_build_object('ok', false, 'error', 'no_capacity', 'free_tables', greatest(v_free, 0));
  end if;

  insert into public.reservations
    (reservation_date, reservation_time, party_size, tables_needed, name, phone, email, notes, tags, lang)
  values
    (p_date, p_time, p_party_size, v_tables, trim(p_name), trim(p_phone), trim(p_email),
     nullif(trim(p_notes), ''), coalesce(p_tags, '{}'),
     case when p_lang in ('es', 'en', 'de') then p_lang else 'es' end)
  returning id into v_id;

  return json_build_object('ok', true, 'id', v_id);
end;
$$;

grant execute on function public.is_open_day(date) to anon, authenticated;
grant execute on function public.open_days(date, date) to anon, authenticated;
grant execute on function public.day_availability(date) to anon, authenticated;
grant execute on function public.create_booking(date, text, integer, text, text, text, text, text[], text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. Cuando la web nueva esté publicada y funcionando, ejecuta esto para
--    retirar las funciones antiguas (aforo de 120 por turno, sin duración):
--
-- revoke execute on function public.create_reservation(date, text, integer, text, text, text, text) from anon, authenticated;
-- revoke execute on function public.available_capacity(date, text) from anon, authenticated;
-- -----------------------------------------------------------------------------
