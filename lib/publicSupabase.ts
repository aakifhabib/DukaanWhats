/**
 * Public (anonymous) Supabase client for storefront use.
 *
 * Uses the publishable/anon key with NO session persistence so visitors who
 * happen to also be signed-in sellers don't leak their authenticated session
 * into public store pages, and stale JWTs from prior logins can never interfere
 * with order placement.
 */
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!

export const publicSupabase = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    storageKey: 'dw-public-auth',
  },
})

/**
 * Normalize a Pakistani/International WhatsApp number for wa.me links.
 *
 * Handles:
 *   "03001234567"  -> "923001234567"
 *   "3001234567"   -> "923001234567"   (missing leading 0, Pakistani mobile)
 *   "+923001234567" -> "923001234567"
 *   "00923001234567" -> "923001234567"
 */
export function normalizeWhatsappNumber(raw: unknown): string {
  const digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('00')) return digits.slice(2)
  if (digits.startsWith('0') && digits.length >= 10 && digits.length <= 11) return `92${digits.slice(1)}`
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`
  return digits
}
