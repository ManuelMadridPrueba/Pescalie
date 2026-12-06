import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Fraunces, Geist, Geist_Mono } from 'next/font/google'
import { Toaster } from '@/components/ui/sonner'
import '@/app/globals.css'

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
})

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
})

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
})

export const rootMetadata: Metadata = {
  metadataBase: new URL('https://reservas.pescalie.com'),
  title: 'Reservar mesa · El Pirata, Castillo del Romeral',
  description:
    'Reserva tu mesa en el Restaurante Cofradía de Pescadores El Pirata, en Castillo del Romeral.',
}

export const rootViewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#1d2236',
}

/** <html> y <body> comunes a las dos plantillas raíz: español en «/» e inglés/alemán en «/[lang]». */
export function RootHtml({ lang, children }: { lang: string; children: React.ReactNode }) {
  return (
    <html
      lang={lang}
      className={`bg-background ${geistSans.variable} ${geistMono.variable} ${fraunces.variable}`}
    >
      <body className="font-sans antialiased">
        {children}
        <Toaster position="top-center" richColors />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
