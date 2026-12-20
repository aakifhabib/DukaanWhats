'use client'
import { useEffect, useMemo, useState } from 'react'
import { PremiumThemeRenderer } from '@/components/PremiumThemeRenderer'
import { StandardTheme } from '@/components/StandardTheme'
import { STORE_THEMES, getTheme } from '@/lib/storeThemes'
import Link from 'next/link'
import { StoreLocaleProvider, StoreLanguageToggle, useStoreLocale } from '@/lib/storeLocale'
import { OrderCheckoutModal } from '@/components/OrderCheckoutModal'
import { publicSupabase, normalizeWhatsappNumber } from '@/lib/publicSupabase'

export type Product = {
  id: string
  name: string
  price: number
  image_url: string
  image_urls?: string[]
  description?: string
  category?: string
  user_id: string
  original_price?: number
  stock?: number
  sizes?: string[]
  colors?: string[]
  selectedSize?: string
  selectedColor?: string
  created_at?: string
}

// Columns guaranteed to exist (used in the final fallback when newer columns
// have not been migrated yet on some databases).
const BASE_PROFILE_COLUMNS = 'id,business_name,store_slug,whatsapp_number,store_theme,current_plan,premium_custom'
// Optional columns added later — queries must gracefully fall back if they're missing.
const OPTIONAL_PROFILE_COLUMNS = 'instagram'
const STORE_SETTINGS_COLUMNS = 'store_language,delivery_enabled,delivery_fee,delivery_areas,pickup_enabled,cod_enabled,cod_details,seo_title,seo_description'
const PUBLIC_PRODUCT_COLUMNS = 'id,user_id,name,price,stock,image_url,image_urls,created_at,description,category,sizes,colors,original_price'

// Basic/Advanced themes render through StandardTheme — a polished, mobile-first
// layout that sits above the legacy plain look but below PremiumThemeRenderer.
// Dashboard imports this for theme-editor previews.
export const BasicTheme = StandardTheme

