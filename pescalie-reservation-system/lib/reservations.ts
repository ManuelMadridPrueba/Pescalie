// Reglas de reserva de El Pirata. Deben coincidir con booking_settings
// (scripts/002_mesas_y_dias_especiales.sql); la base de datos es quien decide.

export const TOTAL_TABLES = 10
export const SEATS_PER_TABLE = 4
export const MAX_ONLINE_PARTY = 4
export const DURATION_MINUTES = 150
export const FIRST_SLOT = '12:00'
export const LAST_SLOT = '22:00'
export const SLOT_STEP_MINUTES = 30
export const TIME_ZONE = 'Atlantic/Canary'
/** Pocas mesas: se avisa con «Últimas mesas». */
export const FEW_TABLES = 3

export type ReservationStatus = 'confirmada' | 'cancelada'

export type Reservation = {
  id: string
  reservation_date: string
  reservation_time: string
  party_size: number
  tables_needed?: number
  name: string
  phone: string
  email: string
  notes: string | null
  tags?: string[] | null
  lang?: string | null
  status: ReservationStatus
  created_at: string
}

export type SpecialDay = { day: string; is_open: boolean; note: string | null }

export type SlotAvailability = { time: string; free_tables: number }
export type DayAvailability = {
  open: boolean
  slots: SlotAvailability[]
}

export const TAGS = ['terrace', 'highchair', 'allergies', 'celebration', 'salt_fish'] as const
export type Tag = (typeof TAGS)[number]

export function tablesFor(partySize: number): number {
  return Math.max(1, Math.ceil(partySize / SEATS_PER_TABLE))
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function toHHMM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60) % 24
  const m = totalMinutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Todas las horas a las que se puede reservar. */
export const ALL_SLOTS: string[] = (() => {
  const out: string[] = []
  for (let t = toMinutes(FIRST_SLOT); t <= toMinutes(LAST_SLOT); t += SLOT_STEP_MINUTES) out.push(toHHMM(t))
  return out
})()

/** Horas reservables de un día; si es hoy, sin las que ya han pasado (hora de Canarias). */
export function getSlotsForDate(dateISO: string): TimeSlot[] {
  const isToday = dateISO === todayISO()
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())
  const nowMin = toMinutes(parts)
  return ALL_SLOTS.filter((s) => !isToday || toMinutes(s) > nowMin).map((value) => ({ value, label: value }))
}

export type TimeSlot = { value: string; label: string }

/** Fecha de hoy (YYYY-MM-DD) en Canarias, sea cual sea el huso del servidor o del móvil. */
export function todayISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date())
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return date.toISOString().slice(0, 10)
}

const LOCALE_TAG = { es: 'es-ES', en: 'en-GB', de: 'de-DE' } as const

export function formatLongDate(iso: string, lang: 'es' | 'en' | 'de' = 'es'): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(LOCALE_TAG[lang], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatShortDay(iso: string, lang: 'es' | 'en' | 'de' = 'es') {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return {
    weekday: date.toLocaleDateString(LOCALE_TAG[lang], { weekday: 'short', timeZone: 'UTC' }),
    day: String(d),
    month: date.toLocaleDateString(LOCALE_TAG[lang], { month: 'short', timeZone: 'UTC' }),
  }
}

/** Archivo .ics para añadir la reserva al calendario (hora local de Canarias). */
export function buildIcs(opts: { date: string; time: string; partySize: number; title: string; location: string; uid: string }) {
  const start = `${opts.date.replaceAll('-', '')}T${opts.time.replace(':', '')}00`
  const endMin = toMinutes(opts.time) + DURATION_MINUTES
  const endDate = endMin >= 24 * 60 ? addDaysISO(opts.date, 1) : opts.date
  const end = `${endDate.replaceAll('-', '')}T${toHHMM(endMin).replace(':', '')}00`
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//El Pirata//Reservas//ES',
    'BEGIN:VEVENT',
    `UID:${opts.uid}@reservas.pescalie.com`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=${TIME_ZONE}:${start}`,
    `DTEND;TZID=${TIME_ZONE}:${end}`,
    `SUMMARY:${esc(opts.title)}`,
    `LOCATION:${esc(opts.location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}
