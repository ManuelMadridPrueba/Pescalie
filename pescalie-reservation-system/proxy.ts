import { updateSession } from '@/lib/supabase/proxy'
import { type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

// Solo el panel necesita la sesión de Supabase; las páginas públicas no pasan por aquí.
export const config = {
  matcher: ['/admin/:path*'],
}
