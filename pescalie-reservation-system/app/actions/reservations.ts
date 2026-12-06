'use server'

import { createClient } from '@/lib/supabase/server'
import { ALL_SLOTS, MAX_ONLINE_PARTY, TAGS, formatLongDate, todayISO, type Tag } from '@/lib/reservations'
import { sendNewReservationAdminAlert, sendReservationConfirmationEmail } from '@/lib/email'
import { LANGS, type Lang } from '@/lib/i18n'

export type CreateReservationInput = {
  date: string
  time: string
  partySize: number
  name: string
  phone: string
  email: string
  notes?: string
  tags?: string[]
  lang?: string
  /** Campo trampa: las personas no lo ven; si llega relleno, es un bot. */
  website?: string
}

export type ReservationError =
  | 'name'
  | 'phone'
  | 'email'
  | 'party'
  | 'date'
  | 'slot'
  | 'past'
  | 'closed'
  | 'full'
  | 'too_many'
  | 'generic'

export type CreateReservationResult = { ok: true; id: string } | { ok: false; error: ReservationError }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Admite números españoles e internacionales: +49 170 1234567, (0034) 600-123-456…
const PHONE_RE = /^\+?[0-9][0-9\s().-]{5,22}$/

export async function createReservationAction(input: CreateReservationInput): Promise<CreateReservationResult> {
  // Un bot rellena el campo oculto: fingimos éxito y no guardamos nada.
  if (input.website) return { ok: true, id: 'ok' }

  const name = input.name?.trim().slice(0, 120) ?? ''
  const phone = input.phone?.trim() ?? ''
  const email = input.email?.trim().slice(0, 200) ?? ''
  const notes = input.notes?.trim().slice(0, 1000) ?? ''
  const partySize = Number(input.partySize)
  const tags = (input.tags ?? []).filter((t): t is Tag => (TAGS as readonly string[]).includes(t))
  const lang: Lang = (LANGS as readonly string[]).includes(input.lang ?? '') ? (input.lang as Lang) : 'es'

  if (name.length < 2) return { ok: false, error: 'name' }
  if (!PHONE_RE.test(phone) || phone.replace(/\D/g, '').length < 6) return { ok: false, error: 'phone' }
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'email' }
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > MAX_ONLINE_PARTY) return { ok: false, error: 'party' }
  if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return { ok: false, error: 'date' }
  if (!ALL_SLOTS.includes(input.time)) return { ok: false, error: 'slot' }
  if (input.date < todayISO()) return { ok: false, error: 'past' }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_booking', {
    p_date: input.date,
    p_time: input.time,
    p_party_size: partySize,
    p_name: name,
    p_phone: phone,
    p_email: email,
    p_notes: notes,
    p_tags: tags,
    p_lang: lang,
  })

  if (error) {
    console.error('[reservas] create_booking:', error.message)
    return { ok: false, error: 'generic' }
  }

  const result = data as { ok: boolean; id?: string; error?: string }
  if (!result?.ok) {
    const map: Record<string, ReservationError> = {
      no_capacity: 'full',
      closed: 'closed',
      past: 'past',
      slot_invalid: 'slot',
      party_size_invalid: 'party',
      missing_fields: 'generic',
      invalid_fields: 'generic',
      too_far: 'date',
      too_many: 'too_many',
    }
    return { ok: false, error: map[result?.error ?? ''] ?? 'generic' }
  }
  // Emails de confirmación y aviso al restaurante (si fallan, la reserva sigue valiendo).
  await Promise.all([
    sendReservationConfirmationEmail({
      clientEmail: email,
      clientName: name,
      formattedDate: formatLongDate(input.date, lang),
      time: input.time,
      partySize,
      lang,
    }),
    sendNewReservationAdminAlert({
      formattedDate: formatLongDate(input.date),
      time: input.time,
      partySize,
      clientName: name,
      clientPhone: phone,
      notes,
      tags,
      lang,
    }),
  ])

  return { ok: true, id: result.id ?? '' }
}
