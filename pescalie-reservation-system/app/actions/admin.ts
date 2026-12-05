'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { ReservationStatus } from '@/lib/reservations'

export async function signOutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/admin/login')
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

  const { error } = await supabase
    .from('reservations')
    .update({ status })
    .eq('id', id)

  if (error) {
    console.error('[v0] updateReservationStatus error:', error.message)
    return { ok: false, message: 'No se pudo actualizar el estado.' }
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
  const { error } = await supabase.from('special_days').delete().eq('day', day)
  if (error) {
    console.error('[admin] deleteSpecialDay:', error.message)
    return { ok: false, message: 'No se pudo borrar.' }
  }
  revalidatePath('/admin')
  return { ok: true }
}
