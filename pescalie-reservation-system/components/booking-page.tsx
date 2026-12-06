import Image from 'next/image'
import Link from 'next/link'
import { ReservationForm } from '@/components/reservation-form'
import { TerraceRequestForm } from '@/components/terrace-request-form'
import { DICTS, LANGS, RESTAURANT, homePath, type Lang } from '@/lib/i18n'

const LANG_NAMES: Record<Lang, string> = { es: 'Español', en: 'English', de: 'Deutsch' }

export function BookingPage({ lang }: { lang: Lang }) {
  const t = DICTS[lang]
  return (
    <div lang={lang} className="min-h-dvh bg-background">
      <header className="border-b border-border bg-foreground text-background">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-2">
          <a href={`${RESTAURANT.web}/${lang}`} className="flex min-h-11 items-center gap-3 font-serif text-xl" aria-label={t.footer.back}>
            <Image src="/logo-el-pirata.png" alt="" width={60} height={42} className="h-9 w-auto" />
            El Pirata
          </a>
          <nav aria-label={t.languages}>
            <ul className="flex gap-1 text-sm">
              {LANGS.map((l) => (
                <li key={l}>
                  <Link
                    href={homePath(l)}
                    hrefLang={l}
                    lang={l}
                    title={LANG_NAMES[l]}
                    aria-current={l === lang ? 'true' : undefined}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-transparent px-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-background aria-[current=true]:border-background"
                  >
                    {l}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative isolate">
          <div className="relative aspect-[16/7] max-h-[340px] w-full overflow-hidden sm:aspect-[16/5]">
            <Image src="/el-pirata-salon.jpg" alt="" fill priority sizes="100vw" className="object-cover object-[center_60%]" />
          </div>
          <div className="mx-auto max-w-3xl px-5 pt-8">
            <h1 className="text-balance font-serif text-4xl leading-tight text-foreground sm:text-5xl">{t.heroTitle}</h1>
            <p className="mt-3 max-w-xl text-pretty text-lg text-muted-foreground">{t.heroLead}</p>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">{t.hoursNote}</p>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 py-8 pb-16" aria-label={t.formTitle}>
          <div className="rounded-lg border border-border bg-card p-5 sm:p-8">
            <ReservationForm lang={lang} />
          </div>
          {/* Eventos en la terraza superior: solicitud que el restaurante confirma después. */}
          <div className="mt-6">
            <TerraceRequestForm lang={lang} />
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:justify-between">
          <p>
            {RESTAURANT.fullName}
            <br />
            {RESTAURANT.address}
            <br />
            {t.footer.phone}:{' '}
            <a className="font-medium text-foreground underline underline-offset-4" href={RESTAURANT.phoneHref}>
              {RESTAURANT.phoneDisplay}
            </a>
          </p>
          <p className="flex flex-col gap-1 sm:items-end">
            <a className="underline underline-offset-4 hover:text-foreground" href={`${RESTAURANT.web}/${lang}`}>
              {t.footer.back}
            </a>
            <Link className="underline underline-offset-4 hover:text-foreground" href="/admin">
              {t.footer.staff}
            </Link>
            <span>{t.footer.poweredBy}</span>
          </p>
        </div>
      </footer>
    </div>
  )
}
