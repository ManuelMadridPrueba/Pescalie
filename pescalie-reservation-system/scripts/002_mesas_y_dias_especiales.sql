-- =============================================================================
-- El Pirata · Reservas · Migración 002
-- Aforo por mesas (10 mesas de 4), cada reserva ocupa la mesa 2 h 30 min,
-- horario por días de la semana y días especiales (festivos que abrimos,
-- días que cerramos).
--
-- Cómo aplicarla: cambia el email de la sección 1b, pega este archivo entero en
-- el editor SQL de Supabase y ejecútalo una vez. No borra datos. Las funciones antiguas siguen existiendo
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
-- 1b. Equipo: solo estas cuentas ven y cambian reservas.
--     Antes bastaba con tener cualquier cuenta de Supabase Auth; si el registro
--     público está activado, un desconocido podía crearse una y leer los datos
--     personales de todas las reservas.
-- -----------------------------------------------------------------------------
create table if not exists public.staff (
  user_id uuid primary key,
  created_at timestamptz not null default now()
);
alter table public.staff enable row level security;
-- Nadie lee ni escribe esta tabla desde la web; se gestiona en el editor SQL.

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff s where s.user_id = auth.uid());
$$;
revoke execute on function public.is_staff() from public;
grant execute on function public.is_staff() to authenticated;

-- ANTES DE EJECUTAR: pon aquí el email con el que entras al panel.
-- Solo esa cuenta (y las que añadas igual) verá las reservas.
-- No se copian todas las cuentas: si alguien se hubiera registrado por su cuenta, entraría también.
insert into public.staff (user_id)
  select id from auth.users where lower(email) = lower('CAMBIA_ESTE_EMAIL@ejemplo.com')
on conflict do nothing;
-- Comprueba quién es del equipo:
--   select u.email, s.created_at from public.staff s join auth.users u on u.id = s.user_id;
-- Y en Supabase > Authentication > Sign In / Providers, desactiva «Allow new users to sign up».

-- GRAVE en producción: esta política dejaba a cualquiera con la clave pública
-- (que va dentro de la web) leer nombre, teléfono y email de las reservas confirmadas.
drop policy if exists "reservations_select_public_confirmed" on public.reservations;
drop policy if exists "reservations_select_authenticated" on public.reservations;
drop policy if exists "reservations_select_staff" on public.reservations;
create policy "reservations_select_staff" on public.reservations for select to authenticated using (public.is_staff());
drop policy if exists "reservations_update_authenticated" on public.reservations;
drop policy if exists "reservations_update_staff" on public.reservations;
create policy "reservations_update_staff" on public.reservations for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- -----------------------------------------------------------------------------
-- 2. Ajustes del restaurante (una sola fila)
-- -----------------------------------------------------------------------------
create table if not exists public.booking_settings (
  id boolean primary key default true check (id),
  total_tables integer not null default 10 check (total_tables > 0),
  seats_per_table integer not null default 4 check (seats_per_table > 0),
  duration_minutes integer not null default 150 check (duration_minutes between 30 and 300),
  max_online_party integer not null default 4 check (max_online_party > 0),
  first_slot text not null default '12:00',
  last_slot text not null default '22:00',
  slot_step_minutes integer not null default 30,
  -- Días que abre normalmente (ISO: 1 = lunes … 7 = domingo).
  open_weekdays integer[] not null default '{1,2,3,4,5,6,7}'
);
insert into public.booking_settings (id) values (true) on conflict (id) do nothing;

alter table public.booking_settings enable row level security;
drop policy if exists "settings_read_all" on public.booking_settings;
create policy "settings_read_all" on public.booking_settings for select to anon, authenticated using (true);
drop policy if exists "settings_update_staff" on public.booking_settings;
create policy "settings_update_staff" on public.booking_settings for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- -----------------------------------------------------------------------------
-- 3. Días especiales: abrir un festivo que cae en lunes o martes, o cerrar un día
-- -----------------------------------------------------------------------------
create table if not exists public.special_days (
  day date primary key,
  is_open boolean not null,
  note text check (note is null or length(note) <= 120),
  created_at timestamptz not null default now()
);

