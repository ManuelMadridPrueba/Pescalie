import type { MetadataRoute } from 'next'

const BASE = 'https://reservas.pescalie.com'

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = { es: `${BASE}/`, en: `${BASE}/en`, de: `${BASE}/de` }
  return [
    { url: `${BASE}/`, alternates: { languages } },
    { url: `${BASE}/en`, alternates: { languages } },
    { url: `${BASE}/de`, alternates: { languages } },
  ]
}
