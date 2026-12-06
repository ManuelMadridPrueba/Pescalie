import { RootHtml, rootMetadata, rootViewport } from '@/components/root-html'

export const metadata = rootMetadata
export const viewport = rootViewport

export default function SpanishRootLayout({ children }: { children: React.ReactNode }) {
  return <RootHtml lang="es">{children}</RootHtml>
}
