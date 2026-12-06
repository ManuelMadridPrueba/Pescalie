'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { createReservationAction, type ReservationError } from '@/app/actions/reservations'
import { createClient } from '@/lib/supabase/client'
import {
  FEW_TABLES,
  MAX_ONLINE_PARTY,
  TAGS,
  addDaysISO,
  buildIcs,
  formatLongDate,
  formatShortDay,
  tablesFor,
  todayISO,
  type SlotAvailability,
  type Tag,
} from '@/lib/reservations'
import { DICTS, RESTAURANT, type Lang } from '@/lib/i18n'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

const DAYS_SHOWN = 28

type Slots =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ready'; slots: SlotAvailability[]; open: boolean }
  | { state: 'error' }

export function ReservationForm({ lang }: { lang: Lang }) {
  const t = DICTS[lang]
  const today = useMemo(() => todayISO(), [])

  const [partySize, setPartySize] = useState<number | null>(null)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [notes, setNotes] = useState('')
  const [tags, setTags] = useState<Tag[]>([])
  const [website, setWebsite] = useState('')
  const [error, setError] = useState<ReservationError | null>(null)
  const [isPending, startTransition] = useTransition()
  const [done, setDone] = useState<null | { id: string }>(null)
  const [refresh, setRefresh] = useState(0)

  const [openDays, setOpenDays] = useState<Set<string> | null>(null)
  const [daysError, setDaysError] = useState(false)
  const [slots, setSlots] = useState<Slots>({ state: 'idle' })

  const dateRef = useRef<HTMLDivElement>(null)
  const timeRef = useRef<HTMLDivElement>(null)
  const detailsRef = useRef<HTMLDivElement>(null)

  const days = useMemo(() => Array.from({ length: DAYS_SHOWN }, (_, i) => addDaysISO(today, i)), [today])

  // Días abiertos (incluye festivos abiertos y días cerrados desde el panel).
  useEffect(() => {
    let cancelled = false
    const client = safeClient()
    if (!client) {
      setDaysError(true)
      return
    }
    client
      .rpc('open_days', { p_from: today, p_to: addDaysISO(today, DAYS_SHOWN - 1) })
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setDaysError(true)
          return
        }
        setOpenDays(new Set((data as string[] | null) ?? []))
      })
    return () => {
      cancelled = true
    }
  }, [today])

  // Horas libres del día elegido.
  useEffect(() => {
    if (!date) return
    let cancelled = false
    setSlots({ state: 'loading' })
    const client = safeClient()
    if (!client) {
      setSlots({ state: 'error' })
      return
    }
    client.rpc('day_availability', { p_date: date }).then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        setSlots({ state: 'error' })
        return
      }
      const d = data as { open: boolean; slots: SlotAvailability[] }
      setSlots({ state: 'ready', open: d.open, slots: d.slots ?? [] })
    })
    return () => {
      cancelled = true
    }
  }, [date, refresh])

  const need = partySize ? tablesFor(partySize) : 1
  const readySlots = slots.state === 'ready' ? slots.slots : []
  const anyFits = readySlots.some((s) => s.free_tables >= need)

  // Si la hora elegida deja de caber (otro grupo o se llenó), se quita.
  useEffect(() => {
    if (time && slots.state === 'ready' && !slots.slots.some((s) => s.time === time && s.free_tables >= need)) {
      setTime('')
    }
  }, [slots, time, need])

  function scrollTo(ref: React.RefObject<HTMLDivElement | null>) {
    requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const [tried, setTried] = useState(false)
  const invalid = {
    name: name.trim().length < 2,
    phone: phone.replace(/\D/g, '').length < 6,
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),
  }
  const showErr = (k: keyof typeof invalid) => tried && invalid[k]

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (isPending || !partySize || !date || !time) return
    const firstBad = (Object.keys(invalid) as (keyof typeof invalid)[]).find((k) => invalid[k])
    if (firstBad) {
      setTried(true)
      document.getElementById(firstBad)?.focus()
      return
    }
    setError(null)
    startTransition(async () => {
      const result = await createReservationAction({ date, time, partySize, name, phone, email, notes, tags, lang, website })
      if (result.ok) {
        setDone({ id: result.id })
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        setError(result.error)
        if (result.error === 'full' || result.error === 'closed' || result.error === 'past') {
          setTime('')
          setRefresh((n) => n + 1)
          scrollTo(timeRef)
        }
      }
    })
  }

  function downloadIcs() {
    if (!partySize) return
    const ics = buildIcs({
      date,
      time,
      partySize,
      title: `${t.done.calendarTitle} (${t.party.people(partySize)})`,
      location: `${RESTAURANT.fullName}, ${RESTAURANT.address}`,
      uid: done?.id || `${date}-${time}`,
    })
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'el-pirata-reserva.ics'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (done && partySize) {
    return (
      <div className="flex flex-col gap-6 py-2" role="status">
        <div className="space-y-3">
          <h3 className="font-serif text-3xl text-card-foreground">{t.done.title}</h3>
          <p className="text-pretty text-lg">{t.done.text(name.trim(), t.party.people(partySize), formatLongDate(date, lang), time)}</p>
          <p className="text-sm text-muted-foreground">{t.done.noEmail}</p>
          <p className="text-sm">
            {t.done.ref}: <span className="font-mono text-base font-semibold tracking-wide">{done.id.slice(0, 8).toUpperCase()}</span>
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button type="button" onClick={downloadIcs}>
            {t.done.calendar}
          </Button>
          <a className={buttonVariants({ variant: 'outline' })} href={RESTAURANT.maps} target="_blank" rel="noopener noreferrer">
            {t.done.directions}
          </a>
        </div>
        <a className="text-sm font-medium underline underline-offset-4 hover:text-primary" href={RESTAURANT.whatsapp} target="_blank" rel="noopener noreferrer">
          {t.done.change}
        </a>
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => {
            setDone(null)
            setTime('')
            setDate('')
            setPartySize(null)
            setNotes('')
            setTags([])
          }}
        >
          {t.done.another}
        </Button>
      </div>
    )
  }

  const lunch = readySlots.filter((s) => s.time < '17:00')
  const dinner = readySlots.filter((s) => s.time >= '17:00')

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8" noValidate>
      {/* 1. Personas */}
      <fieldset className="min-w-0 flex flex-col gap-3">
        <legend className="mb-3 font-serif text-xl">
          <span className="text-primary">1.</span> {t.steps.party}
        </legend>
        <div className="grid max-w-md grid-cols-4 gap-2">
          {Array.from({ length: MAX_ONLINE_PARTY }, (_, i) => i + 1).map((n) => (
            <Choice
              key={n}
              selected={partySize === n}
              onClick={() => {
                setPartySize(n)
                if (!date) scrollTo(dateRef)
              }}
              label={t.party.people(n)}
            >
              <span className="text-lg tabular-nums">{n}</span>
            </Choice>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {t.party.bigGroup}{' '}
          <a className="font-medium text-foreground underline underline-offset-4 hover:text-primary" href={RESTAURANT.whatsapp} target="_blank" rel="noopener noreferrer">
            {t.party.bigGroupLink}
          </a>
        </p>
      </fieldset>

      {/* 2. Día */}
      {partySize && (
        <div ref={dateRef} className="scroll-mt-6">
          <fieldset className="min-w-0 flex flex-col gap-3">
            <legend className="mb-3 font-serif text-xl">
              <span className="text-primary">2.</span> {t.steps.date}
            </legend>
            {daysError ? (
              <p className="text-sm text-destructive">{t.time.error}</p>
            ) : !openDays ? (
              <p className="text-sm text-muted-foreground">{t.date.loading}</p>
            ) : (
              <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2">
                {days.map((d) => {
                  const open = openDays.has(d)
                  const f = formatShortDay(d, lang)
                  return (
                    <Choice
                      key={d}
                      disabled={!open}
                      selected={date === d}
                      onClick={() => {
                        setDate(d)
                        setTime('')
                        scrollTo(timeRef)
                      }}
                      label={`${formatLongDate(d, lang)}${open ? '' : `, ${t.date.closed}`}`}
                      className="min-w-[4.5rem] snap-start flex-col py-2"
                    >
                      <span className="text-xs capitalize">{f.weekday}</span>
                      <span className="text-xl tabular-nums leading-tight">{f.day}</span>
                      <span className="text-xs">{open ? f.month : t.date.closed}</span>
                    </Choice>
                  )
                })}
              </div>
            )}
            <div className="flex items-center gap-3">
              <Label htmlFor="other-date" className="text-sm font-normal text-muted-foreground">
                {t.date.pickOther}
              </Label>
              <Input
                id="other-date"
                type="date"
                className="h-11 w-auto"
                min={today}
                max={addDaysISO(today, 120)}
                value={date && !days.includes(date) ? date : ''}
                onChange={(e) => {
                  if (!e.target.value) return
                  setDate(e.target.value)
                  setTime('')
                  scrollTo(timeRef)
                }}
              />
            </div>
          </fieldset>
        </div>
      )}

      {/* 3. Hora */}
      {partySize && date && (
        <div ref={timeRef} className="scroll-mt-6">
          <fieldset className="min-w-0 flex flex-col gap-3">
            <legend className="mb-3 font-serif text-xl">
              <span className="text-primary">3.</span> {t.steps.time}{' '}
              <span className="text-base text-muted-foreground">{formatLongDate(date, lang)}</span>
            </legend>
            {slots.state === 'loading' || slots.state === 'idle' ? (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {t.time.loading}
              </p>
            ) : slots.state === 'error' ? (
              <p className="text-sm text-destructive">{t.time.error}</p>
            ) : !slots.open ? (
              <p className="text-sm">{t.errors.closed}</p>
            ) : !anyFits ? (
              <p className="text-sm">
                {t.time.noneLeft}{' '}
                <a className="font-medium underline underline-offset-4" href={RESTAURANT.phoneHref}>
                  {RESTAURANT.phoneDisplay}
                </a>
              </p>
            ) : (
              <>
                {[
                  { title: t.time.lunch, list: lunch },
                  { title: t.time.dinner, list: dinner },
                ]
                  .filter((g) => g.list.length > 0)
                  .map((g) => (
                    <div key={g.title} className="flex flex-col gap-2">
                      <span className="text-sm font-medium text-muted-foreground">{g.title}</span>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {g.list.map((s) => {
                          const fits = s.free_tables >= need
                          const few = fits && s.free_tables - need < FEW_TABLES
                          const status = !fits ? t.time.full : few ? t.time.few : t.time.available
                          return (
                            <Choice
                              key={s.time}
                              disabled={!fits}
                              selected={time === s.time}
                              onClick={() => {
                                setTime(s.time)
                                scrollTo(detailsRef)
                              }}
                              label={`${s.time}, ${status}`}
                              className="flex-col py-2"
                            >
                              <span className="text-base tabular-nums">{s.time}</span>
                              {(few || !fits) && (
                                <span className={cn('text-xs', few && time !== s.time && 'font-semibold text-amber-800')}>{status}</span>
                              )}
                            </Choice>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                <p className="text-sm text-muted-foreground">{t.time.breakfastNote}</p>
              </>
            )}
          </fieldset>
        </div>
      )}

      {/* 4. Datos */}
      {partySize && date && time && (
        <div ref={detailsRef} className="scroll-mt-6">
          <fieldset className="min-w-0 flex flex-col gap-4">
            <legend className="mb-3 font-serif text-xl">
              <span className="text-primary">4.</span> {t.steps.details}
            </legend>
            <p className="rounded-md border border-primary/25 bg-primary/5 px-4 py-3 font-medium">
              {t.details.summary(t.party.people(partySize), formatLongDate(date, lang), time)}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="name" label={t.details.name} error={showErr('name') ? t.errors.name : undefined} className="sm:col-span-2">
                <Input id="name" className="h-11" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={120} aria-invalid={showErr('name') || undefined} aria-describedby={showErr('name') ? 'name-error' : undefined} />
              </Field>
              <Field id="phone" label={t.details.phone} hint={t.details.phoneHint} error={showErr('phone') ? t.errors.phone : undefined}>
                <Input id="phone" className="h-11" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required aria-invalid={showErr('phone') || undefined} aria-describedby={showErr('phone') ? 'phone-error phone-hint' : 'phone-hint'} />
              </Field>
              <Field id="email" label={t.details.email} hint={t.details.emailHint} error={showErr('email') ? t.errors.email : undefined}>
                <Input id="email" className="h-11" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required aria-invalid={showErr('email') || undefined} aria-describedby={showErr('email') ? 'email-error email-hint' : 'email-hint'} />
              </Field>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{t.details.preferences}</span>
              <div className="flex flex-wrap gap-2">
                {TAGS.map((tag) => {
                  const on = tags.includes(tag)
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setTags((prev) => (on ? prev.filter((x) => x !== tag) : [...prev, tag]))}
                      className={cn(
                        'min-h-11 rounded-md border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                        on ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background hover:border-primary/60',
                      )}
                    >
                      {t.details.tags[tag]}
                    </button>
                  )
                })}
              </div>
            </div>
            <Field id="notes" label={`${t.details.notes} ${t.details.optional}`}>
              <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t.details.notesPlaceholder} rows={3} maxLength={1000} />
            </Field>
            {/* Campo trampa para bots: oculto a personas y lectores de pantalla. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="website">Website</label>
              <input id="website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>
            {error && (
              <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {t.errors[error]}
              </p>
            )}
            <Button type="submit" size="lg" disabled={isPending} className="h-12 w-full">
              {isPending ? t.details.submitting : t.details.submit}
            </Button>
            <p className="text-xs text-muted-foreground">{t.details.privacy}</p>
          </fieldset>
        </div>
      )}
    </form>
  )
}

/** Si faltan las claves de Supabase, se muestra el aviso de error en vez de romper la página. */
function safeClient() {
  try {
    return createClient()
  } catch {
    return null
  }
}

function Choice({
  selected,
  disabled,
  onClick,
  label,
  className,
  children,
}: {
  selected: boolean
  disabled?: boolean
  onClick: () => void
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={label}
      className={cn(
        'flex min-h-11 items-center justify-center rounded-md border px-3 font-medium transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        'disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-50',
        selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background text-foreground hover:border-primary/60 hover:bg-secondary',
        className,
      )}
    >
      {children}
    </button>
  )
}

function Field({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <span id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </span>
      )}
      {hint && (
        <span id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </span>
      )}
    </div>
  )
}
