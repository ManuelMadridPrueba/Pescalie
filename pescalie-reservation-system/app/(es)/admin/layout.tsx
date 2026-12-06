import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Panel del equipo · El Pirata',
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return children
}
