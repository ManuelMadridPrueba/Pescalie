'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { formatLongDate, type ReservationStatus } from '@/lib/reservations'
import { sendReservationCancellationEmail } from '@/lib/email'

export async function signOutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/admin/login')
}

type ServerClient = Awaited<ReturnType<typeof createClient>>
const NOT_STAFF = { ok: false as const, message: 'Tu cuenta no está dada de alta en el equipo.' }

/** Solo las cuentas de public.staff gestionan reservas (ver scripts/002). */
async function isStaff(supabase: ServerClient) {
  const { data } = await supabase.rpc('is_staff')
  return data === true
}

export type UpdateStatusResult = { ok: true } | { ok: false; message: string }

export async function updateReservationStatus(
  id: string,
  status: ReservationStatus,
): Promise<UpdateStatusResult> {
  if (status !== 'confirmada' && status !== 'cancelada') {
    return { ok: false, message: 'Estado no válido.' }
  }

  const supabase = await createClient()

  // Only authenticated staff can reach here (RLS + middleware enforce it).
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { ok: false, message: 'Sesión expirada. Vuelve a iniciar sesión.' }
  }

  if (!(await isStaff(supabase))) return NOT_STAFF

  if (status === 'confirmada') {
    // Reactivar: la base de datos comprueba que sus mesas sigan libres.
    const { data, error } = await supabase.rpc('reactivate_booking', { p_id: id })
    const r = data as { ok: boolean; error?: string; free_tables?: number } | null
    if (error || !r?.ok) {
      if (error) console.error('[admin] reactivate_booking:', error.message)
      return {
        ok: false,
        message:
          r?.error === 'no_capacity'
            ? `No hay mesas libres para reactivarla (quedan ${r.free_tables ?? 0}). Llama al cliente para otra hora.`
            : 'No se pudo reactivar la reserva.',
      }
    }
  } else {
    const { data, error } = await supabase
      .from('reservations')
      .update({ status })
      .eq('id', id)
      .select('name, email, reservation_date, reservation_time, party_size')
    if (error || !data?.length) {
      if (error) console.error('[admin] updateReservationStatus:', error.message)
      return { ok: false, message: 'No se pudo actualizar el estado.' }
    }
    // Avisamos al cliente de la cancelación.
    const r = data[0]
    await sendReservationCancellationEmail({
      clientEmail: r.email,
      clientName: r.name,
      formattedDate: formatLongDate(r.reservation_date),
      time: r.reservation_time,
      partySize: r.party_size,
    })
  }

  revalidatePath('/admin')
  return { ok: true }
}

export type SpecialDayResult = { ok: true } | { ok: false; message: string }

/** Abre o cierra un día concreto (p. ej. un festivo que cae en lunes o martes). */
export async function saveSpecialDay(day: string, isOpen: boolean, note: string): Promise<SpecialDayResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { ok: false, message: 'Fecha no válida.' }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: 'Sesión expirada. Vuelve a iniciar sesión.' }
  if (!(await isStaff(supabase))) return NOT_STAFF

  const { error } = await supabase
    .from('special_days')
    .upsert({ day, is_open: isOpen, note: note.trim().slice(0, 120) || null })
  if (error) {
    console.error('[admin] saveSpecialDay:', error.message)
    return { ok: false, message: 'No se pudo guardar. ¿Has ejecutado scripts/002 en Supabase?' }
  }
  revalidatePath('/admin')
  return { ok: true }
}

export async function deleteSpecialDay(day: string): Promise<SpecialDayResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: 'Sesión expirada. Vuelve a iniciar sesión.' }
  if (!(await isStaff(supabase))) return NOT_STAFF
  const { error } = await supabase.from('special_days').delete().eq('day', day)
  if (error) {
    console.error('[admin] deleteSpecialDay:', error.message)
    return { ok: false, message: 'No se pudo borrar.' }
  }
  revalidatePath('/admin')
  return { ok: true }
}
