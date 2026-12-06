import type { Metadata } from 'next'
import { BookingPage } from '@/components/booking-page'
import { DICTS } from '@/lib/i18n'

export const metadata: Metadata = {
  title: DICTS.es.metaTitle,
  description: DICTS.es.metaDescription,
  alternates: { canonical: '/', languages: { es: '/', en: '/en', de: '/de', 'x-default': '/' } },
}

export default function HomePage() {
  return <BookingPage lang="es" />
}
