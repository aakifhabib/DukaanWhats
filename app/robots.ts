import type { MetadataRoute } from 'next'
import { getSiteOrigin } from '@/lib/siteUrl'

export const dynamic = 'force-dynamic'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const origin = await getSiteOrigin()
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/dashboard', '/api', '/auth', '/reset-password'] }],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  }
}