export default function StorePageClient({ slug }: { slug: string }) {
  const [profile, setProfile] = useState<any>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [cart, setCart] = useState<Product[]>([])
  const [showCart, setShowCart] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setLoadError('')
      try {
        // Try a single query with ALL known columns first. If optional columns
        // (instagram, store-growth settings) haven't been added to the schema yet,
        // fall back to the guaranteed base columns and fill in sensible defaults.
        const allColumns = `${BASE_PROFILE_COLUMNS},${OPTIONAL_PROFILE_COLUMNS},${STORE_SETTINGS_COLUMNS}`
        let prof: any = null
        let settingsFailed = false
        const first = await publicSupabase.from('profiles').select(allColumns).eq('store_slug', slug).maybeSingle()
        if (first.error) {
          settingsFailed = true
          // Second attempt: just the base columns (no optional, no settings).
          const fallback = await publicSupabase.from('profiles').select(BASE_PROFILE_COLUMNS).eq('store_slug', slug).maybeSingle()
          if (fallback.error) throw fallback.error
          prof = fallback.data
        } else {
          prof = first.data
        }
        if (!prof) { if (active) setProfile(null); return }
        const storeProfile = {
          delivery_enabled: false,
          delivery_fee: 0,
          delivery_areas: [] as string[],
          pickup_enabled: true,
          cod_enabled: true,
          cod_details: 'Confirm payment details on WhatsApp.',
          store_language: 'en' as 'en' | 'ur',
          seo_title: null as string | null,
          seo_description: null as string | null,
          instagram: null as string | null,
          ...prof,
          store_growth_ready: !settingsFailed,
        }
        const { data: prods, error: productsError } = await publicSupabase.from('products').select(PUBLIC_PRODUCT_COLUMNS).eq('user_id', prof.id).order('created_at', { ascending: false })
        if (productsError) throw productsError
        if (!active) return
        setProfile(storeProfile)
        setProducts(prods || [])
        void fetch('/api/analytics/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ store_slug: slug, event_type: 'store_view' }) }).catch(() => {})
      } catch (error: any) {
        console.error('Store could not be loaded:', error)
        if (active) {
          setProfile(null)
          setLoadError(error?.message || 'This store could not be loaded. Please try again.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    if (slug) void load()
    return () => { active = false }
  }, [slug, reloadKey])

  const track = async (type: string, productId?: string) => {
    try {
      await fetch('/api/analytics/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ store_slug: slug, event_type: type, product_id: productId }) })
    } catch {}
  }

  const onAdd = (product: Product, quantity = 1) => {
    setCart(prev => [...prev, ...Array(quantity).fill(product)])
    track('add_to_cart', product.id)
  }
  const onOpen = (product: Product) => { setSelectedProduct(product); track('product_view', product.id) }
  const onRemove = (index: number) => setCart(prev => prev.filter((_, i) => i !== index))
  const finishOrder = () => {
    const quantities = new Map<string, number>()
    cart.forEach(item => quantities.set(item.id, (quantities.get(item.id) || 0) + 1))
    setProducts(previous => previous.map(product => quantities.has(product.id) && product.stock != null ? { ...product, stock: Math.max(0, Number(product.stock) - (quantities.get(product.id) || 0)) } : product))
    setCart([])
    setShowCart(false)
  }

  if (loading) return <div className="min-h-screen bg-[#F8F7F5] grid place-items-center" role="status" aria-label="Loading store"><div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" /></div>
  if (loadError) return <main className="min-h-screen grid place-items-center bg-[#F8F7F5] p-5"><section className="w-full max-w-md rounded-3xl border bg-white p-7 text-center"><h1 className="text-xl font-black">This store could not load</h1><p role="alert" className="mt-2 text-sm leading-6 text-zinc-500">Please check your connection and try again. {loadError}</p><div className="mt-5 flex justify-center gap-2"><button type="button" onClick={() => setReloadKey(key => key + 1)} className="h-10 rounded-full bg-black px-5 text-xs font-bold text-white">Try again</button><Link href="/" className="inline-flex h-10 items-center rounded-full border px-5 text-xs font-bold">Go home</Link></div></section></main>
  if (!profile) return <main className="min-h-screen grid place-items-center bg-[#F8F7F5] p-5"><div className="text-center"><h1 className="font-black text-[20px]">Store not found</h1><p className="mt-2 text-[12px] opacity-60">We couldn’t find a store at /s/{slug}</p><Link href="/" className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-black px-5 text-[12px] font-bold text-white">Go home</Link></div></main>

  const themeId = profile?.store_theme || 'classic'
  const isPremium = ['spike-premium', 'shoe-app-premium', 'trenzo-luxury', 'sleek-beige', 'sleek-dark', 'sleek-editorial', 'saffron-table', 'atelier-bloom', 'mono-market', 'noir-gilt', 'kicks-3d', 'vert-slide', 'aero-drift'].includes(themeId)
  const enrichedProfile = { ...profile, premium_custom: profile?.premium_custom || {}, business_name: profile.business_name, whatsapp_number: profile.whatsapp_number }
  const onCheckout = () => { setShowCart(false); setCheckoutOpen(true) }
  const rendererProps = { themeId, profile: enrichedProfile, products, cart, setShowCart, onAdd, onOpen, track, selectedProduct, setSelectedProduct, onRemove, onCheckout }
  const storeView = isPremium
    ? <PremiumThemeRenderer {...rendererProps} />
    : <BasicTheme profile={enrichedProfile} products={products} cart={cart} onAdd={onAdd} onOpen={onOpen} onRemove={onRemove} showCart={showCart} setShowCart={setShowCart} selectedProduct={selectedProduct} setSelectedProduct={setSelectedProduct} onCheckout={onCheckout} track={track} />
  // Kicks 3D is designed as an English-only dark sneaker-drop theme — do not
  // show the Urdu language toggle on it; force English.
  const hideLanguageToggle = themeId === 'kicks-3d'
  const effectiveLanguage = hideLanguageToggle ? 'en' as const : (profile.store_language === 'ur' ? 'ur' : 'en')
  return <StoreLocaleProvider key={slug} initialLanguage={effectiveLanguage}>
    {storeView}
    {!hideLanguageToggle && <StoreLanguageToggle />}
    {checkoutOpen && <OrderCheckoutModal profile={enrichedProfile} cart={cart} onClose={() => setCheckoutOpen(false)} onSuccess={finishOrder} track={track} />}
  </StoreLocaleProvider>
}