alter table public.special_days enable row level security;
drop policy if exists "special_days_read_all" on public.special_days;
create policy "special_days_read_all" on public.special_days for select to anon, authenticated using (true);
drop policy if exists "special_days_write_staff" on public.special_days;
create policy "special_days_write_staff" on public.special_days for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- El restaurante abre todos los días: desde el panel se cierra un día concreto
-- (vacaciones, evento privado) y, si algún día se cambia open_weekdays, se abre un festivo.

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
  where p_from is not null and p_to is not null
    and public.is_open_day(d::date);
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

  if p_date is null or not public.is_open_day(p_date) or p_date < v_now::date or p_date > v_now::date + 120 then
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
  v_phone_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_same_day int;
  v_future int;
begin
  select * into s from public.booking_settings limit 1;

  -- Esta función se puede llamar directamente con la clave pública (anon),
  -- sin pasar por la web: todas las comprobaciones tienen que estar aquí.
  if p_date is null or p_time is null then
    return json_build_object('ok', false, 'error', 'missing_fields');
  end if;
  if length(coalesce(p_name, '')) > 120 or length(coalesce(p_phone, '')) > 30
     or length(coalesce(p_email, '')) > 200 or length(coalesce(p_notes, '')) > 1000
     or coalesce(cardinality(p_tags), 0) > 5
     or not (coalesce(p_tags, '{}') <@ array['terrace','highchair','allergies','celebration','salt_fish']) then
    return json_build_object('ok', false, 'error', 'invalid_fields');
  end if;
  if length(v_phone_digits) < 6 or length(v_phone_digits) > 15
     or p_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    return json_build_object('ok', false, 'error', 'invalid_fields');
  end if;
  if p_date > v_now::date + 120 then
    return json_build_object('ok', false, 'error', 'too_far');
  end if;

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

  v_free := public.free_tables_at(p_date, v_start);

  -- Freno al abuso: como mucho 2 reservas el mismo día y 4 futuras por teléfono o email.
  select count(*) into v_same_day from public.reservations r
  where r.status = 'confirmada' and r.reservation_date = p_date
    and (regexp_replace(r.phone, '\D', '', 'g') = v_phone_digits or lower(r.email) = lower(trim(p_email)));
  select count(*) into v_future from public.reservations r
  where r.status = 'confirmada' and r.reservation_date >= v_now::date
    and (regexp_replace(r.phone, '\D', '', 'g') = v_phone_digits or lower(r.email) = lower(trim(p_email)));
  if v_same_day >= 2 or v_future >= 4 then
    return json_build_object('ok', false, 'error', 'too_many');
  end if;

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

-- Mesas que ocupa cada reserva: se calculan siempre en la base de datos,
-- también para las que lleguen por la función antigua.
create or replace function public.set_tables_needed()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.tables_needed := greatest(1, ceil(new.party_size::numeric /
    coalesce((select s.seats_per_table from public.booking_settings s limit 1), 4))::int);
  return new;
end;
$$;
drop trigger if exists reservations_tables_needed on public.reservations;
create trigger reservations_tables_needed before insert or update of party_size on public.reservations
  for each row execute function public.set_tables_needed();

-- Mesas libres durante toda la duración a partir de una hora (sin contar una reserva concreta).
create or replace function public.free_tables_at(p_date date, p_start int, p_exclude uuid default null)
returns integer language sql stable security definer set search_path = '' as $$
  select s.total_tables - coalesce(max(t.used), 0)::int
  from public.booking_settings s,
  lateral (
    select g, (select coalesce(sum(r.tables_needed), 0) from public.reservations r
               where r.reservation_date = p_date and r.status = 'confirmada'
                 and (p_exclude is null or r.id <> p_exclude)
                 and public.hhmm_to_min(r.reservation_time) <= g
                 and g < public.hhmm_to_min(r.reservation_time) + s.duration_minutes) as used
    from generate_series(p_start, p_start + s.duration_minutes - s.slot_step_minutes, s.slot_step_minutes) g
  ) t
  group by s.total_tables;
