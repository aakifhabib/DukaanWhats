'use client'
import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { useOptionalStoreLocale } from '@/lib/storeLocale'

/* =====================================================================
   PremiumThemeRenderer
   Single entry point used by the public store page (/s/[slug]) and the dashboard editor preview.

   This file also holds the shared pieces every premium theme builds on:
     1. CONFIG   product helpers, default copy per theme, the editor's field schema
     2. ENGINE   useStore (catalog, cart, wishlist), the full product page, the cart drawer, icons, base CSS
   The ten theme views (section 3) are plain components that receive the prepared store context as `S`.
   ===================================================================== */

/* ============================== 1. CONFIG ============================== */
/* =====================================================================
   PREMIUM THEMES — shared config
   One source of truth for: product helpers, default copy per theme,
   and the editor's field schema (so EVERYTHING in a theme is editable).
   ===================================================================== */

type ThemeId = 'spike-premium' | 'shoe-app-premium' | 'trenzo-luxury' | 'sleek-beige' | 'sleek-dark' | 'sleek-editorial' | 'saffron-table' | 'atelier-bloom' | 'mono-market' | 'noir-gilt' | 'kicks-3d' | 'vert-slide' | 'aero-drift'

/* ----------------------------- product helpers ----------------------------- */
function toList(v: any): string[] {
  if (Array.isArray(v)) return v.map(x => String(x).trim()).filter(Boolean)
  if (typeof v === 'string' && v.trim()) {
    const t = v.trim()
    if (t.startsWith('[')) { try { const a = JSON.parse(t); if (Array.isArray(a)) return a.map((x: any) => String(x).trim()).filter(Boolean) } catch { /* fall through */ } }
    return t.split(',').map(s => s.trim()).filter(Boolean)
  }
  return []
}

export function getImages(p: any): string[] {
  const out: string[] = []
  const push = (u: any) => { if (typeof u === 'string' && u.trim() && !out.includes(u.trim())) out.push(u.trim()) }
  if (Array.isArray(p?.image_urls)) p.image_urls.forEach(push)
  else if (typeof p?.image_urls === 'string' && p.image_urls.trim()) {
    try { const a = JSON.parse(p.image_urls); Array.isArray(a) ? a.forEach(push) : push(p.image_urls) } catch { push(p.image_urls) }
  }
  push(p?.image_url)
  return out
}

/** Normalised product: keeps every original field and adds clean, ready-to-render ones. */
function normalizeProduct(p: any) {
  const images = getImages(p)
  const price = Number(p?.price) || 0
  const orig = Number(p?.original_price) || 0
  const stockRaw = p?.stock
  const stock = stockRaw === undefined || stockRaw === null || stockRaw === '' ? undefined : Number(stockRaw)
  return {
    ...p,
    _raw: p?._raw || p,
    image_url: images[0] || p?.image_url || '',
    images,
    sizes: toList(p?.sizes),
    colors: toList(p?.colors),
    price,
    original_price: orig > price ? orig : 0,
    stock,
    category: p?.category || '',
    description: p?.description || '',
  } as any
}

const discountPct = (p: any): number => (p.original_price > p.price && p.original_price > 0 ? Math.round((1 - p.price / p.original_price) * 100) : 0)
const stockState = (p: any): 'in' | 'low' | 'out' => (p.stock === undefined ? 'in' : p.stock <= 0 ? 'out' : p.stock <= 5 ? 'low' : 'in')
const fmt = (n: number) => Math.round(Number(n) || 0).toLocaleString('en-US')
const splitLines = (s: any): string[] => String(s ?? '').split(/\\n|\n/)

const COLOR_MAP: Record<string, string> = {
  black: '#111111', white: '#FFFFFF', 'off white': '#F5F2EA', offwhite: '#F5F2EA', cream: '#F3EBD8', ivory: '#FFFFF0', beige: '#D8C7A8', sand: '#D9C7A0', tan: '#C19A6B', khaki: '#BDB76B', brown: '#6B4423', chocolate: '#4B2E1E',
  grey: '#8A8A8A', gray: '#8A8A8A', silver: '#C0C0C0', charcoal: '#36454F', red: '#D62828', maroon: '#7B1E2B', burgundy: '#6D1A36', pink: '#F2A1C1', rose: '#E8A0B4', orange: '#F28C28', peach: '#F7B896', yellow: '#F5D327', mustard: '#D4A017', gold: '#C9A227',
  green: '#2E8B57', olive: '#6B7B3A', mint: '#A8E6CF', teal: '#1B8A8F', blue: '#2563EB', navy: '#1B2A49', 'sky blue': '#7EC8E3', skyblue: '#7EC8E3', 'light blue': '#A9D6F5', purple: '#7C3AED', lavender: '#B9A7E8', violet: '#8F5BD8', multi: 'conic-gradient(#D62828,#F5D327,#2E8B57,#2563EB,#7C3AED,#D62828)',
}
function cssColor(name: string): string | null {
  const n = String(name || '').trim().toLowerCase()
  if (!n) return null
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(n)) return n
  if (COLOR_MAP[n]) return COLOR_MAP[n]
  const last = n.split(/[\s/-]+/).pop() || ''
  return COLOR_MAP[last] || null
}

/* ------------------------------ editor schema ------------------------------ */
type FieldType = 'text' | 'textarea' | 'image' | 'chips' | 'list' | 'color' | 'toggle' | 'socials'
export type Field = { key: string; label: string; type: FieldType; placeholder?: string; hint?: string; half?: boolean; items?: { key: string; label: string; placeholder?: string; multiline?: boolean }[]; max?: number }
type Section = { id: string; label: string; sub: string; fields: Field[] }

const t = (key: string, label: string, o: Partial<Field> = {}): Field => ({ key, label, type: 'text', ...o })
const ta = (key: string, label: string, o: Partial<Field> = {}): Field => ({ key, label, type: 'textarea', ...o })
const img = (key: string, label: string, o: Partial<Field> = {}): Field => ({ key, label, type: 'image', ...o })
const tg = (key: string, label: string, o: Partial<Field> = {}): Field => ({ key, label, type: 'toggle', ...o })

const BRAND: Section = { id: 'brand', label: 'Brand', sub: 'Logo, top bar and accent color', fields: [
  img('logoImage', 'Logo image', { hint: 'Optional. Replaces the text logo. Pick from your product photos or upload one.' }),
  t('headerLabel', 'Store name in header', { placeholder: 'Your brand' }),
  tg('showAnnouncement', 'Show announcement bar'),
  t('announcement', 'Announcement text', { placeholder: 'FREE SHIPPING • NEW DROP • COD' }),
  { key: 'accent', label: 'Accent color', type: 'color', hint: 'Used for buttons, badges and highlights across the whole store.' },
] }

const HIGHLIGHTS: Section = { id: 'highlights', label: 'Highlights', sub: 'Stats and trust badges', fields: [
  tg('showStats', 'Show stats'),
  { key: 'stats', label: 'Stats', type: 'list', max: 4, items: [{ key: 'value', label: 'Value', placeholder: '500+' }, { key: 'label', label: 'Label', placeholder: 'Orders' }] },
  { key: 'trustBadges', label: 'Trust badges', type: 'chips', hint: 'Shown on the product page and in the store. Press Enter to add.' },
] }

const COLLECTION: Section = { id: 'collection', label: 'Collection', sub: 'Product grid, filters and badges', fields: [
  t('collectionTitle', 'Section title'),
  t('collectionSubtitle', 'Section subtitle'),
  { key: 'brands', label: 'Filter chips', type: 'chips', hint: 'Customers tap these to filter products. "Sale" and "New" are smart filters.' },
  tg('showSearch', 'Show search', { half: true }),
  tg('showSort', 'Show sorting', { half: true }),
  t('hotBadge', 'Hot badge text', { half: true, placeholder: 'HOT' }),
  t('freeShippingBadge', 'Free shipping badge', { half: true, placeholder: 'FREE SHIPPING' }),
] }

const PRODUCT: Section = { id: 'product', label: 'Product page', sub: 'What customers see after tapping a product', fields: [
  ta('deliveryNote', 'Delivery info'),
  ta('returnNote', 'Returns info'),
  ta('sizeGuide', 'Size guide text', { hint: 'Shown when customers tap "Size guide" on a product with sizes.' }),
  tg('showSimilar', 'Show "You may also like"'),
] }

const CART: Section = { id: 'cart', label: 'Cart & checkout', sub: 'Cart wording and the WhatsApp order', fields: [
  t('cartTitle', 'Cart title', { half: true }),
  t('cartEmpty', 'Empty cart message', { half: true }),
  t('orderButton', 'Order button text', { half: true }),
  t('orderIntro', 'WhatsApp message heading', { half: true, placeholder: 'New order' }),
  t('freeShippingOver', 'Free shipping over', { half: true, placeholder: '5000', hint: 'Shows a progress bar in the cart. Leave 0 to hide.' }),
  t('currency', 'Currency label', { half: true, placeholder: 'Rs.' }),
] }

const FOOTER: Section = { id: 'footer', label: 'Footer', sub: 'About text and contact details', fields: [
  ta('footerAbout', 'About your store'),
  t('instagram', 'Instagram handle', { half: true, placeholder: '@yourbrand' }),
  t('address', 'Address / city', { half: true }),
  t('footerNote', 'Footer note', { placeholder: '© Your Brand. All rights reserved.' }),
] }

const SOCIALS: Section = { id: 'socials', label: 'Social buttons', sub: 'Choose the networks to show at the bottom of your store and add their URLs.', fields: [
  t('socialTitle', 'Section heading', { half: true, placeholder: 'Connect with us' }),
  { key: 'socialLinks', label: 'Social profiles', type: 'socials', hint: 'Turn platforms on or off. Add a full URL; Instagram handles and WhatsApp numbers also work. WhatsApp can use your store number if its URL is blank.' },
] }

const heroFields = (extra: Field[] = [], second = false): Field[] => [
  t('heroBadge', 'Badge'),
  ta('heroTitle', 'Headline', { hint: 'Use \\n for a line break.' }),
  ta('heroSubtitle', 'Subtitle'),
  t('ctaText', 'Main button', { half: true }),
  t('secondaryCta', 'Second button', { half: true }),
  img('heroImage', 'Header image', { hint: 'Choose any photo from your product gallery, upload a new one, or paste a link.' }),
  ...(second ? [img('heroImage2', 'Second image', { hint: 'Optional. Defaults to your second product photo.' })] : []),
  t('featuredLabel', 'Featured label'),
  ...extra,
]

const EXTRA: Record<ThemeId, Section> = {
  'spike-premium': { id: 'street', label: 'Street style', sub: 'Sticker, trending card and ticker', fields: [
    ta('stickerText', 'Sticker text', { hint: 'Use \\n for a line break.' }),
    t('trendingLabel', 'Trending card title'),
    t('tickerText', 'Scrolling strip text', { hint: 'Repeats across the black strip. Leave empty to use your filter chips.' }),
    t('whyTitle', 'Benefits title'),
  ] },
  'shoe-app-premium': { id: 'app', label: 'App cards', sub: 'Greeting, promo and member perks', fields: [
    t('greeting', 'Greeting'),
    t('newDropLabel', 'New drop label'),
    t('promoBadge', 'Promo badge', { half: true }),
    t('promoCta', 'Promo button', { half: true }),
    ta('promoTitle', 'Promo title', { hint: 'Use \\n for a line break.' }),
    ta('memberPerksTitle', 'Perks title', { hint: 'Use \\n for a line break.' }),
    t('memberPerksDesc', 'Perks description'),
    t('memberCta', 'Perks button'),
  ] },
  'trenzo-luxury': { id: 'maison', label: 'The Maison', sub: 'Eyebrow, stories and concierge', fields: [
    t('eyebrow', 'Eyebrow'),
    t('storiesTitle', 'Stories title'),
    { key: 'stories', label: 'Brand stories', type: 'list', max: 4, items: [{ key: 'title', label: 'Title' }, { key: 'desc', label: 'Description', multiline: true }] },
    t('conciergeTitle', 'Concierge title'),
    ta('conciergeText', 'Concierge text'),
    t('conciergeCta', 'Concierge button'),
  ] },
  'sleek-beige': { id: 'lookbook', label: 'Lookbook', sub: 'Lookbook banner and reviews', fields: [
    t('lookbookTitle', 'Lookbook title'),
    ta('lookbookText', 'Lookbook text'),
    img('lookbookImage', 'Lookbook image', { hint: 'Defaults to a product photo.' }),
    { key: 'testimonials', label: 'Customer reviews', type: 'list', max: 4, items: [{ key: 'name', label: 'Name' }, { key: 'text', label: 'Review', multiline: true }] },
  ] },
  'sleek-dark': { id: 'system', label: 'System', sub: 'Status line, inventory and features', fields: [
    t('statusLine', 'Status line'),
    t('hudLabel', 'Inventory label'),
    { key: 'features', label: 'Feature cards', type: 'list', max: 4, items: [{ key: 'title', label: 'Title' }, { key: 'desc', label: 'Description', multiline: true }] },
  ] },
  'sleek-editorial': { id: 'editorial', label: 'Editorial', sub: 'Issue line, editor’s letter and quote', fields: [
    t('issueLabel', 'Issue line'),
    t('editorLetterTitle', 'Letter title'),
    ta('editorLetter', 'Editor’s letter'),
    ta('pullQuote', 'Pull quote'),
    t('pullQuoteBy', 'Quote credit'),
  ] },
  'saffron-table': { id: 'table', label: 'The table', sub: 'Menu intro and house special', fields: [
    t('menuEyebrow', 'Menu eyebrow'),
    t('dishNote', 'Featured dish note'),
    t('specialTitle', 'House special title'),
    ta('specialText', 'House special description'),
    t('specialButton', 'House special button'),
  ] },
  'atelier-bloom': { id: 'atelier', label: 'Atelier notes', sub: 'Studio story and collection notes', fields: [
    t('journalEyebrow', 'Collection label'),
    t('manifestoTitle', 'Studio heading'),
    ta('manifestoText', 'Studio story'),
    t('craftTitle', 'Craft note title'),
    ta('craftText', 'Craft note'),
    img('storyImage', 'Story image', { hint: 'Optional second image for the studio story section.' }),
  ] },
  'mono-market': { id: 'mono', label: 'Drop details', sub: 'Drop label, ticker and manifesto', fields: [
    t('dropNumber', 'Drop number'),
    t('tickerText', 'Ticker text'),
    t('manifestoTitle', 'Manifesto heading'),
    ta('manifestoText', 'Manifesto text'),
    t('specLine', 'Edition detail'),
  ] },
  'noir-gilt': { id: 'gilt', label: 'Signature story', sub: 'Gilt monogram and house note', fields: [
    t('goldLine', 'Collection line'),
    t('monogram', 'Monogram'),
    t('storyTitle', 'House note title'),
    ta('storyText', 'House note'),
    t('signatureLine', 'Signature line'),
  ] },
  'kicks-3d': { id: 'drops', label: 'Drop details', sub: 'Watermarks, edition line and features', fields: [
    t('editionLabel', 'Edition label (e.g. DROP 01)'),
    t('watermarkMain', 'Big watermark word (top-left of card on hover)'),
    t('watermarkSub', 'Smaller watermark word (bottom-right of card on hover)'),
    { key: 'features', label: 'Feature strip', type: 'list', max: 4, items: [{ key: 'title', label: 'Title' }, { key: 'desc', label: 'Description', multiline: true }] },
  ] },
  'vert-slide': { id: 'slide', label: 'Collection notes', sub: 'Category kicker, edition line, and feature strip', fields: [
    t('editionLabel', 'Edition kicker above the title (e.g. NEW SEASON / SS26)'),
    t('verticalLabel', 'Label shown inside the vertical dark tab (e.g. SHOP)'),
    { key: 'features', label: 'Feature strip under hero CTA', type: 'list', max: 4, items: [{ key: 'title', label: 'Title' }, { key: 'desc', label: 'Description', multiline: true }] },
  ] },
  'aero-drift': { id: 'aero', label: 'Stage & specs', sub: 'Member badge, product specs and free-shipping bar', fields: [
    t('memberLabel', 'Member tier label (e.g. GOLD)'),
    t('modelLabel', 'Spec block title (e.g. SNEAKERS)'),
    { key: 'specs', label: 'Hexagon spec chips', type: 'list', max: 3, items: [{ key: 'title', label: 'Title (e.g. Plushfoam sole)' }, { key: 'label', label: 'Tag (e.g. CUSHION)' }] },
    t('priceFull', 'Full price label', { half: true, placeholder: '150' }),
    t('shipLabel', 'Free-shipping label', { half: true, placeholder: 'free shipping' }),
    t('sizeKey', 'Size-guide key (single letter)', { placeholder: 'X' }),
    t('wishKey', 'Wishlist key', { placeholder: 'Y' }),
    t('bagKey', 'Add-to-bag key', { placeholder: 'B' }),
  ] },
}

export function buildSchema(themeId: string): Section[] {
  const id = (EXTRA[themeId as ThemeId] ? themeId : 'spike-premium') as ThemeId
  const second = ['sleek-beige', 'sleek-editorial', 'trenzo-luxury', 'saffron-table', 'atelier-bloom', 'noir-gilt', 'kicks-3d', 'vert-slide', 'aero-drift'].includes(id)
  const hero: Section = { id: 'hero', label: 'Hero', sub: 'Headline, buttons and header image', fields: heroFields([], second) }
  return [BRAND, hero, EXTRA[id], HIGHLIGHTS, COLLECTION, PRODUCT, CART, SOCIALS, FOOTER]
}

/* -------------------------------- defaults -------------------------------- */
const COMMON: Record<string, any> = {
  logoImage: '', headerLabel: '', showAnnouncement: true, announcement: '', accent: '#E8FF86',
  heroBadge: '', heroTitle: '', heroSubtitle: '', ctaText: 'Shop now', secondaryCta: 'View cart', heroImage: '', heroImage2: '', featuredLabel: 'Featured',
  showStats: true, stats: [{ value: '500+', label: 'Orders' }, { value: '4.9★', label: 'Rating' }, { value: 'COD', label: 'Available' }],
  trustBadges: ['Free delivery', '7-day returns', 'Cash on delivery'],
  collectionTitle: 'Collection', collectionSubtitle: '', brands: ['All', 'New', 'Sale'], showSearch: true, showSort: true, hotBadge: 'HOT', freeShippingBadge: 'FREE SHIPPING',
  deliveryNote: 'Ships within 24 hours. Cash on delivery available nationwide.',
  returnNote: '7-day easy returns on unworn items with tags attached.',
  sizeGuide: 'Choose your usual size. Between sizes? Go one size up for comfort.',
  showSimilar: true,
  cartTitle: 'Your cart', cartEmpty: 'Your cart is empty', orderButton: 'Order on WhatsApp', orderIntro: 'New order', freeShippingOver: '5000', currency: 'Rs.',
  footerAbout: 'Quality products, delivered to your door with cash on delivery.', instagram: '', address: '', footerNote: '', socialTitle: 'Connect with us',
  socialLinks: {
    instagram: { enabled: false, url: '' }, whatsapp: { enabled: false, url: '' },
    facebook: { enabled: false, url: '' }, linkedin: { enabled: false, url: '' },
  },
}

const DEFAULTS: Record<ThemeId, Record<string, any>> = {
  'spike-premium': {
    accent: '#E8FF86', headerLabel: 'SPIKE', announcement: 'FREE SHIPPING OVER RS. 5000 • NEW DROP LIVE • COD AVAILABLE',
    heroBadge: 'NEW DROP • LIVE • COD', heroTitle: 'THE JOURNEY\nBEGINS WITH\nTHE PERFECT PAIR', heroSubtitle: 'Unmatched comfort. Unapologetic style. Find the stride that is yours.',
    ctaText: 'Shop the drop', secondaryCta: 'Open cart', featuredLabel: 'Trending now',
    stickerText: 'NEW\nDROP', trendingLabel: 'Trending now', tickerText: '', whyTitle: 'Why people love us',
    collectionTitle: 'The collection', collectionSubtitle: 'Premium curated drops', brands: ['All', 'Nike', 'Adidas', 'Puma', 'New Balance', 'Sale'],
    footerAbout: 'Fresh kicks and everyday essentials, delivered across Pakistan with cash on delivery.',
  },
  'shoe-app-premium': {
    accent: '#7C3AED', headerLabel: 'Shoe App', announcement: 'LIVE • COD • FREE SHIPPING OVER RS. 5000',
    greeting: 'Hey there 👋', newDropLabel: 'NEW DROP', heroBadge: 'JUST LANDED', heroTitle: 'Step into\nyour next pair', heroSubtitle: 'Fresh drops, easy returns and cash on delivery. Your sneaker app, always open.',
    ctaText: 'Browse shoes', secondaryCta: 'My cart', featuredLabel: 'Top pick',
    promoBadge: 'BLACK FRIDAY', promoTitle: 'GET UP TO\n50% OFF', promoCta: 'Shop sale', memberPerksTitle: 'Free shipping\n+ 7 days return', memberPerksDesc: 'Early access to drops, COD and priority support.', memberCta: 'Join free',
    collectionTitle: 'All shoes', collectionSubtitle: 'Fresh from the shelf', brands: ['All', 'Nike', 'Adidas', 'New', 'Sale'],
    footerAbout: 'Your favourite sneakers, one tap away. Fast delivery and easy returns.',
  },
  'trenzo-luxury': {
    accent: '#C9A96B', headerLabel: 'TRENZO', announcement: 'COMPLIMENTARY SHIPPING • CONCIERGE ON WHATSAPP • HAND-FINISHED',
    eyebrow: 'EST. 2018 • LUXURY CURATED', heroBadge: 'The Collection', heroTitle: 'A reflection\nof personal\nstyling', heroSubtitle: 'A curated collection of hand-finished pieces, ethically sourced and made to be kept for years.',
    ctaText: 'Explore the collection', secondaryCta: 'Private concierge', featuredLabel: 'Featured piece',
    storiesTitle: 'The Maison', stories: [{ title: 'Craftsmanship', desc: 'Hand-stitched over 48 hours from premium hide.' }, { title: 'Heritage', desc: 'Since 2018, curated for modern icons.' }, { title: 'Sustainability', desc: 'Ethically sourced and carbon neutral.' }],
    conciergeTitle: 'Private shopping,\non WhatsApp', conciergeText: 'Speak with our concierge for sizing, styling advice and bespoke requests.', conciergeCta: 'Begin a conversation',
    collectionTitle: 'Curated pieces', collectionSubtitle: 'Hand-finished • Ethically sourced', brands: ['All', 'New', 'Sale'],
    footerAbout: 'Quiet luxury for the considered wardrobe. Every piece is inspected by hand before it leaves our atelier.',
  },
  'sleek-beige': {
    accent: '#B5603A', headerLabel: 'Beige Studio', announcement: 'FREE SHIPPING • NEW ARRIVALS • COD AVAILABLE',
    heroBadge: 'The warm edit', heroTitle: 'Warm minimal\nluxury for\neveryday life', heroSubtitle: 'Soft tones, natural texture and a thoughtful stitch, made for people who value calm.',
    ctaText: 'Shop the edit', secondaryCta: 'View cart', featuredLabel: 'Customer favourite',
    lookbookTitle: 'The Autumn Lookbook', lookbookText: 'Layered neutrals, relaxed silhouettes and quiet details for slower, softer days.',
    testimonials: [{ name: 'Ayesha K.', text: 'The quality is unreal. Soft, warm and exactly like the photos.' }, { name: 'Hamza R.', text: 'Fast delivery and the fit was perfect. Will order again.' }, { name: 'Sana M.', text: 'Beautiful packaging and such a calm, premium feel.' }],
    collectionTitle: 'Shop the edit', collectionSubtitle: 'Soft, warm, considered', brands: ['All', 'New', 'Sale'],
    footerAbout: 'A small studio making calm, considered pieces. Thank you for supporting independent fashion.',
  },
  'sleek-dark': {
    accent: '#E8FF86', headerLabel: 'NOIR/STORE', announcement: 'DARK MODE • 24H DISPATCH • COD • FREE SHIPPING',
    statusLine: 'ALL SYSTEMS LIVE', heroBadge: 'DROP 001 • ONLINE', heroTitle: 'Noir luxury,\nmidnight\nicon.', heroSubtitle: 'Deep black, subtle glow and a precise finish. Built for night, worn with intent.',
    ctaText: 'Enter the drop', secondaryCta: 'Open cart', featuredLabel: 'Featured unit', hudLabel: 'LIVE INVENTORY',
    features: [{ title: '24H dispatch', desc: 'Every order leaves our warehouse within a day.' }, { title: 'Cash on delivery', desc: 'Inspect it first. Pay when it arrives.' }, { title: '7-day returns', desc: 'Not right? Send it back, no questions asked.' }],
    collectionTitle: 'Inventory', collectionSubtitle: 'Live stock levels', brands: ['All', 'New', 'Sale'],
    footerAbout: 'Dark, sharp and built to last. Limited drops, shipped fast.',
  },
  'sleek-editorial': {
    accent: '#C8321E', headerLabel: '', announcement: 'THE MINIMAL EDITION • FREE SHIPPING • COD AVAILABLE',
    issueLabel: 'Issue Nº 07 — The Minimal Edition', heroBadge: 'Cover story', heroTitle: 'Less, but\nbetter.', heroSubtitle: 'An edit of clean lines and intentional whitespace: pieces that say more by saying less.',
    ctaText: 'Read the edit', secondaryCta: 'Open cart', featuredLabel: 'Pictured',
    editorLetterTitle: 'A note from the editor', editorLetter: 'This season we stripped everything back. Fewer pieces, better materials, and a finish you can feel. Each item in this issue was chosen because it earns its place, and because we would wear it ourselves.\n\nTake your time. Read the edit, find the piece that speaks to you, and order in a few taps. We will take care of the rest.',
    pullQuote: 'Luxury is not about more. It is about meaning.', pullQuoteBy: 'The Editors',
    collectionTitle: 'The index', collectionSubtitle: 'Every piece in this issue', brands: ['All', 'New', 'Sale'],
    footerAbout: 'An independent store with an editorial eye. Printed on nothing, delivered to everywhere.',
  },
  'saffron-table': {
    accent: '#C95C3A', headerLabel: 'SAFFRON TABLE', announcement: 'FRESHLY MADE • LOCAL DELIVERY • ORDER ON WHATSAPP',
    heroBadge: 'FROM OUR KITCHEN', heroTitle: 'Good food,\nshared well.', heroSubtitle: 'A menu made with care, packed fresh and brought to your table.',
    ctaText: 'Explore the menu', secondaryCta: 'Open your bag', featuredLabel: 'Today’s pick',
    menuEyebrow: 'MADE FRESH DAILY', dishNote: 'Made fresh when you order', showStats: false, stats: [], trustBadges: ['Made fresh', 'Local delivery', 'Cash on delivery'],
    specialTitle: 'A little something special', specialText: 'Prepared in small batches with ingredients we are proud to serve.', specialButton: 'Ask about today’s menu',
    collectionTitle: 'Order from the menu', collectionSubtitle: 'Fresh from our kitchen', brands: ['All', 'Meals', 'Sides', 'Drinks', 'Desserts'],
    footerAbout: 'Fresh food, thoughtfully made and delivered with care.', deliveryNote: 'Freshly prepared. Delivery times are confirmed on WhatsApp.',
  },
  'atelier-bloom': {
    accent: '#718463', headerLabel: 'ATELIER BLOOM', announcement: 'SMALL BATCH • NATURAL MATERIALS • MADE TO KEEP',
    heroBadge: 'A SLOWER KIND OF BEAUTY', heroTitle: 'Made by hand.\nMade to last.', heroSubtitle: 'Thoughtful objects and soft essentials, chosen for the way they make everyday life feel.',
    ctaText: 'Explore the collection', secondaryCta: 'View bag', featuredLabel: 'Studio favourite',
    journalEyebrow: 'NOTES FROM THE STUDIO', manifestoTitle: 'Objects with a softer story', manifestoText: 'We believe the things we keep should be made with care. Each piece is selected for its material, its maker and the small joy it brings to an ordinary day.',
    craftTitle: 'Made slowly, chosen carefully', craftText: 'Small-batch pieces, natural textures and considered details. We share the story behind every item so you can choose with confidence.',
    collectionTitle: 'The collection', collectionSubtitle: 'A considered edit for everyday living', brands: ['All', 'New', 'Home', 'Wear', 'Sale'],
    footerAbout: 'A small independent studio for thoughtful things and everyday rituals.', showStats: false, stats: [], trustBadges: ['WhatsApp ordering', 'Cash on delivery'],
  },
  'mono-market': {
    accent: '#D9FF3F', headerLabel: 'MONO / MARKET', announcement: 'DROP 01 — LIMITED RELEASE — WORLDWIDE ENERGY, LOCAL DELIVERY',
    heroBadge: 'IN STOCK / READY TO SHIP', heroTitle: 'Less noise.\nBetter gear.', heroSubtitle: 'A tightly edited lineup of useful things, selected for form, function and staying power.',
    ctaText: 'Shop the drop', secondaryCta: 'Open bag', featuredLabel: 'Staff pick',
    dropNumber: 'DROP 001 / 2026', tickerText: 'DESIGNED FOR DAILY USE • NO FILLER • GOOD THINGS ONLY', manifestoTitle: 'Buy less. Choose better.', manifestoText: 'Every item earns its place. Clear specs, honest pricing and no clutter between you and the product.', specLine: 'CURATED GOODS / DELIVERED LOCALLY',
    collectionTitle: 'Available now', collectionSubtitle: 'Selected stock / updated regularly', brands: ['All', 'New', 'Essentials', 'Sale'],
    footerAbout: 'A focused edit of practical, well-made goods. Nothing extra.', showStats: false, stats: [], trustBadges: ['WhatsApp ordering', 'Cash on delivery'],
  },
  'noir-gilt': {
    accent: '#C8A96B', headerLabel: 'NOIR & GILT', announcement: 'THE SIGNATURE EDIT • SELECTED PIECES • ORDER ON WHATSAPP',
    heroBadge: 'A STUDY IN CONTRAST', heroTitle: 'Quiet luxury,\nmade personal.', heroSubtitle: 'A considered collection of distinctive pieces, selected for their finish, character and lasting appeal.',
    ctaText: 'Discover the edit', secondaryCta: 'Open the bag', featuredLabel: 'The signature piece',
    goldLine: 'COLLECTION NO. 01', monogram: 'N/G', storyTitle: 'A note on the details', storyText: 'We look for thoughtful materials, precise finishing and pieces that feel special without asking for attention.', signatureLine: 'SELECTED WITH INTENTION',
    collectionTitle: 'The signature collection', collectionSubtitle: 'A focused edit, chosen piece by piece', brands: ['All', 'Signature', 'New', 'Sale'],
    footerAbout: 'An independent edit of considered pieces and enduring details.', showStats: false, stats: [], trustBadges: ['WhatsApp ordering', 'Cash on delivery'],
    deliveryNote: 'Delivery details are confirmed when you order.', returnNote: 'Contact us on WhatsApp for help with an exchange.',
  },
  'kicks-3d': {
    accent: '#9bdc28', headerLabel: 'KICKS/3D', announcement: 'NEW DROP LIVE • 3D PREVIEW • CASH ON DELIVERY • FREE SHIPPING',
    heroBadge: 'LIMITED DROP', heroTitle: 'Pick your pair.\nWatch it lift.', heroSubtitle: 'Hover any card to watch your next pair lift off the shelf. Premium drops, immersive preview, delivered to your door.',
    ctaText: 'Shop the drop', secondaryCta: 'Open bag', featuredLabel: 'FEATURED',
    editionLabel: 'DROP 01 / 2026', watermarkMain: '', watermarkSub: 'DROP',
    features: [{ title: '24H dispatch', desc: 'Every order ships within a day.' }, { title: 'Cash on delivery', desc: 'Pay when it arrives at your door.' }, { title: '7-day returns', desc: 'Not right? Send it back, no questions.' }],
    collectionTitle: 'The Drop', collectionSubtitle: 'Hover any card to see it lift off', brands: ['All', 'New', 'Hot', 'Sale'],
    footerAbout: 'Limited drops. Immersive previews. Delivered fast with cash on delivery.', showStats: true,
  },
  'vert-slide': {
    accent: '#FF5151', headerLabel: 'VERTEX', announcement: 'NEW ARRIVALS • FREE SHIPPING OVER RS.3000 • CASH ON DELIVERY',
    heroBadge: 'THE NEW COLLECTION', heroTitle: 'Pieces that\nslide into\nyour day.', heroSubtitle: 'Hover any card to watch your next favourite piece step forward. Crafted essentials in soft tones, made to be worn and loved.',
    ctaText: 'Shop the collection', secondaryCta: 'Open bag', featuredLabel: 'FEATURED',
    editionLabel: 'NEW SEASON / 2026', verticalLabel: 'SHOP',
    features: [{ title: 'Free shipping', desc: 'On orders over Rs. 3,000.' }, { title: 'Cash on delivery', desc: 'Pay when your parcel arrives.' }, { title: '7-day exchanges', desc: 'Not quite right? We will swap it.' }, { title: 'Soft fabrics', desc: 'Breathable cottons, washed linens.' }],
    collectionTitle: 'The Collection', collectionSubtitle: 'Hover a card to see more', brands: ['All', 'New', 'Bestseller', 'Sale'],
    footerAbout: 'Soft colours, considered shapes and easy pieces for everyday life. Designed in Pakistan, made carefully.', showStats: false,
  },
  'aero-drift': {
    accent: '#FF8A3C', headerLabel: 'AERO', announcement: 'FEATHERLIGHT • FREE SHIPPING • CASH ON DELIVERY',
    heroBadge: 'FEATHERLIGHT KNIT', heroTitle: 'Built for\nlong runs\nand everyday\ncity miles.', heroSubtitle: 'Featherlight knit upper on a sculpted foam sole. Pick your colourway, tap to add, and it is on its way.',
    ctaText: 'Shop the drop', secondaryCta: 'View bag', featuredLabel: 'FEATURED',
    memberLabel: 'GOLD', modelLabel: 'SNEAKERS',
    specs: [{ title: 'Plushfoam sole', label: 'CUSHION' }, { title: 'Breathable knit', label: 'UPPER' }, { title: 'Recycled laces', label: 'ECO' }],
    priceFull: '150', shipLabel: 'free shipping', sizeKey: 'X', wishKey: 'Y', bagKey: 'B',
    collectionTitle: 'The full line-up', collectionSubtitle: 'Swipe, scroll or tap to explore every colourway',
    brands: ['All', 'New', 'Running', 'Lifestyle', 'Sale'],
    footerAbout: 'Performance sneakers and everyday essentials delivered across Pakistan with cash on delivery.',
    deliveryNote: 'Ships within 24 hours. Cash on delivery available nationwide.',
    returnNote: '7-day easy returns on unworn pairs with the box intact.',
    showStats: true,
    stats: [{ value: '2.2k+', label: 'Orders' }, { value: '4.9★', label: 'Rating' }, { value: 'COD', label: 'Available' }],
  },
}

/* --------------------------- content resolution --------------------------- */
export function resolveContent(themeId: string, profile: any): Record<string, any> {
  const id = (DEFAULTS[themeId as ThemeId] ? themeId : 'spike-premium') as ThemeId
  const stored = profile?.premium_custom || {}
  const themeBuckets = stored.themes
  // Keep each Premium theme's edits independent, while continuing to read older flat saves.
  const raw = themeBuckets && Object.keys(themeBuckets).length
    ? (themeBuckets[id] || {})
    : stored
  const legacy: Record<string, any> = {}
  if (!raw.heroTitle && raw.spikeTitle) legacy.heroTitle = raw.spikeTitle
  if (!raw.heroSubtitle && raw.spikeSub) legacy.heroSubtitle = raw.spikeSub
  if (!raw.brands) { const b = raw.filters || raw.spikeBrands; if (Array.isArray(b) && b.length) legacy.brands = b }
  if (!raw.heroBadge && raw.badge) legacy.heroBadge = raw.badge
  if (!raw.stats && (raw.statsOrders || raw.statsRating || raw.statsCod)) {
    legacy.stats = [{ value: raw.statsOrders || '500+', label: 'Orders' }, { value: raw.statsRating || '4.9★', label: 'Rating' }, { value: raw.statsCod || 'COD', label: 'Available' }]
  }
  const clean: Record<string, any> = {}
  Object.keys(raw).forEach(k => { const v = raw[k]; if (!(v === '' || v === null || v === undefined || (Array.isArray(v) && v.length === 0))) clean[k] = v })
  const out: Record<string, any> = { ...COMMON, ...DEFAULTS[id], ...legacy, ...clean }
  const savedSocials = out.socialLinks && typeof out.socialLinks === 'object' ? out.socialLinks : {}
  out.socialLinks = Object.fromEntries(Object.entries(COMMON.socialLinks).map(([platform, defaults]: [string, any]) => [
    platform, { ...defaults, ...(savedSocials[platform] || {}) },
  ]))
  if (!Array.isArray(out.brands) || out.brands.length === 0) out.brands = ['All']
  if (!out.headerLabel) out.headerLabel = profile?.business_name || 'Store'
  return out
}

/* ============================== 2. ENGINE ============================== */
/* =====================================================================
   Skin: the only thing that differs between the product page / cart of
   each theme. Everything else (data, logic, features) is shared.
   ===================================================================== */
type Skin = {
  root: string; panel: string; drawer: string; scrim: string; muted: string; line: string; soft: string
  chip: string; chipOn: string; chipR: string; btn: string; btnAlt: string; input: string; title: string; dock: string
}

/* -------------------------------- icons -------------------------------- */
function sv(d: React.ReactNode, w = 1.8) {
  function Icon({ c = 'w-4 h-4', fill = false }: { c?: string; fill?: boolean }) {
    return <svg className={c} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
  }
  return Icon
}
const Ic = {
  cart: sv(<><path d="M6 7h13l-1.3 8.2a2 2 0 0 1-2 1.8H9a2 2 0 0 1-2-1.6L5.5 4H3" /><circle cx="9.5" cy="20" r="1" /><circle cx="17" cy="20" r="1" /></>),
  bag: sv(<><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>),
  heart: sv(<path d="M12 20s-7.5-4.6-9-9.2C2 7.600 4 5 6.800 5c1.800 0 3.300 1 5.200 3 1.900-2 3.400-3 5.200-3C20 5 22 7.600 21 10.800 19.500 15.400 12 20 12 20Z" />),
  search: sv(<><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.200-4.200" /></>),
  x: sv(<path d="M18 6 6 18M6 6l12 12" />, 2),
  arrow: sv(<path d="M7 17 17 7M8 7h9v9" />, 2),
  right: sv(<path d="M5 12h14M13 6l6 6-6 6" />, 2),
  left: sv(<path d="M19 12H5M11 6l-6 6 6 6" />, 2),
  plus: sv(<path d="M12 5v14M5 12h14" />, 2),
  minus: sv(<path d="M5 12h14" />, 2),
  check: sv(<path d="m5 12.500 4.500 4.500L19 7.500" />, 2.4),
  share: sv(<><circle cx="18" cy="5" r="2.500" /><circle cx="6" cy="12" r="2.500" /><circle cx="18" cy="19" r="2.500" /><path d="m8.200 10.800 7.600-4.600M8.200 13.200l7.600 4.600" /></>),
  truck: sv(<><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.600" /><circle cx="17" cy="18" r="1.600" /></>),
  undo: sv(<><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>),
  star: sv(<path d="m12 3 2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.9L12 3Z" />),
  chev: sv(<path d="m6 9 6 6 6-6" />, 2),
  grid: sv(<><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></>),
  list: sv(<path d="M4 6h16M4 12h16M4 18h16" />, 2),
  home: sv(<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4v-9Z" />),
  ruler: sv(<><path d="m3 17 14-14 4 4L7 21l-4-4Z" /><path d="m8 8 2 2M11 5l2 2M5 11l2 2" /></>),
  chat: sv(<path d="M4 5h16v11H9l-5 4V5Z" />),
  sparkle: sv(<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3" />),
}

/* ------------------------------ small pieces ------------------------------ */
function Img({ src, alt = '', className = '', style }: { src?: string; alt?: string; className?: string; style?: React.CSSProperties }) {
  const [bad, setBad] = useState(false)
  useEffect(() => setBad(false), [src])
  if (!src || bad) {
    return (
      <div className={`${className} grid place-items-center bg-gradient-to-br from-black/[0.04] to-black/[0.14] text-current opacity-80`} style={style} role="img" aria-label={alt || 'No image'}>
        <svg className="w-8 h-8 opacity-30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.600" /><path d="m21 16-5-5-9 9" /></svg>
      </div>
    )
  }
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setBad(true)} className={className} style={style} />
}

function Swatch({ name, on, onClick, size = 'w-8 h-8', skin }: { name: string; on: boolean; onClick: () => void; size?: string; skin: Skin }) {
  const css = cssColor(name)
  if (!css) return <button type="button" onClick={onClick} aria-pressed={on} className={`h-9 px-3.5 text-[12px] font-semibold border transition ${skin.chipR} ${on ? skin.chipOn : skin.chip}`}>{name}</button>
  return (
    <button type="button" onClick={onClick} aria-label={name} aria-pressed={on} title={name} className={`relative ${size} rounded-full border border-black/15 transition-transform hover:scale-110 ${on ? 'scale-110' : ''}`} style={{ background: css }}>
      {on && <span className="absolute -inset-[3px] rounded-full border-2" style={{ borderColor: 'var(--pm-accent)' }} />}
    </button>
  )
}

function PriceLine({ p, S, className = '', big = 'text-[18px]', strike = 'text-[12px] opacity-50' }: { p: any; S: any; className?: string; big?: string; strike?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-2 flex-wrap ${className}`}>
      <span className={`font-extrabold tabular-nums ${big}`}>{S.m(p.price)}</span>
      {p.original_price > 0 && <span className={`line-through tabular-nums ${strike}`}>{S.m(p.original_price)}</span>}
    </span>
  )
}

const SearchBox = ({ S, className = '', inputClass = '', icon = 'w-4 h-4', id }: any) => (
  <label className={`relative flex items-center ${className}`}>
    <span className="absolute left-3.5 pointer-events-none opacity-60"><Ic.search c={icon} /></span>
    <input id={id} value={S.query} onChange={e => S.setQuery(e.target.value)} placeholder="Search products" aria-label="Search products" className={`w-full pl-10 pr-3 outline-none ${inputClass}`} />
  </label>
)
const SortSelect = ({ S, className = '' }: any) => (
  <select value={S.sort} onChange={e => S.setSort(e.target.value)} aria-label="Sort products" className={`outline-none cursor-pointer ${className}`}>
    <option value="featured">Featured</option>
    <option value="price-asc">Price: low to high</option>
    <option value="price-desc">Price: high to low</option>
    <option value="name">Name A–Z</option>
  </select>
)

/* =====================================================================
   useStore — everything a theme needs (content, catalog, cart, wishlist)
   ===================================================================== */
function useStore(props: any, themeId: string) {
  const { t, language } = useOptionalStoreLocale()
  const { profile, products: rawProducts, cart: rawCart, setShowCart, onAdd, onOpen, track, selectedProduct, setSelectedProduct, onRemove, onCheckout } = props
  const cart: any[] = rawCart || []
  const rootRef = useRef<HTMLDivElement>(null)
  const c = useMemo(() => resolveContent(themeId, profile), [themeId, profile])
  const products = useMemo(() => (rawProducts || []).map(normalizeProduct), [rawProducts])

  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('featured')
  const [active, setActive] = useState('All')
  const [savedOnly, setSavedOnly] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<any>(null)

  /* wishlist (per store, remembered on this device) */
  const wishKey = `pm-wish-${profile?.store_slug || profile?.id || 'store'}`
  const [wish, setWish] = useState<string[]>([])
  useEffect(() => { try { const v = localStorage.getItem(wishKey); setWish(v ? JSON.parse(v) : []) } catch { setWish([]) } }, [wishKey])
  const toggleWish = (id: string) => setWish(prev => {
    const n = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    try { localStorage.setItem(wishKey, JSON.stringify(n)) } catch { /* private mode */ }
    return n
  })

  /* catalog */
  const chips = useMemo(() => { const b = (c.brands as any[]).map(x => String(x)); return b.some(x => x.toLowerCase() === 'all') ? b : ['All', ...b] }, [c.brands])
  const matchChip = (p: any, chip: string) => {
    const k = chip.trim().toLowerCase()
    if (!k || k === 'all') return true
    if (k === 'sale') return discountPct(p) > 0 || /sale/i.test(`${p.name} ${p.category}`)
    if (k === 'new') return products.indexOf(p) < 4
    return `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(k)
  }
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = products.filter((p: any) => matchChip(p, active) && (!q || `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(q)) && (!savedOnly || wish.includes(p.id)))
    if (sort === 'price-asc') list = [...list].sort((a: any, b: any) => a.price - b.price)
    else if (sort === 'price-desc') list = [...list].sort((a: any, b: any) => b.price - a.price)
    else if (sort === 'name') list = [...list].sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)))
    return list
  }, [products, active, query, sort, savedOnly, wish])

  /* cart */
  const cartCount = cart.length
  const cartTotal = cart.reduce((s: number, p: any) => s + (Number(p.price) || 0), 0)
  const lines = useMemo(() => {
    const m = new Map<string, any>()
    cart.forEach((it: any, idx: number) => {
      const k = `${it.id}|${it.selectedSize || ''}|${it.selectedColor || ''}`
      const e = m.get(k)
      if (e) { e.qty += 1; e.idxs.push(idx) }
      else m.set(k, { key: k, item: normalizeProduct(it), raw: it, size: it.selectedSize || '', color: it.selectedColor || '', qty: 1, idxs: [idx] })
    })
    return Array.from(m.values())
  }, [cart])

  const openCart = () => { setCartOpen(true); if (setShowCart) setShowCart(true) }
  const closeCart = () => { setCartOpen(false); if (setShowCart) setShowCart(false) }
  const flash = (msg: string) => { setToast(msg); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2600) }
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const sel = useMemo(() => (selectedProduct ? normalizeProduct(selectedProduct) : null), [selectedProduct])
  const openProduct = (p: any) => { if (onOpen) onOpen(p._raw || p) }
  const closeProduct = () => { if (setSelectedProduct) setSelectedProduct(null) }
  const addToCart = (p: any, qty = 1, o: { size?: string; color?: string } = {}) => {
    if (onAdd) onAdd({ ...(p._raw || p), selectedSize: o.size || '', selectedColor: o.color || '' }, qty)
    flash(`${p.name} added to cart`)
  }
  const quickAdd = (p: any) => {
    if (stockState(p) === 'out') { flash('Sorry, this item is sold out'); return }
    if (p.sizes.length || p.colors.length) openProduct(p)
    else addToCart(p, 1)
  }
  const changeQty = (l: any, d: number) => {
    if (d > 0 && onAdd) onAdd(l.raw, 1)
    if (d < 0 && onRemove) onRemove(l.idxs[l.idxs.length - 1])
  }

  const m = (n: number) => `${c.currency || 'Rs.'} ${fmt(n)}`
  const digits = (() => {
    const d = String(profile?.whatsapp_number || '').replace(/\D/g, '')
    if (!d) return ''
    if (d.startsWith('00')) return d.slice(2)
    if (d.startsWith('0') && d.length >= 10 && d.length <= 11) return `92${d.slice(1)}`
    if (d.length === 10 && d.startsWith('3')) return `92${d}`
    return d
  })()
  const storeUrl = typeof window !== 'undefined' ? (profile?.store_slug ? `${window.location.origin}/s/${profile.store_slug}` : window.location.href) : ''
  const scrollTo = (e: React.MouseEvent, id: string) => { (e.currentTarget as HTMLElement).ownerDocument.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const heroImg = c.heroImage || products[0]?.images[0] || ''
  const heroImg2 = c.heroImage2 || products[1]?.images[0] || products[0]?.images[1] || heroImg
  const initial = String(c.headerLabel || profile?.business_name || 'S').trim().charAt(0).toUpperCase()

  return {
    c, profile, t, language, products, filtered, chips, active, setActive, query, setQuery, sort, setSort, savedOnly, setSavedOnly,
    wish, toggleWish, isWished: (id: string) => wish.includes(id),
    cart, cartCount, cartTotal, lines, cartOpen, openCart, closeCart, changeQty, canRemove: !!onRemove,
    orderInboxEnabled: Boolean(profile?.store_growth_ready) && (profile?.current_plan === 'advanced' || profile?.current_plan === 'premium'), onCheckout,
    sel, openProduct, closeProduct, addToCart, quickAdd, track, toast, flash, onAdd,
    isHot: (p: any) => products.indexOf(p) < 2 && stockState(p) !== 'out',
    m, digits, storeUrl, scrollTo, heroImg, heroImg2, initial, rootRef, lines2: lines,
    cssVars: { ['--pm-accent' as any]: c.accent || '#E8FF86' } as React.CSSProperties,
  } as any
}

/* =====================================================================
   Gallery (carousel with swipe + thumbs, or stacked)
   ===================================================================== */
function Gallery({ p, skin, mode, onZoom }: { p: any; skin: Skin; mode: 'carousel' | 'stack'; onZoom: (i: number) => void }) {
  const images: string[] = p.images.length ? p.images : ['']
  const [i, setI] = useState(0)
  const touch = useRef<number | null>(null)
  const go = (d: number) => setI(x => (x + d + images.length) % images.length)
  const pct = discountPct(p)

  if (mode === 'stack') {
    return (
      <div className="flex lg:grid gap-2 lg:gap-3 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pm-sb">
        {images.map((u, k) => (
          <button type="button" key={k} onClick={() => onZoom(k)} aria-label={`Zoom image ${k + 1}`} className="relative shrink-0 w-[86%] sm:w-[60%] lg:w-full snap-center aspect-[4/5] overflow-hidden group cursor-zoom-in">
            <Img src={u} alt={p.name} className="w-full h-full object-cover transition-transform duration-[1200ms] group-hover:scale-[1.04]" />
            {k === 0 && pct > 0 && <span className="absolute top-3 left-3 h-6 px-2.5 inline-flex items-center text-[11px] font-bold bg-[var(--pm-accent)] text-black">−{pct}%</span>}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className="select-none">
      <div
        className="relative aspect-square md:aspect-[4/5] overflow-hidden group cursor-zoom-in"
        onTouchStart={e => { touch.current = e.touches[0].clientX }}
        onTouchEnd={e => { if (touch.current === null) return; const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); touch.current = null }}
        onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--zx', `${((e.clientX - r.left) / r.width) * 100}%`); e.currentTarget.style.setProperty('--zy', `${((e.clientY - r.top) / r.height) * 100}%`) }}
      >
        <button type="button" onClick={() => onZoom(i)} aria-label="Zoom image" className="absolute inset-0 w-full h-full">
          <Img key={i} src={images[i]} alt={p.name} className="w-full h-full object-cover transition-transform duration-500 pm-fade md:group-hover:scale-[1.8]" style={{ transformOrigin: 'var(--zx,50%) var(--zy,50%)' }} />
        </button>
        {pct > 0 && <span className="absolute top-3 left-3 h-6 px-2.5 inline-flex items-center text-[11px] font-bold bg-[var(--pm-accent)] text-black pointer-events-none">−{pct}%</span>}
        {images.length > 1 && (
          <>
            <span className="absolute top-3 right-3 h-6 px-2.5 inline-flex items-center text-[10px] font-semibold bg-black/55 text-white backdrop-blur pointer-events-none rounded-full tabular-nums">{i + 1}/{images.length}</span>
            <button type="button" aria-label="Previous image" onClick={() => go(-1)} className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 text-black grid place-items-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition shadow"><Ic.left c="w-4 h-4" /></button>
            <button type="button" aria-label="Next image" onClick={() => go(1)} className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 text-black grid place-items-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition shadow"><Ic.right c="w-4 h-4" /></button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 mt-3 overflow-x-auto pm-sb px-0.5 pb-1">
          {images.map((u, k) => (
            <button type="button" key={k} onClick={() => setI(k)} aria-label={`Show image ${k + 1}`} aria-current={k === i} className={`w-16 h-16 shrink-0 overflow-hidden border-2 transition ${skin.chipR} ${k === i ? 'border-[var(--pm-accent)] opacity-100' : 'border-transparent opacity-55 hover:opacity-100'}`}>
              <Img src={u} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* =====================================================================
   ProductDetail — full product page: gallery, price/discount, stock,
   description, colors, sizes + guide, qty, delivery/returns, similar
   ===================================================================== */
function ProductDetail({ S, skin, layout }: { S: any; skin: Skin; layout: 'modal' | 'sheet' | 'full' }) {
  const p = S.sel
  const c = S.c
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState('')
  const [color, setColor] = useState<string>(p.colors[0] || '')
  const [qty, setQty] = useState(1)
  const [err, setErr] = useState(false)
  const [more, setMore] = useState(false)
  const [guide, setGuide] = useState(false)
  const [tab, setTab] = useState<'delivery' | 'returns' | 'details'>('delivery')
  const [zoom, setZoom] = useState<number | null>(null)
  const st = stockState(p)
  const out = st === 'out'
  const max = p.stock !== undefined ? Math.max(1, p.stock) : 99
  const pct = discountPct(p)
  const long = String(p.description).length > 180

  useEffect(() => {
    const doc = ref.current?.ownerDocument
    if (!doc) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (zoomRef.current !== null) setZoom(null); else S.closeProduct() } }
    doc.addEventListener('keydown', onKey)
    const prev = doc.body.style.overflow
    doc.body.style.overflow = 'hidden'
    return () => { doc.removeEventListener('keydown', onKey); doc.body.style.overflow = prev }
  }, [])
  const zoomRef = useRef<number | null>(null)
  zoomRef.current = zoom

  const submit = (direct: boolean) => {
    if (out) return
    if (p.sizes.length && !size) {
      setErr(true); setTimeout(() => setErr(false), 700)
      ref.current?.querySelector('[data-sizes]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    S.addToCart(p, qty, { size, color })
    S.closeProduct()
    if (direct) setTimeout(S.openCart, 260)
  }

  const similar = useMemo(() => {
    const others = S.products.filter((x: any) => x.id !== p.id)
    const same = others.filter((x: any) => p.category && x.category === p.category)
    return [...same, ...others.filter((x: any) => !same.includes(x))].slice(0, 4)
  }, [S.products, p.id, p.category])

  const shareHref = `https://wa.me/?text=${encodeURIComponent(`${p.name} — ${S.m(p.price)}\n${S.storeUrl}`)}`
  const rows: [string, string][] = [
    ['Category', p.category || 'General'],
    ['Availability', out ? 'Sold out' : p.stock !== undefined && p.stock <= 20 ? `${p.stock} in stock` : 'In stock'],
    ...(p.sizes.length ? [['Sizes', p.sizes.join(', ')] as [string, string]] : []),
    ...(p.colors.length ? [['Colors', p.colors.join(', ')] as [string, string]] : []),
    ['Payment', 'Cash on delivery'],
  ]

  const closeBtn = (
    <button type="button" onClick={S.closeProduct} aria-label="Close" title="Close product details" className={`w-9 h-9 grid place-items-center border ${skin.line} ${skin.chipR} hover:opacity-70 transition`}><Ic.x c="w-4 h-4" /></button>
  )

  const info = (
    <div className="flex flex-col gap-5 p-5 md:p-7">
      <div className="flex items-center justify-between gap-3">
        <div className={`flex items-center gap-2 text-[11px] flex-wrap ${skin.muted}`}>
          {p.category && <span className={`px-2.5 h-6 inline-flex items-center border ${skin.line} ${skin.chipR}`}>{p.category}</span>}
          <span className="inline-flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${st === 'out' ? 'bg-red-500' : st === 'low' ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
            {st === 'out' ? S.t('soldOut') : st === 'low' ? `Only ${p.stock} left` : S.t('inStock')}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => S.toggleWish(p.id)} aria-label={S.isWished(p.id) ? 'Remove from saved' : 'Save'} aria-pressed={S.isWished(p.id)} className={`w-9 h-9 grid place-items-center border ${skin.line} ${skin.chipR} transition hover:opacity-70 ${S.isWished(p.id) ? 'text-red-500' : ''}`}><Ic.heart c="w-4 h-4" fill={S.isWished(p.id)} /></button>
          <a href={shareHref} target="_blank" rel="noreferrer" aria-label="Share on WhatsApp" className={`w-9 h-9 grid place-items-center border ${skin.line} ${skin.chipR} transition hover:opacity-70`}><Ic.share c="w-4 h-4" /></a>
          {layout !== 'full' && closeBtn}
        </div>
      </div>

      <div>
        <h2 className={`text-[26px] md:text-[32px] leading-[1.05] ${skin.title}`}>{p.name}</h2>
        <div className="mt-3 flex items-center gap-3 flex-wrap">
          <PriceLine p={p} S={S} big="text-[24px]" strike="text-[14px] opacity-50" />
          {pct > 0 && <span className="h-6 px-2.5 inline-flex items-center text-[11px] font-bold bg-[var(--pm-accent)] text-black rounded-full">Save {pct}%</span>}
          {c.freeShippingBadge && <span className={`h-6 px-2.5 inline-flex items-center gap-1.5 text-[10.5px] font-semibold border ${skin.line} rounded-full`}><Ic.truck c="w-3 h-3" />{c.freeShippingBadge}</span>}
        </div>
        {pct > 0 && <div className={`mt-1 text-[12px] ${skin.muted}`}>You save {S.m(p.original_price - p.price)}</div>}
      </div>

      {p.description && (
        <div>
          <p className={`text-[13.5px] leading-[1.65] ${skin.muted} ${long && !more ? 'line-clamp-4' : ''}`}>{p.description}</p>
          {long && <button type="button" onClick={() => setMore(!more)} className="mt-1.5 text-[12px] font-semibold underline underline-offset-4">{more ? 'Show less' : 'Read more'}</button>}
        </div>
      )}

      {p.colors.length > 0 && (
        <div>
          <div className="text-[12px] font-semibold mb-2.5">{S.t('color')}: <span className={`font-normal ${skin.muted}`}>{color}</span></div>
          <div className="flex flex-wrap gap-2.5">{p.colors.map((n: string) => <Swatch key={n} name={n} on={color === n} onClick={() => setColor(n)} skin={skin} />)}</div>
        </div>
      )}

      {p.sizes.length > 0 && (
        <div data-sizes className={err ? 'pm-shake' : ''}>
          <div className="flex items-center justify-between mb-2.5">
            <div className="text-[12px] font-semibold">{S.t('availableSizes')}: <span className={`font-normal ${err ? 'text-red-500' : skin.muted}`}>{size || (err ? S.t('chooseSize') : S.t('selectSize'))}</span></div>
            <button type="button" onClick={() => setGuide(!guide)} className={`inline-flex items-center gap-1.5 text-[12px] underline underline-offset-4 ${skin.muted}`}><Ic.ruler c="w-3.5 h-3.5" />{S.t('sizeGuide')}</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {p.sizes.map((s: string) => (
              <button type="button" key={s} onClick={() => setSize(s)} aria-pressed={size === s} className={`min-w-[46px] h-10 px-3.5 text-[13px] font-semibold border transition ${skin.chipR} ${size === s ? skin.chipOn : skin.chip} ${err && !size ? 'border-red-400' : ''}`}>{s}</button>
            ))}
          </div>
          {guide && <div className={`mt-3 p-3.5 text-[12.5px] leading-[1.6] pm-fade ${skin.soft} ${skin.chipR}`}>{c.sizeGuide}</div>}
        </div>
      )}

      <div className="flex items-center gap-4">
        <div className={`inline-flex items-center border ${skin.line} ${skin.chipR}`}>
          <button type="button" aria-label="Decrease quantity" onClick={() => setQty(q => Math.max(1, q - 1))} className="w-10 h-10 grid place-items-center hover:opacity-60"><Ic.minus c="w-4 h-4" /></button>
          <span className="w-9 text-center font-bold tabular-nums">{qty}</span>
          <button type="button" aria-label="Increase quantity" onClick={() => setQty(q => Math.min(max, q + 1))} className="w-10 h-10 grid place-items-center hover:opacity-60"><Ic.plus c="w-4 h-4" /></button>
        </div>
        {p.stock !== undefined && p.stock > 0 && p.stock <= 20 && <span className={`text-[12px] ${skin.muted}`}>{p.stock} available</span>}
      </div>

      <div>
        <div className={`flex border-b ${skin.line}`}>
          {(['delivery', 'returns', 'details'] as const).map(k => (
            <button type="button" key={k} onClick={() => setTab(k)} className={`px-3.5 h-10 text-[12px] font-semibold capitalize -mb-px border-b-2 transition ${tab === k ? 'border-[var(--pm-accent)]' : `border-transparent ${skin.muted}`}`}>{k}</button>
          ))}
        </div>
        <div className={`pt-3.5 text-[13px] leading-[1.65] ${skin.muted} pm-fade`} key={tab}>
          {tab === 'delivery' && c.deliveryNote}
          {tab === 'returns' && c.returnNote}
          {tab === 'details' && <dl className="grid grid-cols-[110px_1fr] gap-y-2">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="opacity-60">{k}</dt><dd className="font-medium text-current">{v}</dd></div>)}</dl>}
        </div>
      </div>

      {(c.trustBadges || []).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {c.trustBadges.map((b: string, i: number) => <span key={i} className={`h-8 px-3 inline-flex items-center gap-1.5 text-[11.5px] font-medium border ${skin.line} ${skin.chipR}`}>{i === 0 ? <Ic.truck c="w-3.5 h-3.5" /> : i === 1 ? <Ic.undo c="w-3.5 h-3.5" /> : <Ic.check c="w-3.5 h-3.5" />}{b}</span>)}
        </div>
      )}

      {c.showSimilar && similar.length > 0 && (
        <div className={`pt-5 border-t ${skin.line}`}>
          <div className="text-[13px] font-bold mb-3">You may also like</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {similar.map((x: any) => (
              <button type="button" key={x.id} onClick={() => S.openProduct(x)} className="text-left group">
                <div className={`aspect-square overflow-hidden ${skin.chipR} ${skin.soft}`}><Img src={x.images[0]} alt={x.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" /></div>
                <div className="mt-1.5 text-[12px] font-semibold truncate">{x.name}</div>
                <div className={`text-[11.5px] ${skin.muted} tabular-nums`}>{S.m(x.price)}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )

  const dock = (
    <div className={`sticky bottom-0 z-10 px-5 md:px-7 py-3.5 border-t ${skin.dock}`}>
      <div className="grid grid-cols-[1fr_auto] gap-2.5">
        <button type="button" disabled={out} onClick={() => submit(false)} className={`h-12 px-5 text-[13.5px] font-bold transition active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none ${skin.btn}`}>
          {out ? S.t('soldOut') : `${S.t('addToCart')} · ${S.m(p.price * qty)}`}
        </button>
        <button type="button" disabled={out} onClick={() => submit(true)} className={`h-12 px-5 text-[13px] font-bold inline-flex items-center gap-2 transition active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none ${skin.btnAlt}`}>
          <Ic.chat c="w-4 h-4" /><span className="hidden sm:inline">Order now</span>
        </button>
      </div>
    </div>
  )

  const lightbox = zoom !== null && (
    <div className="fixed inset-0 z-[160] bg-black/92 flex items-center justify-center pm-fade" onClick={() => setZoom(null)} role="dialog" aria-label="Image viewer">
      <img src={p.images[zoom]} alt={p.name} className="max-w-[94vw] max-h-[90vh] object-contain" />
      <button type="button" aria-label="Close viewer" title="Close image viewer" onClick={event => { event.stopPropagation(); setZoom(null) }} className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white grid place-items-center"><Ic.x c="w-5 h-5" /></button>
      {p.images.length > 1 && <>
        <button type="button" aria-label="Previous" onClick={e => { e.stopPropagation(); setZoom((zoom - 1 + p.images.length) % p.images.length) }} className="absolute left-3 w-11 h-11 rounded-full bg-white/15 text-white grid place-items-center"><Ic.left c="w-5 h-5" /></button>
        <button type="button" aria-label="Next" onClick={e => { e.stopPropagation(); setZoom((zoom + 1) % p.images.length) }} className="absolute right-3 w-11 h-11 rounded-full bg-white/15 text-white grid place-items-center"><Ic.right c="w-5 h-5" /></button>
      </>}
    </div>
  )

  if (layout === 'full') {
    return (
      <div ref={ref} role="dialog" aria-modal="true" aria-label={p.name} className={`fixed inset-0 z-[120] overflow-y-auto pm-fade ${skin.root}`}>
        <div className="grid lg:grid-cols-[1.1fr_1fr] min-h-full">
          <div className="relative p-3 lg:p-6"><Gallery p={p} skin={skin} mode="stack" onZoom={setZoom} /></div>
          <div className="relative lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto flex flex-col">
            <div className="flex items-center justify-between px-5 md:px-7 pt-5">
              <button type="button" onClick={S.closeProduct} className="inline-flex items-center gap-2 text-[12.5px] font-semibold hover:opacity-70"><Ic.left c="w-4 h-4" />Back to store</button>
              <button type="button" onClick={S.openCart} className="inline-flex items-center gap-2 text-[12.5px] font-semibold hover:opacity-70"><Ic.bag c="w-4 h-4" />Cart ({S.cartCount})</button>
            </div>
            <div className="flex-1">{info}</div>
            {dock}
          </div>
        </div>
        {lightbox}
      </div>
    )
  }

  const sheet = layout === 'sheet'
  return (
    <div className={`fixed inset-0 z-[120] flex ${sheet ? 'items-end md:items-center' : 'items-center'} justify-center md:p-6 ${sheet ? '' : 'p-3'} ${skin.scrim} pm-fade`} onClick={S.closeProduct}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={p.name} onClick={e => e.stopPropagation()} className={`relative w-full max-w-[1060px] max-h-[94vh] md:max-h-[90vh] overflow-y-auto md:overflow-hidden grid md:grid-cols-[1.05fr_1fr] ${sheet ? 'pm-sheet md:pm-pop' : 'pm-pop'} ${skin.panel}`}>
        {sheet && <div className="md:hidden absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-black/20 z-10" />}
        <div className="p-3 md:p-5 md:overflow-y-auto md:max-h-[90vh]"><Gallery p={p} skin={skin} mode="carousel" onZoom={setZoom} /></div>
        <div className="flex flex-col md:max-h-[90vh] md:overflow-y-auto">
          <div className="flex-1">{info}</div>
          {dock}
        </div>
      </div>
      {lightbox}
    </div>
  )
}

/* =====================================================================
   CartDrawer — grouped lines, qty, free-shipping progress, WhatsApp order
   ===================================================================== */
function CartDrawer({ S, skin }: { S: any; skin: Skin }) {
  const c = S.c
  const ref = useRef<HTMLDivElement>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const open = S.cartOpen
  const thr = Number(c.freeShippingOver) || 0
  const left = Math.max(0, thr - S.cartTotal)
  const pct = thr ? Math.min(100, (S.cartTotal / thr) * 100) : 0

  useEffect(() => {
    if (!open) return
    const doc = ref.current?.ownerDocument
    if (!doc) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') S.closeCart() }
    doc.addEventListener('keydown', onKey)
    return () => doc.removeEventListener('keydown', onKey)
  }, [open])

  const order = () => {
    if (!S.profile || S.cartCount === 0) return
    if (S.orderInboxEnabled) { S.onCheckout?.(); S.closeCart(); return }
    if (!name.trim()) { setErr('Please enter your name'); return }
    if (!address.trim()) { setErr('Please enter your delivery address'); return }
    setErr('')
    S.lines.forEach((l: any) => S.track?.('whatsapp_click', l.item.id))
    const rows = S.lines.map((l: any, i: number) => `${i + 1}. ${l.item.name}${l.size ? ` — Size ${l.size}` : ''}${l.color ? ` — ${l.color}` : ''} × ${l.qty} — ${S.m(l.item.price * l.qty)}`)
    const msg = [`Hi ${S.profile.business_name || ''}!`, `*${c.orderIntro || 'New order'}*`, '', ...rows, '', `Total: ${S.m(S.cartTotal)}${thr && left === 0 ? ' (free shipping)' : ''}`, `Name: ${name.trim()}`, phone.trim() ? `Phone: ${phone.trim()}` : '', `Address: ${address.trim()}`, note.trim() ? `Note: ${note.trim()}` : '', `Store: ${S.storeUrl}`].filter((x, i, a) => x !== '' || (a[i - 1] !== '' && i < a.length - 1)).join('\n')
    window.open(`https://wa.me/${S.digits}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  return (
    <div ref={ref} className={`fixed inset-0 z-[130] ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div className={`absolute inset-0 transition-opacity duration-300 ${skin.scrim} ${open ? 'opacity-100' : 'opacity-0'}`} onClick={S.closeCart} />
      <aside role="dialog" aria-modal="true" aria-label="Cart" className={`absolute right-0 top-0 bottom-0 w-full max-w-[420px] flex flex-col transition-transform duration-[450ms] ease-[cubic-bezier(.2,.8,.2,1)] ${open ? 'translate-x-0' : 'translate-x-full'} ${skin.drawer}`}>
        <div className={`px-5 h-16 shrink-0 flex items-center justify-between border-b ${skin.line}`}>
          <h3 className={`text-[17px] ${skin.title}`}>{c.cartTitle} <span className={`text-[13px] font-medium ${skin.muted}`}>({S.cartCount})</span></h3>
          <button type="button" onClick={S.closeCart} aria-label="Close cart" title="Close shopping bag" className={`w-9 h-9 grid place-items-center border ${skin.line} ${skin.chipR} hover:opacity-70`}><Ic.x c="w-4 h-4" /></button>
        </div>

        {thr > 0 && S.cartCount > 0 && (
          <div className={`px-5 py-3.5 border-b ${skin.line}`}>
            <div className="text-[12.5px] font-medium">{left === 0 ? '🎉 You unlocked free shipping' : <>Add <b>{S.m(left)}</b> more for free shipping</>}</div>
            <div className={`mt-2 h-1.5 rounded-full overflow-hidden ${skin.soft}`}><div className="h-full rounded-full bg-[var(--pm-accent)] transition-all duration-700" style={{ width: `${pct}%` }} /></div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {S.lines.map((l: any) => (
            <div key={l.key} className={`flex gap-3 p-3 border ${skin.line} ${skin.chipR} pm-fade`}>
              <Img src={l.item.images[0]} alt={l.item.name} className={`w-[72px] h-[72px] object-cover shrink-0 ${skin.chipR}`} />
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-semibold truncate">{l.item.name}</div>
                <div className={`mt-0.5 text-[11.5px] ${skin.muted}`}>{[l.size && `Size ${l.size}`, l.color].filter(Boolean).join(' · ') || 'Standard'}</div>
                <div className="mt-2 flex items-center justify-between">
                  <div className={`inline-flex items-center border ${skin.line} ${skin.chipR}`}>
                    {S.canRemove && <button type="button" aria-label="Remove one" onClick={() => S.changeQty(l, -1)} className="w-8 h-8 grid place-items-center hover:opacity-60"><Ic.minus c="w-3.5 h-3.5" /></button>}
                    <span className={`${S.canRemove ? 'w-7' : 'px-3'} text-center text-[12.5px] font-bold tabular-nums`}>{S.canRemove ? l.qty : `× ${l.qty}`}</span>
                    <button type="button" aria-label="Add one" onClick={() => S.changeQty(l, 1)} className="w-8 h-8 grid place-items-center hover:opacity-60"><Ic.plus c="w-3.5 h-3.5" /></button>
                  </div>
                  <div className="text-[13px] font-bold tabular-nums">{S.m(l.item.price * l.qty)}</div>
                </div>
              </div>
            </div>
          ))}
          {S.cartCount === 0 && (
            <div className="py-20 text-center">
              <div className={`w-14 h-14 mx-auto grid place-items-center border ${skin.line} rounded-full ${skin.muted}`}><Ic.bag c="w-6 h-6" /></div>
              <div className="mt-4 text-[14px] font-semibold">{c.cartEmpty}</div>
              <button type="button" onClick={S.closeCart} className="mt-3 text-[12.5px] underline underline-offset-4">{S.t('continueShopping')}</button>
            </div>
          )}
        </div>

        {S.cartCount > 0 && (
          <div className={`px-5 py-4 border-t space-y-2.5 ${skin.line}`}>
            {S.orderInboxEnabled ? <>
              <p className={`text-[12px] leading-5 ${skin.muted}`}>Submit your order request, then confirm delivery and payment details with the seller on WhatsApp.</p>
              <div className="flex items-center justify-between pt-1"><span className={`text-[12.5px] ${skin.muted}`}>{S.t('subtotal')}</span><span className="text-[20px] font-extrabold tabular-nums">{S.m(S.cartTotal)}</span></div>
              <button type="button" onClick={order} className={`w-full h-12 text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition active:scale-[0.98] ${skin.btn}`}><Ic.chat c="w-4 h-4" />{S.t('placeOrder')}</button>
            </> : <>
              <input value={name} onChange={e => setName(e.target.value)} placeholder={`${S.t('customerName')} *`} aria-label={S.t('customerName')} className={`w-full h-11 px-3.5 text-[13px] outline-none ${skin.input}`} />
              <input value={phone} onChange={e => setPhone(e.target.value)} placeholder={`${S.t('phone')} (optional)`} inputMode="tel" aria-label={S.t('phone')} className={`w-full h-11 px-3.5 text-[13px] outline-none ${skin.input}`} />
              <input value={address} onChange={e => setAddress(e.target.value)} placeholder={`${S.t('address')} *`} aria-label={S.t('address')} className={`w-full h-11 px-3.5 text-[13px] outline-none ${skin.input}`} />
              <input value={note} onChange={e => setNote(e.target.value)} placeholder={S.t('notes')} aria-label={S.t('notes')} className={`w-full h-11 px-3.5 text-[13px] outline-none ${skin.input}`} />
              {err && <div role="alert" className="text-[12px] font-medium text-red-500 pm-fade">{err}</div>}
              <div className="flex items-center justify-between pt-1"><span className={`text-[12.5px] ${skin.muted}`}>Total{thr > 0 && left === 0 ? ' · free shipping' : ''}</span><span className="text-[20px] font-extrabold tabular-nums">{S.m(S.cartTotal)}</span></div>
              <button type="button" onClick={order} className={`w-full h-12 text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition active:scale-[0.98] ${skin.btn}`}><Ic.chat c="w-4 h-4" />{c.orderButton}</button>
            </>}
          </div>
        )}
      </aside>
    </div>
  )
}

function safeSocialHref(platform: string, value: unknown): string | null {
  let href = String(value || '').trim()
  if (!href) return null
  if (platform === 'instagram' && /^@[\w.]+$/.test(href)) href = `https://instagram.com/${href.slice(1)}`
  if (platform === 'whatsapp' && /^[+\d\s().-]+$/.test(href)) {
    const d = href.replace(/\D/g, '')
    const normalized = d.startsWith('00') ? d.slice(2) : d.startsWith('0') && d.length >= 10 && d.length <= 11 ? `92${d.slice(1)}` : d.length === 10 && d.startsWith('3') ? `92${d}` : d
    href = `https://wa.me/${normalized}`
  }
  try {
    const parsed = new URL(href)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null
  } catch {
    return null
  }
}

function SocialMark({ platform }: { platform: string }) {
  if (platform === 'instagram') return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.6" cy="6.7" r=".9" fill="currentColor" stroke="none"/></svg>
  if (platform === 'whatsapp') return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 11.7a8 8 0 0 1-11.8 7l-4.2 1.1 1.1-4.1A8 8 0 1 1 20 11.7Z"/><path d="M9 8.5c.3-.5.6-.5.9-.5h.4c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.2.2-.2.4 0 .7.5.8 1.2 1.5 2.1 1.9.3.1.5.1.7-.1l.7-.8c.2-.2.4-.2.7-.1l1.6.8c.3.1.4.3.4.5 0 .4-.2 1-.6 1.3-.4.4-1.1.6-1.7.5-1-.1-2.2-.7-3.5-1.8-1.1-.9-2-2.1-2.3-3.2-.3-1 .1-2 .5-2.5Z"/></svg>
  if (platform === 'facebook') return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M13.4 21v-8h2.7l.4-3.1h-3.1V8c0-.9.3-1.5 1.6-1.5h1.7V3.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.2v3.1H10v8h3.4Z"/></svg>
  return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M5.2 8.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6ZM3.7 10h3v10h-3zM9 10h2.9v1.4h.1c.4-.8 1.4-1.7 2.9-1.7 3.1 0 3.7 2 3.7 4.6V20h-3v-5.1c0-1.2 0-2.7-1.7-2.7s-2 1.3-2 2.6V20H9z"/></svg>
}

function SocialLinks({ S }: { S: any }) {
  const { c } = S
  const available = [
    ['instagram', 'Instagram'], ['whatsapp', 'WhatsApp'], ['facebook', 'Facebook'], ['linkedin', 'LinkedIn'],
  ].flatMap(([platform, label]) => {
    const entry = c.socialLinks?.[platform]
    const href = entry?.enabled ? safeSocialHref(platform, entry.url || (platform === 'whatsapp' ? S.profile?.whatsapp_number : '')) : null
    return href ? [{ platform, label, href }] : []
  })
  if (!available.length) return null
  return (
    <nav aria-label="Social links" className="pm-social-buttons mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-center gap-2.5 border-t border-[var(--pm-accent)]/25 px-4 py-7 sm:gap-3 sm:px-6">
      {c.socialTitle && <span className="mr-1 w-full text-center text-[9px] font-semibold uppercase tracking-[.2em] text-current/55 sm:w-auto">{c.socialTitle}</span>}
      {available.map(({ platform, label, href }) => <a key={platform} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Visit ${label}`} className="pm-social-pill inline-flex h-10 items-center gap-2 border border-[var(--pm-accent)]/50 px-4 text-[10px] font-semibold tracking-[.08em] transition hover:-translate-y-0.5 hover:bg-[var(--pm-accent)] hover:text-black"><SocialMark platform={platform} /><span>{label}</span></a>)}
    </nav>
  )
}

/* ------------------------------ toast + overlays ------------------------------ */
function Overlays({ S, skin, layout }: { S: any; skin: Skin; layout: 'modal' | 'sheet' | 'full' }) {
  return (
    <>
      <SocialLinks S={S} />
      {S.sel && <ProductDetail key={S.sel.id} S={S} skin={skin} layout={layout} />}
      <CartDrawer S={S} skin={skin} />
      <div aria-live="polite" className={`fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-6 z-[150] transition-all duration-500 ease-[cubic-bezier(.2,.9,.25,1.2)] ${S.toast ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
        <button type="button" onClick={S.openCart} className="h-11 pl-4 pr-3 rounded-full bg-[#0A0A0A] text-white text-[12.5px] font-medium inline-flex items-center gap-3 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.5)] max-w-[92vw]">
          <span className="w-5 h-5 rounded-full bg-[var(--pm-accent)] text-black grid place-items-center shrink-0"><Ic.check c="w-3 h-3" /></span>
          <span className="truncate">{S.toast}</span>
          <span className="shrink-0 h-7 px-2.5 rounded-full bg-white/15 inline-flex items-center text-[11px] font-semibold">View cart</span>
        </button>
      </div>
    </>
  )
}

/* ----------------------------------- CSS ----------------------------------- */
const PM_BASE_CSS = `
@keyframes pmFade{from{opacity:0}to{opacity:1}}
@keyframes pmPop{from{opacity:0;transform:translateY(22px) scale(.97)}to{opacity:1;transform:none}}
@keyframes pmSheet{from{transform:translateY(100%)}to{transform:none}}
@keyframes pmRise{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
@keyframes pmMarquee{to{transform:translateX(-50%)}}
@keyframes pmMonoSlide{to{transform:translateX(-25%)}}
.pm-mono-marquee{animation:pmMonoSlide 30s linear infinite}
@media(prefers-reduced-motion:reduce){.pm-mono-marquee{animation:none}}
@keyframes pmFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
@keyframes pmShake{0%,100%{transform:none}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
@keyframes pmSpin{to{transform:rotate(1turn)}}
@keyframes pmKen{from{transform:scale(1)}to{transform:scale(1.09)}}
@keyframes pmPulse{0%,100%{opacity:1}50%{opacity:.45}}
@keyframes pmShine{from{transform:translateX(-120%)}to{transform:translateX(220%)}}
.pm-fade{animation:pmFade .3s ease both}
.pm-pop{animation:pmPop .45s cubic-bezier(.2,.8,.2,1) both}
.pm-sheet{animation:pmSheet .5s cubic-bezier(.2,.8,.2,1) both}
.pm-rise{animation:pmRise .8s cubic-bezier(.2,.8,.2,1) both}
.pm-marquee{animation:pmMarquee 32s linear infinite;width:max-content}
.pm-float{animation:pmFloat 6s ease-in-out infinite}
.pm-shake{animation:pmShake .5s ease}
.pm-spin{animation:pmSpin 24s linear infinite}
.pm-ken{animation:pmKen 16s ease-in-out infinite alternate}
.pm-sb{scrollbar-width:none}.pm-sb::-webkit-scrollbar{display:none}
.pm-reveal{opacity:1}
@keyframes pmThemeEnter{from{opacity:.5;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
.pm-spike main>section,
.pm-shoe main>section,
.pm-trenzo main>section,
.pm-beige main>section,
.pm-dark main>section,
.pm-edit main>section,
.pm-saffron main>section,
.pm-atelier main>section,
.pm-mono main>section,
.pm-noir main>section{animation:pmThemeEnter .72s cubic-bezier(.2,.8,.2,1) both}
.pm-spike main>section:nth-child(2),
.pm-shoe main>section:nth-child(2),
.pm-trenzo main>section:nth-child(2),
.pm-beige main>section:nth-child(2),
.pm-dark main>section:nth-child(2),
.pm-edit main>section:nth-child(2),
.pm-saffron main>section:nth-child(2),
.pm-atelier main>section:nth-child(2),
.pm-mono main>section:nth-child(2),
.pm-noir main>section:nth-child(2){animation-delay:.08s}
.pm-spike main>section:nth-child(3),
.pm-shoe main>section:nth-child(3),
.pm-trenzo main>section:nth-child(3),
.pm-beige main>section:nth-child(3),
.pm-dark main>section:nth-child(3),
.pm-edit main>section:nth-child(3),
.pm-saffron main>section:nth-child(3),
.pm-atelier main>section:nth-child(3),
.pm-mono main>section:nth-child(3),
.pm-noir main>section:nth-child(3){animation-delay:.16s}
.pm-spike button:not(:disabled),
.pm-shoe button:not(:disabled),
.pm-trenzo button:not(:disabled),
.pm-beige button:not(:disabled),
.pm-dark button:not(:disabled),
.pm-edit button:not(:disabled),
.pm-saffron button:not(:disabled),
.pm-atelier button:not(:disabled),
.pm-mono button:not(:disabled),
.pm-noir button:not(:disabled){transition:transform .22s ease,filter .22s ease,background-color .22s ease,border-color .22s ease}
.pm-spike button:not(:disabled):hover,
.pm-shoe button:not(:disabled):hover,
.pm-trenzo button:not(:disabled):hover,
.pm-beige button:not(:disabled):hover,
.pm-dark button:not(:disabled):hover,
.pm-edit button:not(:disabled):hover,
.pm-saffron button:not(:disabled):hover,
.pm-atelier button:not(:disabled):hover,
.pm-mono button:not(:disabled):hover,
.pm-noir button:not(:disabled):hover{filter:brightness(1.06)}
.pm-social-buttons{animation:pmThemeEnter .55s cubic-bezier(.2,.8,.2,1) both}
.pm-saffron .pm-social-pill{border-radius:999px;background:#FFFCF7;color:#8C3F2B}
.pm-atelier .pm-social-pill{border-width:0 0 1px;border-radius:0;background:transparent;color:#536746}
.pm-mono .pm-social-pill{border:2px solid #111;border-radius:0;background:#fff;color:#111}
.pm-noir .pm-social-pill{border-color:var(--pm-accent);border-radius:0;background:#14110C;color:#D8C59B}
.pm-social-pill:hover{box-shadow:0 8px 22px rgba(0,0,0,.14)}
@supports (animation-timeline: view()){.pm-reveal{animation:pmRise linear both;animation-timeline:view();animation-range:entry 0% entry 42%}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important;scroll-behavior:auto!important}}
`


/* ============================== 3. THEME VIEWS ============================== */
/* ---------- SpikePremiumTheme ---------- */
/* SPIKE — streetwear / neo-brutalist. Heavy type, hard shadows, lime stickers, endless ticker. */
const SPIKE_SKIN = {
  root: 'bg-[#F2F1EC] text-[#0A0A0A]',
  panel: 'bg-[#FBFAF6] text-[#0A0A0A] border-2 border-black rounded-[22px] shadow-[10px_10px_0_#0A0A0A]',
  drawer: 'bg-[#FBFAF6] text-[#0A0A0A] border-l-2 border-black',
  scrim: 'bg-black/55 backdrop-blur-[2px]',
  muted: 'text-black/60', line: 'border-black/15', soft: 'bg-black/[0.05]',
  chip: 'border-black/25 hover:border-black bg-white', chipOn: 'bg-black text-white border-black', chipR: 'rounded-xl',
  btn: 'bg-[var(--pm-accent)] text-black border-2 border-black rounded-xl shadow-[4px_4px_0_#0A0A0A] hover:shadow-[2px_2px_0_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px]',
  btnAlt: 'bg-black text-white border-2 border-black rounded-xl',
  input: 'bg-white border-2 border-black/15 focus:border-black rounded-xl',
  title: 'font-[800] tracking-[-0.04em] [font-family:var(--pm-display)]',
  dock: 'bg-[#FBFAF6]/95 backdrop-blur border-black/15',
}

const SPIKE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800&family=JetBrains+Mono:wght@500;700&display=swap');
.pm-spike{font-family:'Bricolage Grotesque',system-ui,sans-serif;--pm-display:'Bricolage Grotesque',system-ui,sans-serif}
.pm-spike .mono{font-family:'JetBrains Mono',ui-monospace,monospace}
@keyframes pmTick{to{transform:translateX(-50%)}}
`

function Card({ p, i, S }: any) {
  const pct = discountPct(p)
  const st = stockState(p)
  return (
    <article className="pm-reveal group relative bg-white border-2 border-black rounded-[20px] p-2.5 transition-all duration-300 hover:-translate-x-1 hover:-translate-y-1 hover:shadow-[7px_7px_0_#0A0A0A]">
      <div className="relative overflow-hidden rounded-[14px] aspect-square bg-[#EDECE6]">
        <button type="button" onClick={() => S.openProduct(p)} aria-label={`View ${p.name}`} className="absolute inset-0 w-full h-full">
          <Img src={p.images[0]} alt={p.name} className="absolute inset-0 w-full h-full object-cover transition duration-700 group-hover:scale-105" />
          {p.images[1] && <Img src={p.images[1]} className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-500" />}
        </button>
        <div className="absolute top-2 left-2 flex flex-col gap-1 pointer-events-none">
          {i < 2 && st !== 'out' && <span className="h-5 px-2 inline-flex items-center text-[9px] font-black mono bg-[var(--pm-accent)] border border-black rounded-full">{S.c.hotBadge}</span>}
          {pct > 0 && <span className="h-5 px-2 inline-flex items-center text-[9px] font-black mono bg-black text-white rounded-full">−{pct}%</span>}
        </div>
        <button type="button" onClick={() => S.toggleWish(p.id)} aria-label="Save" aria-pressed={S.isWished(p.id)} className={`absolute top-2 right-2 w-8 h-8 grid place-items-center rounded-full border-2 border-black transition ${S.isWished(p.id) ? 'bg-black text-[var(--pm-accent)]' : 'bg-white hover:bg-[var(--pm-accent)]'}`}><Ic.heart c="w-3.5 h-3.5" fill={S.isWished(p.id)} /></button>
        {st === 'out'
          ? <div className="absolute inset-0 bg-white/70 grid place-items-center pointer-events-none"><span className="mono text-[11px] font-bold bg-black text-white px-3 h-7 inline-flex items-center rounded-full">SOLD OUT</span></div>
          : <button type="button" onClick={() => S.quickAdd(p)} aria-label={`Quick add ${p.name}`} title="Add this product to your bag" className="absolute bottom-2 right-2 w-10 h-10 grid place-items-center rounded-full border-2 border-black bg-[var(--pm-accent)] md:translate-y-14 md:group-hover:translate-y-0 transition-transform duration-300 hover:rotate-90"><Ic.plus c="w-4 h-4" /></button>}
      </div>
      <button type="button" onClick={() => S.openProduct(p)} className="block w-full text-left mt-3 px-0.5">
        <div className="text-[13px] font-bold truncate">{p.name}</div>
        <div className="mt-0.5"><PriceLine p={p} S={S} big="text-[15px]" strike="text-[11px] opacity-45" /></div>
        <div className={`mono mt-1.5 text-[9.5px] tracking-wide ${st === 'low' ? 'text-red-600 font-bold' : 'text-black/45'}`}>{st === 'low' ? `ONLY ${p.stock} LEFT` : p.sizes.length ? `SIZES ${p.sizes.slice(0, 4).join(' / ')}${p.sizes.length > 4 ? '…' : ''}` : `${S.c.freeShippingBadge || 'FREE DELIVERY'} • COD`}</div>
      </button>
    </article>
  )
}

function SpikePremiumTheme({ S }: { S: any }) {
  const { c, filtered } = S
  const lines = splitLines(c.heroTitle)
  const ticker = c.tickerText || S.chips.filter((x: string) => x.toLowerCase() !== 'all').join('  ✦  ') || 'FRESH DROPS'
  const first = S.products[0]

  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className={`pm-spike relative min-h-screen antialiased overflow-x-clip ${SPIKE_SKIN.root}`}>
      <style>{PM_BASE_CSS + SPIKE_CSS}</style>

      {c.showAnnouncement && c.announcement && (
        <div className="bg-black text-white h-9 flex items-center overflow-hidden mono text-[10.5px] tracking-[0.14em]">
          <div className="pm-marquee flex whitespace-nowrap gap-10 pr-10">{[0, 1, 2, 3].map(k => <span key={k} className="flex gap-10">{[c.announcement, '✦'].map((t: string, j: number) => <span key={j} className={j ? 'text-[var(--pm-accent)]' : ''}>{t}</span>)}</span>)}</div>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-[#F2F1EC]/85 backdrop-blur-md border-b-2 border-black">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-3">
          <a href="#top" className="flex items-center gap-2.5 min-w-0">
            {c.logoImage ? <img src={c.logoImage} alt={c.headerLabel} className="h-9 max-w-[160px] object-contain" /> : <>
              <span className="w-9 h-9 shrink-0 grid place-items-center bg-[var(--pm-accent)] border-2 border-black rounded-[10px] font-[800] text-[16px] -rotate-6">{S.initial}</span>
              <span className="font-[800] text-[18px] md:text-[20px] tracking-[-0.04em] uppercase truncate">{c.headerLabel}</span>
            </>}
          </a>
          <div className="flex items-center gap-2">
            <span className="hidden md:inline-flex mono items-center gap-2 h-8 px-3 rounded-full border-2 border-black bg-white text-[10px] font-bold"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />LIVE • {S.products.length} ITEMS</span>
            <button type="button" onClick={e => { S.setSavedOnly(!S.savedOnly); S.scrollTo(e, 'pm-collection') }} aria-label="Saved items" title={S.savedOnly ? 'Show all products' : 'Filter to saved items'} className={`relative w-10 h-10 grid place-items-center rounded-full border-2 border-black transition ${S.savedOnly ? 'bg-black text-[var(--pm-accent)]' : 'bg-white hover:bg-[var(--pm-accent)]'}`}>
              <Ic.heart c="w-4 h-4" fill={S.savedOnly} />{S.wish.length > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-black text-white text-[10px] font-bold">{S.wish.length}</span>}
            </button>
            <button type="button" onClick={S.openCart} className="h-10 pl-4 pr-1.5 inline-flex items-center gap-2.5 rounded-full bg-black text-white text-[13px] font-bold hover:-translate-y-0.5 transition">
              <span className="hidden sm:inline">Cart</span><Ic.bag c="w-4 h-4 sm:hidden" />
              <span className="min-w-[28px] h-7 px-2 grid place-items-center rounded-full bg-[var(--pm-accent)] text-black text-[12px] font-extrabold tabular-nums">{S.cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-6 pt-8 md:pt-14 pb-10 grid lg:grid-cols-[1.18fr_0.82fr] gap-10 lg:gap-12 items-center">
        <div>
          <span className="pm-rise mono inline-flex items-center gap-2 h-8 px-3.5 rounded-full border-2 border-black bg-white text-[10.5px] font-bold tracking-widest uppercase"><span className="w-2 h-2 rounded-full bg-[var(--pm-accent)] border border-black animate-pulse" />{c.heroBadge}</span>
          <h1 className="mt-5 text-[clamp(36px,5.6vw,84px)] leading-[0.88] uppercase font-[800] tracking-[-0.055em]">
            {lines.map((l: string, i: number) => (
              <span key={i} className="pm-rise block" style={{ animationDelay: `${120 + i * 110}ms` }}>
                {i === lines.length - 1 && lines.length > 1 ? <span className="inline bg-[var(--pm-accent)] px-2 -mx-2 [box-decoration-break:clone]">{l}</span> : l}
              </span>
            ))}
          </h1>
          <p className="pm-rise mt-6 max-w-[460px] text-[15px] md:text-[16px] leading-[1.5] text-black/65" style={{ animationDelay: '480ms' }}>{c.heroSubtitle}</p>
          <div className="pm-rise mt-7 flex flex-wrap gap-3" style={{ animationDelay: '600ms' }}>
            <button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className={`h-[52px] px-7 text-[14px] font-bold inline-flex items-center gap-2.5 transition ${SPIKE_SKIN.btn}`}>{c.ctaText}<Ic.arrow c="w-4 h-4" /></button>
            {c.secondaryCta && <button type="button" onClick={S.openCart} className="h-[52px] px-7 text-[14px] font-bold rounded-xl border-2 border-black bg-white hover:bg-black hover:text-white transition">{c.secondaryCta} ({S.cartCount})</button>}
          </div>
          {c.showStats && (
            <div className="pm-rise mt-9 grid grid-cols-3 gap-2.5 max-w-[520px]" style={{ animationDelay: '720ms' }}>
              {(c.stats || []).slice(0, 3).map((s: any, i: number) => (
                <div key={i} className="group bg-white border-2 border-black rounded-2xl p-3.5 hover:bg-[var(--pm-accent)] transition-colors"><div className="text-[22px] md:text-[26px] font-[800] tracking-[-0.04em] leading-none">{s.value}</div><div className="mono mt-1.5 text-[10px] uppercase text-black/50 group-hover:text-black/70">{s.label}</div></div>
              ))}
            </div>
          )}
        </div>

        <div className="relative pm-rise" style={{ animationDelay: '300ms' }}>
          <div className="relative bg-white border-2 border-black rounded-[30px] p-3 md:p-4 rotate-[-2deg] shadow-[12px_12px_0_#0A0A0A] hover:rotate-0 transition-transform duration-500">
            <button type="button" onClick={() => first && S.openProduct(first)} aria-label="Open featured product" className="block w-full">
              <Img src={S.heroImg} alt="" className="pm-float w-full aspect-[4/5] object-cover rounded-[22px]" />
            </button>
            {c.freeShippingBadge && <span className="mono absolute top-7 left-7 h-6 px-2.5 inline-flex items-center rounded-full bg-white border-2 border-black text-[10px] font-bold">{c.freeShippingBadge}</span>}
            <div className="absolute left-6 right-6 bottom-6 bg-black text-white rounded-2xl p-3.5 flex items-center justify-between">
              <div className="min-w-0"><div className="text-[12.5px] font-bold truncate">{c.trendingLabel || c.featuredLabel}</div><div className="mono text-[10px] text-white/55 truncate">{first ? first.name : `${S.products.length} curated drops`}</div></div>
              <span className="w-9 h-9 shrink-0 grid place-items-center rounded-full bg-[var(--pm-accent)] text-black"><Ic.arrow c="w-4 h-4" /></span>
            </div>
          </div>
          <div className="absolute -top-5 -right-2 md:-right-6 rotate-12" aria-hidden>
            <div className="pm-float w-[104px] h-[104px] rounded-full bg-[var(--pm-accent)] border-2 border-black grid place-items-center text-center">
              <span className="text-[15px] leading-[0.95] font-[800] uppercase tracking-[-0.03em] whitespace-pre-line">{splitLines(c.stickerText).join('\n')}</span>
            </div>
          </div>
        </div>
      </section>

      {/* TICKER BAND */}
      <div className="my-6 -rotate-1 bg-[var(--pm-accent)] border-y-2 border-black overflow-hidden" aria-hidden>
        <div className="flex whitespace-nowrap py-3 pm-marquee">{[0, 1].map(k => <span key={k} className="flex shrink-0 text-[22px] md:text-[28px] font-[800] uppercase tracking-[-0.03em] pr-10">{Array.from({ length: 6 }).map((_, j) => <span key={j} className="pr-10">{ticker} ✦</span>)}</span>)}</div>
      </div>

      {/* COLLECTION */}
      <section id="pm-collection" className="max-w-[1320px] mx-auto px-4 md:px-6 pt-10 pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><h2 className="text-[34px] md:text-[56px] leading-[0.9] font-[800] tracking-[-0.05em] uppercase">{c.collectionTitle}<span className="text-[var(--pm-accent)] [-webkit-text-stroke:2px_#0A0A0A]"> • {filtered.length}</span></h2>{c.collectionSubtitle && <p className="mono mt-2 text-[11px] uppercase tracking-widest text-black/45">{c.collectionSubtitle}</p>}</div>
          <div className="flex flex-wrap gap-2 items-center">
            {c.showSearch && <SearchBox S={S} className="w-[210px]" inputClass="h-11 rounded-full border-2 border-black bg-white text-[13px]" />}
            {c.showSort && <SortSelect S={S} className="h-11 px-4 rounded-full border-2 border-black bg-white text-[13px] font-semibold" />}
          </div>
        </div>
        <div className="mt-5 flex gap-2 overflow-x-auto pm-sb pb-1">
          {S.chips.map((b: string) => <button type="button" key={b} onClick={() => S.setActive(b)} aria-pressed={S.active === b} className={`h-10 shrink-0 px-5 rounded-full border-2 border-black text-[13px] font-bold transition ${S.active === b ? 'bg-black text-white' : 'bg-white hover:bg-[var(--pm-accent)]'}`}>{b}</button>)}
          {S.savedOnly && <button type="button" onClick={() => S.setSavedOnly(false)} className="h-10 shrink-0 px-4 rounded-full border-2 border-black bg-[var(--pm-accent)] text-[13px] font-bold inline-flex items-center gap-2">Saved only <Ic.x c="w-3.5 h-3.5" /></button>}
        </div>
        <div className="mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
          {filtered.map((p: any, i: number) => <Card key={p.id} p={p} i={i} S={S} />)}
        </div>
        {filtered.length === 0 && (
          <div className="mt-6 border-2 border-dashed border-black rounded-3xl py-16 text-center bg-white">
            <div className="text-[22px] font-[800] tracking-[-0.03em]">Nothing matches that.</div>
            <button type="button" onClick={() => { S.setQuery(''); S.setActive('All'); S.setSavedOnly(false) }} className={`mt-4 h-11 px-6 text-[13px] font-bold ${SPIKE_SKIN.btn}`}>Clear filters</button>
          </div>
        )}
      </section>

      {/* BENEFITS */}
      {(c.trustBadges || []).length > 0 && (
        <section className="max-w-[1320px] mx-auto px-4 md:px-6 py-12">
          <h3 className="text-[28px] md:text-[40px] leading-[0.95] font-[800] tracking-[-0.05em] uppercase max-w-[560px]">{c.whyTitle}</h3>
          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {c.trustBadges.slice(0, 4).map((b: string, i: number) => (
              <div key={i} className="pm-reveal bg-white border-2 border-black rounded-3xl p-5 hover:-translate-y-1 hover:shadow-[6px_6px_0_#0A0A0A] transition-all">
                <div className="mono text-[11px] font-bold text-black/40">0{i + 1}</div>
                <div className="mt-8 text-[20px] font-[800] tracking-[-0.03em] leading-[1.05]">{b}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FOOTER */}
      <footer className="mt-10 bg-black text-white overflow-hidden">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6 pt-14 pb-6">
          <div className="grid md:grid-cols-[1.2fr_1fr] gap-8 items-start">
            <p className="text-[15px] md:text-[17px] leading-[1.5] text-white/70 max-w-[520px]">{c.footerAbout}</p>
            <div className="mono text-[12px] text-white/60 space-y-1.5 md:text-right">
              {c.instagram && <div>IG — <span className="text-[var(--pm-accent)]">{c.instagram}</span></div>}
              {c.address && <div>{c.address}</div>}
              <div>WhatsApp — {S.profile?.whatsapp_number || ''}</div>
            </div>
          </div>
          <div className="mt-10 text-[clamp(52px,17vw,240px)] leading-[0.8] font-[800] uppercase tracking-[-0.06em] text-transparent [-webkit-text-stroke:2px_var(--pm-accent)] select-none truncate">{c.headerLabel}</div>
          <div className="mono mt-6 pt-5 border-t border-white/15 flex flex-wrap justify-between gap-2 text-[10.5px] text-white/40"><span>{c.footerNote || `© ${S.profile?.business_name || c.headerLabel}`}</span><span>COD • FREE SHIPPING OVER {S.m(Number(c.freeShippingOver) || 0)}</span></div>
        </div>
      </footer>

      <Overlays S={S} skin={SPIKE_SKIN} layout="modal" />
    </div>
  )
}

/* ---------- ShoeAppPremiumTheme ---------- */
/* SHOE APP — feels like a native shopping app: carousel, brand bubbles, rails, bottom tab bar. */
const SHOE_SKIN = {
  root: 'bg-[#F3F0FF] text-[#14112B]',
  panel: 'bg-white text-[#14112B] rounded-t-[32px] md:rounded-[32px] shadow-[0_40px_100px_-30px_rgba(76,29,149,0.55)]',
  drawer: 'bg-white text-[#14112B]',
  scrim: 'bg-[#14112B]/50 backdrop-blur-sm',
  muted: 'text-[#14112B]/55', line: 'border-[#14112B]/10', soft: 'bg-[#F3F0FF]',
  chip: 'border-[#14112B]/15 bg-white hover:border-[var(--pm-accent)]', chipOn: 'bg-[var(--pm-accent)] text-white border-[var(--pm-accent)]', chipR: 'rounded-2xl',
  btn: 'bg-[#14112B] text-white rounded-2xl', btnAlt: 'bg-[var(--pm-accent)] text-white rounded-2xl',
  input: 'bg-[#F3F0FF] border border-transparent focus:border-[var(--pm-accent)] rounded-2xl',
  title: 'font-[800] tracking-[-0.03em]',
  dock: 'bg-white/95 backdrop-blur border-[#14112B]/10',
}
const SHOE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
.pm-shoe{font-family:'Plus Jakarta Sans',system-ui,sans-serif}
`

function ShoeCard({ p, S, compact = false }: any) {
  const pct = discountPct(p)
  const st = stockState(p)
  return (
    <article className={`group relative ${compact ? 'w-[168px] md:w-[210px] shrink-0 snap-start' : ''}`}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-[26px] bg-gradient-to-b from-[#EAE4FF] to-[#F7F4FF]">
        <button type="button" onClick={() => S.openProduct(p)} aria-label={`View ${p.name}`} className="absolute inset-0 w-full h-full">
          <Img src={p.images[0]} alt={p.name} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.07]" />
        </button>
        <div className="absolute top-3 left-3 flex flex-col gap-1 pointer-events-none">{S.isHot(p) && <span className="h-6 px-2.5 inline-flex items-center rounded-full bg-[#14112B] text-[#E8FF86] text-[10px] font-bold">{S.c.hotBadge}</span>}{pct > 0 && <span className="h-6 px-2.5 inline-flex items-center rounded-full bg-[var(--pm-accent)] text-white text-[10px] font-bold">−{pct}%</span>}</div>
        <button type="button" onClick={() => S.toggleWish(p.id)} aria-label="Save" aria-pressed={S.isWished(p.id)} className={`absolute top-3 right-3 w-9 h-9 grid place-items-center rounded-full backdrop-blur-md transition active:scale-90 ${S.isWished(p.id) ? 'bg-white text-red-500' : 'bg-white/70 text-[#14112B]'}`}><Ic.heart c="w-4 h-4" fill={S.isWished(p.id)} /></button>
        {st === 'out'
          ? <div className="absolute inset-x-3 bottom-3 h-9 grid place-items-center rounded-full bg-white/90 text-[11px] font-bold pointer-events-none">Sold out</div>
          : <button type="button" onClick={() => S.quickAdd(p)} aria-label={`Quick add ${p.name}`} title="Add this product to your bag" className="absolute bottom-3 right-3 w-11 h-11 grid place-items-center rounded-full bg-[#14112B] text-white shadow-lg active:scale-90 transition hover:bg-[var(--pm-accent)]"><Ic.plus c="w-5 h-5" /></button>}
      </div>
      <button type="button" onClick={() => S.openProduct(p)} className="block w-full text-left mt-3 px-1">
        <div className="text-[13.5px] font-bold truncate">{p.name}</div>
        <div className="mt-0.5 flex items-center justify-between gap-2"><PriceLine p={p} S={S} big="text-[14.5px]" strike="text-[11px] opacity-45" /></div>
        {st === 'low' && <div className="mt-1 text-[10.5px] font-bold text-red-500">Only {p.stock} left</div>}
        {st !== 'low' && p.sizes.length > 0 && <div className="mt-1 text-[10.5px] text-[#14112B]/45 font-medium truncate">Sizes {p.sizes.join(' · ')}</div>}
      </button>
    </article>
  )
}

function ShoeAppPremiumTheme({ S }: { S: any }) {
  const { c, filtered } = S
  const [slide, setSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const touch = useRef<number | null>(null)
  const slides = 3
  useEffect(() => {
    if (paused) return
    const t = setInterval(() => setSlide(s => (s + 1) % slides), 5200)
    return () => clearInterval(t)
  }, [paused])

  const brands = S.chips.filter((x: string) => x.toLowerCase() !== 'all')
  const trending = S.products.slice(0, 6)
  const focusSearch = (e: React.MouseEvent) => { const d = (e.currentTarget as HTMLElement).ownerDocument; (d.getElementById('pm-app-search') as HTMLInputElement | null)?.focus(); d.getElementById('pm-app-search')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }

  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className={`pm-shoe relative min-h-screen antialiased overflow-x-clip pb-28 md:pb-10 ${SHOE_SKIN.root}`}>
      <style>{PM_BASE_CSS + SHOE_CSS}</style>

      {c.showAnnouncement && c.announcement && (
        <div className="bg-[#14112B] text-white h-8 flex items-center overflow-hidden text-[10.5px] font-semibold tracking-[0.12em]">
          <div className="pm-marquee flex whitespace-nowrap gap-10 pr-10">{Array.from({ length: 8 }).map((_, k) => <span key={k} className="flex items-center gap-10">{c.announcement}<span className="text-[var(--pm-accent)]">●</span></span>)}</div>
        </div>
      )}

      {/* App bar */}
      <header className="sticky top-0 z-30 bg-[#F3F0FF]/80 backdrop-blur-xl">
        <div className="max-w-[1180px] mx-auto px-4 md:px-6 h-[68px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {c.logoImage ? <img src={c.logoImage} alt="" className="h-10 w-10 rounded-2xl object-cover" /> : <span className="w-11 h-11 shrink-0 grid place-items-center rounded-2xl bg-[var(--pm-accent)] text-white font-[800] text-[18px] shadow-[0_10px_24px_-8px_var(--pm-accent)]">{S.initial}</span>}
            <div className="min-w-0"><div className="text-[11.5px] text-[#14112B]/55 font-medium truncate">{c.greeting}</div><div className="text-[16px] font-[800] tracking-[-0.02em] truncate">{c.headerLabel}</div></div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-label="Saved items" title={S.savedOnly ? 'Show all products' : 'Filter to saved items'} aria-pressed={S.savedOnly} className={`relative w-11 h-11 grid place-items-center rounded-2xl transition active:scale-95 ${S.savedOnly ? 'bg-[var(--pm-accent)] text-white' : 'bg-white'}`}><Ic.heart c="w-[18px] h-[18px]" fill={S.savedOnly} />{S.wish.length > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-red-500 text-white text-[10px] font-bold">{S.wish.length}</span>}</button>
            <button type="button" onClick={S.openCart} aria-label="Open cart" title="Open your shopping bag" className="relative w-11 h-11 grid place-items-center rounded-2xl bg-[#14112B] text-white transition active:scale-95"><Ic.bag c="w-[18px] h-[18px]" />{S.cartCount > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-[var(--pm-accent)] text-white text-[10px] font-bold pm-pop">{S.cartCount}</span>}</button>
          </div>
        </div>
      </header>

      <main className="max-w-[1180px] mx-auto px-4 md:px-6">
        {c.showSearch && <SearchBox id="pm-app-search" S={S} className="mt-1" inputClass="h-[52px] rounded-2xl bg-white shadow-[0_10px_30px_-18px_rgba(76,29,149,0.5)] text-[14px] font-medium placeholder:text-[#14112B]/40" icon="w-[18px] h-[18px]" />}

        {/* Hero carousel */}
        <section className="mt-5 relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-roledescription="carousel" aria-label="Highlights">
          <div className="overflow-hidden rounded-[32px]" onTouchStart={e => { touch.current = e.touches[0].clientX }} onTouchEnd={e => { if (touch.current === null) return; const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 40) setSlide(s => (s + (d < 0 ? 1 : slides - 1)) % slides); touch.current = null }}>
            <div className="flex transition-transform duration-[700ms] ease-[cubic-bezier(.2,.8,.2,1)]" style={{ transform: `translateX(-${slide * 100}%)` }}>
              {/* 1 hero */}
              <div className="w-full shrink-0 relative min-h-[300px] md:min-h-[380px] p-6 md:p-10 grid md:grid-cols-2 items-center overflow-hidden text-white bg-[linear-gradient(135deg,var(--pm-accent),#2E1065_85%)]">
                <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
                <div className="relative z-10">
                  <span className="inline-flex h-7 px-3 items-center rounded-full bg-white/20 backdrop-blur text-[10.5px] font-bold tracking-widest">{c.heroBadge}</span>
                  <h1 className="mt-3 text-[34px] md:text-[56px] leading-[0.98] font-[800] tracking-[-0.04em]">{splitLines(c.heroTitle).map((l: string, i: number) => <span key={i} className="block">{l}</span>)}</h1>
                  <p className="mt-3 text-[13px] md:text-[14.5px] text-white/75 max-w-[360px] leading-[1.5]">{c.heroSubtitle}</p>
                  <div className="mt-5 flex flex-wrap gap-2.5"><button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className="h-12 px-6 rounded-2xl bg-white text-[#14112B] text-[13.5px] font-bold inline-flex items-center gap-2 active:scale-95 transition hover:gap-3">{c.ctaText}<Ic.right c="w-4 h-4" /></button>{c.secondaryCta && <button type="button" onClick={S.openCart} className="h-12 px-5 rounded-2xl bg-white/15 backdrop-blur text-white text-[13.5px] font-bold active:scale-95 transition hover:bg-white/25">{c.secondaryCta}</button>}</div>
                </div>
                <div className="relative h-[190px] md:h-[300px] mt-4 md:mt-0">
                  {c.featuredLabel && <span className="absolute right-0 top-0 z-10 h-7 px-3 inline-flex items-center rounded-full bg-[#E8FF86] text-[#14112B] text-[10.5px] font-extrabold tracking-wide shadow-lg">{c.featuredLabel}</span>}
                  <div className="absolute right-0 md:right-4 top-1/2 -translate-y-1/2 h-full aspect-[4/5] rotate-[8deg]"><Img src={S.heroImg} alt="" className="pm-float w-full h-full object-cover rounded-[28px] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)]" /></div>
                  <span className="absolute left-0 bottom-3 h-8 px-3 inline-flex items-center gap-1.5 rounded-full bg-white text-[#14112B] text-[11px] font-bold shadow-xl"><Ic.sparkle c="w-3.5 h-3.5 text-[var(--pm-accent)]" />{c.newDropLabel}</span>
                </div>
              </div>
              {/* 2 promo */}
              <div className="w-full shrink-0 relative min-h-[300px] md:min-h-[380px] p-6 md:p-10 flex items-center overflow-hidden text-white bg-[#111AFF]">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_15%,rgba(255,255,255,0.28),transparent_55%)]" />
                <div className="relative z-10">
                  <span className="inline-flex h-7 px-3 items-center rounded-full bg-white text-[#111AFF] text-[10.5px] font-extrabold tracking-widest">{c.promoBadge}</span>
                  <div className="mt-3 text-[44px] md:text-[76px] leading-[0.92] font-[800] tracking-[-0.05em]">{splitLines(c.promoTitle).map((l: string, i: number) => <span key={i} className="block">{l}</span>)}</div>
                  <button type="button" onClick={e => { S.setActive('Sale'); S.scrollTo(e, 'pm-collection') }} className="mt-5 h-12 px-6 rounded-2xl bg-[#E8FF86] text-black text-[13.5px] font-bold active:scale-95 transition">{c.promoCta}</button>
                </div>
                <Img src={S.products[1]?.images[0] || S.heroImg} alt="" className="hidden sm:block absolute right-6 md:right-12 bottom-[-18px] h-[88%] aspect-[4/5] object-cover rounded-[28px] -rotate-12 shadow-2xl" />
              </div>
              {/* 3 perks */}
              <div className="w-full shrink-0 relative min-h-[300px] md:min-h-[380px] p-6 md:p-10 flex items-center overflow-hidden bg-[#E8FF86] text-[#14112B]">
                <div className="relative z-10 max-w-[420px]">
                  <span className="inline-flex h-7 px-3 items-center rounded-full bg-[#14112B] text-[#E8FF86] text-[10.5px] font-bold tracking-widest">MEMBERS</span>
                  <div className="mt-3 text-[34px] md:text-[54px] leading-[0.98] font-[800] tracking-[-0.04em]">{splitLines(c.memberPerksTitle).map((l: string, i: number) => <span key={i} className="block">{l}</span>)}</div>
                  <p className="mt-3 text-[13.5px] font-medium opacity-70">{c.memberPerksDesc}</p>
                  <button type="button" onClick={S.openCart} className="mt-5 h-12 px-6 rounded-2xl bg-[#14112B] text-white text-[13.5px] font-bold active:scale-95 transition">{c.memberCta}</button>
                </div>
                <div className="hidden sm:grid absolute right-8 md:right-16 top-1/2 -translate-y-1/2 w-44 h-44 md:w-60 md:h-60 rounded-full border-[14px] border-[#14112B] place-items-center text-[#14112B]"><div className="text-center"><div className="text-[44px] md:text-[64px] font-[800] leading-none tracking-[-0.05em]">7</div><div className="text-[11px] md:text-[13px] font-bold uppercase tracking-widest">day returns</div></div></div>
              </div>
            </div>
          </div>
          <div className="absolute left-1/2 -translate-x-1/2 bottom-4 flex gap-1.5">{Array.from({ length: slides }).map((_, i) => <button key={i} type="button" onClick={() => setSlide(i)} aria-label={`Slide ${i + 1}`} aria-current={slide === i} className={`h-1.5 rounded-full transition-all duration-500 ${slide === i ? 'w-7 bg-white' : 'w-1.5 bg-white/50'}`} />)}</div>
        </section>

        {/* Brands */}
        {brands.length > 0 && (
          <section className="mt-7">
            <div className="flex gap-4 overflow-x-auto pm-sb pb-1">
              {S.chips.map((b: string) => {
                const on = S.active === b
                return (
                  <button type="button" key={b} onClick={() => S.setActive(b)} aria-pressed={on} className="shrink-0 w-[68px] text-center group">
                    <span className={`mx-auto w-[60px] h-[60px] grid place-items-center rounded-full text-[18px] font-[800] transition-all duration-300 ${on ? 'bg-[var(--pm-accent)] text-white scale-110 shadow-[0_14px_28px_-10px_var(--pm-accent)]' : 'bg-white text-[#14112B] group-hover:scale-105'}`}>{b.toLowerCase() === 'all' ? <Ic.grid c="w-5 h-5" /> : b.charAt(0).toUpperCase()}</span>
                    <span className={`mt-2 block text-[11px] font-semibold truncate ${on ? 'text-[var(--pm-accent)]' : 'text-[#14112B]/55'}`}>{b}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {/* Trending rail */}
        {trending.length > 1 && !S.query && S.active === 'All' && !S.savedOnly && (
          <section className="mt-7 pm-reveal">
            <div className="flex items-end justify-between"><h2 className="text-[20px] md:text-[24px] font-[800] tracking-[-0.03em]">Trending now</h2><button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className="text-[12.5px] font-bold text-[var(--pm-accent)]">See all</button></div>
            <div className="mt-4 flex gap-3.5 overflow-x-auto pm-sb snap-x snap-mandatory pb-2 -mx-4 px-4 md:mx-0 md:px-0">{trending.map((p: any) => <ShoeCard key={p.id} p={p} S={S} compact />)}</div>
          </section>
        )}

        {/* All shoes */}
        <section id="pm-collection" className="mt-8">
          <div className="flex items-end justify-between gap-3 flex-wrap">
            <div><h2 className="text-[22px] md:text-[28px] font-[800] tracking-[-0.03em]">{c.collectionTitle} <span className="text-[#14112B]/35 font-semibold text-[16px]">{filtered.length}</span></h2>{c.collectionSubtitle && <p className="text-[12.5px] text-[#14112B]/55 mt-0.5">{c.collectionSubtitle}</p>}</div>
            {c.showSort && <SortSelect S={S} className="h-10 px-4 rounded-full bg-white text-[12.5px] font-semibold border border-[#14112B]/10" />}
          </div>
          <div className="mt-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3.5 gap-y-6 md:gap-x-5">
            {filtered.map((p: any) => <div key={p.id} className="pm-reveal"><ShoeCard p={p} S={S} /></div>)}
          </div>
          {filtered.length === 0 && <div className="mt-6 rounded-[28px] bg-white py-14 text-center"><div className="text-[18px] font-[800]">No shoes found</div><button type="button" onClick={() => { S.setQuery(''); S.setActive('All'); S.setSavedOnly(false) }} className={`mt-4 h-11 px-6 text-[13px] font-bold ${SHOE_SKIN.btn}`}>Reset filters</button></div>}
        </section>

        {/* Stats + footer card */}
        <footer className="mt-12 rounded-[32px] bg-[#14112B] text-white p-6 md:p-10">
          {c.showStats && <div className="grid grid-cols-3 gap-3 pb-6 border-b border-white/10">{(c.stats || []).slice(0, 3).map((s: any, i: number) => <div key={i}><div className="text-[24px] md:text-[34px] font-[800] tracking-[-0.04em]">{s.value}</div><div className="text-[11.5px] text-white/50 font-medium">{s.label}</div></div>)}</div>}
          <div className="pt-6 grid md:grid-cols-[1.4fr_1fr] gap-6 items-end">
            <p className="text-[13.5px] md:text-[15px] text-white/65 leading-[1.6] max-w-[520px]">{c.footerAbout}</p>
            <div className="text-[12.5px] text-white/55 space-y-1 md:text-right">{c.instagram && <div>Instagram <b className="text-[#E8FF86]">{c.instagram}</b></div>}{c.address && <div>{c.address}</div>}<div>{c.footerNote || `© ${S.profile?.business_name || c.headerLabel}`}</div></div>
          </div>
        </footer>
      </main>

      {/* Bottom tab bar (mobile) */}
      <nav aria-label="Store" className="md:hidden fixed bottom-3 left-3 right-3 z-40 h-[66px] rounded-[26px] bg-[#14112B]/92 backdrop-blur-xl text-white grid grid-cols-4 shadow-[0_24px_50px_-14px_rgba(20,17,43,0.7)]">
        {[
          { k: 'home', l: 'Home', i: <Ic.home c="w-[21px] h-[21px]" />, f: (e: any) => { (e.currentTarget as HTMLElement).ownerDocument.defaultView?.scrollTo({ top: 0, behavior: 'smooth' }) }, on: false },
          { k: 'search', l: 'Search', i: <Ic.search c="w-[21px] h-[21px]" />, f: focusSearch, on: !!S.query },
          { k: 'saved', l: 'Saved', i: <Ic.heart c="w-[21px] h-[21px]" fill={S.savedOnly} />, f: () => S.setSavedOnly(!S.savedOnly), on: S.savedOnly },
          { k: 'cart', l: 'Cart', i: <Ic.bag c="w-[21px] h-[21px]" />, f: S.openCart, on: false },
        ].map(t => (
          <button type="button" key={t.k} onClick={t.f} aria-label={t.l} className="relative flex flex-col items-center justify-center gap-0.5 active:scale-90 transition">
            <span className={`h-8 w-12 grid place-items-center rounded-full transition-colors duration-300 ${t.on ? 'bg-[var(--pm-accent)]' : ''}`}>{t.i}</span>
            <span className={`text-[10px] font-semibold ${t.on ? 'text-white' : 'text-white/55'}`}>{t.l}</span>
            {t.k === 'cart' && S.cartCount > 0 && <span className="absolute top-1.5 right-[22%] min-w-[17px] h-[17px] px-1 grid place-items-center rounded-full bg-[#E8FF86] text-black text-[9.5px] font-extrabold">{S.cartCount}</span>}
          </button>
        ))}
      </nav>

      <Overlays S={S} skin={SHOE_SKIN} layout="sheet" />
    </div>
  )
}

/* ---------- TrenzoLuxuryTheme ---------- */
/* TRENZO — quiet luxury. Near-black, champagne gold, serif display, arched imagery, hairlines. */
const TRENZO_SKIN = {
  root: 'bg-[#0B0B0C] text-[#F2EDE4]',
  panel: 'bg-[#121213] text-[#F2EDE4] border border-white/10',
  drawer: 'bg-[#101011] text-[#F2EDE4] border-l border-white/10',
  scrim: 'bg-black/75 backdrop-blur-sm',
  muted: 'text-[#F2EDE4]/55', line: 'border-white/12', soft: 'bg-white/[0.05]',
  chip: 'border-white/20 hover:border-[var(--pm-accent)]', chipOn: 'border-[var(--pm-accent)] text-[var(--pm-accent)] bg-[var(--pm-accent)]/10', chipR: 'rounded-none',
  btn: 'bg-[var(--pm-accent)] text-black uppercase tracking-[0.16em] text-[12px] rounded-none hover:brightness-110',
  btnAlt: 'border border-[var(--pm-accent)] text-[var(--pm-accent)] rounded-none hover:bg-[var(--pm-accent)] hover:text-black',
  input: 'bg-transparent border-0 border-b border-white/25 focus:border-[var(--pm-accent)] rounded-none',
  title: '[font-family:var(--pm-display)] font-medium tracking-[-0.01em]',
  dock: 'bg-[#0B0B0C]/95 backdrop-blur border-white/10',
}
const TRENZO_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Jost:wght@300;400;500;600&display=swap');
.pm-trenzo{font-family:'Jost',system-ui,sans-serif;--pm-display:'Cormorant Garamond',Georgia,serif}
.pm-trenzo .serif{font-family:var(--pm-display)}
@keyframes pmLine{0%{transform:scaleY(0);transform-origin:top}50%{transform:scaleY(1);transform-origin:top}51%{transform-origin:bottom}100%{transform:scaleY(0);transform-origin:bottom}}
`

function Piece({ p, S }: any) {
  const pct = discountPct(p)
  const st = stockState(p)
  return (
    <article className="pm-reveal group">
      <div className="relative aspect-[3/4] overflow-hidden bg-white/[0.04]">
        <button type="button" onClick={() => S.openProduct(p)} aria-label={`View ${p.name}`} className="absolute inset-0 w-full h-full">
          <Img src={p.images[0]} alt={p.name} className={`w-full h-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(.2,.8,.2,1)] group-hover:scale-[1.06] ${st === 'out' ? 'opacity-40 grayscale' : ''}`} />
          <span className="absolute inset-x-0 bottom-0 h-14 grid place-items-center bg-black/55 backdrop-blur-sm text-[11px] uppercase tracking-[0.28em] translate-y-full group-hover:translate-y-0 transition-transform duration-500">View piece</span>
        </button>
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
          {S.isHot(p) && <span className="h-6 px-2.5 inline-flex items-center text-[9.5px] uppercase tracking-[0.2em] border border-[var(--pm-accent)] text-[var(--pm-accent)] bg-black/50 backdrop-blur">{S.c.hotBadge}</span>}
          {st === 'out' && <span className="h-6 px-2.5 inline-flex items-center text-[9.5px] uppercase tracking-[0.2em] bg-white text-black">Sold out</span>}
          {pct > 0 && <span className="h-6 px-2.5 inline-flex items-center text-[9.5px] uppercase tracking-[0.2em] bg-[var(--pm-accent)] text-black">−{pct}%</span>}
        </div>
        <button type="button" onClick={() => S.toggleWish(p.id)} aria-label="Save" aria-pressed={S.isWished(p.id)} className={`absolute top-3 right-3 w-9 h-9 grid place-items-center rounded-full border border-white/25 backdrop-blur-md transition ${S.isWished(p.id) ? 'text-[var(--pm-accent)] bg-black/60' : 'text-white bg-black/30 hover:bg-black/60'}`}><Ic.heart c="w-4 h-4" fill={S.isWished(p.id)} /></button>
      </div>
      <button type="button" onClick={() => S.openProduct(p)} className="block w-full text-left mt-4">
        <div className="text-[10px] uppercase tracking-[0.28em] text-[#F2EDE4]/45">{p.category || 'Piece'}</div>
        <div className="serif text-[22px] md:text-[24px] leading-[1.1] mt-1.5 group-hover:text-[var(--pm-accent)] transition-colors">{p.name}</div>
        <div className="mt-2 flex items-baseline gap-2.5 text-[14px] tabular-nums"><span className="text-[var(--pm-accent)]">{S.m(p.price)}</span>{p.original_price > 0 && <span className="line-through text-white/30 text-[12px]">{S.m(p.original_price)}</span>}</div>
      </button>
    </article>
  )
}

function TrenzoLuxuryTheme({ S }: { S: any }) {
  const { c, filtered } = S
  const [story, setStory] = useState(0)
  const stories: any[] = Array.isArray(c.stories) && c.stories.length ? c.stories : []
  const lines = splitLines(c.heroTitle)
  const seal = `${c.eyebrow} • ${c.eyebrow} • `
  const first = S.products[0]
  const roman = ['I', 'II', 'III', 'IV']
  const conciergeLink = () => window.open(`https://wa.me/${S.digits}?text=${encodeURIComponent(`Hello ${S.profile?.business_name || ''}, I would like some help with a private order.`)}`, '_blank')

  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className={`pm-trenzo relative min-h-screen antialiased overflow-x-clip ${TRENZO_SKIN.root}`}>
      <style>{PM_BASE_CSS + TRENZO_CSS}</style>

      {c.showAnnouncement && c.announcement && <div className="h-9 grid place-items-center text-[10px] uppercase tracking-[0.34em] text-[var(--pm-accent)] border-b border-white/10 px-4 truncate">✦&nbsp;&nbsp;{c.announcement}&nbsp;&nbsp;✦</div>}

      <header className="sticky top-0 z-30 bg-[#0B0B0C]/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-[1360px] mx-auto px-5 md:px-8 h-[72px] grid grid-cols-[1fr_auto_1fr] items-center">
          <nav className="hidden md:flex items-center gap-8 text-[11px] uppercase tracking-[0.26em]" aria-label="Sections">
            <button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className="hover:text-[var(--pm-accent)] transition-colors">Collection</button>
            {stories.length > 0 && <button type="button" onClick={e => S.scrollTo(e, 'pm-maison')} className="hover:text-[var(--pm-accent)] transition-colors">Maison</button>}
            <button type="button" onClick={e => S.scrollTo(e, 'pm-concierge')} className="hover:text-[var(--pm-accent)] transition-colors">Concierge</button>
          </nav>
          <div className="md:hidden" />
          <a href="#top" className="justify-self-center serif text-[22px] md:text-[28px] tracking-[0.34em] uppercase font-medium whitespace-nowrap">{c.logoImage ? <img src={c.logoImage} alt={c.headerLabel} className="h-9 max-w-[200px] object-contain" /> : <>✦ {c.headerLabel}</>}</a>
          <div className="flex items-center justify-end gap-1.5">
            <button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-label="Saved pieces" title={S.savedOnly ? 'Show all products' : 'Filter to saved items'} aria-pressed={S.savedOnly} className={`relative w-10 h-10 grid place-items-center transition ${S.savedOnly ? 'text-[var(--pm-accent)]' : 'hover:text-[var(--pm-accent)]'}`}><Ic.heart c="w-[19px] h-[19px]" fill={S.savedOnly} />{S.wish.length > 0 && <span className="absolute top-1 right-0 min-w-[16px] h-4 px-1 grid place-items-center rounded-full bg-[var(--pm-accent)] text-black text-[9px] font-bold">{S.wish.length}</span>}</button>
            <button type="button" onClick={S.openCart} aria-label="Open cart" title="Open your shopping bag" className="relative h-10 pl-2 pr-1 inline-flex items-center gap-2 hover:text-[var(--pm-accent)] transition-colors"><Ic.bag c="w-[19px] h-[19px]" /><span className="text-[11px] uppercase tracking-[0.22em] hidden sm:inline">Bag</span><span className="min-w-[22px] h-[22px] px-1 grid place-items-center rounded-full border border-[var(--pm-accent)] text-[var(--pm-accent)] text-[11px] tabular-nums">{S.cartCount}</span></button>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative max-w-[1360px] mx-auto px-5 md:px-8 pt-12 md:pt-20 pb-20 grid lg:grid-cols-[1.1fr_0.9fr] gap-14 lg:gap-8 items-center min-h-[calc(100vh-110px)]">
        <div>
          <div className="pm-rise flex items-center gap-4 text-[10.5px] uppercase tracking-[0.34em] text-[var(--pm-accent)]"><span className="w-12 h-px bg-[var(--pm-accent)]" />{c.eyebrow}</div>
          <h1 className="serif mt-7 text-[clamp(46px,7.4vw,112px)] leading-[0.93] font-light tracking-[-0.025em]">
            {lines.map((l: string, i: number) => <span key={i} className={`pm-rise block ${i === 1 ? 'italic text-[var(--pm-accent)] pl-[0.6em]' : ''}`} style={{ animationDelay: `${160 + i * 140}ms` }}>{l}</span>)}
          </h1>
          <p className="pm-rise mt-8 max-w-[440px] text-[15px] leading-[1.75] text-[#F2EDE4]/60" style={{ animationDelay: '620ms' }}>{c.heroSubtitle}</p>
          <div className="pm-rise mt-10 flex flex-wrap gap-4" style={{ animationDelay: '760ms' }}>
            <button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className={`h-[54px] px-9 inline-flex items-center gap-3 font-medium transition ${TRENZO_SKIN.btn}`}>{c.ctaText}<Ic.right c="w-4 h-4" /></button>
            {c.secondaryCta && <button type="button" onClick={conciergeLink} className={`h-[54px] px-9 text-[12px] uppercase tracking-[0.16em] transition ${TRENZO_SKIN.btnAlt}`}>{c.secondaryCta}</button>}
          </div>
          <div className="mt-14 hidden md:flex items-center gap-3 text-[10px] uppercase tracking-[0.34em] text-white/40"><span className="relative w-px h-12 bg-white/15 overflow-hidden"><span className="absolute inset-0 bg-[var(--pm-accent)]" style={{ animation: 'pmLine 2.4s ease-in-out infinite' }} /></span>Scroll</div>
        </div>

        <div className="relative mx-auto w-[min(82vw,430px)] pm-rise" style={{ animationDelay: '300ms' }}>
          <div className="absolute -inset-4 rounded-t-[999px] border border-[var(--pm-accent)]/40" aria-hidden />
          <button type="button" onClick={() => first && S.openProduct(first)} aria-label="Open featured piece" className="relative block w-full aspect-[3/4] rounded-t-[999px] overflow-hidden bg-white/5">
            <Img src={S.heroImg} alt="" className="pm-ken w-full h-full object-cover" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
            {c.heroBadge && <span className="absolute top-7 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-[0.34em] text-white/85 whitespace-nowrap">{c.heroBadge}</span>}
            <span className="absolute left-0 right-0 bottom-6 px-6 text-left"><span className="block text-[10px] uppercase tracking-[0.3em] text-[var(--pm-accent)]">{c.featuredLabel}</span><span className="serif block text-[24px] leading-tight mt-1">{first?.name || ''}</span></span>
          </button>
          <svg viewBox="0 0 120 120" className="pm-spin absolute -left-8 md:-left-14 top-24 w-[104px] h-[104px] md:w-[124px] md:h-[124px] text-[var(--pm-accent)]" aria-hidden>
            <defs><path id="pmSeal" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" /></defs>
            <circle cx="60" cy="60" r="58" fill="#0B0B0C" stroke="currentColor" strokeOpacity=".5" />
            <text fontSize="8.5" letterSpacing="2.6" fill="currentColor"><textPath href="#pmSeal">{seal.toUpperCase()}</textPath></text>
            <text x="60" y="68" textAnchor="middle" fontSize="26" fill="currentColor">✦</text>
          </svg>
        </div>
      </section>

      {c.showStats && (
        <div className="border-y border-white/10"><div className="max-w-[1360px] mx-auto px-5 md:px-8 grid grid-cols-3 divide-x divide-white/10">{(c.stats || []).slice(0, 3).map((s: any, i: number) => <div key={i} className="py-7 md:py-9 text-center"><div className="serif text-[34px] md:text-[52px] leading-none text-[var(--pm-accent)]">{s.value}</div><div className="mt-2 text-[10px] uppercase tracking-[0.3em] text-white/45">{s.label}</div></div>)}</div></div>
      )}

      {/* MAISON */}
      {stories.length > 0 && (
        <section id="pm-maison" className="max-w-[1360px] mx-auto px-5 md:px-8 py-24 md:py-32 grid lg:grid-cols-[0.8fr_1.2fr] gap-12 lg:gap-20 items-center">
          <div className="pm-reveal relative aspect-[4/5] max-w-[460px] w-full overflow-hidden"><Img src={S.heroImg2} alt="" className="pm-ken w-full h-full object-cover" /><div className="absolute inset-4 border border-white/25 pointer-events-none" /></div>
          <div className="pm-reveal">
            <div className="text-[10.5px] uppercase tracking-[0.34em] text-[var(--pm-accent)]">{c.storiesTitle}</div>
            <div className="mt-8 flex gap-2 flex-wrap" role="tablist">{stories.map((s: any, i: number) => <button type="button" role="tab" aria-selected={story === i} key={i} onClick={() => setStory(i)} className={`serif h-11 px-5 text-[17px] border transition ${story === i ? 'border-[var(--pm-accent)] text-[var(--pm-accent)] bg-[var(--pm-accent)]/10' : 'border-white/15 text-white/55 hover:border-white/40'}`}>{roman[i] || i + 1}. {s.title}</button>)}</div>
            <div key={story} className="pm-fade mt-10"><div className="serif text-[clamp(34px,4.6vw,64px)] leading-[1] font-light">{stories[story]?.title}</div><p className="mt-5 text-[16px] md:text-[17px] leading-[1.8] text-[#F2EDE4]/60 max-w-[520px]">{stories[story]?.desc}</p></div>
          </div>
        </section>
      )}

      {/* COLLECTION */}
      <section id="pm-collection" className="max-w-[1360px] mx-auto px-5 md:px-8 pb-24 pt-6">
        <div className="text-center"><div className="text-[10.5px] uppercase tracking-[0.34em] text-[var(--pm-accent)]">{c.collectionSubtitle}</div><h2 className="serif mt-3 text-[clamp(40px,5.4vw,76px)] leading-none font-light">{c.collectionTitle}</h2></div>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 border-y border-white/10 py-4">
          {S.chips.map((b: string) => <button type="button" key={b} onClick={() => S.setActive(b)} aria-pressed={S.active === b} className={`relative text-[11px] uppercase tracking-[0.26em] py-1.5 transition-colors ${S.active === b ? 'text-[var(--pm-accent)]' : 'text-white/50 hover:text-white'}`}>{b}<span className={`absolute left-0 right-0 -bottom-0.5 h-px bg-[var(--pm-accent)] transition-transform duration-500 origin-left ${S.active === b ? 'scale-x-100' : 'scale-x-0'}`} /></button>)}
        </div>
        <div className="mt-6 flex flex-wrap gap-6 items-end justify-between">
          {c.showSearch ? <SearchBox S={S} className="w-full sm:w-[300px]" inputClass={`h-11 text-[13px] ${TRENZO_SKIN.input}`} /> : <span />}
          <div className="flex items-center gap-5 text-[11px] uppercase tracking-[0.22em] text-white/45"><span>{filtered.length} pieces</span>{c.showSort && <SortSelect S={S} className="h-10 bg-transparent border-b border-white/25 text-[11px] uppercase tracking-[0.18em] text-white" />}</div>
        </div>
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 md:gap-x-8 gap-y-14">{filtered.map((p: any) => <Piece key={p.id} p={p} S={S} />)}</div>
        {filtered.length === 0 && <div className="py-24 text-center"><div className="serif text-[32px]">Nothing found</div><button type="button" onClick={() => { S.setQuery(''); S.setActive('All'); S.setSavedOnly(false) }} className={`mt-6 h-12 px-8 ${TRENZO_SKIN.btnAlt} text-[12px] uppercase tracking-[0.18em]`}>Clear filters</button></div>}
      </section>

      {/* CONCIERGE */}
      <section id="pm-concierge" className="border-y border-[var(--pm-accent)]/30 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.05),transparent_70%)]">
        <div className="max-w-[900px] mx-auto px-5 py-24 md:py-32 text-center pm-reveal">
          <div className="text-[var(--pm-accent)] text-[26px]">✦</div>
          <h3 className="serif mt-4 text-[clamp(36px,5.4vw,72px)] leading-[1.02] font-light">{splitLines(c.conciergeTitle).map((l: string, i: number) => <span key={i} className={`block ${i === 1 ? 'italic text-[var(--pm-accent)]' : ''}`}>{l}</span>)}</h3>
          <p className="mt-6 max-w-[520px] mx-auto text-[15px] leading-[1.8] text-white/55">{c.conciergeText}</p>
          <button type="button" onClick={conciergeLink} className={`mt-10 h-[54px] px-10 inline-flex items-center gap-3 text-[12px] uppercase tracking-[0.2em] transition ${TRENZO_SKIN.btnAlt}`}><Ic.chat c="w-4 h-4" />{c.conciergeCta}</button>
        </div>
      </section>

      <footer className="max-w-[1360px] mx-auto px-5 md:px-8 py-16 grid md:grid-cols-[1.4fr_1fr_1fr] gap-10 text-[13px] text-white/55">
        <div><div className="serif text-[26px] tracking-[0.3em] uppercase text-[#F2EDE4]">✦ {c.headerLabel}</div><p className="mt-4 max-w-[360px] leading-[1.8]">{c.footerAbout}</p></div>
        <div className="space-y-2"><div className="text-[10px] uppercase tracking-[0.3em] text-[var(--pm-accent)] mb-3">Contact</div>{c.instagram && <div>{c.instagram}</div>}{c.address && <div>{c.address}</div>}<div>{S.profile?.whatsapp_number}</div></div>
        <div className="space-y-2"><div className="text-[10px] uppercase tracking-[0.3em] text-[var(--pm-accent)] mb-3">Service</div>{(c.trustBadges || []).map((b: string, i: number) => <div key={i}>{b}</div>)}</div>
        <div className="md:col-span-3 pt-6 border-t border-white/10 text-[11px] tracking-[0.12em] text-white/35">{c.footerNote || `© ${S.profile?.business_name || c.headerLabel}`}</div>
      </footer>

      <Overlays S={S} skin={TRENZO_SKIN} layout="full" />
    </div>
  )
}

/* ---------- SleekBeigePremiumTheme ---------- */
/* SLEEK BEIGE — warm boutique. Soft serif, terracotta, organic shapes, staggered grid. */
const BEIGE_SKIN = {
  root: 'bg-[#F3EEE6] text-[#2B2118]',
  panel: 'bg-[#FBF8F3] text-[#2B2118] rounded-[34px] shadow-[0_40px_90px_-30px_rgba(60,40,20,0.5)]',
  drawer: 'bg-[#FBF8F3] text-[#2B2118]',
  scrim: 'bg-[#2B2118]/45 backdrop-blur-sm',
  muted: 'text-[#2B2118]/60', line: 'border-[#2B2118]/12', soft: 'bg-[#EFE7DB]',
  chip: 'border-[#2B2118]/18 bg-white/60 hover:border-[var(--pm-accent)]', chipOn: 'bg-[var(--pm-accent)] text-white border-[var(--pm-accent)]', chipR: 'rounded-full',
  btn: 'bg-[#2B2118] text-[#FBF8F3] rounded-full hover:bg-[var(--pm-accent)]', btnAlt: 'bg-[var(--pm-accent)] text-white rounded-full hover:brightness-110',
  input: 'bg-white/70 border border-[#2B2118]/12 focus:border-[var(--pm-accent)] rounded-2xl',
  title: '[font-family:var(--pm-display)] font-medium tracking-[-0.02em]',
  dock: 'bg-[#FBF8F3]/95 backdrop-blur border-[#2B2118]/10',
}
const BEIGE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,400;1,9..144,500&family=DM+Sans:wght@400;500;600;700&display=swap');
.pm-beige{font-family:'DM Sans',system-ui,sans-serif;--pm-display:'Fraunces',Georgia,serif}
.pm-beige .serif{font-family:var(--pm-display)}
`

function Item({ p, S }: any) {
  const pct = discountPct(p)
  const st = stockState(p)
  return (
    <article className="pm-reveal group">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[30px] bg-[#E8DFD1] shadow-[0_20px_40px_-26px_rgba(60,40,20,0.55)]">
        <button type="button" onClick={() => S.openProduct(p)} aria-label={`View ${p.name}`} className="absolute inset-0 w-full h-full">
          <Img src={p.images[0]} alt={p.name} className={`w-full h-full object-cover transition-transform duration-[1100ms] group-hover:scale-[1.06] ${st === 'out' ? 'opacity-50' : ''}`} />
        </button>
        <div className="absolute top-3.5 left-3.5 flex gap-1.5 pointer-events-none">
          {S.isHot(p) && <span className="h-7 px-3 inline-flex items-center rounded-full bg-[var(--pm-accent)] text-white text-[11px] font-bold">{S.c.hotBadge}</span>}
          {pct > 0 && <span className="h-7 px-3 inline-flex items-center rounded-full bg-white/90 backdrop-blur text-[11px] font-bold text-[var(--pm-accent)]">−{pct}%</span>}
          {st === 'out' && <span className="h-7 px-3 inline-flex items-center rounded-full bg-[#2B2118] text-white text-[11px] font-semibold">Sold out</span>}
        </div>
        <button type="button" onClick={() => S.toggleWish(p.id)} aria-label="Save" aria-pressed={S.isWished(p.id)} className={`absolute top-3.5 right-3.5 w-10 h-10 grid place-items-center rounded-full bg-white/80 backdrop-blur transition hover:scale-110 ${S.isWished(p.id) ? 'text-[var(--pm-accent)]' : 'text-[#2B2118]'}`}><Ic.heart c="w-[18px] h-[18px]" fill={S.isWished(p.id)} /></button>
        {st !== 'out' && <button type="button" onClick={() => S.quickAdd(p)} className="absolute left-3.5 right-3.5 bottom-3.5 h-11 rounded-full bg-white/90 backdrop-blur text-[13px] font-semibold inline-flex items-center justify-center gap-2 md:translate-y-[140%] md:group-hover:translate-y-0 transition-transform duration-500 hover:bg-[#2B2118] hover:text-white"><Ic.plus c="w-4 h-4" />{p.sizes.length || p.colors.length ? 'Choose options' : 'Add to bag'}</button>}
      </div>
      <button type="button" onClick={() => S.openProduct(p)} className="block w-full text-left mt-4 px-1.5">
        <div className="flex items-start justify-between gap-3"><div className="serif text-[19px] md:text-[21px] leading-[1.15] font-medium">{p.name}</div></div>
        <div className="mt-1.5 flex items-center justify-between gap-2"><PriceLine p={p} S={S} big="text-[15px] text-[var(--pm-accent)]" strike="text-[12px] opacity-45" />{st === 'low' && <span className="text-[11px] font-semibold text-[var(--pm-accent)]">Only {p.stock} left</span>}</div>
        {(p.colors.length > 0) && <div className="mt-2 text-[12px] text-[#2B2118]/50 truncate">{p.colors.join(' · ')}</div>}
      </button>
    </article>
  )
}

function SleekBeigePremiumTheme({ S }: { S: any }) {
  const { c, filtered } = S
  const lines = splitLines(c.heroTitle)
  const reviews: any[] = Array.isArray(c.testimonials) ? c.testimonials : []
  const lookImg = c.lookbookImage || S.products[2]?.images[0] || S.heroImg2
  const avatars = S.products.slice(0, 4).map((p: any) => p.images[0])

  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className={`pm-beige relative min-h-screen antialiased overflow-x-clip ${BEIGE_SKIN.root}`}>
      <style>{PM_BASE_CSS + BEIGE_CSS}</style>

      {c.showAnnouncement && c.announcement && <div className="h-9 grid place-items-center bg-[var(--pm-accent)] text-white text-[11px] font-medium tracking-[0.14em] px-4 truncate">{c.announcement}</div>}

      <header className="sticky top-3 z-30 px-3 mt-3">
        <div className="max-w-[1120px] mx-auto h-[62px] pl-5 pr-2.5 rounded-full bg-white/75 backdrop-blur-xl border border-white shadow-[0_14px_40px_-22px_rgba(60,40,20,0.6)] flex items-center justify-between gap-3">
          <a href="#top" className="serif text-[21px] md:text-[24px] font-medium tracking-[-0.02em] truncate">{c.logoImage ? <img src={c.logoImage} alt={c.headerLabel} className="h-8 max-w-[150px] object-contain" /> : c.headerLabel}</a>
          <nav className="hidden md:flex items-center gap-1 text-[13.5px] font-medium" aria-label="Sections">
            {[['Shop', 'pm-collection'], ...(reviews.length ? [['Lookbook', 'pm-lookbook'], ['Reviews', 'pm-reviews']] : [['Lookbook', 'pm-lookbook']])].map(([l, id]) => <button type="button" key={id} onClick={e => S.scrollTo(e, id)} className="h-10 px-4 rounded-full hover:bg-[#2B2118]/[0.06] transition">{l}</button>)}
          </nav>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-label="Saved" title={S.savedOnly ? 'Show all products' : 'Filter to saved items'} aria-pressed={S.savedOnly} className={`relative w-11 h-11 grid place-items-center rounded-full transition ${S.savedOnly ? 'bg-[var(--pm-accent)] text-white' : 'hover:bg-[#2B2118]/[0.06]'}`}><Ic.heart c="w-[19px] h-[19px]" fill={S.savedOnly} />{S.wish.length > 0 && <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 grid place-items-center rounded-full bg-[#2B2118] text-white text-[9px] font-bold">{S.wish.length}</span>}</button>
            <button type="button" onClick={S.openCart} className="h-11 pl-4 pr-2 rounded-full bg-[#2B2118] text-[#FBF8F3] inline-flex items-center gap-2.5 text-[13px] font-semibold hover:bg-[var(--pm-accent)] transition"><Ic.bag c="w-[17px] h-[17px]" /><span className="hidden sm:inline">Bag</span><span className="min-w-[26px] h-[26px] px-1.5 grid place-items-center rounded-full bg-white/20 text-[12px] tabular-nums">{S.cartCount}</span></button>
          </div>
        </div>
      </header>

      {/* HERO collage */}
      <section className="max-w-[1180px] mx-auto px-5 md:px-8 pt-12 md:pt-20 pb-14 grid lg:grid-cols-[1fr_0.95fr] gap-14 items-center">
        <div>
          <span className="pm-rise inline-flex items-center gap-2 h-9 px-4 rounded-full bg-white/70 border border-white text-[12.5px] font-medium"><span className="w-2 h-2 rounded-full bg-[var(--pm-accent)]" />{c.heroBadge}</span>
          <h1 className="serif mt-6 text-[clamp(42px,6.2vw,92px)] leading-[0.98] font-medium tracking-[-0.035em]">{lines.map((l: string, i: number) => <span key={i} className={`pm-rise block ${i === 1 ? 'italic font-normal text-[var(--pm-accent)]' : ''}`} style={{ animationDelay: `${120 + i * 120}ms` }}>{l}</span>)}</h1>
          <p className="pm-rise mt-6 max-w-[440px] text-[16px] leading-[1.7] text-[#2B2118]/65" style={{ animationDelay: '520ms' }}>{c.heroSubtitle}</p>
          <div className="pm-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: '640ms' }}>
            <button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className={`h-[54px] px-8 text-[14px] font-semibold inline-flex items-center gap-2.5 transition ${BEIGE_SKIN.btn}`}>{c.ctaText}<Ic.right c="w-4 h-4" /></button>
            {c.secondaryCta && <button type="button" onClick={S.openCart} className="h-[54px] px-8 text-[14px] font-semibold rounded-full border border-[#2B2118]/25 hover:bg-white/70 transition">{c.secondaryCta}</button>}
          </div>
          {c.showStats && <div className="pm-rise mt-10 flex items-center gap-4" style={{ animationDelay: '760ms' }}>
            <div className="flex -space-x-3">{avatars.map((u: string, i: number) => <Img key={i} src={u} className="w-11 h-11 rounded-full object-cover border-[3px] border-[#F3EEE6]" />)}</div>
            <div><div className="flex items-center gap-1 text-[var(--pm-accent)]">{[0, 1, 2, 3, 4].map(i => <Ic.star key={i} c="w-3.5 h-3.5" fill />)}<span className="ml-1.5 text-[13px] font-bold text-[#2B2118]">{c.stats?.[1]?.value}</span></div><div className="text-[12.5px] text-[#2B2118]/55 mt-0.5">{c.stats?.[0]?.value} {String(c.stats?.[0]?.label || '').toLowerCase()} • {c.stats?.[2]?.value} {String(c.stats?.[2]?.label || '').toLowerCase()}</div></div>
          </div>}
        </div>

        <div className="relative mx-auto w-full max-w-[520px] pm-rise" style={{ animationDelay: '280ms' }}>
          <div className="absolute -z-0 -top-8 -right-8 w-[78%] aspect-square rounded-full bg-[var(--pm-accent)]/25 blur-3xl" aria-hidden />
          <div className="relative aspect-[4/5] rounded-[44px] rounded-bl-[170px] overflow-hidden shadow-[0_40px_80px_-30px_rgba(60,40,20,0.6)]"><Img src={S.heroImg} alt="" className="pm-ken w-full h-full object-cover" /></div>
          <div className="absolute -bottom-8 -left-6 md:-left-12 w-[42%] aspect-square rounded-full overflow-hidden border-[8px] border-[#F3EEE6] shadow-xl"><Img src={S.heroImg2} alt="" className="w-full h-full object-cover" /></div>
          <div className="absolute top-8 -right-3 md:-right-8 rounded-3xl bg-white/80 backdrop-blur-xl border border-white p-3.5 pr-5 shadow-xl pm-float"><div className="text-[10px] uppercase tracking-[0.18em] text-[var(--pm-accent)] font-bold">{c.featuredLabel}</div><div className="serif text-[17px] leading-tight mt-0.5 max-w-[150px] truncate">{S.products[0]?.name}</div><div className="text-[12.5px] font-bold mt-0.5">{S.products[0] ? S.m(S.products[0].price) : ''}</div></div>
        </div>
      </section>

      {(c.trustBadges || []).length > 0 && (
        <div className="max-w-[1180px] mx-auto px-5 md:px-8"><div className="rounded-full bg-white/60 border border-white py-4 px-6 flex flex-wrap items-center justify-center gap-x-9 gap-y-3 text-[13px] font-medium">{c.trustBadges.map((b: string, i: number) => <span key={i} className="inline-flex items-center gap-2.5"><span className="w-7 h-7 grid place-items-center rounded-full bg-[var(--pm-accent)]/12 text-[var(--pm-accent)]">{i === 0 ? <Ic.truck c="w-3.5 h-3.5" /> : i === 1 ? <Ic.undo c="w-3.5 h-3.5" /> : <Ic.check c="w-3.5 h-3.5" />}</span>{b}</span>)}</div></div>
      )}

      {/* COLLECTION — staggered columns */}
      <section id="pm-collection" className="max-w-[1180px] mx-auto px-5 md:px-8 pt-24 pb-10">
        <div className="text-center"><div className="text-[12.5px] font-semibold text-[var(--pm-accent)]">{c.collectionSubtitle}</div><h2 className="serif mt-2 text-[clamp(36px,4.8vw,64px)] leading-[1] font-medium tracking-[-0.03em]">{c.collectionTitle}</h2></div>
        <div className="mt-8 flex flex-wrap justify-center gap-2">{S.chips.map((b: string) => <button type="button" key={b} onClick={() => S.setActive(b)} aria-pressed={S.active === b} className={`h-11 px-6 text-[13.5px] font-semibold border transition-all ${S.active === b ? BEIGE_SKIN.chipOn : BEIGE_SKIN.chip} rounded-full`}>{b}</button>)}</div>
        <div className="mt-5 flex flex-wrap justify-center gap-3">{c.showSearch && <SearchBox S={S} className="w-full sm:w-[280px]" inputClass={`h-11 text-[13.5px] ${BEIGE_SKIN.input}`} />}{c.showSort && <SortSelect S={S} className="h-11 px-4 rounded-2xl bg-white/70 border border-[#2B2118]/12 text-[13px] font-medium" />}</div>
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-6 gap-y-10 lg:[&>*:nth-child(4n+2)]:mt-14 lg:[&>*:nth-child(4n+4)]:mt-14">{filtered.map((p: any) => <Item key={p.id} p={p} S={S} />)}</div>
        {filtered.length === 0 && <div className="py-20 text-center rounded-[34px] bg-white/60 mt-8"><div className="serif text-[28px]">Nothing here yet</div><button type="button" onClick={() => { S.setQuery(''); S.setActive('All'); S.setSavedOnly(false) }} className={`mt-5 h-12 px-7 text-[13.5px] font-semibold ${BEIGE_SKIN.btn}`}>Clear filters</button></div>}
      </section>

      {/* LOOKBOOK */}
      <section id="pm-lookbook" className="max-w-[1180px] mx-auto px-5 md:px-8 py-16 pm-reveal">
        <div className="relative rounded-[44px] overflow-hidden min-h-[420px] md:min-h-[520px] flex items-end">
          <Img src={lookImg} alt="" className="absolute inset-0 w-full h-full object-cover pm-ken" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#2B2118]/85 via-[#2B2118]/25 to-transparent" />
          <div className="relative p-8 md:p-14 max-w-[620px] text-[#FBF8F3]"><div className="text-[12px] uppercase tracking-[0.22em] opacity-80">Lookbook</div><h3 className="serif mt-3 text-[clamp(34px,4.6vw,62px)] leading-[1.02] font-medium tracking-[-0.03em]">{c.lookbookTitle}</h3><p className="mt-4 text-[15px] leading-[1.7] opacity-80">{c.lookbookText}</p><button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className="mt-7 h-12 px-7 rounded-full bg-[#FBF8F3] text-[#2B2118] text-[13.5px] font-semibold inline-flex items-center gap-2 hover:gap-3.5 transition-all">Shop the look<Ic.right c="w-4 h-4" /></button></div>
        </div>
      </section>

      {/* REVIEWS */}
      {reviews.length > 0 && (
        <section id="pm-reviews" className="max-w-[1180px] mx-auto px-5 md:px-8 pb-20">
          <h3 className="serif text-center text-[clamp(30px,3.8vw,48px)] font-medium tracking-[-0.03em]">Kind words</h3>
          <div className="mt-10 grid md:grid-cols-3 gap-5">{reviews.slice(0, 4).map((r: any, i: number) => (
            <figure key={i} className="pm-reveal relative bg-white/75 border border-white rounded-[30px] p-7 shadow-[0_24px_50px_-34px_rgba(60,40,20,0.6)] hover:-translate-y-1.5 transition-transform duration-500">
              <div className="serif text-[64px] leading-none text-[var(--pm-accent)]/35 absolute top-4 right-6" aria-hidden>”</div>
              <div className="flex gap-0.5 text-[var(--pm-accent)]">{[0, 1, 2, 3, 4].map(k => <Ic.star key={k} c="w-4 h-4" fill />)}</div>
              <blockquote className="mt-4 text-[15px] leading-[1.7] text-[#2B2118]/80">{r.text}</blockquote>
              <figcaption className="mt-5 flex items-center gap-3 text-[13px] font-semibold"><span className="w-9 h-9 rounded-full bg-[var(--pm-accent)] text-white grid place-items-center">{String(r.name || '?').charAt(0)}</span>{r.name}</figcaption>
            </figure>))}</div>
        </section>
      )}

      <footer className="bg-[#2B2118] text-[#F3EEE6] rounded-t-[48px]">
        <div className="max-w-[1180px] mx-auto px-5 md:px-8 py-14 grid md:grid-cols-[1.4fr_1fr] gap-8 items-end">
          <div><div className="serif text-[34px] font-medium tracking-[-0.03em]">{c.headerLabel}</div><p className="mt-3 max-w-[420px] text-[14.5px] leading-[1.7] text-[#F3EEE6]/65">{c.footerAbout}</p></div>
          <div className="text-[13px] text-[#F3EEE6]/60 space-y-1.5 md:text-right">{c.instagram && <div className="text-[var(--pm-accent)] font-semibold">{c.instagram}</div>}{c.address && <div>{c.address}</div>}<div>{S.profile?.whatsapp_number}</div><div className="pt-3 text-[11.5px] text-[#F3EEE6]/40">{c.footerNote || `© ${S.profile?.business_name || c.headerLabel}`}</div></div>
        </div>
      </footer>

      <Overlays S={S} skin={BEIGE_SKIN} layout="modal" />
    </div>
  )
}

/* ---------- SleekDarkPremiumTheme ---------- */
/* SLEEK DARK — tech noir. Grid-lines, neon accent, HUD frames, live stock, spotlight cards. */
const DARK_SKIN = {
  root: 'bg-[#06070A] text-[#E9ECEF]',
  panel: 'bg-[#0D1014] text-[#E9ECEF] border border-white/10 rounded-2xl shadow-[0_40px_100px_-30px_#000]',
  drawer: 'bg-[#0B0D11] text-[#E9ECEF] border-l border-white/10',
  scrim: 'bg-black/75 backdrop-blur-md',
  muted: 'text-[#E9ECEF]/55', line: 'border-white/10', soft: 'bg-white/[0.05]',
  chip: 'border-white/15 hover:border-[var(--pm-accent)] bg-white/[0.03]', chipOn: 'border-[var(--pm-accent)] bg-[var(--pm-accent)] text-black', chipR: 'rounded-lg',
  btn: 'bg-[var(--pm-accent)] text-black rounded-lg uppercase tracking-[0.08em] text-[12.5px] hover:brightness-110 shadow-[0_0_30px_-8px_var(--pm-accent)]',
  btnAlt: 'border border-white/20 rounded-lg hover:border-[var(--pm-accent)] hover:text-[var(--pm-accent)]',
  input: 'bg-white/[0.05] border border-white/12 focus:border-[var(--pm-accent)] rounded-lg',
  title: '[font-family:var(--pm-display)] font-bold tracking-[-0.03em]',
  dock: 'bg-[#0D1014]/95 backdrop-blur border-white/10',
}
const DARK_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
.pm-dark{font-family:'Space Grotesk',system-ui,sans-serif;--pm-display:'Space Grotesk',system-ui,sans-serif}
.pm-dark .mono{font-family:'IBM Plex Mono',ui-monospace,monospace}
.pm-dark .gridbg{background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:56px 56px;-webkit-mask-image:radial-gradient(ellipse at 50% 30%,#000 25%,transparent 75%);mask-image:radial-gradient(ellipse at 50% 30%,#000 25%,transparent 75%)}
.pm-dark .spot{position:relative}
.pm-dark .spot::before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .35s;background:radial-gradient(260px circle at var(--x,50%) var(--y,50%),color-mix(in srgb,var(--pm-accent) 22%,transparent),transparent 70%)}
.pm-dark .spot:hover::before{opacity:1}
@keyframes pmScan{0%{transform:translateY(-10%)}100%{transform:translateY(110%)}}
@keyframes pmBlink{50%{opacity:0}}
`

const trackPointer = (e: React.MouseEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`); e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`) }

function Counter({ value }: { value: string }) {
  const m = String(value).match(/^(\D*)(\d[\d,.]*)(.*)$/)
  const target = m ? parseFloat(m[2].replace(/,/g, '')) : NaN
  const [n, setN] = useState(0)
  useEffect(() => {
    if (isNaN(target)) return
    let raf = 0; const t0 = performance.now()
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / 1400); setN(target * (1 - Math.pow(1 - p, 4))); if (p < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target])
  if (!m || isNaN(target)) return <>{value}</>
  const dec = m[2].includes('.') ? (m[2].split('.')[1] || '').length : 0
  return <>{m[1]}{n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })}{m[3]}</>
}

function StockBar({ p }: { p: any }) {
  if (p.stock === undefined) return null
  const pct = Math.max(4, Math.min(100, (p.stock / 40) * 100))
  const low = p.stock <= 5
  return <div className="flex items-center gap-2.5 mono text-[10px]"><span className="h-1 flex-1 rounded-full bg-white/10 overflow-hidden"><span className={`block h-full rounded-full ${low ? 'bg-red-500' : 'bg-[var(--pm-accent)]'}`} style={{ width: `${pct}%` }} /></span><span className={low ? 'text-red-400' : 'text-white/45'}>{p.stock <= 0 ? 'OUT' : `${p.stock} LEFT`}</span></div>
}

function SleekDarkPremiumTheme({ S }: { S: any }) {
  const { c, filtered } = S
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const lines = splitLines(c.heroTitle)
  const features: any[] = Array.isArray(c.features) ? c.features : []
  const first = S.products[0]

  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className={`pm-dark relative min-h-screen antialiased overflow-x-clip ${DARK_SKIN.root}`}>
      <style>{PM_BASE_CSS + DARK_CSS}</style>

      <div className="mono h-9 border-b border-white/10 px-4 md:px-6 flex items-center justify-between text-[10.5px] text-white/50 tracking-wider">
        <span className="inline-flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-[var(--pm-accent)] animate-pulse shadow-[0_0_10px_var(--pm-accent)]" />{c.statusLine}</span>
        {c.showAnnouncement && c.announcement && <span className="hidden md:block truncate max-w-[60%] text-[var(--pm-accent)]/80">{c.announcement}</span>}
        <span>{S.products.length} UNITS</span>
      </div>

      <header className="sticky top-0 z-30 bg-[#06070A]/75 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-3">
          <a href="#top" className="flex items-center gap-3 min-w-0">{c.logoImage ? <img src={c.logoImage} alt={c.headerLabel} className="h-8 max-w-[160px] object-contain" /> : <><span className="w-8 h-8 grid place-items-center rounded-lg bg-[var(--pm-accent)] text-black font-bold text-[15px]">{S.initial}</span><span className="mono text-[13px] font-semibold tracking-[0.12em] uppercase truncate">[ {c.headerLabel} ]</span></>}</a>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-label="Saved" title={S.savedOnly ? 'Show all products' : 'Filter to saved items'} aria-pressed={S.savedOnly} className={`relative w-10 h-10 grid place-items-center rounded-lg border transition ${S.savedOnly ? 'border-[var(--pm-accent)] text-[var(--pm-accent)] bg-[var(--pm-accent)]/10' : 'border-white/12 hover:border-white/30'}`}><Ic.heart c="w-4 h-4" fill={S.savedOnly} />{S.wish.length > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 grid place-items-center rounded-full bg-[var(--pm-accent)] text-black text-[9.5px] font-bold">{S.wish.length}</span>}</button>
            <button type="button" onClick={S.openCart} className="mono h-10 px-4 rounded-lg border border-[var(--pm-accent)]/60 text-[var(--pm-accent)] text-[12px] font-semibold tracking-wider inline-flex items-center gap-2 hover:bg-[var(--pm-accent)] hover:text-black transition"><Ic.bag c="w-4 h-4" />CART[{S.cartCount}]</button>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden" onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`); e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`) }}>
        <div className="gridbg absolute inset-0 pointer-events-none" aria-hidden />
        <div className="absolute inset-0 pointer-events-none opacity-70" style={{ background: 'radial-gradient(520px circle at var(--mx,70%) var(--my,20%), color-mix(in srgb, var(--pm-accent) 14%, transparent), transparent 65%)' }} aria-hidden />
        <div className="relative max-w-[1320px] mx-auto px-4 md:px-6 pt-14 md:pt-24 pb-16 md:pb-24 grid lg:grid-cols-[1.1fr_0.9fr] gap-14 items-center">
          <div>
            <span className="pm-rise mono inline-flex items-center gap-2 h-8 px-3.5 rounded-lg border border-[var(--pm-accent)]/40 bg-[var(--pm-accent)]/[0.07] text-[var(--pm-accent)] text-[11px] tracking-[0.14em] uppercase">▌{c.heroBadge}</span>
            <h1 className="mt-6 text-[clamp(42px,7vw,104px)] leading-[0.92] font-bold tracking-[-0.045em]">
              {lines.map((l: string, i: number) => <span key={i} className={`pm-rise block pb-[0.1em] -mb-[0.06em] ${i === lines.length - 1 && lines.length > 1 ? 'text-[var(--pm-accent)] [text-shadow:0_0_42px_var(--pm-accent)]' : 'bg-gradient-to-b from-white to-white/45 bg-clip-text text-transparent'}`} style={{ animationDelay: `${140 + i * 120}ms` }}>{l}</span>)}
            </h1>
            <p className="pm-rise mt-7 max-w-[460px] text-[16px] leading-[1.65] text-white/55" style={{ animationDelay: '560ms' }}>{c.heroSubtitle}<span className="mono text-[var(--pm-accent)]" style={{ animation: 'pmBlink 1s steps(1) infinite' }}>▍</span></p>
            <div className="pm-rise mt-9 flex flex-wrap gap-3" style={{ animationDelay: '680ms' }}>
              <button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className={`h-[52px] px-8 font-bold inline-flex items-center gap-2.5 transition active:scale-[0.98] ${DARK_SKIN.btn}`}>{c.ctaText}<Ic.arrow c="w-4 h-4" /></button>
              {c.secondaryCta && <button type="button" onClick={S.openCart} className={`h-[52px] px-8 text-[13px] font-semibold transition ${DARK_SKIN.btnAlt}`}>{c.secondaryCta}</button>}
            </div>
            {c.showStats && <div className="pm-rise mt-12 grid grid-cols-3 max-w-[520px] border-t border-white/10" style={{ animationDelay: '800ms' }}>{(c.stats || []).slice(0, 3).map((s: any, i: number) => <div key={i} className="pt-5 pr-3"><div className="mono text-[26px] md:text-[32px] font-semibold text-white tabular-nums"><Counter value={s.value} /></div><div className="mono mt-1 text-[10.5px] tracking-widest uppercase text-white/40">{s.label}</div></div>)}</div>}
          </div>

          <div className="relative pm-rise" style={{ animationDelay: '300ms' }}>
            <button type="button" onClick={() => first && S.openProduct(first)} aria-label="Open featured unit" className="relative block w-full max-w-[460px] mx-auto aspect-[4/5] p-3 group">
              <span className="absolute inset-0 rounded-2xl border border-white/10 bg-white/[0.02]" />
              {['top-0 left-0 border-t-2 border-l-2 rounded-tl-xl', 'top-0 right-0 border-t-2 border-r-2 rounded-tr-xl', 'bottom-0 left-0 border-b-2 border-l-2 rounded-bl-xl', 'bottom-0 right-0 border-b-2 border-r-2 rounded-br-xl'].map(k => <span key={k} className={`absolute w-8 h-8 border-[var(--pm-accent)] ${k}`} />)}
              <span className="relative block w-full h-full rounded-xl overflow-hidden">
                <Img src={S.heroImg} alt="" className="w-full h-full object-cover pm-ken" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />
                <span className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-[var(--pm-accent)]/15 to-transparent" style={{ animation: 'pmScan 4.2s linear infinite' }} />
                <span className="mono absolute top-3 left-3 text-[10px] tracking-wider bg-black/60 backdrop-blur px-2 h-6 inline-flex items-center rounded">{c.featuredLabel}</span>
                <span className="mono absolute bottom-3 left-3 right-3 flex items-end justify-between text-[10.5px]"><span><span className="block text-white/50">UNIT / 001</span><span className="block text-[13px] text-white font-medium truncate max-w-[200px]">{first?.name}</span></span>{first && <span className="text-[var(--pm-accent)] text-[15px] font-semibold">{S.m(first.price)}</span>}</span>
              </span>
            </button>
          </div>
        </div>
      </section>

      {features.length > 0 && (
        <section className="max-w-[1320px] mx-auto px-4 md:px-6 pb-20 grid md:grid-cols-3 gap-4">
          {features.slice(0, 4).map((f: any, i: number) => (
            <div key={i} onMouseMove={trackPointer} className="spot pm-reveal rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition hover:border-[var(--pm-accent)]/40">
              <div className="mono text-[11px] text-[var(--pm-accent)]">0{i + 1} /</div>
              <div className="mt-10 text-[20px] font-semibold tracking-[-0.02em]">{f.title}</div>
              <p className="mt-2 text-[14px] leading-[1.6] text-white/50">{f.desc}</p>
            </div>
          ))}
        </section>
      )}

      {/* INVENTORY */}
      <section id="pm-collection" className="max-w-[1320px] mx-auto px-4 md:px-6 pb-20">
        <div className="flex flex-wrap items-end justify-between gap-5 border-b border-white/10 pb-6">
          <div><div className="mono text-[11px] tracking-[0.2em] text-[var(--pm-accent)]">{'//'} {c.hudLabel}</div><h2 className="mt-2 text-[clamp(30px,4.2vw,56px)] leading-none font-bold tracking-[-0.04em]">{c.collectionTitle} <span className="mono text-[0.4em] align-top text-white/35 font-medium">[{filtered.length}]</span></h2>{c.collectionSubtitle && <p className="mono mt-2 text-[11.5px] text-white/40">{c.collectionSubtitle}</p>}</div>
          <div className="flex flex-wrap gap-2.5 items-center">
            {c.showSearch && <SearchBox S={S} className="w-[210px]" inputClass={`h-10 text-[13px] ${DARK_SKIN.input}`} />}
            {c.showSort && <SortSelect S={S} className="mono h-10 px-3 rounded-lg bg-white/[0.05] border border-white/12 text-[12px]" />}
            <div className="inline-flex rounded-lg border border-white/12 overflow-hidden" role="group" aria-label="View">{(['grid', 'list'] as const).map(v => <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} aria-label={`${v} view`} className={`w-10 h-10 grid place-items-center transition ${view === v ? 'bg-[var(--pm-accent)] text-black' : 'hover:bg-white/10'}`}>{v === 'grid' ? <Ic.grid c="w-4 h-4" /> : <Ic.list c="w-4 h-4" />}</button>)}</div>
          </div>
        </div>
        <div className="mt-5 flex gap-2 overflow-x-auto pm-sb pb-1">{S.chips.map((b: string) => <button type="button" key={b} onClick={() => S.setActive(b)} aria-pressed={S.active === b} className={`mono h-9 shrink-0 px-4 text-[12px] border transition ${S.active === b ? DARK_SKIN.chipOn : DARK_SKIN.chip} rounded-lg`}>{b}</button>)}</div>

        {view === 'grid' ? (
          <div className="mt-7 grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {filtered.map((p: any, i: number) => {
              const pct = discountPct(p); const st = stockState(p)
              return (
                <article key={p.id} onMouseMove={trackPointer} className="spot pm-reveal group rounded-2xl border border-white/10 bg-[#0B0D11] p-2.5 transition hover:border-[var(--pm-accent)]/45 hover:-translate-y-1 hover:shadow-[0_24px_50px_-24px_var(--pm-accent)]">
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-white/5">
                    <button type="button" onClick={() => S.openProduct(p)} aria-label={`View ${p.name}`} className="absolute inset-0 w-full h-full"><Img src={p.images[0]} alt={p.name} className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.07] ${st === 'out' ? 'opacity-35 grayscale' : ''}`} /></button>
                    <span className="mono absolute top-2 left-2 text-[9.5px] tracking-wider bg-black/65 backdrop-blur px-1.5 h-5 inline-flex items-center rounded">#{String(i + 1).padStart(3, '0')}</span>
                    {S.isHot(p) && <span className="mono absolute bottom-2 right-2 text-[10px] font-bold bg-white text-black px-1.5 h-5 inline-flex items-center rounded">{S.c.hotBadge}</span>}
                    {pct > 0 && <span className="mono absolute bottom-2 left-2 text-[10px] font-bold bg-[var(--pm-accent)] text-black px-1.5 h-5 inline-flex items-center rounded">−{pct}%</span>}
                    <button type="button" onClick={() => S.toggleWish(p.id)} aria-label="Save" aria-pressed={S.isWished(p.id)} className={`absolute top-2 right-2 w-8 h-8 grid place-items-center rounded-lg bg-black/60 backdrop-blur transition ${S.isWished(p.id) ? 'text-[var(--pm-accent)]' : 'text-white hover:text-[var(--pm-accent)]'}`}><Ic.heart c="w-3.5 h-3.5" fill={S.isWished(p.id)} /></button>
                  </div>
                  <div className="pt-3 px-1 pb-1">
                    <button type="button" onClick={() => S.openProduct(p)} className="block w-full text-left"><div className="text-[13.5px] font-semibold truncate">{p.name}</div><div className="mono mt-1 text-[10.5px] text-white/40 truncate">{p.category || 'UNIT'}{p.sizes.length ? ` · ${p.sizes.length} sizes` : ''}</div></button>
                    <div className="mt-2.5"><StockBar p={p} /></div>
                    <div className="mt-3 flex items-center justify-between"><div className="mono"><span className="text-[15px] font-semibold text-[var(--pm-accent)]">{S.m(p.price)}</span>{p.original_price > 0 && <span className="ml-2 text-[10.5px] line-through text-white/30">{S.m(p.original_price)}</span>}</div>
                      <button type="button" disabled={st === 'out'} onClick={() => S.quickAdd(p)} aria-label={`Add ${p.name}`} title="Add this product to your bag" className="w-9 h-9 grid place-items-center rounded-lg border border-white/15 hover:bg-[var(--pm-accent)] hover:text-black hover:border-[var(--pm-accent)] disabled:opacity-30 disabled:pointer-events-none transition"><Ic.plus c="w-4 h-4" /></button></div>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="mt-7 divide-y divide-white/10 border-y border-white/10">
            {filtered.map((p: any, i: number) => {
              const st = stockState(p)
              return (
                <div key={p.id} onMouseMove={trackPointer} className="spot pm-reveal group grid grid-cols-[64px_1fr_auto] md:grid-cols-[72px_1.4fr_1fr_140px_120px_48px] items-center gap-4 py-3.5 px-2 hover:bg-white/[0.03] transition">
                  <button type="button" onClick={() => S.openProduct(p)} className="w-16 h-16 md:w-[72px] md:h-[72px] rounded-lg overflow-hidden bg-white/5"><Img src={p.images[0]} alt={p.name} className="w-full h-full object-cover" /></button>
                  <button type="button" onClick={() => S.openProduct(p)} className="text-left min-w-0"><div className="text-[14.5px] font-semibold truncate">{p.name}</div><div className="mono text-[10.5px] text-white/40 mt-0.5">#{String(i + 1).padStart(3, '0')} · {p.category || 'UNIT'}</div></button>
                  <div className="hidden md:block"><StockBar p={p} /></div>
                  <div className="hidden md:block mono text-[11px] text-white/40 truncate">{p.sizes.length ? p.sizes.join(' / ') : '—'}</div>
                  <div className="mono text-right md:text-left"><div className="text-[15px] font-semibold text-[var(--pm-accent)]">{S.m(p.price)}</div>{p.original_price > 0 && <div className="text-[10.5px] line-through text-white/30">{S.m(p.original_price)}</div>}</div>
                  <button type="button" disabled={st === 'out'} onClick={() => S.quickAdd(p)} aria-label={`Add ${p.name}`} title="Add this product to your bag" className="hidden md:grid w-10 h-10 place-items-center rounded-lg border border-white/15 hover:bg-[var(--pm-accent)] hover:text-black disabled:opacity-30 transition"><Ic.plus c="w-4 h-4" /></button>
                </div>
              )
            })}
          </div>
        )}
        {filtered.length === 0 && <div className="mono mt-8 rounded-2xl border border-dashed border-white/20 py-16 text-center text-white/50">&gt; NO UNITS MATCH QUERY<br /><button type="button" onClick={() => { S.setQuery(''); S.setActive('All'); S.setSavedOnly(false) }} className={`mt-5 h-11 px-6 font-bold ${DARK_SKIN.btn}`}>RESET</button></div>}
      </section>

      <footer className="border-t border-white/10 mono text-[12px] text-white/50">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6 py-12 grid md:grid-cols-[1.4fr_1fr] gap-8">
          <div><div className="text-[var(--pm-accent)]">&gt; about --{String(c.headerLabel).toLowerCase().replace(/\s+/g, '-')}</div><p className="mt-3 max-w-[460px] leading-[1.8] text-white/55">{c.footerAbout}</p></div>
          <div className="space-y-1.5 md:text-right">{c.instagram && <div>ig: <span className="text-[var(--pm-accent)]">{c.instagram}</span></div>}{c.address && <div>loc: {c.address}</div>}<div>wa: {S.profile?.whatsapp_number}</div><div className="pt-3 text-white/30">{c.footerNote || `© ${S.profile?.business_name || c.headerLabel}`}</div></div>
        </div>
      </footer>

      <Overlays S={S} skin={DARK_SKIN} layout="modal" />
    </div>
  )
}

/* ---------- SleekEditorialPremiumTheme ---------- */
/* SLEEK EDITORIAL — a print magazine. Masthead, rules, numbered index, cursor-following image preview. */
const EDITORIAL_SKIN = {
  root: 'bg-[#FBFAF7] text-[#111111]',
  panel: 'bg-[#FBFAF7] text-[#111111]',
  drawer: 'bg-[#FBFAF7] text-[#111111] border-l border-black',
  scrim: 'bg-black/45',
  muted: 'text-black/55', line: 'border-black/15', soft: 'bg-black/[0.045]',
  chip: 'border-black/25 hover:bg-black hover:text-white', chipOn: 'bg-black text-white border-black', chipR: 'rounded-none',
  btn: 'bg-black text-white uppercase tracking-[0.16em] text-[12px] rounded-none hover:bg-[var(--pm-accent)]',
  btnAlt: 'border border-black rounded-none uppercase tracking-[0.14em] text-[12px] hover:bg-black hover:text-white',
  input: 'bg-transparent border-0 border-b border-black rounded-none focus:border-[var(--pm-accent)]',
  title: '[font-family:var(--pm-display)] font-normal tracking-[-0.025em]',
  dock: 'bg-[#FBFAF7]/95 backdrop-blur border-black/15',
}
const EDITORIAL_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter+Tight:wght@400;500;600;700&display=swap');
.pm-edit{font-family:'Inter Tight',system-ui,sans-serif;--pm-display:'Instrument Serif',Georgia,serif}
.pm-edit .serif{font-family:var(--pm-display)}
.pm-edit .dropcap::first-letter{font-family:var(--pm-display);float:left;font-size:4.6em;line-height:.82;padding:.06em .1em 0 0;color:var(--pm-accent)}
.pm-edit .rule3{border-top:1px solid #111;border-bottom:3px double #111}
`

function SleekEditorialPremiumTheme({ S }: { S: any }) {
  const { c, filtered } = S
  const [peek, setPeek] = useState<{ p: any; x: number; y: number } | null>(null)
  const lines = splitLines(c.heroTitle)
  const first = S.products[0]
  const issue = S.products.slice(0, 4)
  const feature = filtered.slice(0, 3)
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const paras = String(c.editorLetter || '').split(/\n\n|\\n\\n/).filter(Boolean)
  const fine = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(hover:hover)').matches : true

  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className={`pm-edit relative min-h-screen antialiased overflow-x-clip ${EDITORIAL_SKIN.root}`}>
      <style>{PM_BASE_CSS + EDITORIAL_CSS}</style>

      {c.showAnnouncement && c.announcement && <div className="h-9 grid place-items-center border-b border-black/15 text-[10.5px] uppercase tracking-[0.3em] px-4 truncate">{c.announcement}</div>}

      {/* MASTHEAD */}
      <div className="max-w-[1320px] mx-auto px-4 md:px-8 pt-5">
        <div className="flex items-center justify-between text-[10.5px] uppercase tracking-[0.22em] text-black/60"><span className="hidden sm:block" suppressHydrationWarning>{today}</span><span className="text-[var(--pm-accent)] font-semibold">{c.issueLabel}</span><button type="button" onClick={S.openCart} className="inline-flex items-center gap-2 hover:text-[var(--pm-accent)] transition"><Ic.bag c="w-4 h-4" />Bag ({S.cartCount})</button></div>
        <div className="py-4 md:py-6 text-center">
          <a href="#top">{c.logoImage ? <img src={c.logoImage} alt={c.headerLabel} className="h-14 md:h-20 mx-auto object-contain" /> : <span className="serif block text-[clamp(48px,11vw,168px)] leading-[0.88] tracking-[-0.045em]">{c.headerLabel}</span>}</a>
        </div>
      </div>
      <nav className="sticky top-0 z-30 bg-[#FBFAF7]/92 backdrop-blur-md" aria-label="Filters">
        <div className="max-w-[1320px] mx-auto px-4 md:px-8"><div className="rule3 h-[46px] flex items-center justify-between gap-4">
          <div className="flex gap-x-6 overflow-x-auto pm-sb text-[11px] uppercase tracking-[0.22em]">{S.chips.map((b: string) => <button type="button" key={b} onClick={e => { S.setActive(b); S.scrollTo(e, 'pm-collection') }} aria-pressed={S.active === b} className={`shrink-0 py-1 border-b transition ${S.active === b ? 'border-[var(--pm-accent)] text-[var(--pm-accent)]' : 'border-transparent hover:border-black'}`}>{b}</button>)}</div>
          <button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-pressed={S.savedOnly} className={`shrink-0 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] transition ${S.savedOnly ? 'text-[var(--pm-accent)]' : 'hover:text-[var(--pm-accent)]'}`}><Ic.heart c="w-4 h-4" fill={S.savedOnly} /><span className="hidden sm:inline">Saved</span> {S.wish.length > 0 && `(${S.wish.length})`}</button>
        </div></div>
      </nav>

      {/* COVER STORY */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-8 pt-10 md:pt-14 grid lg:grid-cols-12 gap-8 lg:gap-10">
        <div className="lg:col-span-7">
          <div className="pm-rise text-[11px] uppercase tracking-[0.3em] text-[var(--pm-accent)] font-semibold flex items-center gap-3"><span className="w-10 h-px bg-[var(--pm-accent)]" />{c.heroBadge}</div>
          <h1 className="serif mt-5 text-[clamp(60px,10.5vw,176px)] leading-[0.84] tracking-[-0.04em]">{lines.map((l: string, i: number) => <span key={i} className={`pm-rise block ${i === 1 ? 'italic text-[var(--pm-accent)]' : ''}`} style={{ animationDelay: `${120 + i * 140}ms` }}>{l}</span>)}</h1>
          <div className="pm-rise mt-8 grid sm:grid-cols-[1fr_auto] gap-6 items-end" style={{ animationDelay: '520ms' }}>
            <p className="serif text-[22px] md:text-[26px] leading-[1.25] max-w-[540px] text-black/75">{c.heroSubtitle}</p>
            <div className="flex flex-col gap-2.5">
              <button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className={`h-[52px] px-8 inline-flex items-center justify-center gap-3 transition ${EDITORIAL_SKIN.btn}`}>{c.ctaText}<Ic.right c="w-4 h-4" /></button>
              {c.secondaryCta && <button type="button" onClick={S.openCart} className={`h-[52px] px-8 transition ${EDITORIAL_SKIN.btnAlt}`}>{c.secondaryCta}</button>}
            </div>
          </div>
        </div>
        <figure className="lg:col-span-5 pm-rise" style={{ animationDelay: '240ms' }}>
          <button type="button" onClick={() => first && S.openProduct(first)} aria-label="Open pictured product" className="relative block w-full overflow-hidden group cursor-pointer"><Img src={S.heroImg} alt="" className="w-full aspect-[4/5] object-cover transition-transform duration-[1600ms] group-hover:scale-[1.04]" /></button>
          <figcaption className="mt-3 flex items-baseline justify-between gap-4 text-[11px] uppercase tracking-[0.2em] border-t border-black pt-3"><span><span className="text-[var(--pm-accent)] font-semibold">{c.featuredLabel}</span> — {first?.name}</span>{first && <span className="tabular-nums">{S.m(first.price)}</span>}</figcaption>
        </figure>
      </section>

      {c.showStats && (c.stats || []).length > 0 && <section className="max-w-[1320px] mx-auto px-4 md:px-8 mt-14"><div className="grid grid-cols-3 border-y border-black/15 divide-x divide-black/15">{(c.stats || []).slice(0, 3).map((s: any, i: number) => <div key={i} className="py-6 md:py-8 text-center"><div className="serif text-[40px] md:text-[72px] leading-none tracking-[-0.03em]">{s.value}</div><div className="mt-2 text-[10.5px] uppercase tracking-[0.3em] text-black/50">{s.label}</div></div>)}</div></section>}

      {/* IN THIS ISSUE */}
      {issue.length > 0 && <section className="max-w-[1320px] mx-auto px-4 md:px-8 mt-16"><div className="rule3 py-3 text-[11px] uppercase tracking-[0.3em] flex justify-between"><span className="font-semibold">In this issue</span><span className="text-black/45">{S.products.length} pieces</span></div>
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-black/15 border-b border-black/15">{issue.map((p: any, i: number) => <button type="button" key={p.id} onClick={() => S.openProduct(p)} className="group text-left p-4 md:p-6 hover:bg-black hover:text-white transition-colors duration-500"><div className="serif text-[44px] md:text-[64px] leading-none text-[var(--pm-accent)]">{String(i + 1).padStart(2, '0')}</div><div className="mt-6 text-[14px] md:text-[15px] font-semibold leading-snug line-clamp-2">{p.name}</div><div className="mt-1 text-[12px] tabular-nums opacity-60">{S.m(p.price)}</div></button>)}</div></section>}

      {/* LETTER + PULL QUOTE */}
      <section className="max-w-[1320px] mx-auto px-4 md:px-8 py-20 md:py-28 grid lg:grid-cols-12 gap-10 lg:gap-16 pm-reveal">
        <blockquote className="lg:col-span-6"><span className="serif block text-[120px] leading-[0.5] text-[var(--pm-accent)]" aria-hidden>“</span><p className="serif text-[clamp(34px,4.8vw,70px)] leading-[1.02] tracking-[-0.025em]">{c.pullQuote}</p><footer className="mt-6 text-[11px] uppercase tracking-[0.3em] text-black/55">— {c.pullQuoteBy}</footer></blockquote>
        <div className="lg:col-span-6 lg:pt-6"><div className="text-[11px] uppercase tracking-[0.3em] font-semibold border-b border-black pb-3">{c.editorLetterTitle}</div><div className="mt-5 text-[15px] leading-[1.8] text-black/75 md:columns-2 gap-9 [&>p]:mb-4">{paras.map((t: string, i: number) => <p key={i} className={i === 0 ? 'dropcap' : ''}>{t}</p>)}</div></div>
      </section>

      {/* THE INDEX */}
      <section id="pm-collection" className="max-w-[1320px] mx-auto px-4 md:px-8">
        <div className="rule3 py-3 flex flex-wrap items-center justify-between gap-4">
          <div><span className="text-[11px] uppercase tracking-[0.3em] font-semibold">{c.collectionTitle}</span>{c.collectionSubtitle && <span className="ml-4 text-[11px] uppercase tracking-[0.2em] text-black/45 hidden sm:inline">{c.collectionSubtitle}</span>}</div>
          <div className="flex items-center gap-5">{c.showSearch && <SearchBox S={S} className="w-[180px]" inputClass={`h-9 text-[13px] ${EDITORIAL_SKIN.input}`} />}{c.showSort && <SortSelect S={S} className="h-9 bg-transparent border-b border-black text-[11px] uppercase tracking-[0.16em]" />}</div>
        </div>
        <div onMouseLeave={() => setPeek(null)}>
          {filtered.map((p: any, i: number) => {
            const pct = discountPct(p); const st = stockState(p)
            return (
              <div key={p.id} onMouseMove={e => fine && setPeek({ p, x: e.clientX, y: e.clientY })} className="group grid grid-cols-[34px_56px_1fr_auto] md:grid-cols-[64px_1fr_190px_150px_44px] items-center gap-3 md:gap-6 py-4 md:py-6 border-b border-black/15 hover:bg-black/[0.035] transition-colors">
                <span className="serif text-[22px] md:text-[34px] text-black/35 group-hover:text-[var(--pm-accent)] transition-colors tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <button type="button" onClick={() => S.openProduct(p)} aria-label={`View ${p.name}`} className="md:hidden"><Img src={p.images[0]} alt="" className="w-14 h-[70px] object-cover" /></button>
                <button type="button" onClick={() => S.openProduct(p)} className="text-left min-w-0 md:col-start-2"><span className="serif block text-[24px] md:text-[clamp(30px,3.6vw,52px)] leading-[1] tracking-[-0.02em] truncate group-hover:italic group-hover:translate-x-2 transition-all duration-500">{p.name}{S.isHot(p) && <sup className="ml-3 align-top text-[10px] not-italic font-sans font-semibold uppercase tracking-[0.2em] text-[var(--pm-accent)]">{S.c.hotBadge}</sup>}</span><span className="md:hidden block mt-1 text-[11px] uppercase tracking-[0.16em] text-black/50">{p.category}</span></button>
                <span className="hidden md:block text-[11px] uppercase tracking-[0.2em] text-black/50">{p.category || '—'}{st === 'low' && <span className="block text-[var(--pm-accent)] font-semibold mt-1">Only {p.stock} left</span>}{st === 'out' && <span className="block text-black font-semibold mt-1">Sold out</span>}</span>
                <span className="text-right md:text-left tabular-nums text-[14px] md:text-[16px]">{S.m(p.price)}{pct > 0 && <span className="block text-[11px] text-black/40 line-through">{S.m(p.original_price)}</span>}</span>
                <button type="button" disabled={st === 'out'} onClick={() => S.quickAdd(p)} aria-label={`Add ${p.name}`} title="Add this product to your bag" className="hidden md:grid w-11 h-11 place-items-center border border-black hover:bg-black hover:text-white disabled:opacity-30 transition"><Ic.plus c="w-4 h-4" /></button>
              </div>
            )
          })}
        </div>
        {filtered.length === 0 && <div className="py-24 text-center"><div className="serif text-[40px]">Nothing in this issue matches.</div><button type="button" onClick={() => { S.setQuery(''); S.setActive('All'); S.setSavedOnly(false) }} className={`mt-6 h-12 px-8 ${EDITORIAL_SKIN.btn}`}>Clear filters</button></div>}
      </section>

      {/* FEATURE SPREADS */}
      {feature.length > 0 && <section className="max-w-[1320px] mx-auto px-4 md:px-8 pt-24 space-y-20 md:space-y-28">{feature.map((p: any, i: number) => {
        const st = stockState(p)
        return (
          <article key={p.id} className={`pm-reveal grid md:grid-cols-12 gap-8 md:gap-12 items-center`}>
            <button type="button" onClick={() => S.openProduct(p)} aria-label={`View ${p.name}`} className={`md:col-span-6 block overflow-hidden group ${i % 2 ? 'md:order-2' : ''}`}><Img src={p.images[0]} alt={p.name} className="w-full aspect-[4/5] object-cover transition-transform duration-[1600ms] group-hover:scale-[1.05]" /></button>
            <div className="md:col-span-5 md:col-start-8"><div className="text-[11px] uppercase tracking-[0.3em] text-[var(--pm-accent)] font-semibold">Spread {String(i + 1).padStart(2, '0')} — {p.category || 'Featured'}</div><h3 className="serif mt-4 text-[clamp(40px,5.2vw,78px)] leading-[0.95] tracking-[-0.03em]">{p.name}</h3><p className="mt-5 text-[15px] leading-[1.75] text-black/65 line-clamp-4">{p.description || c.heroSubtitle}</p><div className="mt-6 flex items-baseline gap-3 tabular-nums"><span className="text-[24px] font-semibold">{S.m(p.price)}</span>{p.original_price > 0 && <span className="line-through text-black/35">{S.m(p.original_price)}</span>}</div><div className="mt-7 flex gap-3"><button type="button" onClick={() => S.openProduct(p)} className={`h-12 px-7 ${EDITORIAL_SKIN.btn}`}>Read more</button><button type="button" disabled={st === 'out'} onClick={() => S.quickAdd(p)} className={`h-12 px-7 disabled:opacity-30 ${EDITORIAL_SKIN.btnAlt}`}>{st === 'out' ? 'Sold out' : 'Add to bag'}</button></div></div>
          </article>)
      })}</section>}

      {/* COLOPHON */}
      <footer className="mt-28 border-t-[3px] border-double border-black">
        <div className="max-w-[1320px] mx-auto px-4 md:px-8 py-12 grid md:grid-cols-[1.4fr_1fr_1fr] gap-10 text-[13px] text-black/65">
          <div><div className="serif text-[40px] leading-none text-black tracking-[-0.03em]">{c.headerLabel}</div><p className="mt-4 max-w-[380px] leading-[1.75]">{c.footerAbout}</p></div>
          <div className="space-y-1.5"><div className="text-[10.5px] uppercase tracking-[0.3em] text-[var(--pm-accent)] font-semibold mb-3">Colophon</div>{c.instagram && <div>{c.instagram}</div>}{c.address && <div>{c.address}</div>}<div>{S.profile?.whatsapp_number}</div></div>
          <div className="space-y-1.5"><div className="text-[10.5px] uppercase tracking-[0.3em] text-[var(--pm-accent)] font-semibold mb-3">Service</div>{(c.trustBadges || []).map((b: string, i: number) => <div key={i}>{b}</div>)}</div>
        </div>
        <div className="border-t border-black/15 py-4 text-center text-[10.5px] uppercase tracking-[0.26em] text-black/40">{c.footerNote || `© ${S.profile?.business_name || c.headerLabel}`}</div>
      </footer>

      {/* cursor-following image preview for the index */}
      {peek && !S.sel && <div aria-hidden className="hidden md:block fixed z-40 pointer-events-none w-[230px] aspect-[4/5] overflow-hidden border border-black shadow-[0_30px_60px_-20px_rgba(0,0,0,0.45)] pm-fade" style={{ left: Math.min(peek.x + 28, (S.rootRef.current?.ownerDocument.defaultView?.innerWidth || 1200) - 260), top: Math.max(12, peek.y - 150) }}><Img src={peek.p.images[0]} alt="" className="w-full h-full object-cover" /></div>}

      <Overlays S={S} skin={EDITORIAL_SKIN} layout="full" />
    </div>
  )
}

/* ============================== 4. RENDERER ============================== */
/* ============================== NEW PREMIUM VIEWS ============================== */
function NewThemeCatalog({ S, variant }: { S: any; variant: 'saffron' | 'atelier' | 'mono' | 'noir' }) {
  const { c, filtered } = S
  const isNoir = variant === 'noir'
  const shell = variant === 'saffron' ? 'border-[#E6D7C3]' : variant === 'atelier' ? 'border-[#D7D2C6]' : isNoir ? 'border-[#B79A62]/45' : 'border-black'
  const filters = variant === 'saffron'
    ? 'rounded-full border-[#DCC7AA] bg-[#FFFCF7] text-[#43271E] data-[active=true]:bg-[#8C3F2B] data-[active=true]:text-white'
    : variant === 'atelier'
      ? 'rounded-none border-transparent text-[#536746] data-[active=true]:border-b-2 data-[active=true]:border-[#718463] data-[active=true]:font-bold'
      : isNoir
        ? 'border border-[#B79A62]/50 text-[#D8C59B] data-[active=true]:bg-[#B79A62] data-[active=true]:text-[#0A0805]'
        : 'border-2 border-black bg-white text-black data-[active=true]:bg-[#D9FF3F]'
  const resultLayout = variant === 'saffron' ? 'flex flex-col divide-y divide-[#E6D7C3]' : variant === 'atelier' ? 'grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-7 lg:grid-cols-12' : variant === 'mono' ? 'divide-y-2 divide-black border-y-2 border-black' : 'grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3'

  return (
    <section id="pm-collection" className={`mx-auto max-w-[1320px] scroll-mt-24 px-4 py-14 sm:px-6 md:py-20 ${isNoir ? 'text-[#F4EBD6]' : ''}`}>
      <div className={`flex flex-col gap-5 border-b pb-5 sm:flex-row sm:items-end sm:justify-between ${shell}`}>
        <div className="min-w-0">
          <p className={`text-[10px] font-bold uppercase tracking-[0.24em] ${variant === 'saffron' ? 'text-[#A34830]' : variant === 'atelier' ? 'text-[#718463]' : isNoir ? 'text-[#C8A96B]' : 'text-zinc-500'}`}>{variant === 'saffron' ? c.menuEyebrow : variant === 'atelier' ? c.journalEyebrow : isNoir ? c.goldLine : c.dropNumber}</p>
          <h2 className={`${variant === 'atelier' ? 'font-serif font-normal tracking-[-0.04em]' : variant === 'mono' ? 'font-mono font-black uppercase tracking-[-0.06em]' : isNoir ? 'font-serif font-normal tracking-[0.02em]' : 'font-bold tracking-[-0.04em]'} mt-2 text-3xl sm:text-4xl`}>{c.collectionTitle}</h2>
          <p className="mt-2 max-w-xl text-sm opacity-65">{c.collectionSubtitle}</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {c.showSearch && <SearchBox S={S} className="w-full sm:w-52" inputClass={`h-11 border px-3 text-sm ${variant === 'mono' ? 'border-black bg-white font-mono' : variant === 'atelier' ? 'border-[#D7D2C6] bg-transparent' : isNoir ? 'border-[#B79A62]/50 bg-[#15120D] text-[#F4EBD6] placeholder:text-[#C8B98F]/55' : 'rounded-xl border-[#E6D7C3] bg-[#FFFCF7]'}`} />}
          {c.showSort && <SortSelect S={S} className={`h-11 border px-3 text-sm ${variant === 'mono' ? 'border-black bg-white font-mono' : variant === 'atelier' ? 'border-[#D7D2C6] bg-transparent' : isNoir ? 'border-[#B79A62]/50 bg-[#15120D] text-[#F4EBD6]' : 'rounded-xl border-[#E6D7C3] bg-[#FFFCF7]'}`} />}
        </div>
      </div>
      <div className={`pm-sb -mx-1 mt-5 flex gap-1 overflow-x-auto px-1 pb-2 ${variant === 'atelier' ? 'border-b border-[#D7D2C6]' : ''}`} role="group" aria-label="Filter products">
        {S.chips.map((chip: string) => <button key={chip} type="button" onClick={() => S.setActive(chip)} aria-pressed={S.active === chip} data-active={S.active === chip} className={`shrink-0 px-4 py-2 text-[11px] font-semibold transition ${filters}`}>{chip}</button>)}
        <button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-pressed={S.savedOnly} title={S.savedOnly ? 'Show all products' : 'Filter to saved products'} className={`ml-auto shrink-0 px-3 py-2 text-[11px] font-semibold ${isNoir ? 'text-[#D8C59B]' : ''}`}>{S.savedOnly ? 'Saved only ×' : '♡ Saved'}</button>
      </div>
      {filtered.length ? <div className={`mt-5 ${resultLayout}`}>
        {filtered.map((p: any, index: number) => {
          const discount = discountPct(p)
          const stock = stockState(p)
          const open = () => S.openProduct(p)
          const favorite = <button type="button" onClick={() => S.toggleWish(p.id)} aria-label={S.isWished(p.id) ? 'Remove from saved items' : 'Save this product'} title={S.isWished(p.id) ? 'Remove from saved items' : 'Save this product'} aria-pressed={S.isWished(p.id)} className={`${isNoir ? 'border border-[#B79A62]/40 text-[#D8C59B]' : variant === 'saffron' ? 'bg-[#FFFDF8] text-[#8C3F2B]' : variant === 'atelier' ? 'text-[#718463]' : 'border-2 border-black'} grid h-10 w-10 shrink-0 place-items-center`}><Ic.heart c="h-4 w-4" fill={S.isWished(p.id)} /></button>
          const add = <button type="button" onClick={() => S.quickAdd(p)} disabled={stock === 'out'} aria-label={`Add ${p.name} to bag`} title="Add to bag" className={`${isNoir ? 'border border-[#C8A96B] bg-[#C8A96B] text-black hover:bg-[#E0C887]' : variant === 'saffron' ? 'rounded-full bg-[#8C3F2B] px-5 text-white hover:bg-[#6E3022]' : variant === 'atelier' ? 'rounded-none border border-[#718463] px-5 text-[#536746] hover:bg-[#718463] hover:text-white' : 'border-2 border-black bg-[#D9FF3F] px-4 text-black hover:bg-black hover:text-[#D9FF3F]'} inline-flex h-10 items-center justify-center gap-2 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-35`}>{stock === 'out' ? 'Sold out' : variant === 'saffron' ? 'Add to order' : isNoir ? 'Add piece' : variant === 'atelier' ? 'Add to bag' : 'Add +'}</button>
          const badges = <>{S.isHot(p) && <span className={`text-[9px] font-bold uppercase tracking-[.16em] ${isNoir ? 'text-[#D8C59B]' : variant === 'saffron' ? 'text-[#A34830]' : variant === 'atelier' ? 'text-[#718463]' : 'bg-[#D9FF3F] px-2 py-1 text-black'}`}>{c.hotBadge}</span>}{discount > 0 && <span className={`text-[9px] font-bold ${isNoir ? 'text-[#D8C59B]' : 'text-red-700'}`}>-{discount}%</span>}{stock === 'low' && <span className="text-[9px] font-semibold text-red-600">Only {p.stock} left</span>}</>

          if (variant === 'saffron') return (
            <article key={p.id} className="flex items-center gap-3 py-4 sm:gap-5">
              <button type="button" onClick={open} aria-label={`View ${p.name}`} className="h-[82px] w-[82px] shrink-0 overflow-hidden rounded-2xl bg-[#E9D8C2] sm:h-[104px] sm:w-[104px]"><Img src={p.images[0]} alt={p.name} className="h-full w-full object-cover" /></button>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2">{badges}<span className="text-[9px] uppercase tracking-[.14em] text-[#7C695C]">{p.category}</span></div><button type="button" onClick={open} className="mt-1 block max-w-full truncate text-left font-serif text-lg font-semibold sm:text-xl">{p.name}</button><p className="mt-1 line-clamp-1 text-xs text-[#6F5C4D]">{p.description || c.dishNote}</p><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><PriceLine p={p} S={S} big="text-[14px] text-[#43271E]" strike="text-[10px] text-[#7C695C]" />{add}</div></div>{favorite}
            </article>
          )
          if (variant === 'atelier') return (
            <article key={p.id} className={`group min-w-0 ${index === 0 ? 'col-span-2 lg:col-span-7' : index === 1 ? 'col-span-2 lg:col-span-5 lg:mt-16' : 'col-span-1 lg:col-span-4'}`}>
              <div className={`relative overflow-hidden bg-[#E3DCD1] ${index < 2 ? 'aspect-[5/4] sm:aspect-[4/3]' : 'aspect-[4/5]'} ${index % 3 === 0 ? 'rounded-t-[48%]' : 'rounded-t-[999px]'}`}><button type="button" onClick={open} aria-label={`View ${p.name}`} className="absolute inset-0 h-full w-full"><Img src={p.images[0]} alt={p.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]" /></button><div className="absolute right-3 top-3">{favorite}</div><div className="absolute bottom-3 left-3 flex flex-wrap gap-2">{badges}</div></div>
              <div className="flex items-start justify-between gap-3 border-b border-[#D7D2C6] py-4"><div className="min-w-0"><div className="text-[9px] uppercase tracking-[.17em] text-[#718463]">{p.category || c.featuredLabel}</div><button type="button" onClick={open} className="mt-1 block text-left font-serif text-xl leading-tight text-[#2B3327]">{p.name}</button><div className="mt-2"><PriceLine p={p} S={S} big="text-[14px]" strike="text-[10px] opacity-45" /></div></div>{add}</div>
            </article>
          )
          if (variant === 'mono') return (
            <article key={p.id} className="grid grid-cols-[22px_64px_1fr_auto] items-center gap-3 py-3 sm:grid-cols-[44px_80px_1fr_150px_116px] sm:gap-5 sm:py-4">
              <span className="font-mono text-sm font-bold text-black/35">{String(index + 1).padStart(2, '0')}</span><button type="button" onClick={open} aria-label={`View ${p.name}`} className="aspect-square w-16 overflow-hidden border-2 border-black bg-white sm:w-20"><Img src={p.images[0]} alt={p.name} className="h-full w-full object-cover" /></button>
              <div className="min-w-0"><div className="flex flex-wrap gap-2">{badges}</div><button type="button" onClick={open} className="mt-1 block max-w-full truncate text-left font-mono text-sm font-bold uppercase sm:text-base">{p.name}</button><span className="mt-1 block truncate font-mono text-[9px] uppercase tracking-wider text-black/50">{p.category || c.featuredLabel}</span></div>
              <div className="hidden font-mono text-sm font-bold tabular-nums sm:block"><PriceLine p={p} S={S} big="text-[14px]" strike="text-[10px] opacity-45" /></div><div className="flex items-center gap-2">{favorite}{add}</div>
            </article>
          )
          return (
            <article key={p.id} className="group relative border border-[#B79A62]/25 bg-[#100E0A] p-2 transition hover:border-[#C8A96B]/75 sm:p-3">
              <div className="relative overflow-hidden border border-[#B79A62]/20 bg-[#1C1912]"><button type="button" onClick={open} aria-label={`View ${p.name}`} className="block w-full"><Img src={p.images[0]} alt={p.name} className="aspect-[4/5] w-full object-cover opacity-90 transition duration-700 group-hover:scale-[1.035]" /></button><div className="absolute left-2 top-2 flex flex-col gap-1">{badges}</div><div className="absolute right-2 top-2">{favorite}</div></div>
              <div className="px-1 pb-1 pt-4"><div className="text-[9px] uppercase tracking-[.2em] text-[#C8A96B]">{p.category || c.featuredLabel}</div><button type="button" onClick={open} className="mt-1 block min-h-10 text-left font-serif text-lg leading-tight text-[#F4EBD6]">{p.name}</button><div className="mt-2 flex items-center justify-between gap-2"><PriceLine p={p} S={S} big="text-[14px] text-[#F4EBD6]" strike="text-[10px] text-[#9E906F]" />{add}</div></div>
            </article>
          )
        })}
      </div> : <div className={`mt-8 border p-10 text-center ${isNoir ? 'border-[#B79A62]/35 bg-[#100E0A] text-[#F4EBD6]' : variant === 'mono' ? 'border-2 border-black bg-white font-mono' : 'rounded-3xl border-zinc-200 bg-white/70'}`}><p className="font-semibold">{S.products.length ? 'No products match these filters.' : 'Products will be here soon.'}</p><button type="button" onClick={() => { S.setQuery(''); S.setActive('All'); S.setSavedOnly(false) }} className="mt-3 text-sm font-semibold underline underline-offset-4">Clear filters</button></div>}
    </section>
  )
}

function NewThemeHighlights({ S, variant }: { S: any; variant: 'saffron' | 'atelier' | 'mono' }) {
  const { c } = S
  const stats = c.showStats && Array.isArray(c.stats) ? c.stats.slice(0, 3) : []
  const badges = Array.isArray(c.trustBadges) ? c.trustBadges.filter(Boolean).slice(0, 4) : []
  if (!stats.length && !badges.length) return null
  const border = variant === 'saffron' ? 'border-[#E6D7C3]' : variant === 'atelier' ? 'border-[#D7D2C6]' : 'border-black'
  const muted = variant === 'saffron' ? 'text-[#291B16]/60' : variant === 'atelier' ? 'text-[#2B3327]/60' : 'text-black/55'
  return (
    <section className={`flex flex-col gap-4 border-y py-4 sm:flex-row sm:items-center sm:justify-between ${border}`} aria-label="Store information">
      {stats.length > 0 && <div className="grid flex-1 grid-cols-3 divide-x divide-black/10">{stats.map((item: any, i: number) => <div key={i} className="px-3 text-center first:pl-0 last:pr-0"><div className="text-base font-bold leading-none">{item.value}</div><div className={`mt-1 text-[9px] uppercase tracking-[.12em] ${muted}`}>{item.label}</div></div>)}</div>}
      {badges.length > 0 && <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">{badges.map((badge: string, i: number) => <span key={`${badge}-${i}`} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[9px] font-semibold ${border} ${muted}`}><Ic.check c={`h-3 w-3 ${variant === 'saffron' ? 'text-[#C95C3A]' : variant === 'atelier' ? 'text-[#718463]' : 'text-black'}`} />{badge}</span>)}</div>}
    </section>
  )
}

const SAFFRON_SKIN: Skin = {
  root: 'bg-[#F8F0E3] text-[#291B16]', panel: 'bg-[#FFFDF8] text-[#291B16] rounded-[28px]', drawer: 'bg-[#FFFDF8] text-[#291B16]', scrim: 'bg-[#291B16]/55 backdrop-blur-sm',
  muted: 'text-[#291B16]/55', line: 'border-[#E6D7C3]', soft: 'bg-[#F4E8D5]', chip: 'border-[#D9C5AB] bg-white', chipOn: 'bg-[#291B16] text-white border-[#291B16]', chipR: 'rounded-full',
  btn: 'bg-[#C95C3A] text-white rounded-full hover:bg-[#A94329]', btnAlt: 'border border-[#C95C3A] text-[#A94329] rounded-full hover:bg-[#C95C3A] hover:text-white', input: 'bg-white border border-[#E6D7C3] rounded-xl', title: 'font-bold tracking-[-0.04em]', dock: 'bg-[#FFFDF8]/95 backdrop-blur border-[#E6D7C3]',
}

function SaffronTableTheme({ S }: { S: any }) {
  const { c, products } = S
  const first = products[0]
  const lines = splitLines(c.heroTitle)
  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className="pm-saffron min-h-screen overflow-x-clip bg-[#F8F0E3] text-[#291B16] antialiased">
      <style>{PM_BASE_CSS + `@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght,SOFT,WONK@9..144,400,20,1;9..144,500,20,1;9..144,600,20,1&display=swap');.pm-saffron{font-family:'DM Sans',sans-serif}.pm-saffron .food-serif{font-family:'Fraunces',Georgia,serif}.pm-saffron .pm-accent-fill{background:var(--pm-accent)!important}.pm-saffron .pm-accent-text{color:var(--pm-accent)!important}`}</style>
      {c.showAnnouncement && c.announcement && <div className="bg-[#291B16] px-4 py-2 text-center text-[9px] font-semibold uppercase tracking-[0.2em] text-[#F8E7CA] sm:text-[10px]">{c.announcement}</div>}
      <header className="sticky top-0 z-30 border-b border-[#E6D7C3] bg-[#F8F0E3]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1320px] items-center justify-between gap-3 px-4 sm:px-6">
          <a href="#top" className="flex min-w-0 items-center gap-2.5"><span className="grid h-9 w-9 shrink-0 place-items-center pm-accent-fill rounded-full bg-[#C95C3A] text-lg text-white">✿</span><span className="truncate text-sm font-bold tracking-[-0.03em] sm:text-base">{c.headerLabel}</span></a>
          <nav className="hidden items-center gap-6 text-xs font-semibold text-[#291B16]/65 md:flex"><a href="#pm-collection" className="hover:text-[#C95C3A]">{c.collectionTitle}</a><a href="#saffron-special" className="hover:text-[#C95C3A]">{c.specialTitle}</a></nav>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-label="Filter to saved products" title={S.savedOnly ? 'Show all products' : 'Filter to saved products'} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white"><Ic.heart c="h-[18px] w-[18px]" fill={S.savedOnly} /></button>
            <button type="button" onClick={S.openCart} aria-label="Open shopping bag" title="Open shopping bag" className="inline-flex h-10 items-center gap-2 rounded-full bg-[#291B16] px-3 text-xs font-bold text-white"><Ic.bag c="h-4 w-4" /><span className="hidden sm:inline">Bag</span><span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#E8FF86] px-1 text-[10px] text-black">{S.cartCount}</span></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <section className="grid gap-8 py-10 sm:py-14 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-14 lg:py-20">
          <div className="relative order-2 lg:order-1">
            <div className="absolute -left-5 top-1/4 h-28 w-28 rounded-full bg-[#E5B675]/30 blur-2xl" aria-hidden />
            <div className="relative inline-flex items-center gap-2 rounded-full border border-[#DCC7AA] bg-[#FFFCF7] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em]"><span className="pm-accent-fill h-1.5 w-1.5 rounded-full bg-[#C95C3A]" />{c.heroBadge}</div>
            <h1 className="food-serif mt-5 text-[clamp(52px,8vw,100px)] leading-[.92] tracking-[-.055em]">{lines.map((line: string, i: number) => <span key={i} className={`block ${i === 1 ? 'pm-accent-text italic text-[#C95C3A]' : ''}`}>{line}</span>)}</h1>
            <p className="mt-5 max-w-lg text-sm leading-7 text-[#291B16]/65 sm:text-base">{c.heroSubtitle}</p>
            <div className="mt-7 flex flex-wrap gap-3"><button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className="pm-accent-fill inline-flex h-12 items-center gap-4 rounded-tl-[2px] rounded-br-[18px] bg-[#C95C3A] px-6 text-sm font-bold text-white shadow-[0_8px_20px_-12px_rgba(77,38,24,.55)] transition hover:-translate-y-0.5 hover:bg-[#A94329]">{c.ctaText} <Ic.right c="ml-2 inline h-4 w-4" /></button>{c.secondaryCta && <button type="button" onClick={S.openCart} className={`h-12 px-6 text-sm font-bold ${SAFFRON_SKIN.btnAlt}`}>{c.secondaryCta}</button>}</div>
            <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-semibold text-[#291B16]/55"><span className="inline-flex items-center gap-1.5"><Ic.truck c="h-4 w-4 text-[#C95C3A]" />{c.deliveryNote}</span><span className="inline-flex items-center gap-1.5"><Ic.check c="h-4 w-4 text-[#C95C3A]" />{c.dishNote}</span></div>
          </div>
          <div className="relative order-1 mx-auto w-full max-w-[520px] lg:order-2">
            <div className="absolute -inset-3 rotate-2 rounded-[42%_42%_24px_24px] border border-[#D9B991]" aria-hidden />
            <button type="button" onClick={() => first && S.openProduct(first)} aria-label={first ? `View ${first.name}` : c.featuredLabel} className="relative block w-full overflow-hidden rounded-[42%_42%_24px_24px] bg-[#E6D7C3]">
              <Img src={S.heroImg} alt={first?.name || c.featuredLabel} className="aspect-[4/4.3] w-full object-cover transition duration-700 hover:scale-[1.03]" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#291B16]/80 to-transparent px-5 pb-6 pt-16 text-left text-white"><span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-[#F5D4A5]">{c.featuredLabel}</span><span className="mt-1 block text-xl font-bold">{first?.name || c.headerLabel}</span>{first && <span className="mt-1 block text-sm">{S.m(first.price)}</span>}</span>
            </button>
            <span className="absolute -bottom-3 -left-2 grid h-16 w-16 rotate-[-9deg] place-items-center pm-accent-fill rounded-full bg-[#C95C3A] text-center text-[8px] font-bold uppercase leading-tight tracking-[0.12em] text-white shadow-lg">{c.menuEyebrow}</span>
          </div>
        </section>
        <NewThemeHighlights S={S} variant="saffron" />
        <NewThemeCatalog S={S} variant="saffron" />
        <section id="saffron-special" className="mx-auto mb-16 grid max-w-[1320px] overflow-hidden rounded-[28px] bg-[#291B16] text-white md:grid-cols-2">
          <div className="flex flex-col justify-center p-6 sm:p-10 md:p-12"><div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E8B97B]">{c.menuEyebrow}</div><h2 className="food-serif mt-3 text-4xl leading-tight sm:text-5xl">{c.specialTitle}</h2><p className="mt-4 max-w-lg text-sm leading-7 text-white/65">{c.specialText}</p><a href="#pm-collection" className="pm-accent-fill mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-[#C95C3A] px-5 py-3 text-xs font-bold text-white">{c.specialButton}<Ic.right c="h-4 w-4" /></a></div>
          <div className="min-h-[240px] bg-[#503126]"><Img src={S.heroImg2} alt="" className="h-full min-h-[240px] w-full object-cover opacity-90" /></div>
        </section>
      </main>
      <footer className="border-t border-[#E6D7C3] bg-[#F3E8D7] px-4 py-9"><div className="mx-auto flex max-w-[1320px] flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><div className="font-bold">{c.headerLabel}</div><p className="mt-2 max-w-md text-xs leading-6 text-[#291B16]/60">{c.footerAbout}</p></div><div className="text-xs text-[#291B16]/60">{c.address && <span>{c.address} · </span>}WhatsApp {S.profile?.whatsapp_number}</div></div><div className="mx-auto mt-7 max-w-[1320px] border-t border-[#291B16]/10 pt-4 text-[10px] text-[#291B16]/40">{c.footerNote || `© ${S.profile?.business_name || c.headerLabel}`}</div></footer>
      <Overlays S={S} skin={SAFFRON_SKIN} layout="sheet" />
    </div>
  )
}

const ATELIER_SKIN: Skin = {
  root: 'bg-[#F4EFE9] text-[#2B3327]', panel: 'bg-[#FFFCF7] text-[#2B3327] rounded-[28px]', drawer: 'bg-[#FFFCF7] text-[#2B3327]', scrim: 'bg-[#263222]/50 backdrop-blur-sm',
  muted: 'text-[#2B3327]/55', line: 'border-[#E3DCD1]', soft: 'bg-[#ECE6DC]', chip: 'border-[#CFC9BC] bg-transparent', chipOn: 'bg-[#718463] text-white border-[#718463]', chipR: 'rounded-full',
  btn: 'bg-[#718463] text-white rounded-full hover:bg-[#536746]', btnAlt: 'border border-[#718463] text-[#536746] rounded-full hover:bg-[#718463] hover:text-white', input: 'bg-white border border-[#E3DCD1] rounded-full', title: 'font-serif font-normal tracking-[-0.04em]', dock: 'bg-[#FFFCF7]/95 backdrop-blur border-[#E3DCD1]',
}

function AtelierBloomTheme({ S }: { S: any }) {
  const { c, products } = S
  const lines = splitLines(c.heroTitle)
  const first = products[0]
  const storyImg = c.storyImage || S.heroImg2
  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className="pm-atelier min-h-screen overflow-x-clip bg-[#F4EFE9] text-[#2B3327] antialiased">
      <style>{PM_BASE_CSS + `@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap');.pm-atelier{font-family:'DM Sans',sans-serif}.pm-atelier .atelier-serif{font-family:'Playfair Display',Georgia,serif}.pm-atelier .pm-accent-fill{background:var(--pm-accent)!important}.pm-atelier .pm-accent-text{color:var(--pm-accent)!important}`}</style>
      {c.showAnnouncement && c.announcement && <div className="px-4 py-2 text-center text-[9px] font-semibold uppercase tracking-[0.2em] text-[#536746]">{c.announcement}</div>}
      <header className="sticky top-0 z-30 border-y border-[#E3DCD1] bg-[#F4EFE9]/90 backdrop-blur-xl"><div className="mx-auto flex h-[72px] max-w-[1320px] items-center justify-between px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-3"><span className="atelier-serif text-2xl pm-accent-text italic text-[#718463]">a.</span><span className="text-xs font-semibold uppercase tracking-[0.2em]">{c.headerLabel}</span></a>
        <nav className="hidden gap-7 text-[11px] uppercase tracking-[0.14em] md:flex"><a href="#pm-collection" className="hover:text-[#718463]">{c.collectionTitle}</a><a href="#atelier-story" className="hover:text-[#718463]">{c.manifestoTitle}</a></nav>
        <div className="flex items-center gap-1"><button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-label="Saved pieces" title={S.savedOnly ? 'Show all products' : 'Filter to saved pieces'} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white"><Ic.heart c="h-[18px] w-[18px]" fill={S.savedOnly} /></button><button type="button" onClick={S.openCart} aria-label="Open bag" title="Open shopping bag" className="inline-flex h-10 items-center gap-2 rounded-full px-3 text-xs font-semibold hover:bg-white"><Ic.bag c="h-4 w-4" />{S.cartCount}</button></div>
      </div></header>
      <main className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <section className="relative grid min-h-[620px] items-center gap-8 py-12 md:grid-cols-2 md:py-16">
          <div className="absolute right-[8%] top-[8%] h-40 w-40 rounded-full bg-[#D7DEC9]/60 blur-2xl" aria-hidden />
          <div className="relative z-10 order-2 md:order-1 md:pl-8"><div className="text-[10px] font-semibold uppercase tracking-[0.24em] pm-accent-text text-[#718463]">{c.heroBadge}</div><h1 className="atelier-serif mt-6 text-[clamp(48px,7.2vw,88px)] leading-[1.06] tracking-[-0.045em]">{lines.map((line: string, i: number) => <span key={i} className={`block ${i === 1 ? 'pm-accent-text italic text-[#718463]' : ''}`}>{line}</span>)}</h1><p className="mt-6 max-w-md text-sm leading-7 text-[#2B3327]/65">{c.heroSubtitle}</p><div className="mt-7 flex flex-wrap gap-3"><button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className="pm-accent-fill inline-flex h-12 items-center gap-5 border border-[#718463] bg-[#718463] px-5 text-xs font-semibold text-white transition hover:bg-[#536746]">{c.ctaText}<Ic.right c="ml-2 inline h-4 w-4" /></button>{c.secondaryCta && <button type="button" onClick={S.openCart} className="h-12 px-3 text-xs font-semibold text-[#536746] underline decoration-[#718463]/50 underline-offset-4 hover:text-[#2B3327]">{c.secondaryCta}</button>}</div></div>
          <div className="relative order-1 mx-auto w-full max-w-[520px] md:order-2"><div className="absolute -right-3 -top-5 h-32 w-32 rounded-full border border-[#AAB69B]" aria-hidden /><button type="button" onClick={() => first && S.openProduct(first)} aria-label={first ? `View ${first.name}` : c.featuredLabel} className="relative z-10 block w-full overflow-hidden rounded-t-[999px] bg-[#E3DCD1]"><Img src={S.heroImg} alt={first?.name || ''} className="aspect-[4/5] w-full object-cover transition duration-700 hover:scale-[1.035]" /></button><div className="absolute -bottom-5 -left-4 z-20 pm-accent-fill rounded-full bg-[#718463] px-5 py-3 text-[9px] font-bold uppercase tracking-[0.17em] text-white shadow-lg">{c.featuredLabel}</div></div>
        </section>
        <NewThemeHighlights S={S} variant="atelier" />
        <section id="atelier-story" className="grid gap-8 border-y border-[#D7D2C6] py-12 md:grid-cols-[.85fr_1.15fr] md:items-center md:gap-16 md:py-16"><div className="relative mx-auto w-full max-w-[390px]"><div className="absolute -inset-3 rounded-t-[999px] border border-[#AAB69B]" aria-hidden /><Img src={storyImg} alt="" className="relative aspect-[4/5] w-full rounded-t-[999px] object-cover" /></div><div className="max-w-xl"><div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#718463]">{c.journalEyebrow}</div><h2 className="atelier-serif mt-4 text-4xl leading-tight sm:text-5xl">{c.manifestoTitle}</h2><p className="mt-5 text-sm leading-7 text-[#2B3327]/65">{c.manifestoText}</p><div className="mt-8 border-t border-[#D7D2C6] pt-5"><div className="text-xs font-semibold">{c.craftTitle}</div><p className="mt-2 text-xs leading-6 text-[#2B3327]/60">{c.craftText}</p></div></div></section>
        <NewThemeCatalog S={S} variant="atelier" />
      </main>
      <footer className="border-t border-[#D7D2C6] px-4 py-9"><div className="mx-auto flex max-w-[1320px] flex-col justify-between gap-4 sm:flex-row"><div><div className="atelier-serif text-xl">{c.headerLabel}</div><p className="mt-2 max-w-md text-xs leading-6 text-[#2B3327]/60">{c.footerAbout}</p></div><div className="self-end text-xs text-[#2B3327]/55">{c.instagram && <span>{c.instagram} · </span>}{c.address}{S.profile?.whatsapp_number && <div className="mt-1">WhatsApp {S.profile.whatsapp_number}</div>}</div></div><div className="mx-auto mt-7 max-w-[1320px] border-t border-[#D7D2C6] pt-4 text-[10px] text-[#2B3327]/45">{c.footerNote || `© ${S.profile?.business_name || c.headerLabel}`}</div></footer>
      <Overlays S={S} skin={ATELIER_SKIN} layout="full" />
    </div>
  )
}

const MONO_SKIN: Skin = {
  root: 'bg-[#F3F3EF] text-[#111111]', panel: 'bg-white text-black border-2 border-black rounded-none shadow-[8px_8px_0_#D9FF3F]', drawer: 'bg-[#F3F3EF] text-black border-l-2 border-black', scrim: 'bg-black/60',
  muted: 'text-black/55', line: 'border-black/20', soft: 'bg-black/[0.04]', chip: 'border-2 border-black bg-white', chipOn: 'bg-[#D9FF3F] text-black border-black', chipR: 'rounded-none',
  btn: 'bg-[#D9FF3F] text-black border-2 border-black rounded-none shadow-[4px_4px_0_#111] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_#111]', btnAlt: 'bg-black text-white border-2 border-black rounded-none', input: 'bg-white border-2 border-black rounded-none', title: 'font-mono font-black uppercase tracking-[-0.06em]', dock: 'bg-[#F3F3EF]/95 backdrop-blur border-black',
}

function MonoMarketTheme({ S }: { S: any }) {
  const { c, products } = S
  const lines = splitLines(c.heroTitle)
  const first = products[0]
  const tickerText = c.tickerText || c.dropNumber
  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className="pm-mono min-h-screen overflow-x-clip bg-[#F3F3EF] text-[#111] antialiased">
      <style>{PM_BASE_CSS + `@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;600;700&display=swap');.pm-mono{font-family:'Space Grotesk',sans-serif;background-image:linear-gradient(rgba(0,0,0,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(0,0,0,.045) 1px,transparent 1px);background-size:24px 24px}.pm-mono .mono-type{font-family:'DM Mono',monospace}.pm-mono .pm-accent-fill{background:var(--pm-accent)!important;border-color:var(--pm-accent)!important}.pm-mono .pm-accent-text{color:var(--pm-accent)!important}.pm-mono .pm-accent-hover:hover{color:var(--pm-accent)!important;border-color:var(--pm-accent)!important}`}</style>
      {c.showAnnouncement && c.announcement && <div className="bg-[#D9FF3F] px-4 py-2 text-center font-mono text-[9px] font-bold uppercase tracking-[0.16em] sm:text-[10px]">{c.announcement}</div>}
      <header className="sticky top-0 z-30 border-b-2 border-black bg-[#F3F3EF]/95 backdrop-blur-xl"><div className="mx-auto flex h-[66px] max-w-[1320px] items-center justify-between px-4 sm:px-6"><a href="#top" className="mono-type text-sm font-bold tracking-[-0.06em]">{c.headerLabel}</a><div className="hidden items-center gap-6 text-[10px] font-bold uppercase tracking-[0.13em] md:flex"><a href="#pm-collection">{c.collectionTitle}</a><a href="#mono-manifesto">{c.manifestoTitle}</a></div><div className="flex items-center gap-2"><button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} title={S.savedOnly ? 'Show all products' : 'Filter saved products'} aria-label="Filter saved products" className="grid h-9 w-9 place-items-center border-2 border-black bg-white"><Ic.heart c="h-4 w-4" fill={S.savedOnly} /></button><button type="button" onClick={S.openCart} title="Open shopping bag" aria-label="Open shopping bag" className="inline-flex h-9 items-center gap-2 border-2 border-black bg-black px-3 text-xs font-bold text-white"><Ic.bag c="h-4 w-4" /><span>{S.cartCount}</span></button></div></div></header>
      <main className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <section className="grid gap-4 py-6 md:grid-cols-12 md:py-10">
          <div className="relative flex min-h-[390px] flex-col justify-between overflow-hidden border-2 border-black bg-[#111] p-5 text-white sm:min-h-[510px] sm:p-10 md:col-span-8">
            <div className="absolute right-[-5%] top-[8%] select-none text-[clamp(180px,34vw,440px)] font-black leading-none text-[#D9FF3F]/10" aria-hidden>01</div>
            <div className="relative flex items-center justify-between gap-3"><span className="mono-type inline-flex border border-[#D9FF3F] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] pm-accent-text text-[#D9FF3F]">{c.dropNumber}</span><span className="mono-type text-[9px] uppercase tracking-[0.14em] text-white/55">{c.heroBadge}</span></div>
            <div className="relative z-10 max-w-3xl"><h1 className="text-[clamp(52px,10vw,120px)] font-bold uppercase leading-[.84] tracking-[-.09em]">{lines.map((line: string, i: number) => <span key={i} className={`block ${i === 1 ? 'pm-accent-text text-[#D9FF3F]' : ''}`}>{line}</span>)}</h1><p className="mt-6 max-w-xl text-sm leading-6 text-white/60">{c.heroSubtitle}</p><div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className={`h-12 px-5 text-xs font-bold uppercase pm-accent-fill ${MONO_SKIN.btn}`}>{c.ctaText}<Ic.right c="ml-2 inline h-4 w-4" /></button>{c.secondaryCta && <button type="button" onClick={S.openCart} className="h-12 border-2 border-white/40 px-5 text-xs font-bold uppercase hover:border-[#D9FF3F] pm-accent-hover text-[#D9FF3F]">{c.secondaryCta}</button>}</div></div>
            <div className="relative mt-8 flex items-center justify-between border-t border-white/20 pt-3 mono-type text-[9px] uppercase tracking-[0.12em] text-white/45"><span>{c.specLine}</span><span>{c.currency} / {products.length} items</span></div>
          </div>
          <button type="button" onClick={() => first && S.openProduct(first)} aria-label={first ? `View ${first.name}` : c.featuredLabel} className="group relative min-h-[320px] overflow-hidden border-2 border-black bg-white md:col-span-4 md:min-h-0"><Img src={S.heroImg} alt={first?.name || ''} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"/><span className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"/><span className="absolute left-4 top-4 pm-accent-fill border-2 border-black bg-[#D9FF3F] px-2 py-1 mono-type text-[9px] font-bold uppercase">{c.featuredLabel}</span><span className="absolute bottom-4 left-4 right-4 text-left text-white"><span className="mono-type block text-[9px] uppercase tracking-wider pm-accent-text text-[#D9FF3F]">{c.dropNumber}</span><span className="mt-1 block text-xl font-bold">{first?.name}</span>{first && <span className="mt-1 block text-sm">{S.m(first.price)}</span>}</span></button>
        </section>
        <NewThemeHighlights S={S} variant="mono" />
        <div className="relative overflow-hidden border-y-2 border-black bg-white py-2"><div className="pm-mono-marquee flex min-w-max gap-10 mono-type text-[10px] font-bold uppercase tracking-[.15em]">{[0,1,2,3].map(i => <span key={i} className="flex gap-10">{tickerText}<span className="text-[#718463]">◆</span></span>)}</div></div>
        <NewThemeCatalog S={S} variant="mono" />
        <section id="mono-manifesto" className="mb-14 grid border-2 border-black pm-accent-fill bg-[#D9FF3F] md:grid-cols-[.72fr_1.28fr]"><div className="border-b-2 border-black p-5 mono-type text-[10px] font-bold uppercase tracking-[.14em] md:border-b-0 md:border-r-2">{c.dropNumber}<br/><span className="mt-2 inline-block">{products.length} ITEMS / SELECTED STOCK</span></div><div className="p-6 sm:p-10"><h2 className="text-3xl font-bold uppercase leading-none tracking-[-.07em] sm:text-5xl">{c.manifestoTitle}</h2><p className="mt-4 max-w-2xl text-sm leading-7 text-black/70">{c.manifestoText}</p></div></section>
      </main>
      <footer className="border-t-2 border-black bg-white px-4 py-8"><div className="mx-auto flex max-w-[1320px] flex-col justify-between gap-4 sm:flex-row"><div><div className="mono-type text-sm font-bold uppercase">{c.headerLabel}</div><p className="mt-2 max-w-lg text-xs leading-6 text-black/60">{c.footerAbout}</p></div><div className="mono-type self-end text-[10px] uppercase">{c.address}{S.profile?.whatsapp_number && <div className="mt-1">WA {S.profile.whatsapp_number}</div>}</div></div><div className="mx-auto mt-7 max-w-[1320px] border-t border-black/15 pt-4 mono-type text-[9px] text-black/45">{c.footerNote || `© ${S.profile?.business_name || c.headerLabel}`}</div></footer>
      <Overlays S={S} skin={MONO_SKIN} layout="full" />
    </div>
  )
}


const NOIR_SKIN: Skin = {
  root: 'bg-[#0C0A07] text-[#F4EBD6]', panel: 'bg-[#14110C] text-[#F4EBD6] border border-[#B79A62]/40 rounded-none', drawer: 'bg-[#0C0A07] text-[#F4EBD6] border-l border-[#B79A62]/40', scrim: 'bg-black/80 backdrop-blur-sm',
  muted: 'text-[#C8B98F]/60', line: 'border-[#B79A62]/35', soft: 'bg-[#C8A96B]/10', chip: 'border-[#B79A62]/45 text-[#D8C59B]', chipOn: 'bg-[#C8A96B] text-black border-[#C8A96B]', chipR: 'rounded-none',
  btn: 'bg-[#C8A96B] text-black rounded-none hover:bg-[#E0C887]', btnAlt: 'border border-[#C8A96B] text-[#D8C59B] rounded-none hover:bg-[#C8A96B] hover:text-black', input: 'bg-[#15120D] border border-[#B79A62]/45 text-[#F4EBD6]', title: 'font-serif tracking-[0.02em]', dock: 'bg-[#0C0A07]/95 backdrop-blur border-[#B79A62]/35',
}

function NoirGiltTheme({ S }: { S: any }) {
  const { c, products } = S
  const first = products[0]
  const trustBadges = Array.isArray(c.trustBadges) ? c.trustBadges.slice(0, 3) : []
  const lines = splitLines(c.heroTitle)
  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className="pm-noir min-h-screen overflow-x-clip bg-[#0C0A07] text-[#F4EBD6] antialiased">
      <style>{PM_BASE_CSS + `@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap');.pm-noir{font-family:'DM Sans',sans-serif;background-image:radial-gradient(ellipse at 75% 16%,rgba(200,169,107,.09),transparent 32%),linear-gradient(180deg,#0C0A07,#100D08 55%,#0C0A07)}.pm-noir .noir-serif{font-family:'Playfair Display',Georgia,serif}.pm-noir .noir-gold{color:var(--pm-accent)!important}.pm-noir .noir-gold-bg{background:var(--pm-accent)!important}.pm-noir .noir-gold-border{border-color:var(--pm-accent)!important}`}</style>
      {c.showAnnouncement && c.announcement && <div className="border-b border-[#B79A62]/30 px-4 py-2 text-center text-[9px] uppercase tracking-[.24em] text-[#D8C59B]">{c.announcement}</div>}
      <header className="sticky top-0 z-30 border-b border-[#B79A62]/25 bg-[#0C0A07]/95 backdrop-blur-xl"><div className="mx-auto flex h-[76px] max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#top" className="flex min-w-0 items-center gap-3">{c.logoImage ? <img src={c.logoImage} alt={c.headerLabel} className="h-9 max-w-[140px] object-contain" /> : <span className="noir-serif noir-gold text-2xl italic">{c.monogram}</span>}<span className="hidden text-[10px] font-semibold uppercase tracking-[.2em] text-[#E5DAC2] sm:inline">{c.headerLabel}</span></a>
        <nav className="hidden items-center gap-7 text-[9px] uppercase tracking-[.22em] text-[#C8B98F]/75 md:flex"><a href="#pm-collection" className="hover:text-[#F4EBD6]">{c.collectionTitle}</a><a href="#noir-story" className="hover:text-[#F4EBD6]">{c.storyTitle}</a></nav>
        <div className="flex items-center gap-2"><button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-label="Filter to saved pieces" title={S.savedOnly ? 'Show all pieces' : 'Filter to saved pieces'} className="grid h-10 w-10 place-items-center border border-[#B79A62]/40 text-[#D8C59B]"><Ic.heart c="h-4 w-4" fill={S.savedOnly} /></button><button type="button" onClick={S.openCart} aria-label="Open shopping bag" title="Open shopping bag" className="inline-flex h-10 items-center gap-2 border border-[#C8A96B] px-3 text-[10px] uppercase tracking-[.15em] text-[#F4EBD6] hover:bg-[#C8A96B] hover:text-black"><Ic.bag c="h-4 w-4" /><span>Bag · {S.cartCount}</span></button></div>
      </div></header>
      <main className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <section className="grid min-h-[680px] items-center gap-9 py-10 sm:py-14 lg:grid-cols-[1fr_.84fr] lg:gap-16 lg:py-20">
          <div className="relative order-2 lg:order-1"><div className="flex items-center gap-3 text-[9px] font-semibold uppercase tracking-[.24em] text-[#C8A96B]"><span className="h-px w-9 bg-[#C8A96B]" />{c.goldLine}</div><div className="mt-6 text-[10px] uppercase tracking-[.2em] text-[#C8B98F]/55">{c.heroBadge}</div><h1 className="noir-serif mt-4 text-[clamp(50px,8vw,104px)] leading-[.98] tracking-[-.045em]">{lines.map((line: string, i: number) => <span key={i} className={`block ${i === 1 ? 'italic noir-gold' : ''}`}>{line}</span>)}</h1><p className="mt-6 max-w-lg text-sm leading-7 text-[#C8B98F]/70">{c.heroSubtitle}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3"><button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className="group inline-flex h-12 items-center gap-4 border border-[#C8A96B] bg-[#C8A96B] pl-5 pr-2 text-[10px] font-bold uppercase tracking-[.14em] text-black transition hover:bg-[#E0C887]"><span>{c.ctaText}</span><span className="grid h-8 w-8 place-items-center bg-black text-[#D8C59B] transition group-hover:translate-x-0.5"><Ic.right c="h-4 w-4" /></span></button>{c.secondaryCta && <button type="button" onClick={S.openCart} className="h-12 border border-[#B79A62]/45 px-5 text-[10px] uppercase tracking-[.12em] text-[#D8C59B] hover:border-[#C8A96B] hover:text-white">{c.secondaryCta}</button>}</div>
            <div className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#B79A62]/25 pt-4 text-[9px] uppercase tracking-[.13em] text-[#C8B98F]/60">{trustBadges.map((badge: string, i: number) => <span key={i} className="inline-flex items-center gap-2"><span className="noir-gold">✦</span>{badge}</span>)}</div>
          </div>
          <div className="relative order-1 mx-auto w-full max-w-[510px] lg:order-2"><div className="absolute -inset-3 border border-[#C8A96B]/50" aria-hidden /><div className="absolute -inset-6 border border-[#C8A96B]/15" aria-hidden /><button type="button" onClick={() => first && S.openProduct(first)} aria-label={first ? `View ${first.name}` : c.featuredLabel} className="group relative z-10 block w-full border border-[#C8A96B]/60 bg-[#19150F] p-2"><div className="relative overflow-hidden"><Img src={S.heroImg} alt={first?.name || c.featuredLabel} className="aspect-[4/5] w-full object-cover opacity-85 transition duration-700 group-hover:scale-[1.035]"/><div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent"/><div className="absolute bottom-5 left-5 right-5 text-left"><div className="text-[9px] uppercase tracking-[.23em] text-[#D8C59B]">{c.featuredLabel}</div><div className="noir-serif mt-2 text-2xl">{first?.name || c.headerLabel}</div>{first && <div className="mt-2 text-sm text-[#F4EBD6]">{S.m(first.price)}</div>}</div></div></button><div className="noir-gold-bg absolute -right-4 -top-4 z-20 grid h-[76px] w-[76px] place-items-center rounded-full text-black"><span className="noir-serif text-2xl italic">{c.monogram}</span></div></div>
        </section>
        <section id="noir-story" className="grid gap-8 border-y border-[#B79A62]/30 py-12 md:grid-cols-[.72fr_1.28fr] md:items-center md:gap-14 md:py-16"><div className="relative mx-auto w-full max-w-[380px] border border-[#B79A62]/50 p-2"><Img src={S.heroImg2} alt="" className="aspect-[4/3] w-full object-cover opacity-80"/><div className="absolute -bottom-4 -right-4 border border-[#C8A96B] bg-[#0C0A07] px-4 py-3 noir-serif text-xl italic text-[#D8C59B]">{c.monogram}</div></div><div className="max-w-2xl"><div className="text-[9px] uppercase tracking-[.23em] text-[#C8A96B]">{c.signatureLine}</div><h2 className="noir-serif mt-4 text-4xl leading-tight sm:text-5xl">{c.storyTitle}</h2><p className="mt-5 max-w-xl text-sm leading-7 text-[#C8B98F]/70">{c.storyText}</p><button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className="mt-7 inline-flex items-center gap-4 border-b border-[#C8A96B] pb-2 text-[10px] uppercase tracking-[.2em] text-[#D8C59B] hover:text-white">{c.ctaText}<Ic.right c="h-4 w-4" /></button></div></section>
        <NewThemeCatalog S={S} variant="noir" />
      </main>
      <footer className="border-t border-[#B79A62]/30 bg-[#090806] px-4 py-9"><div className="mx-auto flex max-w-[1320px] flex-col justify-between gap-5 sm:flex-row"><div><div className="noir-serif text-xl text-[#E5DAC2]">{c.headerLabel}</div><p className="mt-2 max-w-md text-xs leading-6 text-[#C8B98F]/55">{c.footerAbout}</p></div><div className="self-end text-right text-[10px] uppercase tracking-[.12em] text-[#C8B98F]/55">{c.address}{S.profile?.whatsapp_number && <div className="mt-1">WhatsApp {S.profile.whatsapp_number}</div>}</div></div><div className="mx-auto mt-7 max-w-[1320px] border-t border-[#B79A62]/20 pt-4 text-[9px] uppercase tracking-[.14em] text-[#C8B98F]/40">{c.footerNote || `© ${S.profile?.business_name || c.headerLabel}`}</div></footer>
      <Overlays S={S} skin={NOIR_SKIN} layout="sheet" />
    </div>
  )
}

/* ---------- Kicks3dTheme (3D Nike-style lift cards) ---------- */
const KICKS_SKIN: Skin = {
  root: 'bg-[#131313] text-white',
  panel: 'bg-[#232323] text-white rounded-[20px] border border-white/10',
  drawer: 'bg-[#1a1a1a] text-white border-l border-white/10',
  scrim: 'bg-black/70 backdrop-blur-sm',
  muted: 'text-white/55', line: 'border-white/10', soft: 'bg-white/5',
  chip: 'border-white/20 hover:border-[var(--pm-accent)]', chipOn: 'bg-[var(--pm-accent)] text-black border-[var(--pm-accent)]', chipR: 'rounded-full',
  btn: 'bg-[var(--pm-accent)] text-black rounded-full font-black', btnAlt: 'border border-white/30 text-white rounded-full hover:border-[var(--pm-accent)] hover:text-[var(--pm-accent)]',
  input: 'bg-[#232323] border border-white/15 text-white focus:border-[var(--pm-accent)] rounded-full',
  title: 'font-black italic tracking-tight', dock: 'bg-[#131313]/95 backdrop-blur border-white/10',
}

/* Four card variants: the original green/blue/red + one premium violet (the
   "one more premium" add-on the user asked for). Cards cycle variants by index. */
const KICKS_VARIANTS = [
  { color: '#9bdc28' }, /* Nike lime */
  { color: '#1da3c3' }, /* cyan */
  { color: '#eb0e2f' }, /* crimson */
  { color: '#b026ff' }, /* premium violet add-on */
] as const

function KickCard({ p, S, index }: any) {
  const pct = discountPct(p)
  const st = stockState(p)
  const variant = KICKS_VARIANTS[index % KICKS_VARIANTS.length]
  const col = variant.color
  const wmMain = (S.c.watermarkMain || (S.c.headerLabel || 'K').charAt(0) || 'K').toUpperCase()
  const wmSub  = (S.c.watermarkSub || 'DROP').toUpperCase()
  const radialBg = `radial-gradient(ellipse at right top, ${col}ed 0%, #232323 47%, #232323 100%)`
  const gradientBorder = `linear-gradient(45deg, #232323, #232323, #232323, #232323, ${col}) border-box`
  return (
    <article className="kicks-box group relative mx-auto" style={{ ['--kc' as any]: col, ['--kb' as any]: radialBg, ['--kborder' as any]: gradientBorder }}>
      <span className="kicks-circle" aria-hidden />
      <span className="kicks-wm kicks-wm--tl">{wmMain}</span>
      <span className="kicks-wm kicks-wm--br">{wmSub}</span>
      <button type="button" onClick={() => S.openProduct(p)} aria-label={`View ${p.name}`} className="kicks-product">
        <Img src={p.images[0]} alt={p.name} className={`max-w-full max-h-[260px] object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.55)] ${st === 'out' ? 'opacity-50 grayscale' : ''}`} />
      </button>
      <h3 className="kicks-name">{p.name}</h3>
      <div className="kicks-price"><PriceLine p={p} S={S} big="text-[15px] font-black" strike="text-[11px] opacity-50 line-through" /></div>
      <div className="absolute top-4 left-4 flex flex-col gap-1.5 pointer-events-none z-20">
        {S.isHot(p) && <span className="h-6 px-2.5 inline-flex items-center rounded-full bg-black/70 backdrop-blur text-[10px] font-black tracking-widest text-[var(--kc)]">HOT</span>}
        {pct > 0 && <span className="h-6 px-2.5 inline-flex items-center rounded-full bg-[var(--kc)] text-black text-[10px] font-black tracking-widest">−{pct}%</span>}
        {st === 'low' && <span className="h-6 px-2.5 inline-flex items-center rounded-full bg-black/70 text-red-400 text-[10px] font-black tracking-widest">ONLY {p.stock} LEFT</span>}
      </div>
      <button type="button" onClick={() => S.toggleWish(p.id)} aria-label="Save" aria-pressed={S.isWished(p.id)} className={`absolute top-4 right-4 w-9 h-9 grid place-items-center rounded-full z-20 backdrop-blur-md transition ${S.isWished(p.id) ? 'bg-[var(--kc)] text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}><Ic.heart c="w-4 h-4" fill={S.isWished(p.id)} /></button>
      {st === 'out'
        ? <span className="kicks-buy kicks-buy--disabled">Sold out</span>
        : <button type="button" onClick={() => S.quickAdd(p)} className="kicks-buy">Add to bag</button>}
    </article>
  )
}

function Kicks3dTheme({ S }: { S: any }) {
  const { c, filtered } = S
  const brands = S.chips
  const first = S.products[0]
  const lines = splitLines(c.heroTitle)
  const features = Array.isArray(c.features) ? c.features.slice(0, 4) : []
  const initial = (c.headerLabel || 'K').charAt(0).toUpperCase()
  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className={`kicks-root relative min-h-screen antialiased overflow-x-clip ${KICKS_SKIN.root}`}>
      <style>{PM_BASE_CSS + `
@import url('https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,600;0,800;0,900;1,900&display=swap');
.kicks-root{font-family:'Poppins',system-ui,sans-serif;background:#131313}

/* ------- 3D product card (adapted from the Nike-style snippet the user provided) ------- */
.kicks-box{
  position:relative; transform-style:preserve-3d;
  width:300px; height:400px; margin:10px;
  border-radius:20px;
  background:var(--kb);
  transition:transform .55s cubic-bezier(.4,0,.2,1);
  overflow:visible;
}
/* Gradient-accented border ring via masked ::before (matches the
   -webkit-mask-composite technique from the original snippet) */
.kicks-box::before{
  position:absolute; content:"";
  top:0; left:0;
  width:100%; height:100%;
  border-radius:2.25rem;
  z-index:1; pointer-events:none;
  border:0.155rem solid transparent;
  background:var(--kborder);
  -webkit-mask:linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite:destination-out;
  mask-composite:exclude;
}
/* Italic watermarks that fade in on hover */
.kicks-wm{
  position:absolute; font-weight:900; font-style:italic;
  color:#fff; opacity:0; pointer-events:none;
  transition:opacity .5s ease;
  line-height:1; white-space:nowrap;
  z-index:2;
}
.kicks-wm--tl{ top:20px;  left:20px;  font-size:6em;   transform:translateZ(20px); }
.kicks-wm--br{ bottom:20px; right:20px; font-size:4.5em; transform:translateZ(20px); }
.kicks-box:hover .kicks-wm{ opacity:.04; }
/* White disc that slides forward in 3D */
.kicks-circle{
  position:absolute; top:50%; left:50%;
  width:200px; height:200px; border-radius:50%;
  background:#fff;
  transform:translate3d(-50%,-50%,0);
  transition:transform .55s cubic-bezier(.4,0,.2,1);
  z-index:3;
}
.kicks-box:hover .kicks-circle{ transform:translate3d(-50%,-50%,35px); }
/* Product image — floats out of the card on hover */
.kicks-product{
  position:absolute; top:50%; left:50%;
  max-width:300px;
  z-index:4;
  transform:translate3d(-50%,-50%,0) rotate(-15deg);
  transition:transform .55s cubic-bezier(.4,0,.2,1);
  padding:0; margin:0; background:transparent; border:0;
  display:block;
}
.kicks-box:hover .kicks-product{
  transform:translate3d(-50%,-50%,100px) rotate(-15deg);
}
/* Name slides down from the top */
.kicks-name{
  position:absolute; top:0; left:0; right:0;
  text-align:center; font-weight:900;
  color:#fff;
  transform:translate3d(0,0,75px);
  width:100%;
  opacity:0; z-index:10;
  transition:all .55s cubic-bezier(.4,0,.2,1);
  margin:0;
}
.kicks-box:hover .kicks-name{ top:40px; opacity:1; }
/* Price fades in just above the buy button */
.kicks-price{
  position:absolute; bottom:0; left:50%;
  transform:translate3d(-50%,0,70px);
  color:#fff;
  opacity:0; z-index:10;
  transition:all .55s cubic-bezier(.4,0,.2,1);
  display:flex; justify-content:center; gap:8px; align-items:baseline;
  white-space:nowrap;
}
.kicks-box:hover .kicks-price{ opacity:1; bottom:76px; }
/* Add-to-bag CTA slides up from the bottom */
.kicks-buy{
  position:absolute; bottom:0; left:50%;
  transform:translate3d(-50%,0,75px);
  color:#fff; background:#333;
  padding:10px 25px; border-radius:30px; border:0; cursor:pointer;
  text-decoration:none; font-weight:900;
  opacity:0; z-index:10; white-space:nowrap;
  transition:all .55s cubic-bezier(.4,0,.2,1);
}
.kicks-buy:hover{ filter:brightness(1.1) }
.kicks-box:hover .kicks-buy{ bottom:30px; opacity:1; background:var(--kc); color:#000; box-shadow:0 14px 30px -12px var(--kc); }
.kicks-buy--disabled{
  background:#555 !important; color:#fff !important; pointer-events:none;
  box-shadow:none !important;
}
.kicks-box:hover{ transform:translateY(-6px) }
@media (prefers-reduced-motion:reduce){
  .kicks-box,.kicks-circle,.kicks-product,.kicks-name,.kicks-price,.kicks-buy,.kicks-wm{transition-duration:.001ms!important}
}
/* page chrome */
.kicks-marquee{display:flex;animation:kicksMarq 28s linear infinite}
@keyframes kicksMarq{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.kicks-cta{background:var(--pm-accent);color:#000;font-weight:900;border-radius:999px;padding:14px 28px;letter-spacing:.04em;transition:transform .25s ease,box-shadow .25s ease;border:0;cursor:pointer}
.kicks-cta:hover{transform:translateY(-2px);box-shadow:0 18px 30px -14px var(--pm-accent)}
`}</style>

      {c.showAnnouncement && c.announcement && (
        <div className="bg-[var(--pm-accent)] text-black h-9 flex items-center overflow-hidden text-[11px] font-black tracking-[0.18em]">
          <div className="kicks-marquee flex whitespace-nowrap gap-10 pr-10">
            {Array.from({ length: 8 }).map((_, k) => <span key={k} className="flex items-center gap-10">{c.announcement}<span>✦</span></span>)}
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-[#131313]/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 h-[72px] flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-3 min-w-0">
            {c.logoImage
              ? <img src={c.logoImage} alt="" className="h-10 w-10 rounded-xl object-cover" />
              : <span className="w-11 h-11 shrink-0 grid place-items-center rounded-xl bg-[var(--pm-accent)] text-black font-black italic text-[20px]">{initial}</span>}
            <span className="hidden sm:block font-black italic text-[18px] tracking-tight">{c.headerLabel}</span>
          </a>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-label="Saved" aria-pressed={S.savedOnly} className={`relative w-10 h-10 grid place-items-center rounded-full transition ${S.savedOnly ? 'bg-[var(--pm-accent)] text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}><Ic.heart c="w-[18px] h-[18px]" fill={S.savedOnly} />{S.wish.length > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-red-500 text-white text-[10px] font-black">{S.wish.length}</span>}</button>
            <button type="button" onClick={S.openCart} aria-label="Open bag" title="Open your bag" className="relative w-10 h-10 grid place-items-center rounded-full bg-white text-black transition hover:bg-[var(--pm-accent)]"><Ic.bag c="w-[18px] h-[18px]" />{S.cartCount > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-[var(--pm-accent)] text-black text-[10px] font-black ring-2 ring-[#131313]">{S.cartCount}</span>}</button>
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-10 md:pt-16 pb-24">
        <section className="relative grid lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-6 items-center min-h-[560px]">
          <div>
            {c.editionLabel && <div className="inline-flex items-center gap-3 text-[10.5px] font-black tracking-[0.28em] text-[var(--pm-accent)]"><span className="w-10 h-px bg-[var(--pm-accent)]" />{c.editionLabel}</div>}
            <h1 className="mt-5 font-black italic text-[clamp(44px,8vw,104px)] leading-[0.9] tracking-tight">
              {lines.map((l: string, i: number) => <span key={i} className="block">{l}</span>)}
            </h1>
            <p className="mt-5 max-w-[460px] text-[14px] leading-[1.7] text-white/65">{c.heroSubtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className="kicks-cta inline-flex items-center gap-2">{c.ctaText}<Ic.right c="w-4 h-4" /></button>
              {c.secondaryCta && <button type="button" onClick={S.openCart} className="h-[50px] px-6 rounded-full border border-white/25 text-white text-[13px] font-bold hover:border-[var(--pm-accent)] hover:text-[var(--pm-accent)] transition">{c.secondaryCta}</button>}
            </div>
            {features.length > 0 && (
              <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-[640px]">
                {features.map((f: any, i: number) => (
                  <div key={i} className="border-l-2 border-[var(--pm-accent)] pl-3">
                    <div className="text-[13px] font-black">{f.title}</div>
                    <div className="text-[11px] text-white/50 mt-0.5 leading-snug">{f.desc}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          {first && (
            <div className="relative flex justify-center lg:justify-end py-10 lg:py-0">
              <div className="absolute -inset-10 rounded-full bg-[radial-gradient(circle,rgba(155,220,40,0.2),transparent_60%)] blur-2xl" aria-hidden />
              <div className="relative scale-[0.78] md:scale-95 pointer-events-none my-[-20px]"><KickCard p={first} S={S} index={0} /></div>
              {c.featuredLabel && <span className="absolute top-2 left-1/2 -translate-x-1/2 lg:left-auto lg:right-0 h-7 px-3 inline-flex items-center rounded-full bg-black text-[var(--pm-accent)] text-[10px] font-black tracking-widest">{c.featuredLabel}</span>}
            </div>
          )}
        </section>

        {brands.length > 0 && (
          <section className="mt-14">
            <div className="flex gap-3 overflow-x-auto pm-sb pb-1">
              {brands.map((b: string) => {
                const on = S.active === b
                return (
                  <button type="button" key={b} onClick={() => S.setActive(b)} aria-pressed={on} className={`shrink-0 h-11 px-5 rounded-full font-black italic text-[13px] tracking-wide transition-all ${on ? 'bg-[var(--pm-accent)] text-black scale-105' : 'bg-white/5 text-white/70 hover:bg-white/10'}`}>{b}</button>
                )
              })}
            </div>
          </section>
        )}

        {c.showSearch && <div className="mt-7 max-w-md">
          <SearchBox S={S} id="kicks-search" inputClass={`h-12 px-5 ${KICKS_SKIN.input}`} icon="w-[18px] h-[18px]" />
        </div>}

        <section id="pm-collection" className="mt-14">
          <div className="flex items-end justify-between flex-wrap gap-3">
            <div>
              <div className="text-[11px] font-black tracking-[0.28em] text-[var(--pm-accent)] italic">{c.collectionSubtitle}</div>
              <h2 className="mt-1 font-black italic text-[clamp(36px,5vw,64px)] leading-none">{c.collectionTitle}</h2>
            </div>
            <div className="flex items-center gap-4 text-[12px] text-white/50 font-bold">
              <span>{filtered.length} items</span>
              {c.showSort && <SortSelect S={S} className="h-10 px-4 rounded-full bg-[#232323] border border-white/10 text-white text-[12px] font-bold" />}
            </div>
          </div>

          <div className="mt-12 flex flex-wrap justify-center gap-x-10 gap-y-16 md:gap-x-14 md:gap-y-20 [perspective:1200px]">
            {filtered.map((p: any, i: number) => <KickCard key={p.id} p={p} S={S} index={i} />)}
          </div>

          {filtered.length === 0 && (
            <div className="mt-12 rounded-[20px] bg-[#232323] py-14 text-center">
              <div className="text-[22px] font-black italic">Nothing in this drop</div>
              <button type="button" onClick={() => { S.setQuery(''); S.setActive('All'); S.setSavedOnly(false) }} className="mt-5 kicks-cta">Reset filters</button>
            </div>
          )}
        </section>

        <footer className="mt-20 pt-10 border-t border-white/10">
          <div className="grid md:grid-cols-[1.4fr_1fr] gap-8 items-end">
            <div>
              <div className="font-black italic text-[22px]">{c.headerLabel}</div>
              <p className="mt-3 max-w-[480px] text-[13px] text-white/55 leading-[1.7]">{c.footerAbout}</p>
            </div>
            <div className="text-[12px] text-white/50 space-y-1 md:text-right">
              {c.instagram && <div>IG <span className="text-[var(--pm-accent)] font-bold">{c.instagram}</span></div>}
              {c.address && <div>{c.address}</div>}
              <div>© {S.profile?.business_name || c.headerLabel}</div>
            </div>
          </div>
        </footer>
      </main>

      <Overlays S={S} skin={KICKS_SKIN} layout="sheet" />
    </div>
  )
}

/* ---------- VertSlideTheme (vertical-tab sliding card — adapted from
   the Open Sans / #FF5151 card snippet the user provided, elevated to a
   full premium fashion storefront) ---------- */
const VERT_SKIN: Skin = {
  root: 'bg-[#FAF8F4] text-[#161616]',
  panel: 'bg-white text-[#161616] rounded-[20px] border border-[#E8E4DC] shadow-[0_20px_50px_-30px_rgba(22,22,22,0.25)]',
  drawer: 'bg-white text-[#161616] border-l border-[#E8E4DC]',
  scrim: 'bg-[#161616]/40 backdrop-blur-sm',
  muted: 'text-[#161616]/55', line: 'border-[#E8E4DC]', soft: 'bg-[#F4EFE6]',
  chip: 'border border-[#D9D2C4] bg-white hover:border-[var(--pm-accent)]', chipOn: 'bg-[var(--pm-accent)] text-white border-[var(--pm-accent)]', chipR: 'rounded-full',
  btn: 'bg-[#161616] text-white rounded-full font-bold hover:bg-[var(--pm-accent)]', btnAlt: 'border border-[#161616] text-[#161616] rounded-full hover:bg-[#161616] hover:text-white',
  input: 'bg-white border border-[#D9D2C4] text-[#161616] focus:border-[var(--pm-accent)] rounded-full',
  title: 'font-bold tracking-[-0.03em]', dock: 'bg-[#FAF8F4]/95 backdrop-blur border-[#E8E4DC]',
}

/* Four soft pastel card palettes cycled per product — the original
   snippet used light blue, light cyan and peach; we add sage and a
   warmer butter to round out the rotation while preserving the
   pastel DNA. */
const VERT_PALETTES = [
  { bg: '#E3F8FF', bg2: '#c7ecf7', dark: '#0b3a4a' },   /* ice blue */
  { bg: '#DCFAFB', bg2: '#b9f0f2', dark: '#0a4b4d' },   /* pale cyan */
  { bg: '#FFE8DF', bg2: '#ffcdb9', dark: '#7a2c18' },   /* warm peach */
  { bg: '#E7F0DE', bg2: '#c9dbb3', dark: '#334d1f' },   /* sage */
  { bg: '#FFF1CF', bg2: '#ffe09c', dark: '#6a4a0d' },   /* butter */
  { bg: '#F0E3F7', bg2: '#ddc3ed', dark: '#4a2569' },   /* lilac */
] as const

function VertCard({ p, S, index }: any) {
  const pct = discountPct(p)
  const st = stockState(p)
  const v = VERT_PALETTES[index % VERT_PALETTES.length]
  const accent = S.c.accent || '#FF5151'
  const tabLabel = (S.c.verticalLabel || 'SHOP').toUpperCase()
  return (
    <article className="vs-card group relative flex flex-col items-center" style={{ ['--vc-bg' as any]: v.bg, ['--vc-bg2' as any]: v.bg2, ['--vc-dark' as any]: v.dark, ['--vc-accent' as any]: accent }}>
      {/* badges top-right */}
      <div className="absolute top-5 right-5 z-20 flex flex-col items-end gap-1.5">
        <button type="button" onClick={() => S.toggleWish(p.id)} aria-label="Save" aria-pressed={S.isWished(p.id)} className={`vs-icon grid h-10 w-10 place-items-center rounded-full transition ${S.isWished(p.id) ? 'text-[var(--vc-accent)]' : 'text-[var(--vc-dark)]'}`}><Ic.heart c="w-[18px] h-[18px]" fill={S.isWished(p.id)} /></button>
        {pct > 0 && <span className="h-6 px-2 inline-flex items-center rounded-full text-[10px] font-bold" style={{ background: accent, color: '#fff' }}>−{pct}%</span>}
        {S.isHot(p) && <span className="h-6 px-2 inline-flex items-center rounded-full bg-[var(--vc-dark)] text-[var(--vc-bg)] text-[10px] font-bold tracking-wider">HOT</span>}
        {st === 'low' && <span className="h-6 px-2 inline-flex items-center rounded-full text-[10px] font-bold" style={{ background: accent, color: '#fff' }}>ONLY {p.stock} LEFT</span>}
      </div>

      {/* vertical dark tab that slides in from the left on hover */}
      <h3 className="vs-name" aria-hidden="false"><span>{p.name}</span><span className="vs-name-kicker">{tabLabel}</span></h3>

      {/* product image — rotates 30deg and shifts right on hover */}
      <button type="button" onClick={() => S.openProduct(p)} aria-label={`View ${p.name}`} className="vs-img-wrap">
        <Img src={p.images[0]} alt={p.name} className={`vs-img ${st === 'out' ? 'opacity-50 grayscale' : ''}`} />
      </button>

      {/* price + add button — shifts right with the image */}
      <div className="vs-precis">
        <div>
          <PriceLine p={p} S={S} big="text-[1.05rem] font-bold text-[var(--vc-dark)]" strike="text-xs text-[var(--vc-accent)] line-through" />
          {p.category && <div className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-[var(--vc-dark)]/60">{p.category}</div>}
        </div>
        {st === 'out'
          ? <span className="vs-add vs-add--disabled">Sold out</span>
          : <button type="button" onClick={() => S.quickAdd(p)} className="vs-add">Add +</button>}
      </div>
    </article>
  )
}

function VertSlideTheme({ S }: { S: any }) {
  const { c, filtered } = S
  const brands = S.chips
  const first = S.products[0]
  const lines = splitLines(c.heroTitle)
  const features = Array.isArray(c.features) ? c.features.slice(0, 4) : []
  const initial = (c.headerLabel || 'V').charAt(0).toUpperCase()
  return (
    <div id="top" ref={S.rootRef} style={S.cssVars} className={`vs-root relative min-h-screen antialiased overflow-x-clip ${VERT_SKIN.root}`}>
      <style>{PM_BASE_CSS + `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,500;0,600;1,500&display=swap');
.vs-root{font-family:'DM Sans',system-ui,-apple-system,sans-serif;background-color:#FAF8F4;background-image:radial-gradient(circle at 1px 1px,rgba(22,22,22,.045) 1px,transparent 0);background-size:26px 26px;color:#161616}

/* ------- Vertical-slide product card (adapted from the snippet) ------- */
.vs-card{
  position:relative;
  width:240px;
  min-height:340px;
  padding:2rem 1.5rem 1.5rem;
  border-radius:1.25rem;
  background:linear-gradient(160deg,var(--vc-bg2) 0%,var(--vc-bg) 45%,var(--vc-bg) 100%);
  overflow:hidden;
  transition:transform .5s cubic-bezier(.25,.8,.3,1), box-shadow .5s ease;
  box-shadow:0 2px 6px rgba(22,22,22,.04), 0 22px 38px -28px rgba(22,22,22,.25);
}
.vs-card::before{
  /* subtle top highlight for premium depth */
  content:'';position:absolute;top:0;left:0;right:0;height:1px;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.6),transparent);
  pointer-events:none;
}
.vs-card:hover{
  transform:translateY(-6px);
  box-shadow:0 4px 10px rgba(22,22,22,.05), 0 38px 60px -28px rgba(22,22,22,.35);
}

/* vertical dark tab with product name — slides in from -30% on hover */
.vs-name{
  position:absolute;top:0;left:-30%;
  width:3.5rem;height:100%;
  margin:0;
  writing-mode:vertical-rl;
  transform:rotate(180deg);
  text-align:center;
  background:#161616;
  color:#fff;
  font-weight:800;font-size:.78rem;letter-spacing:.12em;
  display:flex;align-items:center;justify-content:center;gap:.5rem;
  padding:1rem 0;
  transition:left .5s cubic-bezier(.25,.8,.3,1);
  z-index:12;
  border-radius:1.25rem 0 0 1.25rem;
}
.vs-name-kicker{display:block;font-size:.58rem;font-weight:700;letter-spacing:.25em;color:var(--vc-accent);margin-top:.4rem}
.vs-card:hover .vs-name{left:0}

/* heart icon inherits card dark accent, recolors on hover */
.vs-icon{background:rgba(255,255,255,.55);color:var(--vc-dark);transition:background .25s ease,color .25s ease,transform .25s ease}
.vs-icon:hover{background:#fff;color:var(--vc-accent);transform:scale(1.08)}
.vs-card:hover .vs-icon{box-shadow:0 6px 16px -8px rgba(22,22,22,.35)}

/* product image — rotates 30deg and shifts right on hover */
.vs-img-wrap{
  position:relative;display:block;width:100%;
  padding:3.5rem 0 2.5rem;
  transition:margin .5s cubic-bezier(.25,.8,.3,1), transform .5s cubic-bezier(.25,.8,.3,1);
  cursor:pointer;background:transparent;border:0;
}
.vs-img{
  width:180px;max-width:100%;height:auto;margin:0 auto;display:block;
  filter:drop-shadow(0 22px 28px rgba(22,22,22,.18));
  transition:transform .55s cubic-bezier(.25,.8,.3,1);
}
.vs-card:hover .vs-img-wrap{margin-left:3.5rem;transform:translateY(-2px)}
.vs-card:hover .vs-img{transform:rotate(30deg)}

/* price + add — shift right on hover */
.vs-precis{
  width:100%;
  display:flex;justify-content:space-between;align-items:flex-end;
  margin-top:auto;
  transition:margin .5s cubic-bezier(.25,.8,.3,1), padding .5s ease;
}
.vs-card:hover .vs-precis{margin-left:3.5rem;padding:0 1rem}
.vs-add{
  display:inline-flex;align-items:center;gap:.2rem;
  background:#161616;color:#fff;border:0;
  border-radius:999px;padding:.65rem 1.1rem;
  font-size:.78rem;font-weight:700;letter-spacing:.04em;
  cursor:pointer;
  transition:background .3s ease, color .3s ease, box-shadow .3s ease, transform .25s ease;
}
.vs-add:hover{background:var(--vc-accent);color:#fff;box-shadow:0 10px 22px -10px var(--vc-accent);transform:translateY(-1px)}
.vs-add--disabled{background:#aaa !important;color:#fff !important;cursor:not-allowed;box-shadow:none !important;transform:none !important}

@media (prefers-reduced-motion:reduce){
  .vs-card,.vs-name,.vs-img-wrap,.vs-img,.vs-precis,.vs-add{transition-duration:.001ms !important}
}
/* page chrome */
.vs-marquee{display:flex;animation:vsMarq 30s linear infinite}
@keyframes vsMarq{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.vs-cta{display:inline-flex;align-items:center;gap:.5rem;background:#161616;color:#fff;font-weight:700;border-radius:999px;padding:14px 26px;letter-spacing:.02em;transition:background .25s ease,transform .25s ease,box-shadow .25s ease;border:0;cursor:pointer}
.vs-cta:hover{background:var(--pm-accent);transform:translateY(-2px);box-shadow:0 18px 30px -14px var(--pm-accent)}
.vs-filter{padding:.65rem 1.2rem;border-radius:999px;font-size:.82rem;font-weight:700;background:transparent;border:1px solid #D9D2C4;color:#161616;cursor:pointer;transition:all .25s ease}
.vs-filter[data-active="true"]{background:#161616;color:#fff;border-color:#161616}
.vs-filter:hover{border-color:#161616}
`}</style>

      {c.showAnnouncement && c.announcement && (
        <div className="bg-[#161616] text-white h-9 flex items-center overflow-hidden text-[10.5px] font-bold tracking-[0.2em]">
          <div className="vs-marquee whitespace-nowrap flex gap-10 pr-10">
            {Array.from({ length: 8 }).map((_, k) => <span key={k} className="flex items-center gap-10">{c.announcement}<span style={{ color: c.accent || '#FF5151' }}>●</span></span>)}
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-[#FAF8F4]/85 backdrop-blur-xl border-b border-[#E8E4DC]">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 h-[72px] flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-3 min-w-0">
            {c.logoImage
              ? <img src={c.logoImage} alt="" className="h-10 w-10 rounded-xl object-cover" />
              : <span className="w-11 h-11 shrink-0 grid place-items-center rounded-xl bg-[#161616] text-white font-bold text-[18px] tracking-tight">{initial}</span>}
            <span className="hidden sm:block font-bold text-[18px] tracking-tight">{c.headerLabel}</span>
          </a>
          <nav className="hidden md:flex items-center gap-7 text-[11px] font-bold uppercase tracking-[0.18em] text-[#161616]/70">
            <a href="#pm-collection" className="hover:text-[var(--pm-accent)]">{c.collectionTitle}</a>
            {features.length > 0 && <a href="#vs-features" className="hover:text-[var(--pm-accent)]">Why us</a>}
          </nav>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-label="Saved" aria-pressed={S.savedOnly} className={`relative w-10 h-10 grid place-items-center rounded-full border transition ${S.savedOnly ? 'border-[var(--pm-accent)] text-[var(--pm-accent)] bg-[var(--pm-accent)]/5' : 'border-[#D9D2C4] text-[#161616] hover:border-[var(--pm-accent)]'}`}><Ic.heart c="w-[18px] h-[18px]" fill={S.savedOnly} />{S.wish.length > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-[var(--pm-accent)] text-white text-[10px] font-bold">{S.wish.length}</span>}</button>
            <button type="button" onClick={S.openCart} aria-label="Open bag" title="Open your bag" className="relative w-10 h-10 grid place-items-center rounded-full bg-[#161616] text-white transition hover:bg-[var(--pm-accent)]"><Ic.bag c="w-[18px] h-[18px]" />{S.cartCount > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-white text-[#161616] text-[10px] font-bold ring-2 ring-[#FAF8F4]">{S.cartCount}</span>}</button>
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-4 md:px-6 pt-12 md:pt-20 pb-24">
        <section className="relative grid lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:gap-6 items-center min-h-[560px]">
          <div>
            {c.editionLabel && <div className="inline-flex items-center gap-3 text-[10.5px] font-bold tracking-[0.28em] text-[var(--pm-accent)]"><span className="w-10 h-px bg-[var(--pm-accent)]" />{c.editionLabel}</div>}
            <h1 className="mt-5 font-bold text-[clamp(44px,8vw,96px)] leading-[0.94] tracking-[-0.035em]" style={{ fontFamily: "'Playfair Display', Georgia, serif", fontStyle: 'italic', fontWeight: 500 }}>
              {lines.map((l: string, i: number) => <span key={i} className={`block ${i === 1 ? 'not-italic font-bold text-[var(--pm-accent)]' : ''}`}>{l}</span>)}
            </h1>
            <p className="mt-5 max-w-[460px] text-[14px] leading-[1.7] text-[#161616]/65">{c.heroSubtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" onClick={e => S.scrollTo(e, 'pm-collection')} className="vs-cta">{c.ctaText}<Ic.right c="w-4 h-4" /></button>
              {c.secondaryCta && <button type="button" onClick={S.openCart} className="h-[50px] px-6 rounded-full border border-[#161616] text-[#161616] text-[13px] font-bold hover:bg-[#161616] hover:text-white transition">{c.secondaryCta}</button>}
            </div>
            {features.length > 0 && (
              <div id="vs-features" className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-[680px]">
                {features.map((f: any, i: number) => (
                  <div key={i} className="border-l-2 border-[var(--pm-accent)] pl-3">
                    <div className="text-[13px] font-bold">{f.title}</div>
                    <div className="text-[11px] text-[#161616]/55 mt-0.5 leading-snug">{f.desc}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          {first && (
            <div className="relative flex justify-center lg:justify-end py-10 lg:py-0">
              <div className="absolute -inset-12 rounded-full bg-[radial-gradient(circle,rgba(255,81,81,0.12),transparent_60%)] blur-2xl" aria-hidden />
              <div className="relative scale-[0.75] md:scale-[0.92] pointer-events-none my-[-30px]"><VertCard p={first} S={S} index={0} /></div>
              {c.featuredLabel && <span className="absolute top-3 left-1/2 -translate-x-1/2 lg:left-auto lg:right-0 h-7 px-3 inline-flex items-center rounded-full bg-[#161616] text-white text-[10px] font-bold tracking-widest">{c.featuredLabel}</span>}
            </div>
          )}
        </section>

        {brands.length > 0 && (
          <section className="mt-14">
            <div className="flex gap-2 overflow-x-auto pm-sb pb-1" role="group" aria-label="Filter products">
              {brands.map((b: string) => {
                const on = S.active === b
                return (<button type="button" key={b} onClick={() => S.setActive(b)} aria-pressed={on} data-active={on} className="vs-filter shrink-0">{b}</button>)
              })}
              <button type="button" onClick={() => S.setSavedOnly(!S.savedOnly)} aria-pressed={S.savedOnly} className="ml-auto shrink-0 px-3 py-2 text-[11px] font-bold text-[#161616]/60 hover:text-[var(--pm-accent)]">{S.savedOnly ? 'Saved only ×' : '♡ Saved'}</button>
            </div>
          </section>
        )}

        {c.showSearch && <div className="mt-7 max-w-md">
          <SearchBox S={S} id="vert-search" inputClass={`h-12 px-5 ${VERT_SKIN.input}`} icon="w-[18px] h-[18px]" />
        </div>}

        <section id="pm-collection" className="mt-14">
          <div className="flex items-end justify-between flex-wrap gap-3">
            <div>
              <div className="text-[11px] font-bold tracking-[0.24em] text-[var(--pm-accent)]">{c.collectionSubtitle}</div>
              <h2 className="mt-1 font-bold text-[clamp(36px,5vw,60px)] leading-none tracking-[-0.035em]" style={{ fontFamily: "'Playfair Display', Georgia, serif", fontStyle: 'italic', fontWeight: 500 }}>{c.collectionTitle}</h2>
            </div>
            <div className="flex items-center gap-4 text-[12px] text-[#161616]/55 font-bold">
              <span>{filtered.length} pieces</span>
              {c.showSort && <SortSelect S={S} className="h-10 px-4 rounded-full bg-white border border-[#D9D2C4] text-[#161616] text-[12px] font-bold" />}
            </div>
          </div>

          <div className="mt-12 grid gap-x-8 gap-y-12 sm:gap-x-10 sm:gap-y-16 grid-cols-[repeat(auto-fit,minmax(240px,260px))] justify-center">
            {filtered.map((p: any, i: number) => <VertCard key={p.id} p={p} S={S} index={i} />)}
          </div>

          {filtered.length === 0 && (
            <div className="mt-12 rounded-[20px] border border-[#E8E4DC] bg-white py-14 text-center">
              <div className="text-[22px] font-bold">Nothing matches these filters yet</div>
              <button type="button" onClick={() => { S.setQuery(''); S.setActive('All'); S.setSavedOnly(false) }} className="mt-5 vs-cta">Reset filters</button>
            </div>
          )}
        </section>

        <footer className="mt-20 pt-10 border-t border-[#E8E4DC]">
          <div className="grid md:grid-cols-[1.4fr_1fr] gap-8 items-end">
            <div>
              <div className="font-bold text-[22px] tracking-tight">{c.headerLabel}</div>
              <p className="mt-3 max-w-[480px] text-[13px] text-[#161616]/55 leading-[1.7]">{c.footerAbout}</p>
            </div>
            <div className="text-[12px] text-[#161616]/55 space-y-1 md:text-right">
              {c.instagram && <div>IG <span className="text-[var(--pm-accent)] font-bold">{c.instagram}</span></div>}
              {c.address && <div>{c.address}</div>}
              <div>© {S.profile?.business_name || c.headerLabel}</div>
            </div>
          </div>
        </footer>
      </main>

      <Overlays S={S} skin={VERT_SKIN} layout="sheet" />
    </div>
  )
}

/* ---------- AeroDriftTheme (full 12-colourway sneaker picker per spec) ---------- */
const AERO_SKIN: Skin = {
  root: 'bg-[#EC8961] text-[#2A1A14]',
  panel: 'bg-[#FFFDF8] text-[#2A1A14] rounded-[28px] shadow-[0_40px_80px_-30px_rgba(120,40,14,0.45)]',
  drawer: 'bg-[#FFFDF8] text-[#2A1A14] border-l border-[#78280E]/15',
  scrim: 'bg-[#2A1A14]/55 backdrop-blur-sm',
  muted: 'text-[#5A3426]/85', line: 'border-[#78280E]/15', soft: 'bg-[#FBCDAA]/35',
  chip: 'border border-white/50 bg-white/40 text-[#2A1A14] hover:bg-white', chipOn: 'bg-[#3A1D0E] text-[#FCE4D4] border-[#3A1D0E]', chipR: 'rounded-full',
  btn: 'bg-[#3A1D0E] text-[#F6A35C] rounded-full font-extrabold hover:bg-[#2A1A14]', btnAlt: 'bg-white/85 text-[#3A1D0E] rounded-full font-bold hover:bg-white',
  input: 'bg-white/80 border border-white/50 rounded-full text-[#2A1A14] focus:border-[#3A1D0E]',
  title: 'font-black tracking-[-0.05em]', dock: 'bg-[#FFFDF8]/95 backdrop-blur border-[#78280E]/15',
}

/* Higgsfield image proxy helper */
const hf = (url: string, w: number) => `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(url)}&w=${w}&q=85`

type BBox = [number, number, number, number]
interface ShoeDef { id: number; colourway: string; model: string; isNew: boolean; src: string; w: number; h: number; sheet?: boolean; bbox: BBox; price?: any; images?: string[]; image_url?: string; category?: string; stock?: number; sizes?: string[]; colors?: string[]; name?: string; [k:string]: any }
interface ThemeDef { bgA:string;bgB:string;bgDeep:string;glow:string;ink:string;sub:string;esp:string;gold:string;burnt:string;tip:string;pale:string;sh:string;disc:string;keyInk:string;hexS:string }

const EMBER_THEME: ThemeDef = { bgA:'#EC8961',bgB:'#FBCDAA',bgDeep:'#CD5C34',glow:'#FFE2C8',ink:'#2A1A14',sub:'#5A3426',esp:'#3A1D0E',gold:'#F6A35C',burnt:'#C2461A',tip:'#FF8A3C',pale:'#FCE4D4',sh:'#78280E',disc:'#F4E9E2',keyInk:'#2A1A14',hexS:'#3A1D0E' }

const THEMES: ThemeDef[] = [
  { bgA:'#9AA8BD',bgB:'#E2E8F1',bgDeep:'#6F7F99',glow:'#F2F6FB',ink:'#1E2A44',sub:'#3E4E6A',esp:'#1E2A44',gold:'#A9C3E6',burnt:'#5E7690',tip:'#7FA6D6',pale:'#EEF2F8',sh:'#1E2A44',disc:'#EAF0F7',keyInk:'#1E2A44',hexS:'#1E2A44' }, // 01 Glacier
  { bgA:'#7DB4D6',bgB:'#DDEFF8',bgDeep:'#4C8DB8',glow:'#F0FAFF',ink:'#12304A',sub:'#2D5470',esp:'#12304A',gold:'#6FE0DE',burnt:'#1E6E74',tip:'#3CC1C0',pale:'#EAF6FC',sh:'#12304A',disc:'#E6F4FA',keyInk:'#12304A',hexS:'#12304A' }, // 02 Aqua
  { bgA:'#BFAF78',bgB:'#EFE6C6',bgDeep:'#9A8A50',glow:'#FBF6E2',ink:'#33300F',sub:'#57532A',esp:'#33300F',gold:'#D9D08A',burnt:'#5F6A2E',tip:'#A3B04E',pale:'#F8F3DE',sh:'#3D3510',disc:'#F3EEDB',keyInk:'#33300F',hexS:'#33300F' }, // 03 Olive
  { bgA:'#2B2D2A',bgB:'#4A4D47',bgDeep:'#1A1B19',glow:'#5E625A',ink:'#F1F0E6',sub:'#B9BBAE',esp:'#1E1E1E',gold:'#C8F04A',burnt:'#C8F04A',tip:'#C8F04A',pale:'#E4F5A8',sh:'#000000',disc:'#ECEDE6',keyInk:'#1E1E1E',hexS:'#C8F04A' }, // 04 Volt
  { bgA:'#D2A47A',bgB:'#F4DEC4',bgDeep:'#B07E52',glow:'#FFF0DE',ink:'#3B2416',sub:'#6A4630',esp:'#3B2416',gold:'#E8BE8C',burnt:'#7A4A2A',tip:'#C98A55',pale:'#FBEBDA',sh:'#5A3418',disc:'#F6ECE2',keyInk:'#3B2416',hexS:'#3B2416' }, // 05 Sandstone
  EMBER_THEME, // 06 Ember
  { bgA:'#E9705F',bgB:'#FCCBC0',bgDeep:'#C94A3C',glow:'#FFE4DC',ink:'#4A1410',sub:'#7A2C24',esp:'#4A1410',gold:'#FF9C88',burnt:'#B8322A',tip:'#FF6F5B',pale:'#FDE3DC',sh:'#7A1E14',disc:'#FAEAE6',keyInk:'#4A1410',hexS:'#4A1410' }, // 07 Coral
  { bgA:'#E99CB1',bgB:'#FBDDE6',bgDeep:'#CC6F8A',glow:'#FFF0F4',ink:'#4A1626',sub:'#7A3A4E',esp:'#4A1626',gold:'#F7A9BE',burnt:'#D0607A',tip:'#E57D98',pale:'#FDEAF0',sh:'#6E2238',disc:'#FBEFF3',keyInk:'#4A1626',hexS:'#4A1626' }, // 08 Rose
  { bgA:'#B5586B',bgB:'#EDB5C0',bgDeep:'#8E3446',glow:'#F8DDE3',ink:'#3A0E18',sub:'#5E2232',esp:'#3A0E18',gold:'#F3C3C8',burnt:'#6E1F2E',tip:'#D9707F',pale:'#F6DCE1',sh:'#4A0E1C',disc:'#F6E8EB',keyInk:'#3A0E18',hexS:'#3A0E18' }, // 09 Burgundy
  { bgA:'#AA97DD',bgB:'#E8DFF8',bgDeep:'#8670C4',glow:'#F6F1FF',ink:'#2A1E52',sub:'#4C3E7A',esp:'#2A1E52',gold:'#C9B8F2',burnt:'#6A4FB8',tip:'#9A80E0',pale:'#F1ECFC',sh:'#2A1E52',disc:'#F1ECFA',keyInk:'#2A1E52',hexS:'#2A1E52' }, // 10 Lavender
  { bgA:'#22305E',bgB:'#3E5191',bgDeep:'#141D3E',glow:'#5468A8',ink:'#F4EFE2',sub:'#B9C0D8',esp:'#1D2C5A',gold:'#F4C430',burnt:'#F4C430',tip:'#F4C430',pale:'#F4D35E',sh:'#05091A',disc:'#E9ECF4',keyInk:'#1D2C5A',hexS:'#F4C430' }, // 11 Navy
  { bgA:'#A9A9A9',bgB:'#EFEFEF',bgDeep:'#858585',glow:'#FFFFFF',ink:'#151515',sub:'#444444',esp:'#151515',gold:'#E6E6E6',burnt:'#151515',tip:'#5A5A5A',pale:'#F4F4F4',sh:'#111111',disc:'#F2F2F2',keyInk:'#151515',hexS:'#151515' }, // 12 Panda
]

const U_GLACIER  = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261206_111544_6033edfa-72b6-4565-bea5-98af606a7577.png'
const U_AQUAROSE = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261206_071531_25726926-dfbe-42fd-9a1b-4d359b7cbfd6.png'
const U_VOLT     = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261206_064931_d6df0d15-119a-4b3c-92ab-fa3f5edaa476.png'
const U_EMBER    = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261206_111544_6033edfa-72b6-4565-bea5-98af606a7577.png'

const SHOES: ShoeDef[] = [
  { id:1, colourway:'GLACIER',  model:'Polar Glide', isNew:false, src:U_GLACIER,  w:3504,h:2336,sheet:true, bbox:[0.3516,0.0582,0.6364,0.4401] },
  { id:2, colourway:'AQUA',     model:'Wave Shift',  isNew:true,  src:U_AQUAROSE, w:3504,h:2336,sheet:true, bbox:[0.6815,0.5214,0.9823,0.9264] },
  { id:3, colourway:'OLIVE',    model:'Moss Trail',  isNew:false, src:U_AQUAROSE, w:3504,h:2336,sheet:true, bbox:[0.3482,0.0539,0.6501,0.4572] },
  { id:4, colourway:'VOLT',     model:'Volt Surge',  isNew:false, src:U_VOLT,     w:2048,h:1360,            bbox:[0.166,0.0824,0.832,0.9294] },
  { id:5, colourway:'SANDSTONE',model:'Dune Pacer',  isNew:false, src:U_AQUAROSE, w:3504,h:2336,sheet:true, bbox:[0.016,0.0557,0.3168,0.4572] },
  { id:6, colourway:'EMBER',    model:'Aero Drift',  isNew:false, src:U_EMBER,    w:3504,h:2336,sheet:true, bbox:[0.0297,0.0591,0.3162,0.4392] },
  { id:7, colourway:'CORAL',    model:'Reef Dash',   isNew:true,  src:U_EMBER,    w:3504,h:2336,sheet:true, bbox:[0.0291,0.5248,0.3162,0.9084] },
  { id:8, colourway:'ROSE',     model:'Bloom Rise',  isNew:true,  src:U_AQUAROSE, w:3504,h:2336,sheet:true, bbox:[0.3482,0.5214,0.6501,0.9255] },
  { id:9, colourway:'BURGUNDY', model:'Ruby Pulse',  isNew:false, src:U_AQUAROSE, w:3504,h:2336,sheet:true, bbox:[0.6809,0.0539,0.9823,0.4572] },
  { id:10,colourway:'LAVENDER', model:'Lilac Float', isNew:false, src:U_EMBER,    w:3504,h:2336,sheet:true, bbox:[0.6747,0.0591,0.9623,0.4401] },
  { id:11,colourway:'NAVY',     model:'Dusk Racer',  isNew:false, src:U_EMBER,    w:3504,h:2336,sheet:true, bbox:[0.3527,0.524,0.6364,0.9092] },
  { id:12,colourway:'PANDA',    model:'Mono Flux',   isNew:true,  src:U_AQUAROSE, w:3504,h:2336,sheet:true, bbox:[0.016,0.5231,0.3168,0.9264] },
]

/* Compute shared "contain" box aspect: largest (bw·w)/(bh·h) of all shoes */
const SHOE_ARS = SHOES.map(s => { const bw = s.bbox[2]-s.bbox[0], bh = s.bbox[3]-s.bbox[1]; return bw*s.w/(bh*s.h) })
const BOX_AR = Math.max(...SHOE_ARS)

const HEX_PATH = 'M50 5 L93 30 L93 82 L50 107 L7 82 L7 30 Z'

const AERO_CSS = `
@font-face{font-family:'SG';src:url('https://fonts.gstatic.com/s/schibstedgrotesk/v7/Jqz55SSPQuCQF3t8uOwiUL-taUTtap9Gayo.woff2') format('woff2');font-weight:400 900;font-display:block;font-style:normal}
html.aero-lock,html.aero-lock body{overflow:hidden;height:100%;overscroll-behavior:none}
.pm-aero{font-family:'SG',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.pm-aero .stage{position:fixed;inset:0;overflow:hidden}
.pm-aero .stage{background:radial-gradient(60% 38% at 50% 0%,color-mix(in srgb,var(--bgDeep) 28%,transparent),color-mix(in srgb,var(--bgDeep) 0%,transparent) 70%),radial-gradient(75% 22% at 50% 60%,color-mix(in srgb,var(--glow) 55%,transparent),color-mix(in srgb,var(--glow) 0%,transparent) 75%),linear-gradient(180deg,var(--bgA) 0%,color-mix(in oklab,var(--bgA) 88%,var(--bgB)) 22%,color-mix(in oklab,var(--bgA) 60%,var(--bgB)) 40%,color-mix(in oklab,var(--bgA) 18%,var(--bgB)) 52%,var(--bgB) 58%,color-mix(in oklab,var(--bgA) 35%,var(--bgB)) 68%,color-mix(in oklab,var(--bgA) 75%,var(--bgB)) 82%,color-mix(in oklab,var(--bgA) 92%,var(--bgDeep)) 100%)}
${(['bgA','bgB','bgDeep','glow','ink','sub','esp','gold','burnt','tip','pale','sh','disc','keyInk','hexS'] as const).map(k=>`@property --${k}{syntax:'<color>';inherits:true;initial-value:${EMBER_THEME[k as keyof ThemeDef]}}`).join('\n')}
.pm-aero{--tdur:1.1s;--tease:cubic-bezier(.45,0,.25,1);transition:--bgA var(--tdur) var(--tease),--bgB var(--tdur) var(--tease),--bgDeep var(--tdur) var(--tease),--glow var(--tdur) var(--tease),--ink var(--tdur) var(--tease),--sub var(--tdur) var(--tease),--esp var(--tdur) var(--tease),--gold var(--tdur) var(--tease),--burnt var(--tdur) var(--tease),--tip var(--tdur) var(--tease),--pale var(--tdur) var(--tease),--sh var(--tdur) var(--tease),--disc var(--tdur) var(--tease),--keyInk var(--tdur) var(--tease),--hexS var(--tdur) var(--tease);color:var(--ink)}
.pm-aero.notr *{transition:none!important}
.pm-aero .au{--u:min(calc(100vw/1440),calc(100vh/900))}
.pm-aero .c{position:absolute;left:calc(50% + (var(--x) - 720)*var(--u));top:calc(50% + (var(--y) - 450)*var(--u))}
.pm-aero .tl{position:absolute;left:calc(var(--x)*var(--u));top:calc(var(--y)*var(--u))}
.pm-aero .tr{position:absolute;right:calc((1440 - var(--x))*var(--u));top:calc(var(--y)*var(--u))}
.pm-aero .bl{position:absolute;left:calc(var(--x)*var(--u));bottom:calc((900 - var(--y))*var(--u))}
.pm-aero .br{position:absolute;right:calc((1440 - var(--x))*var(--u));bottom:calc((900 - var(--y))*var(--u))}
.pm-aero .bc{position:absolute;left:calc(50% + (var(--x) - 720)*var(--u));bottom:calc((900 - var(--y))*var(--u))}
.pm-aero .hero{position:absolute;left:calc(50% + (var(--x) - 720)*var(--u));top:calc(50% + (var(--y) - 450)*var(--u));width:calc(960*var(--u));height:calc(620*var(--u));transform:translate(-50%,-50%);z-index:2;pointer-events:none;--x:720;--y:450}
.pm-aero .hero>*{position:absolute}
.pm-aero .giant{left:50%;top:var(--gy,52%);transform:translate(-50%,-50%);font-weight:900;font-size:calc(200*var(--u)*var(--gk,1));letter-spacing:-.05em;line-height:.9;color:#fff;white-space:nowrap;display:flex;z-index:1;pointer-events:none;--gx:50%;--gy:52%}
.pm-aero .shadow{left:50%;top:82%;width:calc(460*var(--u));height:calc(30*var(--u));transform:translate(-50%,-50%);z-index:1;margin:0!important;bottom:auto!important;right:auto!important;opacity:.35}
.pm-aero .shoeWrap{--sw:calc(480*var(--u));--box-ar:${BOX_AR};left:50%;top:50%;width:var(--sw);height:calc(var(--sw) / var(--box-ar));transform:translate(-50%,-50%);z-index:2;margin:0!important;bottom:auto!important;right:auto!important}
.pm-aero .giant .w{display:inline-flex;overflow:hidden;padding:0 .02em .06em;margin-bottom:-.06em}
.pm-aero .giant .sp{width:1.1em;flex:none}
.pm-aero .giant .ch{display:inline-block;will-change:transform}
.pm-aero .shoeWrap{perspective:calc(1400*var(--u))}
.pm-aero .shoeFloat{position:absolute;inset:0;transform-style:preserve-3d}
.pm-aero .shoe{position:absolute;inset:0;will-change:transform,opacity}
.pm-aero .shoe .fit{position:absolute;inset:0;overflow:hidden}
.pm-aero .shoe .fit img{position:absolute;display:block;pointer-events:none;user-select:none}
.pm-aero .shadow{border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--sh) 34%,transparent),color-mix(in srgb,var(--sh) 12%,transparent) 60%,transparent);filter:blur(calc(3*var(--u)));will-change:transform,opacity}
.pm-aero .hex{position:relative;display:inline-grid;place-items:center;flex:none;color:var(--keyInk)}
.pm-aero .hex>svg.hx{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 calc(2.5*var(--u)) 0 color-mix(in srgb,var(--tip) 55%,transparent))}
.pm-aero .hex>*:not(svg.hx){position:relative}
.pm-aero .hex .ico{width:42%;height:42%;color:var(--keyInk)}
/* Back arrow button (top-left circle) */
.pm-aero .back{--x:24;--y:40;width:calc(56*var(--u));height:calc(56*var(--u));border-radius:50%;background:var(--esp);color:var(--gold);display:grid;place-items:center;border:none;cursor:pointer;z-index:5;box-shadow:0 calc(4*var(--u)) calc(14*var(--u)) rgba(0,0,0,.2);transition:transform .2s}
.pm-aero .back:hover{transform:scale(1.06)}
.pm-aero .back svg{width:50%;height:50%}
.pm-aero .acct{--x:108;--y:24;display:flex;align-items:center;gap:calc(16*var(--u));z-index:3}
.pm-aero .acct .hex{width:calc(70*var(--u));height:calc(78*var(--u))}
.pm-aero .acct .hex .av{position:relative;width:62%;aspect-ratio:1;border-radius:50%;overflow:hidden}
.pm-aero .av .fit{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;border-radius:50%}
.pm-aero .av .fit.pad{padding-top:0}
.pm-aero .av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pm-aero .acct .lbl{font-size:calc(16.5*var(--u));font-weight:600;line-height:1.1;letter-spacing:-.01em}
.pm-aero .acct .num{font-size:calc(23*var(--u));font-weight:800;letter-spacing:-.01em;line-height:1.15}
.pm-aero .gold{margin-left:calc(16*var(--u));align-self:flex-start;margin-top:calc(16*var(--u));background:var(--esp);color:var(--gold);font-weight:800;font-size:calc(14.5*var(--u));letter-spacing:.02em;padding:calc(5*var(--u)) calc(13*var(--u));border-radius:calc(9*var(--u));box-shadow:0 calc(2.5*var(--u)) 0 color-mix(in srgb,var(--tip) 60%,transparent)}
.pm-aero .prod{--x:1414;--y:28;display:flex;flex-direction:column;align-items:flex-end;z-index:3}
.pm-aero .cat{font-size:calc(58*var(--u));font-weight:900;letter-spacing:-.03em;color:#fff;line-height:.85;text-transform:uppercase;margin:0}
.pm-aero .plist{margin-top:calc(26*var(--u));display:flex;flex-direction:column;gap:calc(12*var(--u));align-items:flex-end}
.pm-aero .row{display:flex;align-items:center;gap:calc(14*var(--u));flex-direction:row-reverse;overflow:hidden}
.pm-aero .row .hex{width:calc(58*var(--u));height:calc(65*var(--u));flex:none}
.pm-aero .row.head .hex{width:calc(70*var(--u));height:calc(78*var(--u))}
.pm-aero .row.head .hex b{font-size:calc(22*var(--u));font-weight:900;font-variant-numeric:tabular-nums;color:var(--esp)}
.pm-aero .row .t{font-size:calc(24*var(--u));font-weight:900;letter-spacing:-.02em;line-height:1;white-space:nowrap;text-align:right;color:#fff}
.pm-aero .row.head .t{font-size:calc(24*var(--u))}
.pm-aero .row .s{font-size:calc(12*var(--u));font-weight:700;letter-spacing:.12em;color:var(--pale);opacity:.75;margin-top:calc(3*var(--u));white-space:nowrap;text-transform:uppercase;text-align:right}
.pm-aero .mslide{display:inline-block}
.pm-aero .sel{--x:720;--y:620;transform:translate(-50%,-50%);display:flex;align-items:center;gap:calc(26*var(--u));z-index:3}
.pm-aero .arrow{width:calc(38*var(--u));height:calc(38*var(--u));border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:0 calc(4*var(--u)) calc(14*var(--u)) color-mix(in srgb,var(--sh) 16%,transparent);transition:transform .35s cubic-bezier(.34,1.56,.64,1);border:0;cursor:pointer;color:var(--keyInk);padding:0}
.pm-aero .arrow:hover{transform:scale(1.1)}
.pm-aero .arrow svg{width:42%;height:42%}
.pm-aero .rail{--vis:7;--tw:calc(82*var(--u));--tg:calc(22*var(--u));width:calc(var(--vis)*var(--tw) + (var(--vis)-1)*var(--tg) + 2*var(--rp));--rp:calc(18*var(--u));padding:calc(64*var(--u)) var(--rp) calc(52*var(--u));margin:calc(-64*var(--u)) 0 calc(-52*var(--u));overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 var(--rp),#000 calc(100% - var(--rp)),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 var(--rp),#000 calc(100% - var(--rp)),transparent 100%)}
.pm-aero .track{position:relative;display:flex;gap:var(--tg);width:max-content;transition:transform .9s cubic-bezier(.22,1,.36,1);will-change:transform}
.pm-aero .pill{position:absolute;left:0;top:50%;width:calc(82*var(--u));height:calc(126*var(--u));margin-top:calc(-71*var(--u));border-radius:calc(41*var(--u));background:#fff;box-shadow:0 calc(8*var(--u)) calc(22*var(--u)) color-mix(in srgb,var(--sh) 18%,transparent);will-change:transform;clip-path:inset(0 round 999px)}
.pm-aero .pill .glyph{position:absolute;left:50%;bottom:calc(16*var(--u));width:calc(30*var(--u));height:calc(30*var(--u));transform:translateX(-50%);border-radius:50%;background:var(--esp);display:grid;place-items:center}
.pm-aero .pill .glyph i{width:calc(12*var(--u));height:calc(12*var(--u));border-radius:50%;border:calc(3.4*var(--u)) solid var(--gold);display:block}
.pm-aero .pill .lab{position:absolute;left:50%;top:calc(100% + 7*var(--u));transform:translateX(-50%);font-weight:700;font-size:calc(18*var(--u));letter-spacing:-.01em;white-space:nowrap}
.pm-aero .th{position:relative;width:calc(82*var(--u));height:calc(82*var(--u));border-radius:50%;flex:none;transition:transform .7s cubic-bezier(.22,1,.36,1);background:transparent;border:0;padding:0;cursor:pointer}
.pm-aero .th .disc{position:absolute;inset:0;border-radius:50%;background:var(--disc);border:calc(5*var(--u)) solid #fff;box-shadow:0 calc(6*var(--u)) calc(16*var(--u)) color-mix(in srgb,var(--sh) 16%,transparent);overflow:hidden;transition:transform .45s cubic-bezier(.34,1.56,.64,1),background-color .5s,box-shadow .5s}
.pm-aero .th:hover .disc{transform:scale(1.07)}
.pm-aero .th .mini{position:absolute;left:50%;top:50%;width:84%;transform:translate(-50%,-50%)}
.pm-aero .th .mini .fit{position:relative;width:100%;overflow:hidden}
.pm-aero .th .mini img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.pm-aero .th.on{transform:translateY(calc(-31*var(--u)))}
.pm-aero .th.on .disc{border-color:#fff;background:var(--disc);box-shadow:none;transform:scale(.88)}
.pm-aero .th .dot{position:absolute;left:50%;top:calc(-14*var(--u));width:calc(10*var(--u));height:calc(10*var(--u));margin-left:calc(-5*var(--u));border-radius:50%;background:var(--esp);box-shadow:0 0 0 calc(3*var(--u)) rgba(255,255,255,.9);transition:opacity .3s;z-index:2}
.pm-aero .th.on .dot{opacity:0}
.pm-aero .desc{--x:56;--y:750;font-size:calc(16.5*var(--u));line-height:1.36;letter-spacing:-.005em;max-width:calc(360*var(--u))}
.pm-aero .act{display:flex;align-items:center;gap:calc(12*var(--u));font-weight:600;font-size:calc(17*var(--u));letter-spacing:-.01em;white-space:nowrap;background:transparent;border:0;cursor:pointer;color:inherit;padding:0}
.pm-aero .key{width:calc(36*var(--u));height:calc(36*var(--u));border-radius:50%;background:#fff;display:grid;place-items:center;font-weight:800;font-size:calc(18*var(--u));color:var(--keyInk);box-shadow:0 calc(3*var(--u)) calc(10*var(--u)) color-mix(in srgb,var(--sh) 14%,transparent);flex:none;transition:transform .35s cubic-bezier(.34,1.56,.64,1);position:relative}
.pm-aero .act:hover .key{transform:scale(1.1)}
.pm-aero .a-size{--x:56;--y:832}
.pm-aero .a-wish{--x:1022;--y:832}
.pm-aero .a-bag{--x:1388;--y:832}
.pm-aero .a-bag .key{background:var(--esp);color:var(--gold)}
.pm-aero .badge{position:absolute;right:calc(-6*var(--u));top:calc(-6*var(--u));min-width:calc(18*var(--u));height:calc(18*var(--u));border-radius:calc(9*var(--u));background:var(--burnt);color:#fff;font-size:calc(11*var(--u));font-weight:800;display:grid;place-items:center;padding:0 calc(4*var(--u));transform:scale(0)}
.pm-aero .ship{--x:513;--y:836;display:flex;align-items:center}
.pm-aero .cube{width:calc(46*var(--u));height:calc(48*var(--u));margin-right:calc(12*var(--u));flex:none;position:relative}
.pm-aero .cube .nub{position:absolute;top:calc(6*var(--u));right:calc(-6*var(--u));width:calc(6*var(--u));height:calc(6*var(--u));background:#fff;border-radius:0 calc(6*var(--u)) 0 0}
.pm-aero .bar{position:relative;width:calc(228*var(--u));height:calc(38*var(--u));border-radius:calc(19*var(--u));background:#fff;padding:calc(3*var(--u));box-shadow:0 calc(3*var(--u)) calc(10*var(--u)) color-mix(in srgb,var(--sh) 12%,transparent)}
.pm-aero .bar .fill{position:relative;height:100%;width:var(--p,0%);border-radius:calc(16*var(--u));background:var(--esp);overflow:hidden;transition:width 1s cubic-bezier(.22,1,.36,1)}
.pm-aero .bar .fill::after{content:'';position:absolute;right:0;top:0;bottom:0;width:calc(18*var(--u));background:var(--tip);border-radius:0 calc(16*var(--u)) calc(16*var(--u)) 0}
.pm-aero .bar .amt{position:absolute;right:calc(44*var(--u));top:50%;transform:translateY(-50%);color:#fff;font-weight:800;font-size:calc(17*var(--u));letter-spacing:-.01em;white-space:nowrap;font-variant-numeric:tabular-nums}
.pm-aero .bar .amt em{font-style:normal;color:var(--tip)}
.pm-aero .free{display:flex;align-items:center;gap:calc(8*var(--u));margin-left:calc(16*var(--u));font-weight:600;font-size:calc(16*var(--u));white-space:nowrap;flex:none}
.pm-aero .free svg{width:calc(22*var(--u));height:calc(22*var(--u))}
.pm-aero .flyer{position:fixed;left:0;top:0;pointer-events:none;z-index:50}
.pm-aero .flyer .fit{position:absolute;inset:0;overflow:hidden}
.pm-aero .flyer img{position:absolute;display:block}
.pm-aero .below{display:none;position:relative;z-index:4;background:var(--pale);color:var(--ink)}
.pm-aero.pre .giant .ch{transform:translateY(105%)}
.pm-aero.pre .shoe,.pm-aero.pre .shadow,.pm-aero.pre .acct,.pm-aero.pre .prod,.pm-aero.pre .desc,.pm-aero.pre .ship,.pm-aero.pre .act,.pm-aero.pre .arrow,.pm-aero.pre .th,.pm-aero.pre .pill{opacity:0}
.pm-aero.pre .arrow,.pm-aero.pre .th{transform:scale(.55)}
.pm-aero.pre .pill{clip-path:inset(60% 0 0 0 round 999px)}
@media (max-width:820px),(max-aspect-ratio:1/1){
  .pm-aero{overflow:visible}
  .pm-aero .au{--u:min(calc(100vw/430),calc(100svh/860))!important}
  .pm-aero .stage{position:relative!important;min-height:auto;height:auto;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto calc(330*var(--u)) auto auto auto auto;padding:calc(20*var(--u)) calc(20*var(--u)) calc(26*var(--u));row-gap:calc(10*var(--u));align-content:start;overflow:visible}
  .pm-aero .stage>*{position:relative!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;transform:none!important}
  .pm-aero .acts>.act{position:relative!important}
  /* Hero box fills its grid row; children absolutely positioned inside it. */
  .pm-aero .hero{position:relative!important;left:auto!important;top:auto!important;right:auto!important;bottom:auto!important;width:100%!important;height:calc(330*var(--u))!important;transform:none!important}
  .pm-aero .hero>*{position:absolute!important}
  .pm-aero .giant{left:50%!important;top:44%!important;transform:translate(-50%,-50%)!important;font-size:calc(74*var(--u)*var(--gk,1))!important;--gy:44%}
  .pm-aero .shoeWrap{left:50%!important;top:47%!important;transform:translate(-50%,-50%)!important;--sw:calc(330*var(--u));width:var(--sw)!important;height:calc(var(--sw)/var(--box-ar))!important}
  .pm-aero .shadow{left:50%!important;top:90%!important;bottom:auto!important;right:auto!important;width:calc(300*var(--u))!important;transform:translate(-50%,-50%)!important}
  .pm-aero .below{display:block}
  html.aero-lock,html.aero-lock body{overflow:visible;height:auto}
  .pm-aero .rail{--vis:5;--tw:calc(46*var(--u));--tg:calc(8*var(--u));--rp:calc(12*var(--u))}
  .pm-aero .pill{width:calc(46*var(--u));height:calc(84*var(--u));margin-top:calc(-51*var(--u));border-radius:calc(23*var(--u))}
  .pm-aero .pill .glyph{width:calc(20*var(--u));height:calc(20*var(--u));bottom:calc(10*var(--u))}
  .pm-aero .pill .glyph i{width:calc(8*var(--u));height:calc(8*var(--u));border-width:calc(2.2*var(--u))}
  .pm-aero .pill .lab{font-size:calc(13*var(--u));top:calc(100% + 4*var(--u))}
  .pm-aero .th.on{transform:translateY(calc(-17*var(--u)))!important}
  .pm-aero .bar{width:calc(200*var(--u))}
  .pm-aero .acts{display:flex;justify-content:space-between;width:100%}
}
@media (prefers-reduced-motion:reduce){.pm-aero *{transition:none!important;animation:none!important}.pm-aero .shoe,.pm-aero .giant .ch,.pm-aero .shadow,.pm-aero .acct,.pm-aero .prod,.pm-aero .desc,.pm-aero .ship,.pm-aero .act,.pm-aero .arrow,.pm-aero .th,.pm-aero .pill{opacity:1!important;transform:none!important}.pm-aero .pill{clip-path:none!important}}
`

/* Build a cropped <img> for a shoe inside its bbox; used for hero, thumbs and avatar. */
function FitCrop({ shoe, src: overrideSrc, style, className, widthHint = 1600 }: { shoe: ShoeDef; src?: string; style?: React.CSSProperties; className?: string; widthHint?: number }) {
  const [x0,y0,x1,y1] = shoe.bbox, bw = x1-x0, bh = y1-y0
  const ar = bw*shoe.w/(bh*shoe.h)
  const url = overrideSrc || hf(shoe.src, widthHint)
  const imgStyle: React.CSSProperties = {
    width: `${100/bw}%`, height: `${100/bh}%`,
    left: `${-x0/bw*100}%`, top: `${-y0/bh*100}%`,
    objectFit: 'cover',
  }
  return (
    <div className={`fit ${className||''}`} style={{ position:'absolute', inset:0, overflow:'hidden', ...style }}>
      <img src={url} alt="" decoding="async" style={imgStyle} onError={(e) => { if (widthHint > 400) { (e.currentTarget as HTMLImageElement).src = hf(shoe.src, 600) } }} />
    </div>
  )
}

function AeroHex({ children, size = 58 }: { children: React.ReactNode; size?: number }) {
  return (
    <span className="hex" style={{ width: size, height: Math.round(size * 1.12) }}>
      <svg className="hx" viewBox="0 0 100 112"><path d={HEX_PATH} fill="#fff" stroke="var(--hexS,#3A1D0E)" strokeWidth="8" strokeLinejoin="round" /></svg>
      <span style={{ position:'relative', display:'grid', placeItems:'center', width:'100%', height:'100%' }}>{children}</span>
    </span>
  )
}

function AeroDriftTheme({ S }: { S: any }) {
  const { c, products } = S
  /* Use the real product catalog if available; otherwise fall back to the 12 spec colourways. */
  const hasCatalogue = Array.isArray(products) && products.length >= 12
  const catalogueShoes: ShoeDef[] = useMemo(() => {
    if (!hasCatalogue) return SHOES
    return (products as any[]).slice(0,12).map((p, i) => {
      const img = p.images?.[0] || p.image_url || ''
      // For catalogue products we have no bbox — treat as single contained image.
      return { id:i+1, colourway: (p.category || 'RUNNING').toUpperCase(), model: p.name || 'Aero Drift', isNew: i<4, src: img, w: 1, h: 1, bbox:[0,0,1,1] } as ShoeDef
    })
  }, [products, hasCatalogue])
  const catalogueThemes: ThemeDef[] = useMemo(() => {
    if (!hasCatalogue) return THEMES
    // Rotate through the 12 palettes for catalogue products.
    return catalogueShoes.map((_, i) => THEMES[i % THEMES.length])
  }, [catalogueShoes, hasCatalogue])
  const ars = useMemo(() => catalogueShoes.map(s => { const bw = s.bbox[2]-s.bbox[0], bh = s.bbox[3]-s.bbox[1]; return bw*s.w/(bh*s.h) }), [catalogueShoes])
  const boxAr = useMemo(() => Math.max(...ars), [ars])

  const rootRef = useRef<HTMLDivElement>(null)
  const railRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)
  const floatRef = useRef<HTMLDivElement>(null)
  const shadowRef = useRef<HTMLDivElement>(null)
  const shoeSlotsRef = useRef<(HTMLDivElement|null)[]>([])
  const giantRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLDivElement>(null)
  const numRef = useRef<HTMLDivElement>(null)
  const colRef = useRef<HTMLDivElement>(null)
  const amtRef = useRef<HTMLSpanElement>(null)
  const freeLabelRef = useRef<HTMLSpanElement>(null)
  const badgeRef = useRef<HTMLSpanElement>(null)
  const keyBRef = useRef<HTMLSpanElement>(null)
  const fillRef = useRef<HTMLDivElement>(null)
  const measurerRef = useRef<HTMLSpanElement>(null)
  const cancelIntro = useRef(false)
  const cancelSwap = useRef(0)
  const lastStepAt = useRef(0)
  const queuedDir = useRef<0|1|-1>(0)
  const stepTimer = useRef<number | null>(null)
  const wheelHist = useRef<{t:number; a:number}[]>([])
  const wheelArmed = useRef(true)
  const mxT = useRef(0), myT = useRef(0), mx = useRef(0), my = useRef(0)
  const introDone = useRef(false)
  const autoTimer = useRef<number|null>(null)
  const rafId = useRef<number>(-1)
  const busy = useRef(false)

  const [idx, setIdx] = useState(5)           // start: #06 Ember
  const [subtotal, setSubtotal] = useState<number>(0)
  const [cartCount, setCartCount] = useState<number>(S.cartCount || 0)
  const [small, setSmall] = useState(false)
  const [dir, setDir] = useState<0|1|-1>(0)
  const [animatingShoe, setAnimatingShoe] = useState<{i:number;d:1|-1}|null>(null)
  const [gk, setGk] = useState(1)

  const shoes = catalogueShoes, themes = catalogueThemes, refModel = 'Aero Drift'

  const applyTheme = useCallback((i: number, instant = false) => {
    const pal = themes[i % themes.length]
    const el = rootRef.current; if (!el || !pal) return
    if (instant) el.classList.add('notr')
    Object.entries(pal).forEach(([k,v]) => el.style.setProperty(`--${k}`, v))
    const meta = document.querySelector('meta[name=theme-color]') as HTMLMetaElement|null
    if (meta) meta.content = pal.bgA
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('notr')))
  }, [themes])

  const isMobile = () => window.matchMedia('(max-width:820px),(max-aspect-ratio:1/1)').matches

  const computeU = useCallback(() => {
    const el = rootRef.current; if (!el) return
    const m = isMobile()
    setSmall(m)
    const u = m ? Math.min(window.innerWidth/430, window.innerHeight/860) : Math.min(window.innerWidth/1440, window.innerHeight/900)
    el.style.setProperty('--au', `${Math.max(1,u)}px`)
    el.querySelectorAll<HTMLElement>('.au').forEach(n => n.style.setProperty('--u', `${u}`))
  }, [])

  /* Place rail pill & track offset */
  const placeRail = useCallback((i: number, animate = true) => {
    const rail = railRef.current, track = trackRef.current, pill = pillRef.current
    if (!rail || !track || !pill || shoes.length === 0) return
    const thumbs = Array.from(track.querySelectorAll<HTMLElement>('.th'))
    const t = thumbs[i]; if (!t) return
    const cs = getComputedStyle(rail)
    const view = rail.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    const max = Math.max(0, track.scrollWidth - view)
    const off = Math.min(max, Math.max(0, t.offsetLeft + t.offsetWidth/2 - view/2))
    track.style.transition = animate ? 'transform .9s cubic-bezier(.22,1,.36,1)' : 'none'
    track.style.transform = `translateX(${-off}px)`
    const x = t.offsetLeft + t.offsetWidth/2 - pill.offsetWidth/2
    if (animate) {
      pill.animate({ transform: [`translateX(${pill.style.transform.replace(/[^0-9.-]/g,'') ? parseFloat(pill.style.transform.replace(/[^0-9.-]/g,'')) : x}px)`, `translateX(${x}px)`] }, { duration: 750, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }).onfinish = () => { pill.style.transform = `translateX(${x}px)` }
    } else {
      pill.style.transform = `translateX(${x}px)`
    }
  }, [shoes.length])

  /* Letter mask word-swap */
  const splitLetters = (el: HTMLElement, words: string[]) => {
    el.innerHTML = ''
    words.forEach((w, wi) => {
      if (wi > 0) { const sp = document.createElement('span'); sp.className = 'sp'; el.appendChild(sp) }
      const wrap = document.createElement('span'); wrap.className = 'w'
      for (const ch of w) {
        const c = document.createElement('span'); c.className = 'ch'; c.textContent = ch
        wrap.appendChild(c)
      }
      el.appendChild(wrap)
    })
    return Array.from(el.querySelectorAll<HTMLElement>('.ch'))
  }

  const setGiant = useCallback((name: string) => {
    const giant = giantRef.current; if (!giant) return
    splitLetters(giant, name.toUpperCase().split(/\s+/).filter(Boolean))
    // Measure against refEm after layout.
    requestAnimationFrame(() => {
      const meas = measurerRef.current
      if (meas) {
        meas.style.fontSize = getComputedStyle(giant).fontSize
        meas.textContent = refModel.toUpperCase()
        const refW = meas.offsetWidth
        meas.textContent = name.toUpperCase()
        const curW = meas.offsetWidth
        setGk(Math.min(1, refW / (curW || 1)))
        meas.textContent = ''
      }
    })
  }, [])

  const slideText = useCallback((el: HTMLElement|null, text: string) => {
    if (!el) return
    el.animate([{ transform:'translateY(0)', opacity:1 }, { transform:'translateY(-100%)', opacity:0 }], { duration:260, easing:'cubic-bezier(.5,0,.75,0)', fill:'forwards' }).onfinish = () => {
      el.textContent = text
      el.animate([{ transform:'translateY(100%)', opacity:0 }, { transform:'translateY(0)', opacity:1 }], { duration:420, easing:'cubic-bezier(.22,1,.36,1)', fill:'forwards' }).onfinish = () => { el.style.transform=''; el.style.opacity='' }
    }
  }, [])

  const shoe = shoes[idx], theme = themes[idx % themes.length]

  const stopAuto = useCallback(() => {
    if (autoTimer.current) { clearInterval(autoTimer.current); autoTimer.current = null }
  }, [])

  const requestStep = useCallback((d: 1|-1) => {
    const now = performance.now()
    if (now - lastStepAt.current < 1200) { queuedDir.current = d; return }
    lastStepAt.current = now
    go(d)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx])

  const go = useCallback((d: 1|-1) => {
    if (busy.current) { queuedDir.current = d; return }
    const ni = idx + d
    if (ni < 0 || ni >= shoes.length) { queuedDir.current = 0; return }
    stopAuto()
    busy.current = true
    setDir(d)
    setAnimatingShoe({ i: idx, d })
    // 380 ms exit, then swap, then 820 ms entrance.
    const token = ++cancelSwap.current
    const oldSlot = shoeSlotsRef.current[idx], newSlot = shoeSlotsRef.current[ni]
    if (oldSlot) {
      const exit = oldSlot.animate(
        [{ transform:`translateX(0) rotate(0deg)`, opacity:1 }, { transform:`translateX(${-d*34}%) rotate(${-d*7}deg)`, opacity:0 }],
        { duration: 380, easing:'cubic-bezier(.45,0,.55,1)', fill:'forwards' }
      )
      exit.onfinish = () => {
        if (token !== cancelSwap.current) return
        // Swap theme + letters + text; then new shoe enters.
        setIdx(ni)
        applyTheme(ni, false)
        if (shadowRef.current) shadowRef.current.animate([{ opacity:.35 }, { opacity:.35 }], { duration: 200, fill:'forwards' })
        // Letter swap on giant.
        const giant = giantRef.current
        if (giant) {
          const oldLetters = Array.from(giant.querySelectorAll<HTMLElement>('.ch'))
          oldLetters.forEach((c, k) => c.animate([{ transform:'translateY(0)' }, { transform:'translateY(105%)' }], { duration:320, delay: k*16, easing:'cubic-bezier(.5,0,.75,0)', fill:'forwards' }))
          setTimeout(() => {
            if (token !== cancelSwap.current) return
            const newName = shoes[ni]?.model || c.headerLabel
            document.title = `${newName} — Sneakers`
            setGiant(newName)
            requestAnimationFrame(() => {
              const newLetters = Array.from(giant.querySelectorAll<HTMLElement>('.ch'))
              newLetters.forEach((c2, k) => { c2.style.transform='translateY(105%)'; c2.animate([{ transform:'translateY(105%)' }, { transform:'translateY(0)' }], { duration:820, delay: k*34, easing:'cubic-bezier(.16,1,.3,1)', fill:'forwards' }).onfinish = () => { c2.style.transform='' } })
            })
            slideText(nameRef.current, shoes[ni]?.model || '')
            slideText(numRef.current, String(shoes[ni]?.id || (ni+1)).padStart(2,'0'))
            slideText(colRef.current, `${'RUNNING'} · ${shoes[ni]?.colourway || ''}`)
            if (shadowRef.current) shadowRef.current.animate([{ opacity:.35 }, { opacity:1 }], { duration:1100, fill:'forwards' }).onfinish = () => { shadowRef.current!.style.opacity='' }
            if (newSlot) {
              newSlot.style.opacity = '0'
              newSlot.style.transform = `translateX(${d*34}%) rotate(${d*7}deg)`
              const enter = newSlot.animate(
                [{ transform:`translateX(${d*34}%) rotate(${d*7}deg)`, opacity:0 }, { transform:'translateX(0) rotate(0)', opacity:1 }],
                { duration:820, easing:'cubic-bezier(.22,1,.36,1)', delay:0, fill:'forwards' }
              )
              enter.onfinish = () => {
                if (token !== cancelSwap.current) return
                newSlot.style.opacity=''; newSlot.style.transform=''
                setAnimatingShoe(null); setDir(0); busy.current=false
                placeRail(ni)
                if (queuedDir.current) { const q = queuedDir.current; queuedDir.current = 0; requestStep(q as 1|-1) }
              }
            } else {
              setAnimatingShoe(null); setDir(0); busy.current=false
              placeRail(ni)
              if (queuedDir.current) { const q = queuedDir.current; queuedDir.current = 0; requestStep(q as 1|-1) }
            }
          }, 320 + oldLetters.length*16 + 60)
        }
      }
    }
  }, [idx, shoes, applyTheme, setGiant, slideText, placeRail, stopAuto, requestStep, c.headerLabel])

  /* Initial load */
  useEffect(() => {
    computeU()
    applyTheme(5, true)
    setGiant(shoes[5]?.model || c.headerLabel)
    window.addEventListener('resize', computeU)
    // Body scroll lock for desktop stage; mobile unlocks via media query in CSS.
    const isSmall = () => window.matchMedia('(max-width:820px),(max-aspect-ratio:1/1)').matches
    const refreshLock = () => document.documentElement.classList.toggle('aero-lock', !isSmall())
    refreshLock()
    window.addEventListener('resize', refreshLock)
    return () => {
      window.removeEventListener('resize', computeU)
      window.removeEventListener('resize', refreshLock)
      document.documentElement.classList.remove('aero-lock')
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* When index changes (direct jump from thumb click), keep rail in sync for instant jumps too. */
  useEffect(() => {
    if (!animatingShoe) placeRail(idx, false)
  }, [idx, animatingShoe, placeRail])

  /* Intro: play WAAPI after fonts + first image decode or a timeout */
  useEffect(() => {
    const el = rootRef.current; if (!el) return
    el.classList.add('pre')
    let started = false
    const start = () => {
      if (started) return; started = true
      if (cancelIntro.current) return
      // Instant theme already applied; remove pre to run WAAPI.
      el.classList.remove('notr')
      const letters = Array.from(el.querySelectorAll<HTMLElement>('.giant .ch'))
      letters.forEach((c2, k) => c2.animate([{ transform:'translateY(105%)' }, { transform:'translateY(0)' }], { duration:1000, delay: 120 + k*45, easing:'cubic-bezier(.16,1,.3,1)', fill:'backwards' }))
      const floatEl = floatRef.current
      if (floatEl) floatEl.animate([
        { opacity:0, transform:'translateY(-14%) scale(.94) rotate(-4deg)' },
        { opacity:0, offset:.34 }, { opacity:1, offset:.35 },
        { transform:'translateY(1.2%) scale(1.005) rotate(.4deg)', offset:.72 },
        { opacity:1, transform:'translateY(0) scale(1) rotate(0)' },
      ], { duration:1500, delay:380, easing:'cubic-bezier(.33,1,.68,1)', fill:'backwards' })
      if (shadowRef.current) shadowRef.current.animate([{ opacity:0, transform:'translate(-50%,-50%) scale(.5,.6)' }, { opacity:1, transform:'translate(-50%,-50%) scale(1,1)' }], { duration:1300, delay:520, easing:'cubic-bezier(.22,1,.36,1)', fill:'backwards' })
      const fade = (sel: string, delay: number, delta = 0) => {
        el.querySelectorAll<HTMLElement>(sel).forEach(n => n.animate([{ opacity:0, transform:'translateY(14px)' }, { opacity:1, transform:'translateY(0)' }], { duration:800, delay, easing:'cubic-bezier(.22,1,.36,1)', fill:'backwards' }))
        delta
      }
      fade('.acct', 650); fade('.cat', 720)
      el.querySelectorAll<HTMLElement>('.row').forEach((r, k) => r.animate([{ opacity:0, transform:'translateY(14px)' }, { opacity:1, transform:'translateY(0)' }], { duration:800, delay:800 + k*90, easing:'cubic-bezier(.22,1,.36,1)', fill:'backwards' }))
      fade('.desc', 1000); fade('.ship', 1080)
      el.querySelectorAll<HTMLElement>('.act').forEach((a, k) => a.animate([{ opacity:0, transform:'translateY(14px)' }, { opacity:1, transform:'translateY(0)' }], { duration:800, delay:1120 + k*70, easing:'cubic-bezier(.22,1,.36,1)', fill:'backwards' }))
      const pop = (nodes: NodeListOf<HTMLElement>, delay0: number) => nodes.forEach((n, k) => n.animate([{ opacity:0, transform:'scale(.55)' }, { opacity:1, transform:'scale(1)' }], { duration:700, delay: delay0 + k*55, easing:'cubic-bezier(.34,1.56,.64,1)', fill:'backwards' }))
      pop(el.querySelectorAll<HTMLElement>('.arrow'), 760)
      pop(el.querySelectorAll<HTMLElement>('.th'), 760)
      const pill = pillRef.current
      if (pill) pill.animate([{ clipPath:'inset(60% 0 0 0 round 999px)' }, { clipPath:'inset(0 round 999px)' }], { duration:700, delay:980, easing:'cubic-bezier(.22,1,.36,1)', fill:'backwards' })
      setTimeout(() => {
        if (cancelIntro.current) return
        introDone.current = true
        el.classList.remove('pre')
        // Autoplay every 4200ms.
        autoTimer.current = window.setInterval(() => {
          if (busy.current) return
          const next = (idx + 1) % shoes.length
          go(next > idx ? 1 : -1)
        }, 4200)
        // rAF loop for pointer parallax + bob on hero children and info column.
        let t0 = performance.now()
        const tick = (t: number) => {
          if (rafId.current === -1) return
          const dt = (t - t0)/1000
          mx.current += (mxT.current - mx.current)*0.07
          my.current += (myT.current - my.current)*0.07
          const isSmall = window.matchMedia('(max-width:820px),(max-aspect-ratio:1/1)').matches
          if (!isSmall && floatRef.current) {
            const bob = Math.sin(dt*2*Math.PI/4.2)
            const d = parseFloat(floatRef.current.dataset.d || '4')
            floatRef.current.style.transform = `translate3d(${mx.current*1.5*d}px,${bob*-5 - my.current*d}px,0) rotateY(${mx.current*3}deg) rotateX(${-my.current*3}deg)`
          }
          // Giant name shifts slightly (shallower depth, smaller multiplier).
          const giant = el.querySelector<HTMLElement>('.giant')
          if (!isSmall && giant) {
            giant.style.setProperty('--gx', `calc(50% + ${mx.current*3}px)`)
            giant.style.setProperty('--gy', `calc(52% + ${my.current*3}px)`)
          } else if (giant) {
            giant.style.removeProperty('--gx'); giant.style.removeProperty('--gy')
          }
          if (shadowRef.current && !isSmall) {
            const bob = Math.sin(dt*2*Math.PI/4.2)
            shadowRef.current.style.transform = `translate(-50%,-50%) scale(${1 + bob*0.04},1)`
          }
          // Generic .px parallax: elements with data-d shift by d*pointer.
          // Use the CSS `translate` property (additive) so we don't clobber
          // any existing transform: translate(-50%,-50%) centering on `.c` /
          // `.sel` / `.hero` etc.
          if (!isSmall) {
            el.querySelectorAll<HTMLElement>('.px').forEach(n => {
              const d = parseFloat(n.dataset.d || '0')
              if (!d) return
              // Elements that manage their own transform are skipped.
              if (n === floatRef.current) return
              if (n === shadowRef.current) return
              if (n.classList.contains('giant')) return
              n.style.translate = `${mx.current*d*0.6}px ${my.current*d*0.6}px`
            })
          } else {
            el.querySelectorAll<HTMLElement>('.px').forEach(n => { n.style.translate = '' })
          }
          rafId.current = requestAnimationFrame(tick)
        }
        rafId.current = requestAnimationFrame(tick)
      }, 1700)
    }
    // Wait for fonts.load + one hero image decode, up to 2.5s.
    const t = setTimeout(start, 2500)
    const failsafe = setTimeout(() => { if (!started) { cancelIntro.current = true; el.classList.remove('pre'); started = true } }, 4000)
    Promise.all([
      (document as any).fonts?.ready || Promise.resolve(),
      new Promise<void>(res => {
        const img = new Image()
        img.onload = () => res(); img.onerror = () => res()
        img.src = hf(shoes[5].src, 1600)
      }),
    ]).then(() => { clearTimeout(t); clearTimeout(failsafe); start() })
    return () => {
      clearTimeout(t); clearTimeout(failsafe); stopAuto(); started = true; cancelIntro.current = true
      if (rafId.current !== -1) { cancelAnimationFrame(rafId.current); rafId.current = -1 }
      document.documentElement.classList.remove('aero-lock')
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* Pointer parallax targets */
  const onMove = (e: React.PointerEvent) => {
    if (small) return
    if (e.pointerType !== 'mouse') return
    mxT.current = e.clientX/window.innerWidth*2 - 1
    myT.current = e.clientY/window.innerHeight*2 - 1
    stopAuto()
  }
  const onLeave = () => { mxT.current = 0; myT.current = 0 }

  let sx: number|null = null, sy: number|null = null
  const onDown = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY } }
  const onUp = (e: React.PointerEvent) => {
    if (sx === null || sy === null) return
    const dx = e.clientX - sx, dy = e.clientY - sy
    sx = null; sy = null
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { stopAuto(); requestStep(dx < 0 ? 1 : -1) }
  }

  /* Wheel impulse */
  useEffect(() => {
    const el = rootRef.current; if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (small) return
      e.preventDefault()
      stopAuto()
      let a = Math.max(Math.abs(e.deltaY), Math.abs(e.deltaX || 0))
      if (e.deltaMode === 1) a *= 33
      if (e.deltaMode === 2) a *= window.innerHeight
      const dir = (e.deltaY || e.deltaX || 0) >= 0 ? 1 : -1
      const now = performance.now()
      // Reset history on gap > 180ms or direction flip.
      const last = wheelHist.current[wheelHist.current.length-1]
      if (!last || now - last.t > 180 || (last.a > 0 && dir !== (last as any)._dir)) wheelHist.current = []
      wheelHist.current.push({ t: now, a })
      ;(wheelHist.current[wheelHist.current.length-1] as any)._dir = dir
      // Re-arm when falling below 97% of previous.
      if (wheelHist.current.length >= 2) {
        const prev = wheelHist.current[wheelHist.current.length-2].a
        if (a < prev * 0.97) wheelArmed.current = true
      }
      const avg = wheelHist.current.slice(-4).reduce((s,x)=>s+x.a,0)/Math.min(4, wheelHist.current.length)
      const impulse = wheelArmed.current && (wheelHist.current.length === 1 || a >= avg*1.35 + 2)
      const sustained = wheelHist.current.length >= 3 && a >= avg*0.98 && a >= 8 && (now - lastStepAt.current) >= 1200
      if (impulse || sustained) {
        wheelArmed.current = false
        requestStep(dir as 1|-1)
      }
    }
    el.addEventListener('wheel', onWheel, { passive:false })
    return () => el.removeEventListener('wheel', onWheel as any)
  }, [requestStep, small, stopAuto])

  /* Keys */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') { stopAuto(); requestStep(1) }
      else if (e.key === 'ArrowLeft') { stopAuto(); requestStep(-1) }
      else if (e.key.toUpperCase() === 'B') addToBag(shoe)
      else if (e.key.toUpperCase() === 'Y' && shoe) S.toggleWish(shoe.id)
      else if (e.key.toUpperCase() === 'X' && shoe) S.openProduct(shoe)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shoe])

  /* Fly-to-bag */
  const addToBag = (p: any) => {
    if (!p) return
    stopAuto()
    if (hasCatalogue) {
      const st = p.stock === undefined ? 'in' : p.stock <= 0 ? 'out' : p.stock <= 5 ? 'low' : 'in'
      if (st === 'out') { S.flash?.('Sorry, this colourway is sold out'); return }
      if (p.sizes?.length || p.colors?.length) { S.openProduct(p); return }
      S.addToCart(p, 1)
    }
    // Flyer from shoeWrap to B key.
    const wrap = rootRef.current?.querySelector<HTMLElement>('.shoeWrap')
    const keyBtn = keyBRef.current
    if (wrap && keyBtn && p) {
      const src = hasCatalogue ? (p.images?.[0] || p.image_url) : hf(p.src, 1600)
      const s = wrap.getBoundingClientRect(), k = keyBtn.getBoundingClientRect()
      const fl = document.createElement('div')
      fl.className = 'flyer'
      fl.style.width = s.width + 'px'; fl.style.height = s.height + 'px'
      const bw = p.bbox[2]-p.bbox[0], bh = p.bbox[3]-p.bbox[1]
      const fit = document.createElement('div'); fit.style.position='absolute'; fit.style.inset='0'; fit.style.overflow='hidden'
      const imgEl = document.createElement('img'); imgEl.src = src
      Object.assign(imgEl.style, { position:'absolute', width:`${100/bw}%`, height:`${100/bh}%`, left:`${-p.bbox[0]/bw*100}%`, top:`${-p.bbox[1]/bh*100}%`, objectFit:'cover' })
      fit.appendChild(imgEl); fl.appendChild(fit); document.body.appendChild(fl)
      const x0 = s.left, y0 = s.top, x1 = k.left + k.width/2 - s.width/2, y1 = k.top + k.height/2 - s.height/2
      const cx = (x0+x1)/2 + (x1-x0)*0.1, cy = Math.min(y0,y1) - 160
      const kf: Keyframe[] = []
      for (let i=0;i<=16;i++){const t=i/16,mt=1-t;const x=mt*mt*x0+2*mt*t*cx+t*t*x1,y=mt*mt*y0+2*mt*t*cy+t*t*y1;kf.push({transform:`translate(${x}px,${y}px) scale(${1-.9*t}) rotate(${-18*t}deg)`,opacity:t>.92?0:1})}
      const anim = fl.animate(kf, { duration:950, easing:'cubic-bezier(.45,0,.35,1)', fill:'forwards' })
      anim.onfinish = () => {
        fl.remove()
        setCartCount(n => {
          const next = n + 1
          if (badgeRef.current) {
            badgeRef.current.textContent = String(next)
            badgeRef.current.animate([{ transform:'scale(0)' },{ transform:'scale(1.35)' },{ transform:'scale(1)' }], { duration:480, easing:'cubic-bezier(.22,1,.36,1)', fill:'forwards' })
          }
          return next
        })
        keyBtn.animate([{ transform:'scale(1)' },{ transform:'scale(1.28,.8)' },{ transform:'scale(.9,1.1)' },{ transform:'scale(1)' }], { duration:520, easing:'ease-out' })
        // Count up subtotal to ship-free.
        const startV = subtotal, endV = Math.min(150, subtotal + 18)
        const t0 = performance.now()
        const ease = (x:number) => 1 - Math.pow(1-x, 3)
        const tickUp = (now:number) => {
          const p = Math.min(1, (now-t0)/900)
          const v = Math.round(startV + (endV-startV)*ease(p))
          setSubtotal(v)
          if (amtRef.current) amtRef.current.textContent = `$${v}`
          if (fillRef.current) fillRef.current.style.setProperty('--p', `${(v/150)*100}%`)
          if (v >= 150 && freeLabelRef.current) freeLabelRef.current.textContent = 'you ship free'
          if (p < 1) requestAnimationFrame(tickUp)
        }
        requestAnimationFrame(tickUp)
      }
    }
  }

  const priceText = hasCatalogue && shoe ? S.m(shoe.price) : '$140'
  const barPct = (subtotal/150)*100

  return (
    <div id="top" ref={rootRef} className={`pm-aero relative min-h-screen ${AERO_SKIN.root}`} onPointerMove={onMove} onPointerLeave={onLeave} onPointerDown={onDown} onPointerUp={onUp}>
      <style>{PM_BASE_CSS + AERO_CSS}</style>
      <div className="au" />
      <span ref={measurerRef} aria-hidden style={{ position:'absolute', visibility:'hidden', whiteSpace:'nowrap', fontWeight:900, letterSpacing:'-.05em', top:0, left:0 }} />

      <main className="stage au pre" style={{ height:'100vh' }}>
        {/* Back button */}
        <button type="button" className="back tl" onClick={() => window.history.back()} aria-label="Back">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        {/* Account */}
        <div className="acct tl px" data-d={8}>
          <AeroHex size={70}>
            <span className="av">
              <span className="fit">{hasCatalogue && shoe
                ? <Img src={shoe.src && !String(shoe.src).startsWith('http') ? shoe.image_url : (shoe.images?.[0] || shoe.image_url || hf(shoe.src, 420))} className="w-full h-full object-cover" alt="" />
                : <FitCrop shoe={shoe} widthHint={420} style={{ borderRadius:'50%' }} className="" />}
              </span>
            </span>
          </AeroHex>
          <div>
            <div className="lbl">Member points</div>
            <div className="num">2,230</div>
          </div>
          <span className="gold">{c.memberLabel || 'GOLD'}</span>
        </div>

        {/* Product panel */}
        <aside className="prod tr px" data-d={8}>
          <div className="cat">{c.modelLabel || 'SNEAKERS'}</div>
          <div className="plist">
            <div className="row head">
              <AeroHex size={64}><b ref={numRef}>{String(shoe?.id || idx+1).padStart(2,'0')}</b></AeroHex>
              <div>
                <div className="t mslide" ref={nameRef}>{shoe?.model || ''}</div>
                <div className="s mslide" ref={colRef}>{hasCatalogue ? (shoe?.category||'RUNNING') : 'RUNNING'} · {shoe?.colourway || ''}</div>
              </div>
            </div>
            {(c.specs as any[] || []).slice(0,3).map((f:any,i:number) => {
              const icons = [
                <g key="cushion"><path d="M7 18h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 9.1 4.5 4.5 0 0 0 7 18z" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"/></g>,
                <g key="upper">{Array.from({length:13}).map((_,k)=>{const cx=6+(k%3)*3;const cy=6+Math.floor(k/3)*3;if(k>=12)return null;return<circle key={k} cx={cx} cy={cy} r="1.2" fill="currentColor"/>})}</g>,
                <g key="eco"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z" fill="currentColor"/><path d="M5 19l8-8" stroke="#fff" strokeWidth="1.5" fill="none"/></g>,
              ]
              return (
                <div key={i} className="row f">
                  <AeroHex size={58}><svg className="ico" viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">{icons[i]}</svg></AeroHex>
                  <div>
                    <div className="t">{f.title}</div>
                    <div className="s">{f.label}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </aside>

        {/* Hero row — giant name, shadow and shoe layer absolutely inside this box on all layouts */}
        <div className="hero c" style={{ ['--x' as any]: 720, ['--y' as any]: 450 }} aria-hidden>
          {/* Giant name */}
          <div ref={giantRef} className="giant px" aria-label={c.headerLabel} data-d={14} style={{ ['--gk' as any]: gk, ['--x' as any]:720, ['--y' as any]:470 }} />
          {/* Shadow */}
          <div ref={shadowRef} className="shadow" style={{ ['--x' as any]:700, ['--y' as any]:556 }} />
          {/* Shoe wrap */}
          <div className="shoeWrap" data-d={14} style={{ ['--x' as any]:695, ['--y' as any]:362 }}>
            <div ref={floatRef} className="shoeFloat">
              {shoes.map((s, i) => {
                const isCurrent = i === idx
                const isExit = animatingShoe && animatingShoe.i === i
                const slotStyle: React.CSSProperties = { opacity: isCurrent ? 1 : 0 }
                if (!isCurrent && !isExit) slotStyle.display = 'none'
                const ar = ars[i]
                const inner: React.CSSProperties = ar >= boxAr
                  ? { position:'absolute', inset:'auto 0 0 0', width:'100%', height:`${boxAr/ar*100}%`, overflow:'hidden' }
                  : { position:'absolute', left:'50%', top:'50%', transform:'translate(-50%,-50%)', height:'100%', width:`${ar/boxAr*100}%`, overflow:'hidden' }
                return (
                  <div key={s.id} ref={el => { shoeSlotsRef.current[i] = el }} className="shoe" style={slotStyle}>
                    <div style={{ position:'absolute', inset:0 }}>
                      <div style={inner}>
                        {hasCatalogue
                          ? <img src={s.images?.[0] || s.image_url || s.src} alt={s.model} style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'contain' }} />
                          : <FitCrop shoe={s} />}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Selector */}
        <div className="sel c px" data-d={5} onMouseEnter={stopAuto}>
          <button type="button" className="arrow" onClick={() => { stopAuto(); requestStep(-1) }} aria-label="Previous">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
          </button>
          <div className="rail" ref={railRef}>
            <div className="track" ref={trackRef}>
              <div className="pill" ref={pillRef}>
                <span className="glyph"><i /></span>
                <span className="lab">Select</span>
              </div>
              {shoes.map((s, i) => {
                const ar = ars[i]
                const miniStyle: React.CSSProperties = ar >= 1
                  ? { position:'relative', width:'100%', paddingTop:'100%' }
                  : { position:'relative', width:'100%', paddingTop:`${100/ar}%` }
                return (
                  <button key={s.id} type="button" className={`th ${i === idx ? 'on' : ''}`} onClick={() => {
                    if (busy.current || i === idx) return
                    stopAuto(); queuedDir.current = 0
                    go(i > idx ? 1 : -1)
                  }} aria-label={s.model}>
                    <span className="disc">
                      <span className="mini"><span className="fit" style={miniStyle}>
                        {hasCatalogue
                          ? <img src={s.images?.[0] || s.image_url || s.src} alt="" style={{ position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover' }}/>
                          : <FitCrop shoe={s} widthHint={420} />}
                      </span></span>
                    </span>
                    {s.isNew && <span className="dot" />}
                  </button>
                )
              })}
            </div>
          </div>
          <button type="button" className="arrow" onClick={() => { stopAuto(); requestStep(1) }} aria-label="Next">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7"/></svg>
          </button>
        </div>

        {/* Description */}
        <p className="desc bl px" data-d={6}>{c.heroSubtitle}</p>

        {/* Shipping */}
        <div className="ship bc px" data-d={6}>
          <span className="hex cube">
            <svg className="hx" viewBox="0 0 100 112" style={{ filter:'none' }}><path d={HEX_PATH} fill="#fff" stroke="#fff" strokeWidth="8" strokeLinejoin="round"/></svg>
            <svg viewBox="0 0 24 24" style={{ width:'56%', height:'56%', position:'absolute', left:'22%', top:'22%' }}><path d="M12 2.5l8.5 4.7v9.6L12 21.5l-8.5-4.7V7.2z" fill="var(--esp)"/><path d="M3.8 7.4L12 12l8.2-4.6M12 12v9.2" stroke="var(--gold)" strokeWidth="1.3" fill="none"/><path d="M8 5.2l8.3 4.6" stroke="#fff" strokeWidth="1.2"/></svg>
            <span className="nub" />
          </span>
          <div className="bar">
            <div ref={fillRef} className="fill" style={{ ['--p' as any]: `${barPct}%` }} />
            <span ref={amtRef} className="amt">${subtotal} / <em>${c.priceFull || '150'}</em></span>
          </div>
          <span className="free">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M2 6h11v9H2zM13 9h4l3 3v3h-7"/><circle cx="6" cy="17" r="1.8" fill="#fff"/><circle cx="16.5" cy="17" r="1.8" fill="#fff"/></svg>
            <span ref={freeLabelRef}>{c.shipLabel || 'free shipping'}</span>
          </span>
        </div>

        {/* Actions */}
        <div className="acts">
          <button type="button" className="act a-size bl px" data-d={6} onClick={() => shoe && S.openProduct(shoe)}><span className="key">{(c.sizeKey||'X').toUpperCase().charAt(0)}</span>Size guide</button>
          <button type="button" className="act a-wish bc px" data-d={6} onClick={() => shoe && S.toggleWish(shoe.id)}><span className="key">{(c.wishKey||'Y').toUpperCase().charAt(0)}</span>Wishlist</button>
          <button type="button" className="act a-bag br px" data-d={6} onClick={() => addToBag(shoe)}>
            <span ref={keyBRef} className="key">
              {(c.bagKey||'B').toUpperCase().charAt(0)}
              <span ref={badgeRef} className="badge" style={{ transform: (hasCatalogue ? S.cartCount : cartCount) > 0 ? 'scale(1)' : 'scale(0)' }}>{hasCatalogue ? (S.cartCount || 0) : (cartCount || 0)}</span>
            </span>
            Add to bag&nbsp;&nbsp;{priceText}
          </button>
        </div>
      </main>

      <div className="below px-4 md:px-8 py-16">
        <div className="max-w-[1280px] mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.24em]" style={{ color:'var(--burnt)' }}>{c.collectionSubtitle}</div>
              <h2 className="mt-2 font-black text-[clamp(32px,4.4vw,56px)] leading-none tracking-[-0.04em]" style={{ fontFamily:'\'SG\',system-ui,sans-serif' }}>{c.collectionTitle}</h2>
            </div>
            {c.showSearch && <SearchBox S={S} className="w-full sm:w-72" inputClass={`h-11 px-5 ${AERO_SKIN.input}`} icon="w-4 h-4" />}
          </div>
          <div className="flex gap-2 overflow-x-auto pm-sb pb-2 mb-8">
            {S.chips.map((b: string) => (
              <button key={b} type="button" onClick={() => S.setActive(b)} data-active={S.active === b} className={`shrink-0 h-10 px-5 text-[12px] font-bold rounded-full border transition ${S.active === b ? 'bg-[var(--esp)] text-[var(--gold)] border-[var(--esp)]' : 'border-white/60 bg-white/40 text-[var(--ink)] hover:bg-white'}`}>{b}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {S.filtered.map((p: any) => {
              const pct = discountPct(p); const st = stockState(p)
              return (
                <article key={p.id} className="group bg-white/80 backdrop-blur rounded-[24px] p-3 transition hover:-translate-y-1 hover:shadow-xl">
                  <div className="relative aspect-square rounded-[18px] overflow-hidden bg-[var(--disc)]">
                    <button type="button" onClick={() => S.openProduct(p)} className="absolute inset-0 w-full h-full"><Img src={p.images?.[0] || p.image_url} alt={p.name} className={`w-full h-full object-cover transition duration-700 group-hover:scale-[1.05] ${st==='out'?'opacity-50 grayscale':''}`} /></button>
                    {pct > 0 && <span className="absolute top-2.5 left-2.5 h-6 px-2.5 inline-flex items-center rounded-full bg-[var(--burnt)] text-white text-[10px] font-extrabold">−{pct}%</span>}
                    <button type="button" onClick={() => S.toggleWish(p.id)} className={`absolute top-2.5 right-2.5 w-9 h-9 grid place-items-center rounded-full bg-white/80 transition ${S.isWished(p.id)?'text-[var(--burnt)]':'text-[var(--esp)]'}`}><Ic.heart c="w-4 h-4" fill={S.isWished(p.id)} /></button>
                    {st==='out'
                      ? <span className="absolute inset-x-3 bottom-3 h-9 grid place-items-center rounded-full bg-white/90 text-[11px] font-bold text-[var(--esp)]">Sold out</span>
                      : <button type="button" onClick={() => S.quickAdd(p)} className="absolute bottom-3 right-3 w-10 h-10 grid place-items-center rounded-full bg-[var(--esp)] text-[var(--gold)] hover:bg-[var(--burnt)] hover:text-white transition"><Ic.plus c="w-4 h-4" /></button>}
                  </div>
                  <button type="button" onClick={() => S.openProduct(p)} className="block w-full text-left mt-3 px-1">
                    <div className="text-[13px] font-bold truncate">{p.name}</div>
                    <div className="mt-0.5 flex items-baseline gap-2"><PriceLine p={p} S={S} big="text-[14.5px]" strike="text-[11px] opacity-50" /></div>
                  </button>
                </article>
              )
            })}
          </div>
        </div>
        <footer className="max-w-[1280px] mx-auto mt-20 pt-8 border-t" style={{ borderColor:'color-mix(in srgb,var(--ink) 15%,transparent)' }}>
          <div className="grid md:grid-cols-[1.4fr_1fr] gap-8 items-end">
            <div>
              <div className="font-black text-[22px] tracking-tight" style={{ fontFamily:'\'SG\',system-ui,sans-serif' }}>{c.headerLabel}</div>
              <p className="mt-3 max-w-md text-[13px] leading-[1.7] opacity-70">{c.footerAbout}</p>
            </div>
            <div className="text-[12px] opacity-60 space-y-1 md:text-right">
              {c.instagram && <div>IG <b style={{ color:'var(--burnt)' }}>{c.instagram}</b></div>}
              {c.address && <div>{c.address}</div>}
              <div>© {S.profile?.business_name || c.headerLabel}</div>
            </div>
          </div>
        </footer>
      </div>

      <Overlays S={S} skin={AERO_SKIN} layout="sheet" />
    </div>
  )
}


const THEME_VIEWS: Record<string, (p: { S: any }) => any> = {
  'spike-premium': SpikePremiumTheme,
  'shoe-app-premium': ShoeAppPremiumTheme,
  'trenzo-luxury': TrenzoLuxuryTheme,
  'sleek-beige': SleekBeigePremiumTheme,
  'sleek-dark': SleekDarkPremiumTheme,
  'sleek-editorial': SleekEditorialPremiumTheme,
  'saffron-table': SaffronTableTheme,
  'atelier-bloom': AtelierBloomTheme,
  'mono-market': MonoMarketTheme,
  'noir-gilt': NoirGiltTheme,
  'kicks-3d': Kicks3dTheme,
  'vert-slide': VertSlideTheme,
  'aero-drift': AeroDriftTheme,
}

function ThemeHost({ View, themeId, ...rest }: any) {
  const S = useStore(rest, themeId)
  return <View S={S} />
}

/* Props are unchanged from before. `onRemove(index)` is new and optional: it lets customers remove items in the cart. */
export function PremiumThemeRenderer({ themeId, profile, products, cart, setShowCart, onAdd, onOpen, track, selectedProduct, setSelectedProduct, onRemove, onCheckout }: any) {
  const View = THEME_VIEWS[themeId]
  if (!View) return null
  // key: switching theme in the editor starts that theme fresh (filters, search, open product reset)
  return <ThemeHost key={themeId} View={View} themeId={themeId} profile={profile} products={products} cart={cart} setShowCart={setShowCart} onAdd={onAdd} onOpen={onOpen} track={track} selectedProduct={selectedProduct} setSelectedProduct={setSelectedProduct} onRemove={onRemove} onCheckout={onCheckout} />
}
