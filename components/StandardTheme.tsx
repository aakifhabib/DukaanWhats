'use client'

import { useEffect, useMemo, useState } from 'react'
import { getTheme } from '@/lib/storeThemes'
import { useStoreLocale } from '@/lib/storeLocale'
import { normalizeWhatsappNumber } from '@/lib/publicSupabase'
import type { Product } from '@/app/s/[slug]/StorePageClient'

const money = (value: number) => `Rs. ${new Intl.NumberFormat('en-PK').format(Math.round(Number(value) || 0))}`
const primaryImage = (p: Partial<Product> & { image_url?: string; image_urls?: string[] }): string => {
  if (p.image_url) return p.image_url
  if (Array.isArray(p.image_urls) && p.image_urls.length && typeof p.image_urls[0] === 'string') return p.image_urls[0]
  return ''
}

/** Parse #rgb / #rrggbb into [r,g,b] in 0..255. */
const parseHex = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '').trim()
  if (h.length === 3) return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)]
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}
/** sRGB luminance 0..1 (per WCAG). Dark if < 0.45. */
const luminance = (hex: string) => {
  const [r, g, b] = parseHex(hex).map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const mix = (hex: string, other: string, ratio: number) => {
  const a = parseHex(hex), b = parseHex(other)
  const c = a.map((v, i) => Math.round(v * (1 - ratio) + b[i] * ratio))
  return `#${c.map(v => v.toString(16).padStart(2, '0')).join('')}`
}
const withAlpha = (hex: string, a: number) => {
  const [r, g, b] = parseHex(hex)
  return `rgba(${r},${g},${b},${a})`
}

export function StandardTheme({
  profile, products, cart, onAdd, onOpen, onRemove, setShowCart, showCart,
  selectedProduct, setSelectedProduct, onCheckout, track, previewMode = false,
}: {
  profile: any
  products: Product[]
  cart: Product[]
  onAdd: (product: Product, quantity?: number) => void
  onOpen: (product: Product) => void
  onRemove: (index: number) => void
  setShowCart: (open: boolean) => void
  showCart: boolean
  selectedProduct: Product | null
  setSelectedProduct: (product: Product | null) => void
  onCheckout: () => void
  track: (eventType: string, productId?: string) => Promise<void>
  previewMode?: boolean
}) {
  const { t } = useStoreLocale()
  const theme = getTheme(profile?.store_theme) || getTheme('clothing-noor')
  const colors = theme.colors
  const dark = luminance(colors.bg) < 0.45
  // Derived palette: subtle elevations and glows tuned to dark/light.
  const surface = {
    cardElevated: dark ? mix(colors.card, colors.bg, 0.35) : colors.card,
    cardHover: dark ? mix(colors.card, colors.text, 0.06) : mix(colors.card, colors.text, 0.02),
    softBorder: dark ? withAlpha(colors.text, 0.09) : colors.border,
    hairline: dark ? withAlpha(colors.text, 0.06) : withAlpha(colors.text, 0.06),
    headerBg: dark ? withAlpha(colors.bg, 0.72) : `${colors.bg}e8`,
    heroGlow: dark ? withAlpha(colors.accent, 0.35) : withAlpha(colors.accent, 0.2),
    heroGlow2: dark ? withAlpha(colors.accent, 0.18) : withAlpha(colors.accent, 0.1),
    chipBg: dark ? withAlpha(colors.text, 0.06) : colors.card,
    chipActiveBg: colors.text,
    badgeBg: dark ? colors.accent : colors.accent,
    badgeText: dark ? '#0A0A0A' : colors.text,
    inputBg: dark ? withAlpha(colors.text, 0.04) : 'transparent',
    inputBorder: dark ? withAlpha(colors.text, 0.1) : colors.border,
    placeholderFog: dark ? withAlpha(colors.text, 0.35) : withAlpha(colors.text, 0.4),
    imageFallback: dark ? withAlpha(colors.text, 0.08) : withAlpha(colors.text, 0.05),
    cardShadow: dark
      ? '0 1px 0 rgba(255,255,255,0.04) inset, 0 10px 30px -12px rgba(0,0,0,0.7)'
      : '0 1px 0 rgba(255,255,255,0.6) inset, 0 6px 18px -10px rgba(0,0,0,0.12)',
    cardShadowHover: dark
      ? '0 1px 0 rgba(255,255,255,0.06) inset, 0 22px 44px -16px rgba(0,0,0,0.85), 0 0 0 1px ' + withAlpha(colors.accent, 0.25)
      : '0 1px 0 rgba(255,255,255,0.7) inset, 0 16px 32px -14px rgba(0,0,0,0.2)',
    heroScrim: dark
      ? 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.5) 40%, rgba(0,0,0,0) 75%)'
      : 'linear-gradient(to top, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.25) 45%, rgba(0,0,0,0) 75%)',
    modalBackdrop: dark ? 'rgba(0,0,0,0.75)' : 'rgba(0,0,0,0.55)',
    toastBg: dark ? colors.card : colors.text,
    toastText: dark ? colors.text : colors.bg,
    toastBorder: dark ? withAlpha(colors.accent, 0.35) : 'transparent',
    dotPattern: dark
      ? `radial-gradient(circle at 1px 1px, ${withAlpha(colors.text, 0.06)} 1px, transparent 0)`
      : `radial-gradient(circle at 1px 1px, ${withAlpha(colors.text, 0.06)} 1px, transparent 0)`,
  }
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const [sort, setSort] = useState('featured')
  const [notice, setNotice] = useState('')
  const [selectedSize, setSelectedSize] = useState('')
  const [selectedColor, setSelectedColor] = useState('')

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map(p => (p.category || '').trim()).filter(Boolean) as string[]))],
    [products],
  )
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const rows = products.filter(
      p => (activeCategory === 'All' || p.category === activeCategory) &&
        (!q || `${p.name} ${p.category || ''} ${p.description || ''}`.toLowerCase().includes(q)),
    )
    if (sort === 'low') rows.sort((a, b) => a.price - b.price)
    if (sort === 'high') rows.sort((a, b) => b.price - a.price)
    if (sort === 'newest') rows.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    return rows
  }, [products, query, activeCategory, sort])

  const total = cart.reduce((sum, item) => sum + (Number(item.price) || 0), 0)
  const cartCount = cart.length
  const whatsappNumber = normalizeWhatsappNumber(profile?.whatsapp_number)
  const storeName = profile?.business_name || 'My store'
  const initial = String(storeName).trim().charAt(0).toUpperCase()
  const supportsOnlineCheckout = profile?.current_plan === 'advanced' || profile?.current_plan === 'premium'
  const featured = products[0]

  useEffect(() => { setSelectedSize(''); setSelectedColor('') }, [selectedProduct?.id])
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(''), 2200)
    return () => window.clearTimeout(id)
  }, [notice])

  const addToCart = (product: Product, size = '', color = '') => {
    if (product.stock === 0) return
    if ((product.sizes?.length ?? 0) > 0 && !size) { setNotice(t('chooseSize')); return }
    if ((product.colors?.length ?? 0) > 0 && !color) { setNotice('Please choose a colour first'); return }
    onAdd({ ...product, selectedSize: size, selectedColor: color })
    setSelectedProduct(null)
    setNotice(`${product.name} added to your bag`)
  }

  const whatsappCheckout = () => {
    if (!whatsappNumber || cart.length === 0) return
    if (supportsOnlineCheckout) { onCheckout(); setShowCart(false); return }
    const counts = new Map<string, { product: Product; quantity: number }>()
    cart.forEach(product => {
      const key = `${product.id}|${product.selectedSize || ''}|${product.selectedColor || ''}`
      const e = counts.get(key)
      counts.set(key, { product, quantity: (e?.quantity || 0) + 1 })
    })
    const lines = [...counts.values()].map(({ product, quantity }) =>
      `• ${product.name}${product.selectedSize ? ` — Size ${product.selectedSize}` : ''}${product.selectedColor ? ` — ${product.selectedColor}` : ''} × ${quantity} — ${money(product.price * quantity)}`,
    )
    const fulfillment = [
      profile?.delivery_enabled ? `Delivery fee: ${money(Number(profile.delivery_fee) || 0)}${Array.isArray(profile.delivery_areas) && profile.delivery_areas.length ? ` · Areas: ${profile.delivery_areas.join(', ')}` : ''}` : '',
      profile?.pickup_enabled ? 'Pickup available' : '',
    ].filter(Boolean).join('\n')
    const payment = profile?.cod_enabled === false ? 'Payment: confirm with seller' : `Cash on delivery: ${profile?.cod_details || 'Confirm on WhatsApp'}`
    const message = `Hi ${storeName}! I'd like to order:\n\n${lines.join('\n')}\n\nSubtotal: ${money(total)}${fulfillment ? `\n${fulfillment}` : ''}\n${payment}`
    cart.forEach(item => void track('whatsapp_click', item.id))
    window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer')
  }

  const instagramHandle = profile?.instagram ? String(profile.instagram).replace(/^@/, '') : ''
  const onSale = (p: Product) => Boolean(p.original_price && p.original_price > p.price)

  return (
    <div className="min-h-screen antialiased" style={{ background: colors.bg, backgroundImage: surface.dotPattern, backgroundSize: "28px 28px", color: colors.text }}>
      {/* Top accent bar */}
      <div className={dark ? "h-[3px] shadow-[0_0_18px_rgba(0,0,0,0.4)]" : "h-[3px]"} style={{ background: `linear-gradient(90deg, ${colors.accent}, ${withAlpha(colors.accent,0.7)}, ${colors.accent})` }} />

      {/* Header */}
      <header className="sticky top-0 z-40 border-b backdrop-blur-xl" style={{ background: surface.headerBg, borderColor: surface.softBorder }}>
        <div className={`mx-auto flex ${previewMode ? 'h-11' : 'h-16'} max-w-6xl items-center justify-between gap-3 px-4 sm:px-6`}>
          <a href="#top" className="flex min-w-0 items-center gap-3">
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black"
              style={{ background: colors.text, color: colors.bg }}
              aria-hidden
            >{initial}</span>
            <span className="truncate text-[15px] font-extrabold tracking-[-0.03em] sm:text-base">{storeName}</span>
          </a>
          <div className="flex items-center gap-2">
            {instagramHandle && !previewMode && (
              <a
                href={`https://instagram.com/${instagramHandle}`}
                target="_blank" rel="noreferrer"
                className="hidden h-9 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-semibold transition hover:-translate-y-0.5 sm:inline-flex"
                style={{ borderColor: surface.softBorder }}
              >
                Instagram <span aria-hidden>↗</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setShowCart(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full pl-4 pr-1.5 text-[11px] font-bold transition hover:-translate-y-0.5"
              style={{ background: colors.text, color: colors.bg, boxShadow: dark ? `0 6px 18px -6px ${withAlpha(colors.text,0.4)}` : "none" }}
              aria-label={`Open bag, ${cartCount} items`}
            >
              {t('bag')}
              <span
                className="grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[10px] font-bold"
                style={{ background: colors.accent, color: surface.badgeText, boxShadow: dark ? `0 0 10px ${withAlpha(colors.accent,0.45)}` : "none" }}
              >{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className={`mx-auto max-w-6xl px-4 sm:px-6 ${previewMode ? 'pb-6' : 'pb-24'}`}>
        {/* Hero */}
        {!previewMode && (
          <section className="relative overflow-hidden pt-10 sm:pt-14 lg:pt-16">
            <div
              className="pointer-events-none absolute -right-24 -top-16 h-72 w-72 rounded-full blur-3xl sm:h-96 sm:w-96"
              style={{ background: colors.accent, opacity: dark ? 0.45 : 0.2 }}
            />
            <div
              className="pointer-events-none absolute -left-16 bottom-0 h-56 w-56 rounded-full blur-3xl"
              style={{ background: colors.accent, opacity: dark ? 0.3 : 0.1 }}
            />
            <div className="relative grid items-center gap-10 lg:grid-cols-[1.1fr,0.9fr]">
              <div>
                <div
                  className="mb-5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em]"
                  style={{ borderColor: surface.softBorder, background: surface.chipBg }}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: colors.accent, boxShadow: dark ? `0 0 10px ${colors.accent}` : "none" }} />
                  {products.length} new items
                </div>
                <h1 className="text-[40px] font-black leading-[0.95] tracking-[-0.06em] sm:text-[56px] lg:text-[68px]">
                  {t('discover')}<br />
                  <span style={{ color: colors.accent }}>{storeName}.</span>
                </h1>
                <p className="mt-5 max-w-md text-[13.5px] leading-7 opacity-70 sm:text-sm">
                  {profile?.seo_description || t('intro')}
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href="#collection"
                    className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-[13px] font-bold transition hover:-translate-y-0.5"
                    style={{ background: colors.text, color: colors.bg, boxShadow: dark ? `0 10px 30px -8px ${withAlpha(colors.text,0.5)}` : "none" }}
                  >
                    {t('browse')} <span aria-hidden>↓</span>
                  </a>
                  {whatsappNumber && (
                    <a
                      href={`https://wa.me/${whatsappNumber}`}
                      target="_blank" rel="noreferrer"
                      className="inline-flex h-11 items-center gap-2 rounded-full border px-5 text-[13px] font-semibold transition hover:-translate-y-0.5"
                      style={{ borderColor: surface.softBorder }}
                    >
                      Chat on WhatsApp
                    </a>
                  )}
                </div>
                <div className="mt-8 flex flex-wrap items-center gap-4 text-[11px] font-semibold opacity-55">
                  {profile?.delivery_enabled && <span>✓ Delivery available</span>}
                  {profile?.pickup_enabled !== false && <span>✓ Pickup available</span>}
                  {profile?.cod_enabled !== false && <span>✓ Cash on delivery</span>}
                </div>
              </div>

              {/* Featured product hero card */}
              {featured && primaryImage(featured) && (
                <button
                  type="button"
                  onClick={() => onOpen(featured)}
                  className="group relative block aspect-[4/5] w-full max-w-md overflow-hidden rounded-[28px] text-left transition duration-500 hover:-translate-y-1 lg:ml-auto"
                  style={{ background: surface.cardElevated, boxShadow: dark ? "0 30px 60px -20px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.06)" : "0 18px 40px -16px rgba(0,0,0,0.25)" }}
                >
                  <img
                    src={primaryImage(featured)}
                    alt={featured.name}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 text-white" style={{ background: surface.heroScrim }}>
                    <div className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-80">
                      {featured.category || t('collection')}
                    </div>
                    <div className="mt-1 flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-lg font-black tracking-tight">{featured.name}</div>
                        <div className="text-sm font-semibold opacity-90">{money(featured.price)}</div>
                      </div>
                      <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg font-bold transition group-hover:scale-110"
                        style={{ background: colors.accent, color: surface.badgeText, boxShadow: dark ? `0 0 16px ${withAlpha(colors.accent,0.5)}` : "none" }}
                        aria-hidden
                      >+</span>
                    </div>
                  </div>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Toolbar */}
        <section id="collection" className={`scroll-mt-24 ${previewMode ? 'mt-3' : 'mt-12 sm:mt-16'}`}>
          <div className={`flex flex-col gap-4 ${previewMode ? 'py-2' : 'border-y py-5'} sm:flex-row sm:items-center sm:justify-between`} style={{ borderColor: surface.softBorder }}>
            <div>
              <h2 className={`${previewMode ? 'text-lg' : 'text-xl sm:text-2xl'} font-black tracking-[-0.04em]`}>{t('products')}</h2>
              <p className="mt-0.5 text-xs opacity-55">{filtered.length} {filtered.length === 1 ? 'item' : 'items'}</p>
            </div>
            <div className={`flex flex-col gap-2 sm:flex-row ${previewMode ? 'hidden' : ''}`}>
              <label className="sr-only" htmlFor="std-search">Search products</label>
              <input
                id="std-search" value={query} onChange={e => setQuery(e.target.value)}
                placeholder={t('search')}
                className="h-10 w-full rounded-full border px-4 text-[13px] outline-none transition focus:ring-2 sm:w-56"
                style={{ borderColor: surface.inputBorder, background: surface.inputBg, color: colors.text, ['--tw-ring-color' as any]: colors.accent, ['::placeholder' as any]: { color: surface.placeholderFog } }}
              />
              <label className="sr-only" htmlFor="std-sort">Sort</label>
              <select
                id="std-sort" value={sort} onChange={e => setSort(e.target.value)}
                className="h-10 rounded-full border px-4 text-[13px] outline-none"
                style={{ borderColor: surface.inputBorder, background: surface.inputBg, color: colors.text }}
              >
                <option value="featured">{t('featured')}</option>
                <option value="newest">{t('newest')}</option>
                <option value="low">{t('lowPrice')}</option>
                <option value="high">{t('highPrice')}</option>
              </select>
            </div>
          </div>

          {/* Categories */}
          {!previewMode && categories.length > 1 && (
            <div className="flex gap-2 overflow-x-auto py-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Categories">
              {categories.map(cat => {
                const active = activeCategory === cat
                return (
                  <button
                    key={cat} type="button" onClick={() => setActiveCategory(cat)} aria-pressed={active}
                    className="shrink-0 rounded-full px-4 py-2 text-[11px] font-bold tracking-wide transition"
                    style={{
                      border: `1px solid ${active ? colors.accent : surface.softBorder}`,
                      background: active ? colors.accent : surface.chipBg,
                      color: active ? (dark ? '#0A0A0A' : colors.text) : colors.text,
                      boxShadow: active ? (dark ? `0 0 16px ${withAlpha(colors.accent,0.45)}` : 'none') : 'none',
                    }}
                  >{cat}</button>
                )
              })}
            </div>
          )}

          {/* Product grid */}
          {filtered.length ? (
            <div className={`grid grid-cols-2 gap-x-3 ${previewMode ? 'gap-y-3 pt-2' : 'gap-y-8 pt-2'} sm:grid-cols-3 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4`}>
              {filtered.map((product, index) => {
                const sold = product.stock === 0
                return (
                  <article key={product.id} className="group min-w-0">
                    <button
                      type="button" onClick={() => onOpen(product)}
                      className="relative block w-full overflow-hidden rounded-2xl text-left transition duration-300 group-hover:-translate-y-1"
                      style={{ background: surface.cardElevated, boxShadow: surface.cardShadow }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = surface.cardShadowHover; (e.currentTarget as HTMLElement).style.background = surface.cardHover; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = surface.cardShadow; (e.currentTarget as HTMLElement).style.background = surface.cardElevated; }}
                      aria-label={`View ${product.name}`}
                    >
                      <div className="aspect-[4/5] overflow-hidden" style={{ background: dark ? '#000' : surface.imageFallback }}>
                        {primaryImage(product) ? (
                          <img
                            src={primaryImage(product)} alt={product.name}
                            loading={index < 4 ? 'eager' : 'lazy'}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.05]"
                          />
                        ) : (
                          <div className="grid h-full place-items-center text-xs opacity-40">{t('noImage')}</div>
                        )}
                      </div>
                      {onSale(product) && (
                        <span className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em]"
                              style={{ background: colors.accent, color: surface.badgeText, boxShadow: dark ? `0 0 12px ${withAlpha(colors.accent,0.55)}` : 'none' }}>{t('sale')}</span>
                      )}
                      {sold && (
                        <span className="absolute inset-0 grid place-items-center text-[10px] font-bold uppercase tracking-[0.22em] text-white" style={{ background: dark ? 'rgba(0,0,0,0.75)' : 'rgba(0,0,0,0.55)' }}>
                          {t('soldOut')}
                        </span>
                      )}
                    </button>
                    <div className="pt-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button type="button" onClick={() => onOpen(product)} className="block max-w-full truncate text-left text-[13px] font-bold leading-tight">
                            {product.name}
                          </button>
                          <div className="mt-1 text-[10px] uppercase tracking-[0.16em] opacity-50">{product.category || t('collection')}</div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-[12px] font-bold">{money(product.price)}</div>
                          {onSale(product) && <div className="text-[10px] opacity-40 line-through">{money(product.original_price!)}</div>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => ((product.sizes?.length ?? 0) > 0 || (product.colors?.length ?? 0) > 0) ? onOpen(product) : addToCart(product)}
                        disabled={sold}
                        className="mt-3 h-9 w-full rounded-xl border text-[11px] font-bold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                        style={{ borderColor: surface.softBorder }}
                      >
                        {sold ? t('soldOut') : `${t('addToBag')} +`}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="my-10 rounded-3xl border px-5 py-16 text-center" style={{ borderColor: surface.softBorder }}>
              <div className="text-xl font-black tracking-tight">{products.length ? t('noMatches') : t('comingSoon')}</div>
              <p className="mt-2 text-sm opacity-60">{products.length ? t('tryDifferent') : 'Check back soon for new drops.'}</p>
              {products.length > 0 && (
                <button type="button" onClick={() => { setQuery(''); setActiveCategory('All') }}
                        className="mt-5 text-sm font-bold underline underline-offset-4">{t('clearFilters')}</button>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t" style={{ borderColor: surface.softBorder }}>
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-8 text-center sm:flex-row sm:justify-between sm:text-left sm:px-6">
          <div className="flex items-center gap-2 text-xs font-semibold opacity-70">
            <span className="grid h-7 w-7 place-items-center rounded-lg text-[11px] font-black" style={{ background: colors.text, color: colors.bg }}>{initial}</span>
            {storeName}
          </div>
          <div className="text-[11px] opacity-55">
            {t('contactWhatsApp')}{profile?.whatsapp_number ? ` · ${profile.whatsapp_number}` : ''}
          </div>
        </div>
      </footer>

      {/* Toast */}
      {notice && (
        <div role="status"
             className="fixed bottom-6 left-1/2 z-[105] -translate-x-1/2 rounded-full px-5 py-2.5 text-[11px] font-semibold text-white shadow-2xl"
             style={{ background: surface.toastBg, color: surface.toastText, border: dark ? `1px solid ${surface.toastBorder}` : 'none', boxShadow: dark ? '0 20px 40px -12px rgba(0,0,0,0.7)' : '0 16px 32px rgba(0,0,0,0.18)' }}>
          {notice}
        </div>
      )}

      {/* Product detail modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-[95] grid place-items-center overflow-y-auto bg-black/55 p-3 backdrop-blur-sm sm:p-6"
             role="dialog" aria-modal="true" aria-label={`${selectedProduct.name} details`}
             style={{ background: surface.modalBackdrop }}
             onMouseDown={e => { if (e.target === e.currentTarget) setSelectedProduct(null) }}>
          <div className="relative my-auto w-full max-w-3xl overflow-hidden rounded-3xl md:grid md:grid-cols-2"
               style={{ background: colors.bg, color: colors.text, boxShadow: dark ? '0 40px 80px -20px rgba(0,0,0,0.9), 0 0 0 1px rgba(255,255,255,0.06)' : '0 30px 60px -12px rgba(0,0,0,0.25)' }}>
            <button type="button" onClick={() => setSelectedProduct(null)}
                    className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full text-lg text-white transition hover:opacity-80" style={{ background: dark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.6)" }}
                    aria-label="Close">×</button>
            <div className="aspect-[4/3] md:aspect-auto md:min-h-[460px]" style={{ background: dark ? "#000" : "rgba(0,0,0,0.04)" }}>
              {primaryImage(selectedProduct) && <img src={primaryImage(selectedProduct)} alt={selectedProduct.name} className="h-full w-full object-cover" />}
            </div>
            <div className="flex flex-col p-6 sm:p-7">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-55">{selectedProduct.category || t('collection')}</div>
              <h2 className="mt-2 text-[28px] font-black leading-tight tracking-[-0.05em] sm:text-3xl">{selectedProduct.name}</h2>
              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-lg font-bold">{money(selectedProduct.price)}</span>
                {onSale(selectedProduct) && <span className="text-sm opacity-40 line-through">{money(selectedProduct.original_price!)}</span>}
              </div>
              {selectedProduct.description && <p className="mt-4 text-[13px] leading-7 opacity-65">{selectedProduct.description}</p>}

              {(selectedProduct.sizes?.length ?? 0) > 0 && (
                <div className="mt-5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-55">{t('availableSizes')}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedProduct.sizes!.map(size => {
                      const a = selectedSize === size
                      return (
                        <button key={size} type="button" aria-pressed={a} onClick={() => setSelectedSize(size)}
                                className="min-w-[44px] rounded-lg border px-3 py-2 text-xs font-semibold transition"
                                style={{ borderColor: a ? colors.accent : surface.softBorder, background: a ? colors.accent : 'transparent', color: a ? (dark ? '#0A0A0A' : colors.text) : colors.text, boxShadow: a ? (dark ? `0 0 14px ${withAlpha(colors.accent,0.5)}` : 'none') : 'none' }}>
                          {size}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {(selectedProduct.colors?.length ?? 0) > 0 && (
                <div className="mt-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] opacity-55">{t('availableColors')}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedProduct.colors!.map(color => {
                      const a = selectedColor === color
                      return (
                        <button key={color} type="button" aria-pressed={a} onClick={() => setSelectedColor(color)}
                                className="rounded-full border px-3 py-1.5 text-xs font-semibold transition"
                                style={{ borderColor: a ? colors.accent : surface.softBorder, background: a ? colors.accent : 'transparent', color: a ? (dark ? '#0A0A0A' : colors.text) : colors.text, boxShadow: a ? (dark ? `0 0 14px ${withAlpha(colors.accent,0.5)}` : 'none') : 'none' }}>
                          {color}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="mt-auto pt-6">
                <button type="button"
                        disabled={selectedProduct.stock === 0 || Boolean((selectedProduct.sizes?.length ?? 0) > 0 && !selectedSize) || Boolean((selectedProduct.colors?.length ?? 0) > 0 && !selectedColor)}
                        onClick={() => addToCart(selectedProduct, selectedSize, selectedColor)}
                        className="h-12 w-full rounded-xl text-sm font-bold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                        style={{ background: colors.text, color: colors.bg, boxShadow: dark ? `0 10px 28px -10px ${withAlpha(colors.text,0.55)}` : "none" }}>
                  {selectedProduct.stock === 0 ? t('soldOut') : `${t('addToBag')} +`}
                </button>
                <button type="button" onClick={() => setSelectedProduct(null)}
                        className="mt-2 h-11 w-full rounded-xl border text-sm font-semibold transition hover:opacity-80"
                        style={{ borderColor: surface.softBorder }}>{t('keepBrowsing')}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart drawer */}
      {showCart && (
        <div className="fixed inset-0 z-[100] flex justify-end" role="dialog" aria-modal="true" aria-label={t('shoppingBag')}>
          <button type="button" className="absolute inset-0 backdrop-blur-[2px]" onClick={() => setShowCart(false)} aria-label="Close bag" style={{ background: dark ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.45)' }} />
          <div className="relative flex h-full w-full max-w-md flex-col" style={{ background: colors.bg, color: colors.text, boxShadow: dark ? '-20px 0 60px -10px rgba(0,0,0,0.9)' : '-12px 0 40px -10px rgba(0,0,0,0.2)' }}>
            <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: surface.softBorder }}>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-55">Your selection</div>
                <h2 className="mt-1 text-lg font-black">{t('shoppingBag')} <span className="text-xs font-semibold opacity-50">({cartCount})</span></h2>
              </div>
              <button type="button" onClick={() => setShowCart(false)}
                      className="grid h-9 w-9 place-items-center rounded-full border text-lg transition hover:opacity-70"
                      style={{ borderColor: surface.softBorder }} aria-label="Close">×</button>
            </div>

            {cartCount ? (
              <>
                <div className="flex-1 overflow-y-auto px-5 py-3">
                  {cart.map((item, index) => (
                    <div key={`${item.id}-${index}`} className="flex gap-3 border-b py-4" style={{ borderColor: surface.softBorder }}>
                      {primaryImage(item)
                        ? <img src={primaryImage(item)} alt="" className="h-20 w-16 rounded-xl object-cover" />
                        : <div className="h-20 w-16 rounded-xl" style={{ background: surface.imageFallback }} />}
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-bold">{item.name}</div>
                            <div className="mt-0.5 text-[10px] opacity-55">
                              {[item.selectedSize && `Size ${item.selectedSize}`, item.selectedColor].filter(Boolean).join(' · ')}
                            </div>
                          </div>
                          <div className="text-[12px] font-bold">{money(item.price)}</div>
                        </div>
                        <div className="mt-auto flex items-center justify-between pt-2">
                          <button type="button" onClick={() => onRemove(index)}
                                  className="text-[10px] font-semibold uppercase tracking-wider opacity-55 hover:opacity-100">{t('remove')}</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t px-5 py-5" style={{ borderColor: surface.softBorder }}>
                  <div className="flex justify-between text-[13px]">
                    <span className="opacity-60">{t('subtotal')}</span>
                    <strong>{money(total)}</strong>
                  </div>
                  <p className="mt-2 text-[10.5px] leading-5 opacity-55">
                    {profile?.delivery_enabled && `${t('delivery')}: ${money(Number(profile.delivery_fee) || 0)}${Array.isArray(profile.delivery_areas) && profile.delivery_areas.length ? ` · ${profile.delivery_areas.join(', ')}` : ''}. `}
                    {profile?.pickup_enabled !== false && `${t('pickup')} available. `}
                    {t('deliveryConfirm')}
                  </p>
                  <button
                    type="button"
                    onClick={supportsOnlineCheckout ? onCheckout : whatsappCheckout}
                    disabled={!whatsappNumber}
                    className="mt-4 h-12 w-full rounded-xl text-[13px] font-bold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ background: colors.text, color: colors.bg, boxShadow: dark ? `0 10px 30px -10px ${withAlpha(colors.text,0.55)}` : "none" }}
                  >
                    {whatsappNumber
                      ? (supportsOnlineCheckout ? `${t('continueWhatsApp')} ↗` : `Send on WhatsApp ↗`)
                      : t('whatsappUnavailable')}
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <div className="grid h-14 w-14 place-items-center rounded-full text-2xl" style={{ background: surface.chipBg, boxShadow: dark ? "inset 0 0 0 1px rgba(255,255,255,0.06)" : "none" }}>✦</div>
                <div className="mt-4 text-lg font-black">{t('emptyBag')}</div>
                <p className="mt-2 text-sm opacity-60">Add something lovely from the collection.</p>
                <button type="button" onClick={() => setShowCart(false)}
                        className="mt-5 h-10 rounded-full px-5 text-xs font-bold transition hover:-translate-y-0.5"
                        style={{ background: colors.text, color: colors.bg, boxShadow: dark ? `0 8px 22px -8px ${withAlpha(colors.text,0.5)}` : "none" }}>{t('exploreProducts')}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