$$;
revoke execute on function public.free_tables_at(date, int, uuid) from public;

-- Reactivar una reserva cancelada desde el panel, solo si sus mesas siguen libres.
create or replace function public.reactivate_booking(p_id uuid)
returns json language plpgsql security definer set search_path = '' as $$
declare
  r public.reservations;
  v_free int;
begin
  if not public.is_staff() then
    return json_build_object('ok', false, 'error', 'forbidden');
  end if;
  select * into r from public.reservations where id = p_id;
  if not found then
    return json_build_object('ok', false, 'error', 'not_found');
  end if;
  if r.status = 'confirmada' then
    return json_build_object('ok', true);
  end if;
  perform pg_advisory_xact_lock(hashtextextended('booking|' || r.reservation_date::text, 0));
  v_free := public.free_tables_at(r.reservation_date, public.hhmm_to_min(r.reservation_time), r.id);
  if r.tables_needed > v_free then
    return json_build_object('ok', false, 'error', 'no_capacity', 'free_tables', greatest(v_free, 0));
  end if;
  update public.reservations set status = 'confirmada' where id = p_id;
  return json_build_object('ok', true);
end;
$$;
revoke execute on function public.reactivate_booking(uuid) from public;
grant execute on function public.reactivate_booking(uuid) to authenticated;

-- La web antigua (todavía publicada) llama a estas dos funciones: pasan a usar
-- las reglas nuevas, así nadie puede saltárselas llamándolas directamente.
create or replace function public.create_reservation(
  p_date date, p_time text, p_party_size integer,
  p_name text, p_phone text, p_email text, p_notes text
)
returns json language sql security definer set search_path = '' as $$
  select public.create_booking(p_date, p_time, p_party_size, p_name, p_phone, p_email, p_notes, '{}', 'es');
$$;

create or replace function public.available_capacity(p_date date, p_time text)
returns integer language sql stable security definer set search_path = '' as $$
  select case
    when p_time !~ '^\d{2}:\d{2}$' or not public.is_open_day(p_date) then 0
    else greatest(0, public.free_tables_at(p_date, public.hhmm_to_min(p_time)))
  end;  -- mesas libres, como devolvía la versión anterior
$$;

-- Solicitudes de la terraza superior (tabla creada fuera de los scripts): límites de tamaño
-- para que nadie pueda llenarla con textos enormes. NOT VALID: no revisa filas antiguas.
do $$
begin
  if to_regclass('public.terrace_requests') is not null
     and not exists (select 1 from pg_constraint where conname = 'terrace_requests_sizes') then
    alter table public.terrace_requests add constraint terrace_requests_sizes check (
      length(name) <= 120 and length(phone) <= 30 and length(email) <= 200
      and coalesce(length(notes), 0) <= 1000 and guest_count between 1 and 60
      and event_date <= current_date + 365
    ) not valid;
  end if;
end $$;

-- Las reservas antiguas tienen tables_needed calculado en la sección 1.
grant execute on function public.is_open_day(date) to anon, authenticated;
grant execute on function public.open_days(date, date) to anon, authenticated;
grant execute on function public.day_availability(date) to anon, authenticated;
grant execute on function public.create_booking(date, text, integer, text, text, text, text, text[], text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. Opcional, cuando la web nueva esté publicada: las funciones antiguas ya
--    aplican las reglas nuevas, pero se pueden retirar del todo con:
--
-- revoke execute on function public.create_reservation(date, text, integer, text, text, text, text) from public, anon, authenticated;
-- revoke execute on function public.available_capacity(date, text) from public, anon, authenticated;
-- -----------------------------------------------------------------------------
