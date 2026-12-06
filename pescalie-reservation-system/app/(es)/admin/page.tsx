import { redirect } from 'next/navigation'
import { signOutAction } from '@/app/actions/admin'
import { AdminReservations } from '@/components/admin-reservations'
import { AdminSpecialDays } from '@/components/admin-special-days'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/server'
import { addDaysISO, todayISO, type Reservation, type SpecialDay } from '@/lib/reservations'

export default async function AdminPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Middleware already guards this, but double-check at the data layer.
  if (!user) {
    redirect('/admin/login')
  }

  const today = todayISO()
  // Desde hace 60 días en adelante: el panel no necesita el histórico completo.
  const { data, error } = await supabase
    .from('reservations')
    .select(
      'id, reservation_date, reservation_time, party_size, tables_needed, name, phone, email, notes, tags, lang, status, created_at',
    )
    .gte('reservation_date', addDaysISO(today, -60))
    .order('reservation_date', { ascending: false })
    .order('reservation_time', { ascending: true })

  const reservations = (data ?? []) as Reservation[]
  // Con la migración 002 solo ven datos las cuentas dadas de alta en public.staff.
  const { data: isStaff } = await supabase.rpc('is_staff')
  const { data: specialData } = await supabase.from('special_days').select('day, is_open, note')
  const specialDays = (specialData ?? []) as SpecialDay[]

  return (
    <main className="min-h-dvh bg-background">
      <header className="border-b border-border bg-card/50">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
          <div className="flex flex-col">
            <span className="font-serif text-xl text-card-foreground">El Pirata</span>
            <span className="text-xs text-muted-foreground">Panel de reservas</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">{user.email}</span>
            <form action={signOutAction}>
              <Button variant="outline" size="sm" type="submit">
                Salir
              </Button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-8">
        {isStaff === false ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            Tu cuenta no está dada de alta en el equipo, así que no puede ver reservas. Añádela a la tabla
            <code className="mx-1 rounded bg-background px-1 py-0.5">staff</code>
            desde el editor SQL de Supabase (instrucciones en scripts/002).
          </div>
        ) : error ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            No se pudieron cargar las reservas. Asegúrate de haber ejecutado el script
            <code className="mx-1 rounded bg-background px-1 py-0.5">scripts/002_mesas_y_dias_especiales.sql</code>
            en Supabase.
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            <AdminReservations reservations={reservations} initialDate={today} />
            <AdminSpecialDays days={specialDays} today={today} />
          </div>
        )}
      </div>
    </main>
  )
}
