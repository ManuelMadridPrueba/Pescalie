import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BookingPage } from '@/components/booking-page'
import { DICTS, type Lang } from '@/lib/i18n'

// Español vive en «/»; aquí solo inglés y alemán.
const OTHER_LANGS = ['en', 'de'] as const
const isOther = (l: string): l is Exclude<Lang, 'es'> => (OTHER_LANGS as readonly string[]).includes(l)

export const dynamicParams = false

export function generateStaticParams() {
  return OTHER_LANGS.map((lang) => ({ lang }))
}

export async function generateMetadata({ params }: PageProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params
  if (!isOther(lang)) return {}
  return {
    title: DICTS[lang].metaTitle,
    description: DICTS[lang].metaDescription,
    alternates: { canonical: `/${lang}`, languages: { es: '/', en: '/en', de: '/de', 'x-default': '/' } },
  }
}

export default async function LangPage({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params
  if (!isOther(lang)) notFound()
  return <BookingPage lang={lang} />
}
