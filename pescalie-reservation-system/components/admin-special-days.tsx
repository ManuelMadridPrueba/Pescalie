'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { deleteSpecialDay, saveSpecialDay } from '@/app/actions/admin'
import { formatLongDate, type SpecialDay } from '@/lib/reservations'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/** Días especiales: festivos que abrimos (lunes o martes) y días que cerramos. */
export function AdminSpecialDays({ days, today }: { days: SpecialDay[]; today: string }) {
  const [day, setDay] = useState('')
  const [note, setNote] = useState('')
  const [isPending, startTransition] = useTransition()
  const upcoming = days.filter((d) => d.day >= today).sort((a, b) => a.day.localeCompare(b.day))

  function save(isOpen: boolean) {
    if (!day) return
    startTransition(async () => {
      const r = await saveSpecialDay(day, isOpen, note)
      if (r.ok) {
        toast.success(isOpen ? 'Día abierto para reservas' : 'Día cerrado para reservas')
        setDay('')
        setNote('')
      } else toast.error(r.message)
    })
  }

  function remove(d: string) {
    startTransition(async () => {
      const r = await deleteSpecialDay(d)
      if (r.ok) toast.success('Vuelve al horario normal')
      else toast.error(r.message)
    })
  }

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div>
        <h2 className="font-serif text-xl">Días especiales</h2>
        <p className="text-sm text-muted-foreground">
          Normalmente se reserva de miércoles a domingo. Abre aquí un festivo que caiga en lunes o martes, o cierra un día
          concreto.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-2">
          <Label htmlFor="sd-day">Fecha</Label>
          <Input id="sd-day" type="date" min={today} value={day} onChange={(e) => setDay(e.target.value)} className="sm:w-48" />
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="sd-note">Motivo (opcional)</Label>
          <Input id="sd-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Festivo local, evento privado…" />
        </div>
        <div className="flex gap-2">
          <Button size="lg" disabled={!day || isPending} onClick={() => save(true)}>
            Abrir
          </Button>
          <Button size="lg" variant="outline" disabled={!day || isPending} onClick={() => save(false)}>
            Cerrar
          </Button>
        </div>
      </div>
      {upcoming.length > 0 && (
        <ul className="flex flex-col divide-y divide-border text-sm">
          {upcoming.map((d) => (
            <li key={d.day} className="flex items-center justify-between gap-3 py-2">
              <span>
                <span className="font-medium capitalize">{formatLongDate(d.day)}</span>{' '}
                <span className={d.is_open ? 'text-primary' : 'text-destructive'}>{d.is_open ? 'abierto' : 'cerrado'}</span>
                {d.note && <span className="text-muted-foreground">: {d.note}</span>}
              </span>
              <Button variant="ghost" size="sm" disabled={isPending} onClick={() => remove(d.day)}>
                Quitar
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
