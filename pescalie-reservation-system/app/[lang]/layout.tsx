import { RootHtml, rootMetadata, rootViewport } from '@/components/root-html'

export const metadata = rootMetadata
export const viewport = rootViewport

export default async function LangRootLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params
  return <RootHtml lang={lang === 'en' || lang === 'de' ? lang : 'es'}>{children}</RootHtml>
}
