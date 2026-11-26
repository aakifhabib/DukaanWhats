import { headers } from 'next/headers'

/**
 * Get the canonical site origin for the current request (e.g. "https://dukaanwhats.pk"
 * or "https://dukaanwhats.wuaze.com"). Falls back to NEXT_PUBLIC_SITE_URL or a
 * production default when headers are unavailable (build time, etc.).
 */
export async function getSiteOrigin(): Promise<string> {
  // Allow explicit override via env (useful for preview deployments / alternate domains)
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')
  }
  try {
    const h = await headers()
    const host = h.get('x-forwarded-host') ?? h.get('host')
    const proto = h.get('x-forwarded-proto') ?? 'https'
    if (host) {
      return `${proto.split(',')[0].trim()}://${host.split(',')[0].trim()}`
    }
  } catch {
    // headers() may throw at build time or in static generation; fall through.
  }
  return 'https://dukaanwhats.pk'
}

/**
 * Client-side: return the origin the page is currently running on.
 */
export function getClientOrigin(): string {
  if (typeof window === 'undefined') return 'https://dukaanwhats.pk'
  return window.location.origin
}

/**
 * Client-side: return the display host (e.g. "dukaanwhats.pk" or "dukaanwhats.wuaze.com").
 */
export function getClientHost(): string {
  if (typeof window === 'undefined') return 'dukaanwhats.pk'
  return window.location.host
}
