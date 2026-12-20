'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { RealAnalytics } from '@/components/RealAnalytics'
import Link from 'next/link'
import { getTheme, getBasicThemes, getAdvancedList, getAdvancedThemes, getPremiumThemes } from '@/lib/storeThemes'
import { DukaanWhatsLoader } from '@/components/DukaanWhatsLoader'
import { PremiumThemeEditor, PreviewFrame } from '@/components/PremiumThemeEditor'
import { BasicTheme } from '@/app/s/[slug]/StorePageClient'
import { StoreLocaleProvider } from '@/lib/storeLocale'
import { OrdersDashboard } from '@/components/OrdersDashboard'

const TILL_ID = '984837533'

type Profile = { id: string; business_name: string; whatsapp_number: string; store_slug: string; store_theme?: string; current_plan?: string; premium_custom?: any; store_language?: 'en' | 'ur'; delivery_enabled?: boolean; delivery_fee?: number; delivery_areas?: string[]; pickup_enabled?: boolean; cod_enabled?: boolean; cod_details?: string; seo_title?: string | null; seo_description?: string | null }
type Product = { id: string; name: string; price: number; image_url: string; image_urls?: string[]; user_id: string }
type Billing = 'monthly' | 'yearly'
type PlanDef = { id: 'basic' | 'advanced' | 'premium'; name: string; monthly: number; yearlyMonthly: number; yearlyTotal: number; products: number; imagesPerProduct: number; advancedAllowed: number | 'all'; premiumAllowed: number | 'all'; stores: number; features: string[] }

/* -------------------- ICONS -------------------- */
const IconHome = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>
const IconThemes = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
const IconProducts = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12" /></svg>
const IconStore = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l1.5-5h15L21 9M3 9h18M3 9v11a1 1 0 0 0 1 1h4v-6h8v6h4a1 1 0 0 0 1-1V9" /></svg>
const IconAnalytics = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18M7 14l4-4 4 4 6-6" /></svg>
const IconOrders = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v15H4zM8 3v4m8-4v4M4 10h16M8 14h3m-3 3h7" /></svg>
const IconBilling = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>
const IconLock = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="10" width="14" height="10" rx="3" /><path d="M8 10V7.5C8 5.3 9.8 3.5 12 3.5C14.2 3.5 16 5.3 16 7.5V10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" /></svg>
const IconCheck = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
const IconUpload = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" /></svg>
const IconPlus = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
const IconExternal = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" /></svg>

const LiveDot = () => (
  <span className="relative flex h-2 w-2">
    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E8FF86] opacity-75" />
    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E8FF86]" />
  </span>
)

/* -------------------- MINI STOREFRONT -------------------- */

function normalizeProductImages(product: any): string[] {
  const raw = product?.image_urls
  if (Array.isArray(raw)) return raw.filter((value: unknown): value is string => typeof value === 'string' && Boolean(value))
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed.filter((value: unknown): value is string => typeof value === 'string' && Boolean(value))
    } catch { return [raw] }
    return [raw]
  }
  return typeof product?.image_url === 'string' && product.image_url ? [product.image_url] : []
}

const money = (n: number) => `Rs. ${Math.round(n).toLocaleString('en-PK')}`
const cn = (...args: (string | false | undefined)[]) => args.filter(Boolean).join(' ')

async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value)
    return
  }
  const field = document.createElement('textarea')
  field.value = value
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.opacity = '0'
  document.body.appendChild(field)
  field.select()
  const copied = document.execCommand('copy')
  field.remove()
  if (!copied) throw new Error('Clipboard is unavailable.')
}

function MiniStorefront({ theme }: { theme: any }) {
  const id = theme?.id || ''
  const c = theme?.colors || {}
  const bg = c.bg || '#F8F7F5'
  const text = c.text || '#0A0A0A'
  const accent = c.accent || '#000'
  const card = c.card || '#ffffff'
  const border = c.border || '#e4e4e7'
  const img1 = 'https://images.unsplash.com/photo-1558655146-d09347e92766?w=200&h=200&fit=crop'
  const img2 = 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=200&h=200&fit=crop'
  const img3 = 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?w=200&h=200&fit=crop'

  if (id === 'spike-premium') {
    return (
      <div className="h-full w-full flex flex-col bg-[#FCFBF9] text-[#0A0A0A] overflow-hidden">
        <div className="h-[14px] bg-black text-[5px] text-white flex items-center justify-center tracking-[0.2em] font-bold">EDITORIAL • MINIMAL BY AAKIF • LUXURY • FREE SHIPPING</div>
        <div className="px-2 py-1.5 flex items-center justify-between border-b border-black/[0.06] bg-white/80 backdrop-blur">
          <div className="text-[7px] font-black tracking-[0.15em]">SPIKE • Shoes Shalwar</div>
          <div className="flex gap-0.5"><div className="w-2 h-2 rounded-full bg-black" /><div className="w-2 h-2 rounded-full bg-zinc-200" /></div>
        </div>
        <div className="px-2 py-2 flex gap-1.5">
          <div className="flex-1">
            <div className="h-3 px-1 bg-black text-white text-[5px] rounded-full inline-flex items-center font-bold">MINIMAL • 2024</div>
            <div className="mt-1 text-[10px] font-black leading-[0.9] tracking-[-0.02em]">Cool and<br/>Aakif style</div>
            <div className="mt-1 text-[5px] text-black/50 leading-[1.2] w-[90%]">Clean lines, intentional whitespace, premium finish.</div>
            <div className="mt-1.5 flex gap-1">
              {['All','Nike','Adidas'].map(b=> <div key={b} className="h-3 px-1.5 bg-black text-white rounded-full text-[5px] font-bold flex items-center">{b}</div>)}
            </div>
          </div>
          <div className="w-[46%] aspect-[4/5] rounded-[10px] overflow-hidden border border-black/10 bg-white"><img src={img1} className="w-full h-full object-cover" alt="" /></div>
        </div>
        <div className="px-2 pb-2 grid grid-cols-3 gap-1 mt-auto">
          {[img1,img2,img3].map((im,i)=><div key={i} className="aspect-square rounded-[6px] overflow-hidden bg-white border"><img src={im} className="w-full h-full object-cover" alt="" /></div>)}
        </div>
      </div>
    )
  }

  if (id === 'shoe-app-premium') {
    return (
      <div className="h-full w-full flex flex-col bg-[#F2F0FF] p-1.5 gap-1 overflow-hidden">
        <div className="h-6 bg-white rounded-[8px] border border-black/5 flex items-center justify-between px-1.5">
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-black text-white rounded-[4px] grid place-items-center text-[6px] font-black">S</div><div className="flex gap-0.5">{['All','Nike'].map(f=> <div key={f} className="h-2.5 px-1 bg-black text-white rounded-full text-[5px] font-bold flex items-center">{f}</div>)}</div></div>
          <div className="w-3 h-3 bg-black rounded-full grid place-items-center text-[5px] text-white">2</div>
        </div>
        <div className="flex-1 grid grid-cols-[28%_1fr_28%] gap-1">
          <div className="bg-[#7C3AED] rounded-[8px] p-1 flex flex-col justify-between text-white">
            <div className="text-[5px] font-black bg-black/20 rounded-full px-1 h-2.5 flex items-center w-fit">BLACK FRIDAY</div>
            <div className="text-[8px] font-black leading-[0.9]">GET UP TO<br/>50% OFF</div>
            <div className="h-3 bg-white text-black rounded-full text-[5px] font-bold grid place-items-center">Shop Sale →</div>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {[img1,img2,img3,img1].map((im,i)=><div key={i} className="aspect-square rounded-[6px] overflow-hidden bg-white border"><img src={im} className="w-full h-full object-cover" alt="" /></div>)}
          </div>
          <div className="bg-black rounded-[8px] p-1 flex flex-col text-white">
            <div className="text-[6px] font-bold leading-[1.1]">Free Shipping<br/>+ 7 Days Return</div>
            <div className="mt-1 text-[4px] text-white/50">Early access</div>
            <div className="mt-auto h-3 bg-white text-black rounded-full text-[4px] font-bold grid place-items-center">Join Premium</div>
          </div>
        </div>
      </div>
    )
  }

  if (id === 'trenzo-luxury') {
    return (
      <div className="h-full w-full bg-[#0A0A0A] text-white p-1.5 flex flex-col overflow-hidden">
        <div className="flex justify-between items-center"><div className="text-[6px] font-black tracking-[0.2em]">✦ TRENZO • LUXURY</div><div className="w-3 h-1.5 bg-white/10 rounded-full" /></div>
        <div className="mt-1 flex gap-1.5">
          <div className="flex-1">
            <div className="text-[5px] tracking-[0.2em] text-white/40">EST. 2018 • LUXURY CURATED</div>
            <div className="mt-1 text-[11px] font-[300] leading-[0.9] font-serif">A reflection<br/>of personal<br/>styling</div>
            <div className="mt-2 h-3 px-1.5 border border-white/20 rounded-full text-[5px] flex items-center w-fit">Explore Collection →</div>
          </div>
          <div className="w-[46%] aspect-[4/5] rounded-[14px] overflow-hidden border border-white/10 relative bg-[#141414]"><img src={img2} className="w-full h-full object-cover opacity-90" alt="" /><div className="absolute top-1 left-1 h-2 px-1 bg-white text-black rounded-full text-[4px] font-bold grid place-items-center">FEATURED • NEW</div><div className="absolute bottom-1 right-1 w-5 h-5 bg-white text-black rounded-full grid place-items-center text-[6px] font-black">✦</div></div>
        </div>
        <div className="mt-auto grid grid-cols-3 gap-1">
          {['Craftsmanship','Heritage','Sustainability'].map(t=> <div key={t} className="h-6 bg-[#141414] border border-white/10 rounded-[6px] px-1 flex flex-col justify-center"><div className="text-[5px] font-bold">{t}</div><div className="text-[3.5px] text-white/40 truncate">Hand-stitched</div></div>)}
        </div>
      </div>
    )
  }

  if (id === 'sleek-beige') {
    return (
      <div className="h-full w-full bg-[#F5F1EB] text-[#0A0A0A] p-1.5 flex flex-col overflow-hidden">
        <div className="h-2.5 bg-black text-[#E8FF86] text-[4px] flex items-center justify-center font-bold tracking-[0.2em]">FREE SHIPPING • NEW DROP • COD • PREMIUM BEIGE</div>
        <div className="mt-1 flex justify-between items-center"><div className="text-[6px] font-black tracking-[0.2em]">BEIGE • Studio</div><div className="h-3 px-1 bg-black text-white rounded-full text-[5px] flex items-center">Cart (2)</div></div>
        <div className="mt-1 flex gap-1.5">
          <div className="flex-1">
            <div className="h-2.5 px-1 bg-white border rounded-full text-[4px] font-bold inline-flex items-center">EDITORIAL • BEIGE • 2024</div>
            <div className="mt-1 text-[10px] font-black leading-[0.9]">Warm minimal<br/>luxury, everyday<br/>icon.</div>
            <div className="mt-1 h-3 px-2 bg-black text-white rounded-full text-[5px] font-bold flex items-center w-fit">Shop Beige →</div>
          </div>
          <div className="w-[44%] aspect-[4/5] rounded-[14px] overflow-hidden border shadow-[0_8px_16px_rgba(0,0,0,0.08)] bg-white"><img src={img1} className="w-full h-full object-cover" alt="" /></div>
        </div>
        <div className="mt-auto grid grid-cols-3 gap-1">{[img1,img2,img3].map((im,i)=><div key={i} className="aspect-square rounded-[5px] overflow-hidden bg-white border"><img src={im} className="w-full h-full object-cover" alt="" /></div>)}</div>
      </div>
    )
  }

  if (id === 'sleek-dark') {
    return (
      <div className="h-full w-full bg-[#0A0A0A] text-white p-1.5 flex flex-col overflow-hidden">
        <div className="h-2.5 bg-[#E8FF86] text-black text-[4px] flex items-center justify-center font-bold tracking-[0.2em]">DARK MODE • LUXURY • FREE SHIPPING • COD</div>
        <div className="mt-1 flex justify-between items-center"><div className="text-[6px] font-black tracking-[0.2em]">DARK • Studio</div><div className="h-3 px-1 bg-white text-black rounded-full text-[5px] flex items-center">Cart (2)</div></div>
        <div className="mt-1 flex gap-1.5">
          <div className="flex-1">
            <div className="h-2.5 px-1 bg-white/10 border border-white/20 rounded-full text-[4px] font-bold inline-flex items-center">NOIR • DARK • 2024</div>
            <div className="mt-1 text-[10px] font-black leading-[0.9]">Noir luxury,<br/>midnight<br/>icon.</div>
            <div className="mt-1 h-3 px-2 bg-white text-black rounded-full text-[5px] font-bold flex items-center w-fit">Shop Dark →</div>
          </div>
          <div className="w-[44%] aspect-[4/5] rounded-[14px] overflow-hidden border border-white/10 bg-[#141414]"><img src={img2} className="w-full h-full object-cover" alt="" /></div>
        </div>
        <div className="mt-auto grid grid-cols-3 gap-1">{[img1,img2,img3].map((im,i)=><div key={i} className="aspect-square rounded-[5px] overflow-hidden bg-[#141414] border border-white/10"><img src={im} className="w-full h-full object-cover" alt="" /></div>)}</div>
      </div>
    )
  }

  if (id === 'sleek-editorial') {
    return (
      <div className="h-full w-full bg-[#FCFBF9] text-[#0A0A0A] p-1.5 flex flex-col overflow-hidden">
        <div className="h-2.5 bg-black text-white text-[4px] flex items-center justify-center font-bold tracking-[0.2em]">EDITORIAL • MINIMAL • LUXURY • FREE SHIPPING</div>
        <div className="mt-1 flex justify-between items-center"><div className="text-[6px] font-black tracking-[0.2em]">EDITORIAL • Studio <span className="ml-1 h-2 px-1 bg-black text-white rounded-full text-[3px]">PREMIUM • EDITORIAL</span></div><div className="w-2 h-2 bg-black rounded-full" /></div>
        <div className="mt-1 flex gap-1.5">
          <div className="flex-1">
            <div className="h-2.5 px-1 bg-white border rounded-full text-[4px] font-bold inline-flex items-center">MINIMAL • 2024</div>
            <div className="mt-1 text-[11px] font-black leading-[0.85] tracking-[-0.02em]">Cool and<br/>Aakif style</div>
            <div className="mt-1 text-[5px] text-black/50">Clean lines, intentional whitespace, premium finish.</div>
            <div className="mt-1 h-3 px-2 bg-black text-white rounded-full text-[5px] font-bold flex items-center w-fit">Shop Editorial →</div>
          </div>
          <div className="w-[44%] aspect-[4/5] rounded-[14px] overflow-hidden border bg-white"><img src={img1} className="w-full h-full object-cover" alt="" /></div>
        </div>
      </div>
    )
  }

  if (id === 'noir-gilt') {
    return (
      <div className="h-full w-full flex flex-col overflow-hidden bg-[#0C0A07] text-[#F4EBD6]">
        <div className="border-b border-[#B79A62]/50 py-1 text-center text-[4px] uppercase tracking-[.24em] text-[#D8C59B]">THE SIGNATURE EDIT • SELECTED PIECES</div>
        <div className="flex items-center justify-between px-2 py-1.5"><span className="font-serif text-[10px] italic text-[#C8A96B]">N/G</span><b className="text-[5px] tracking-[.2em]">NOIR &amp; GILT</b><span className="text-[5px] text-[#D8C59B]">BAG · 2</span></div>
        <div className="grid flex-1 grid-cols-2 items-center gap-2 px-2 py-2"><div><div className="text-[4px] uppercase tracking-[.2em] text-[#C8A96B]">A STUDY IN CONTRAST</div><div className="mt-1 font-serif text-[13px] leading-[.95]">Quiet luxury,<br/><i className="text-[#C8A96B]">made personal.</i></div><div className="mt-2 h-4 w-20 bg-[#C8A96B]"/></div><div className="relative border border-[#C8A96B]/60 p-1"><img src={img1} className="aspect-[4/5] w-full object-cover opacity-85" alt=""/><span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-[#C8A96B] font-serif text-[6px] italic text-black">N/G</span></div></div>
        <div className="grid grid-cols-3 gap-1 border-t border-[#B79A62]/30 p-2">{[img1,img2,img3].map((im,i)=><div key={i} className="border border-[#B79A62]/40 bg-[#14110C] p-1"><img src={im} className="aspect-[4/5] w-full object-cover" alt=""/><div className="mt-1 h-1 w-1/2 bg-[#C8A96B]"/></div>)}</div>
      </div>
    )
  }

  if (id === 'saffron-table') {
    return (
      <div className="h-full w-full flex flex-col overflow-hidden bg-[#F8F0E3] text-[#291B16]">
        <div className="h-3 bg-[#291B16] text-center text-[4px] font-bold tracking-[.18em] text-[#F8E7CA]">FRESHLY MADE • ORDER ON WHATSAPP</div>
        <div className="flex items-center justify-between border-b border-[#E6D7C3] px-2 py-1"><b className="text-[6px]">✿ SAFFRON TABLE</b><span className="rounded-full bg-[#291B16] px-1.5 py-1 text-[4px] text-white">BAG · 2</span></div>
        <div className="relative mx-2 mt-2 flex-1 overflow-hidden rounded-t-[45%] bg-[#E6D7C3]"><img src={img1} className="h-full w-full object-cover" alt=""/><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2 pt-5 text-white"><div className="text-[4px] uppercase tracking-[.2em]">FROM OUR KITCHEN</div><div className="mt-0.5 text-[10px] font-bold">Good food,<br/>shared well.</div></div></div>
        <div className="grid grid-cols-3 gap-1 p-2">{[img1,img2,img3].map((im,i)=><div key={i} className="overflow-hidden rounded-lg border border-[#E6D7C3] bg-white"><img src={im} className="aspect-square w-full object-cover" alt=""/><div className="p-1 text-[4px] font-bold">Fresh pick · Rs.</div></div>)}</div>
      </div>
    )
  }

  if (id === 'atelier-bloom') {
    return (
      <div className="h-full w-full flex flex-col overflow-hidden bg-[#F4EFE9] text-[#2B3327]">
        <div className="py-1 text-center text-[4px] uppercase tracking-[.2em] text-[#718463]">SMALL BATCH • NATURAL MATERIALS</div>
        <div className="flex items-center justify-between border-y border-[#D7D2C6] px-2 py-1.5"><span className="font-serif text-[10px] italic text-[#718463]">a.</span><b className="text-[5px] tracking-[.18em]">ATELIER BLOOM</b><span className="text-[5px]">BAG · 2</span></div>
        <div className="grid flex-1 grid-cols-2 items-center gap-1 p-2"><div><div className="text-[4px] uppercase tracking-[.15em] text-[#718463]">A SLOWER KIND OF BEAUTY</div><div className="mt-1 font-serif text-[12px] leading-[.95]">Made by hand.<br/><i className="text-[#718463]">Made to last.</i></div><div className="mt-1 h-3 w-14 rounded-full bg-[#718463]"/></div><div className="overflow-hidden rounded-t-[999px] border border-[#AAB69B]"><img src={img1} className="aspect-[4/5] w-full object-cover" alt=""/></div></div>
        <div className="grid grid-cols-3 gap-1 border-t border-[#D7D2C6] p-2">{[img1,img2,img3].map((im,i)=><div key={i} className="overflow-hidden rounded-t-[999px]"><img src={im} className="aspect-[4/5] w-full object-cover" alt=""/></div>)}</div>
      </div>
    )
  }

  if (id === 'mono-market') {
    return (
      <div className="h-full w-full flex flex-col overflow-hidden bg-[#F3F3EF] text-black">
        <div className="bg-[#D9FF3F] py-1 text-center font-mono text-[4px] font-bold tracking-[.15em]">DROP 01 — LIMITED RELEASE</div>
        <div className="flex items-center justify-between border-b-2 border-black px-2 py-1.5 font-mono text-[6px] font-bold"><span>MONO / MARKET</span><span>♡　BAG 02</span></div>
        <div className="m-1.5 flex flex-1 flex-col justify-between border-2 border-black bg-[#111] p-2 text-white"><div className="text-[4px] font-mono text-[#D9FF3F]">DROP 001 / 2026</div><div className="text-[16px] font-black uppercase leading-[.83] tracking-[-.08em]">Less noise.<br/><span className="text-[#D9FF3F]">Better gear.</span></div><div className="border-t border-white/30 pt-1 font-mono text-[4px] uppercase">CURATED GOODS / LOCAL DELIVERY</div></div>
        <div className="grid grid-cols-3 gap-1 p-1.5">{[img1,img2,img3].map((im,i)=><div key={i} className="border-2 border-black bg-white p-1"><img src={im} className="aspect-square w-full object-cover" alt=""/><div className="mt-1 h-1 bg-[#D9FF3F]"/></div>)}</div>
      </div>
    )
  }

  if (id === 'kicks-3d') {
    return (
      <div className="h-full w-full flex flex-col overflow-hidden bg-[#131313] text-white font-black italic">
        <div className="bg-[#9bdc28] text-black py-1 text-center text-[4px] tracking-[.18em]">NEW DROP • 3D PREVIEW • COD</div>
        <div className="flex items-center justify-between border-b border-white/10 px-2 py-1.5 text-[6px]"><span>KICKS/3D</span><span>♡　BAG</span></div>
        <div className="flex-1 relative">
          <div className="absolute inset-3 rounded-[20px]" style={{ background: 'radial-gradient(ellipse at right top, #9bdc28ed 0%, #232323 47%, #232323 100%)' }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[32%] aspect-square rounded-full bg-white shadow-[0_10px_25px_-5px_rgba(0,0,0,0.55)]" />
          <div className="absolute inset-0 flex items-center justify-center rotate-[-15deg]"><img src={img1} alt="" className="w-[70%] object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.6)]" /></div>
          <div className="absolute bottom-3 left-0 right-0 text-center"><div className="text-[6px]">KICKS/3D</div><div className="mt-1 mx-auto w-1/2 h-4 rounded-full bg-[#9bdc28] text-black grid place-items-center text-[4px] not-italic font-black tracking-widest">ADD TO BAG</div></div>
        </div>
        <div className="grid grid-cols-3 gap-1 p-1.5">{[img2,img3,img1].map((im,i)=><div key={i} className="relative rounded-[14px] overflow-hidden" style={{ background: ['radial-gradient(ellipse at right top,#1da3c3ed 0%,#232323 47%,#232323 100%)','radial-gradient(ellipse at right top,#eb0e2fed 0%,#232323 47%,#232323 100%)','radial-gradient(ellipse at right top,#b026ffed 0%,#232323 47%,#232323 100%)'][i] }}><div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[45%] aspect-square rounded-full bg-white" /><img src={im} alt="" className="relative w-full h-full object-contain p-2 rotate-[-15deg]"/></div>)}</div>
      </div>
    )
  }

  if (id === 'vert-slide') {
    return (
      <div className="h-full w-full flex flex-col overflow-hidden bg-[#FAF8F4] text-[#161616]">
        <div className="bg-[#161616] text-white py-1 overflow-hidden">
          <div className="flex whitespace-nowrap gap-4 text-[4px] font-bold tracking-[0.2em] animate-[marquee_12s_linear_infinite]"><span>NEW ARRIVALS ● FREE SHIPPING ● CASH ON DELIVERY ● </span><span>NEW ARRIVALS ● FREE SHIPPING ● CASH ON DELIVERY ● </span></div>
        </div>
        <div className="flex items-center justify-between border-b border-[#E8E4DC] px-2 py-1.5 text-[6px] font-bold"><span>VERTEX</span><span className="flex gap-1.5"><span>♡</span><span>BAG (0)</span></span></div>
        <div className="flex-1 relative flex items-center justify-center p-3">
          {/* pastel card with vertical tab visible on left */}
          <div className="relative w-[70%] h-[82%] rounded-2xl overflow-hidden" style={{ background: 'linear-gradient(160deg,#ffcdb9,#FFE8DF)' }}>
            <div className="absolute top-0 left-0 w-[18%] h-full bg-[#161616] text-white flex items-center justify-center" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
              <span className="text-[4.5px] font-bold tracking-[0.15em]">COTTON TEE</span>
            </div>
            <div className="absolute top-1.5 right-1.5 w-3 h-3 rounded-full bg-white/70 grid place-items-center text-[6px]">♡</div>
            <div className="absolute inset-0 flex items-center justify-center pl-[18%]"><img src={img1} alt="" className="w-[70%] object-contain rotate-[22deg] drop-shadow-[0_8px_10px_rgba(22,22,22,0.18)]" /></div>
            <div className="absolute bottom-2 left-[18%] right-2 flex items-center justify-between pl-2">
              <div><div className="text-[6px] font-bold">Rs. 2,490</div><div className="text-[3.5px] uppercase tracking-[.16em] opacity-60">Tops</div></div>
              <div className="h-3 px-1.5 rounded-full bg-[#161616] text-white text-[4px] font-bold grid place-items-center">Add +</div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1 p-1.5">
          {[
            { bg: 'linear-gradient(160deg,#c7ecf7,#E3F8FF)', text: '#0b3a4a' },
            { bg: 'linear-gradient(160deg,#c9dbb3,#E7F0DE)', text: '#334d1f' },
            { bg: 'linear-gradient(160deg,#ddc3ed,#F0E3F7)', text: '#4a2569' },
          ].map((v,i)=>(
            <div key={i} className="relative aspect-square rounded-xl overflow-hidden" style={{ background: v.bg }}>
              <div className="absolute top-1 left-0 w-[18%] h-full bg-[#161616]/90" />
              <div className="absolute inset-0 flex items-center justify-center pl-[18%]"><img src={[img2,img3,img1][i]} alt="" className="w-[65%] object-contain rotate-[20deg]" /></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="h-full w-full flex flex-col overflow-hidden" style={{ background: bg }}>
      <div className="h-2 w-full" style={{ background: accent }} />
      <div className="px-2 py-1.5 flex items-center justify-between" style={{ background: card, borderBottom: `1px solid ${border}` }}>
        <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full" style={{ background: accent }} /><div className="text-[6px] font-black tracking-[0.15em]" style={{ color: text }}>{theme?.name?.toUpperCase()}</div></div>
        <div className="w-3 h-1.5 rounded-full opacity-30" style={{ background: text }} />
      </div>
      <div className="flex-1 p-1.5 grid grid-cols-3 gap-1">
        {[img1,img2,img3].map((im,i)=> (
          <div key={i} className="rounded-[6px] overflow-hidden flex flex-col" style={{ background: card, border: `1px solid ${border}` }}>
            <div className="flex-1 overflow-hidden"><img src={im} className="w-full h-full object-cover" alt="" /></div>
            <div className="h-3 px-1 flex flex-col justify-center"><div className="h-0.5 w-full rounded" style={{ background: text, opacity: 0.3 }} /><div className="mt-0.5 h-0.5 w-2/3 rounded" style={{ background: accent }} /></div>
          </div>
        ))}
      </div>
      <div className="h-2.5 mx-1.5 mb-1.5 rounded-full" style={{ background: accent }} />
    </div>
  )
}


const THEME_PREVIEW_CATALOGS: Record<string, { name: string; category: string; products: Array<{ name: string; price: number; image_url: string; category: string }> }> = {
  clothing: { name: 'Studio Noor', category: 'Clothing', products: [
    { name: 'Everyday Linen Set', price: 4200, image_url: 'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=720&q=80', category: 'New arrivals' },
    { name: 'Cotton Kurta', price: 2850, image_url: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=720&q=80', category: 'Clothing' },
    { name: 'Woven Crossbody', price: 1950, image_url: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=720&q=80', category: 'Accessories' },
  ] },
  shoes: { name: 'Street Sole', category: 'Shoes', products: [
    { name: 'Cloud Runner', price: 5900, image_url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=720&q=80', category: 'Sneakers' },
    { name: 'Classic Leather', price: 7200, image_url: 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=720&q=80', category: 'Leather' },
    { name: 'Everyday Low', price: 4800, image_url: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=720&q=80', category: 'Sneakers' },
  ] },
  food: { name: 'Saffron & Crumb', category: 'Food', products: [
    { name: 'Pistachio Cake', price: 1800, image_url: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=720&q=80', category: 'Bakery' },
    { name: 'Sourdough Loaf', price: 850, image_url: 'https://images.unsplash.com/photo-1585478259715-876acc5be8eb?auto=format&fit=crop&w=720&q=80', category: 'Fresh daily' },
    { name: 'Saffron Latte', price: 620, image_url: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=720&q=80', category: 'Drinks' },
  ] },
  tech: { name: 'Mono Supply', category: 'Technology', products: [
    { name: 'Studio Headphones', price: 8900, image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=720&q=80', category: 'Audio' },
    { name: 'Pocket Speaker', price: 5200, image_url: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=720&q=80', category: 'Audio' },
    { name: 'Everyday Camera', price: 14900, image_url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=720&q=80', category: 'Gear' },
  ] },
}

function ActualThemeMock({ theme }: { theme: any }) {
  const [cart, setCart] = useState<any[]>([])
  const [showCart, setShowCart] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  const category = theme.id.includes('food') || theme.id.includes('bakery') || theme.id.includes('organic') ? 'food'
    : theme.id.includes('tech') || theme.id.includes('gadget') || theme.id.includes('electro') ? 'tech'
    : theme.id.includes('shoe') ? 'shoes' : 'clothing'
  const catalog = THEME_PREVIEW_CATALOGS[category]
  const products = catalog.products.map((product, index) => ({ ...product, id: `preview-${theme.id}-${index}`, user_id: 'preview', stock: 12, sizes: [], colors: [], image_urls: [product.image_url] }))
  const profile = { id: 'preview', business_name: catalog.name, store_slug: 'preview-store', whatsapp_number: '923001234567', store_theme: theme.id, current_plan: theme.tier === 'basic' ? 'basic' : 'advanced', store_growth_ready: false, delivery_enabled: false, pickup_enabled: true }
  return (
    <StoreLocaleProvider initialLanguage="en">
      <div data-theme-exempt>
      <BasicTheme
        profile={profile}
        products={products}
        cart={cart}
        onAdd={(product: any, quantity = 1) => setCart(current => [...current, ...Array.from({ length: quantity }, () => product)])}
        onOpen={setSelectedProduct}
        onRemove={(index: number) => setCart(current => current.filter((_, itemIndex) => itemIndex !== index))}
        setShowCart={setShowCart}
        showCart={showCart}
        selectedProduct={selectedProduct}
        setSelectedProduct={setSelectedProduct}
        onCheckout={() => setShowCart(false)}
        track={async () => {}}
        previewMode
      />
      </div>
    </StoreLocaleProvider>
  )
}

/* -------------------- EXTRA ICONS -------------------- */
const IconX = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
const IconCopy = ({ c = '' }) => <svg className={c} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>

const Spinner = ({ c = 'w-3.5 h-3.5' }) => (
  <svg className={`${c} animate-spin`} viewBox="0 0 24 24" fill="none" aria-hidden>
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
)

/* -------------------- DESIGN TOKENS -------------------- */
const UI = {
  card: 'dw-spot-card relative bg-white border border-zinc-200/80 rounded-2xl p-5 md:p-6',
  input: 'w-full h-11 px-3.5 rounded-xl border border-zinc-200/80 bg-white text-[13.5px] text-zinc-900 placeholder:text-zinc-400 outline-none transition-[border-color,box-shadow] focus:border-zinc-900 focus:ring-4 focus:ring-[#E8FF86]/70',
  chipMono: 'font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-zinc-100 border border-zinc-200/80 text-zinc-700',
  focus: 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFAF9]',
}
const BTN = 'dw-btn dw-ripple relative overflow-hidden inline-flex items-center justify-center gap-2 shrink-0 rounded-full font-semibold tracking-[-0.01em] whitespace-nowrap cursor-pointer select-none transition-all active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFAF9]'
const BTN_DARK = `${BTN} dw-shine dw-magnet bg-[#0A0A0A] text-white hover:bg-zinc-800 hover:shadow-[0_14px_28px_-12px_rgba(10,10,10,0.65)]`
const BTN_LIGHT = `${BTN} bg-white text-zinc-900 border border-zinc-200/80 hover:bg-zinc-50 hover:border-zinc-400 hover:shadow-[0_10px_22px_-14px_rgba(10,10,10,0.35)]`
const BTN_LIME = `${BTN} dw-shine dw-magnet bg-[#E8FF86] text-black hover:brightness-95 hover:shadow-[0_14px_30px_-10px_rgba(232,255,134,0.9)]`

/* -------------------- SMALL PRIMITIVES -------------------- */
/* -------------------- SCALED PREVIEW (real storefronts for Basic and Advanced) -------------------- */
function ScaledPreview({ theme, baseW = 240 }: { theme: any; baseW?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const s = box.w ? box.w / baseW : 0
  const isRealStorefront = theme?.tier === 'basic' || theme?.tier === 'advanced'
  // Show the top of a real storefront page (header, hero, and the start of its collection),
  // rather than squeezing the whole shop into the thumbnail's shallow aspect ratio.
  const baseH = s ? Math.max(box.h / s, isRealStorefront ? baseW * 1.55 : 0) : 0
  return (
    <div ref={ref} data-theme-exempt className="absolute inset-0 overflow-hidden">
      {s > 0 && (
        <div className="pointer-events-none" style={{ width: baseW, height: baseH, transform: `scale(${s})`, transformOrigin: 'top left' }}>
          {isRealStorefront ? (
            <PreviewFrame key={theme.id} width={baseW} height={baseH} title={`${theme.name} storefront preview`} hideScrollbar tabIndex={-1}>
              <ActualThemeMock theme={theme} />
            </PreviewFrame>
          ) : <MiniStorefront theme={theme} />}
        </div>
      )}
    </div>
  )
}

/* -------------------- MOTION HELPERS -------------------- */
function CountUp({ value, duration = 800 }: { value: number; duration?: number }) {
  const [n, setN] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setN(value); from.current = value; return }
    const a = from.current
    const start = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration)
      const e = 1 - Math.pow(1 - p, 4)
      setN(Math.round(a + (value - a) * e))
      if (p < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return <>{n}</>
}

function Confetti() {
  const bits = Array.from({ length: 18 }, (_, i) => i)
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {bits.map(i => (
        <span
          key={i}
          className="dw-confetti"
          style={{ ['--a' as any]: `${(i / bits.length) * 360 + (i % 2 ? 11 : 0)}deg`, ['--d' as any]: `${78 + (i % 3) * 30}px`, animationDelay: `${180 + (i % 4) * 45}ms`, background: i % 3 === 0 ? '#ffffff' : '#E8FF86' }}
        />
      ))}
    </div>
  )
}

function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 mb-6 md:mb-8">
      <div className="min-w-0">
        <h1 className="text-[30px] md:text-[40px] font-extrabold tracking-[-0.03em] leading-[1.02]">{title}</h1>
        {subtitle && <p className="text-[13px] md:text-[14px] text-zinc-500 mt-2 max-w-xl leading-relaxed">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  )
}

function SectionHead({ title, meta, action }: { title: string; meta?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4 md:mb-5">
      <div className="flex items-baseline gap-2.5 min-w-0 flex-wrap">
        <h3 className="text-[15px] font-semibold tracking-[-0.02em]">{title}</h3>
        {meta && <span className="font-mono text-[11.5px] text-zinc-500">{meta}</span>}
      </div>
      {action}
    </div>
  )
}

function Field({ label, hint, className = '', children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-[12px] font-medium text-zinc-600 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[11.5px] text-zinc-400 mt-1.5">{hint}</span>}
    </label>
  )
}

function BrowserFrame({ url, tone = 'light', theme, tall = false }: { url: string; tone?: 'light' | 'dark'; theme: any; tall?: boolean }) {
  const dark = tone === 'dark'
  return (
    <div className={`rounded-xl overflow-hidden border ${dark ? 'border-white/10 bg-[#18181B] shadow-[0_28px_60px_-24px_rgba(0,0,0,0.9)]' : 'border-zinc-200/80 bg-white'}`}>
      <div className={`flex items-center gap-2 h-8 px-3 border-b ${dark ? 'border-white/10' : 'border-zinc-200/80 bg-zinc-50'}`}>
        <div className="flex gap-1">
          {[0, 1, 2].map(i => <span key={i} className={`w-1.5 h-1.5 rounded-full ${dark ? 'bg-white/20' : 'bg-zinc-300'}`} />)}
        </div>
        <div className={`flex-1 min-w-0 truncate font-mono text-[10px] text-center ${dark ? 'text-white/45' : 'text-zinc-400'}`}>{url}</div>
        <div className="w-[22px]" />
      </div>
      <div className={`relative overflow-hidden ${tall ? 'aspect-[8/9]' : 'aspect-[4/3]'}`}><ScaledPreview theme={theme} baseW={tall ? 240 : 300} /></div>
    </div>
  )
}

function ThemeTile({ t, active, locked, label, lockPrice, onSelect }: { t: any; active: boolean; locked: boolean; label: string; lockPrice?: string; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      onMouseMove={(e) => {
        const el = e.currentTarget
        const r = el.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width
        const y = (e.clientY - r.top) / r.height
        el.style.setProperty('--ry', `${((x - 0.5) * 9).toFixed(2)}deg`)
        el.style.setProperty('--rx', `${((0.5 - y) * 9).toFixed(2)}deg`)
        el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`)
        el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`)
      }}
      onMouseLeave={(e) => { e.currentTarget.style.setProperty('--rx', '0deg'); e.currentTarget.style.setProperty('--ry', '0deg') }}
      className={`dw-tilt group relative text-left w-full bg-white rounded-2xl overflow-hidden border cursor-pointer ${UI.focus} ${active ? 'border-zinc-900 shadow-[0_0_0_1px_#0A0A0A,0_0_0_5px_#E8FF86]' : 'border-zinc-200/80 hover:border-zinc-400 hover:shadow-[0_22px_40px_-22px_rgba(10,10,10,0.35)]'}`}
    >
      <div className="aspect-[4/3] relative overflow-hidden border-b border-zinc-200/80">
        <ScaledPreview theme={t} />
        {locked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 backdrop-blur-md bg-white/70">
            <div className="dw-lock w-9 h-9 rounded-xl bg-[#0A0A0A] flex items-center justify-center"><IconLock c="w-4 h-4 text-[#E8FF86]" /></div>
            <div className="text-[11.5px] font-semibold tracking-[-0.01em] text-zinc-900">Locked</div>
            {lockPrice && <div className="font-mono text-[10px] text-zinc-500">{lockPrice}</div>}
          </div>
        )}
      </div>
      <div className="p-3.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold text-[13px] tracking-[-0.015em] truncate">{t.name}</div>
          <div className="text-[11.5px] text-zinc-400 mt-0.5 capitalize">{label}</div>
        </div>
        {active && !locked && (
          <span className="shrink-0 inline-flex items-center gap-1.5 h-5 px-2 rounded-full bg-[#E8FF86] text-black text-[10.5px] font-bold">
            <span className="w-1 h-1 rounded-full bg-black" />Active
          </span>
        )}
      </div>
    </button>
  )
}

const paymentStatusUI = (s: string) =>
  s === 'pending'
    ? { chip: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500 animate-pulse', label: 'Pending', right: 'Verifying', rightCls: 'text-zinc-500' }
    : s === 'approved'
      ? { chip: 'bg-[#0A0A0A] text-white border-[#0A0A0A]', dot: 'bg-[#E8FF86]', label: 'Approved', right: 'Active', rightCls: 'text-emerald-600' }
      : { chip: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500', label: 'Rejected', right: 'Rejected', rightCls: 'text-red-600' }

/* -------------------- PRODUCT CARD -------------------- */
function PremiumProductCard({ p, onEdit, onDelete, imageLimit }: { p: any; onEdit: (p: any) => void; onDelete: (id: string) => void; imageLimit: number }) {
  const [idx, setIdx] = useState(0)
  const [hovering, setHovering] = useState(false)
  const images = (() => {
    if (p.image_urls && Array.isArray(p.image_urls) && p.image_urls.length > 0) return p.image_urls
    if (typeof p.image_urls === 'string') { try { const pa = JSON.parse(p.image_urls); if (Array.isArray(pa)) return pa } catch { } return [p.image_urls] }
    if (p.image_url) return [p.image_url]
    return []
  })()

  useEffect(() => {
    if (!hovering || images.length <= 1) return
    const interval = setInterval(() => setIdx(prev => (prev + 1) % images.length), 2000)
    return () => clearInterval(interval)
  }, [hovering, images.length])

  return (
    <div
      className="group bg-white border border-zinc-200/80 rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-zinc-400 hover:shadow-[0_24px_44px_-22px_rgba(10,10,10,0.4)]"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      <div className="relative aspect-square bg-[#F4F4F2] overflow-hidden">
        {images.length > 1 && <img src={images[(idx - 1 + images.length) % images.length]} className="absolute inset-0 w-full h-full object-cover opacity-0" alt="" />}
        {images.length > 0 ? (
          <img src={images[idx]} alt={p.name} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-zinc-400 text-[11px]">No image</div>
        )}
        {images.length > 1 && (
          <>
            <div className="absolute top-2.5 left-2.5 bg-black/55 backdrop-blur-md text-white font-mono text-[10px] px-2 h-6 rounded-full inline-flex items-center">
              {idx + 1}/{images.length}{hovering ? ' · auto' : ''}
            </div>
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex gap-1">
              {images.map((_: any, i: number) => (
                <div key={i} className={`h-1 rounded-full transition-all ${i === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/50'}`} />
              ))}
            </div>
          </>
        )}
        {imageLimit !== 999999 && images.length >= imageLimit && (
          <div className="absolute top-2.5 right-2.5 bg-amber-100 border border-amber-200 text-amber-800 text-[10px] px-2 h-6 inline-flex items-center rounded-full font-semibold">Max {imageLimit}</div>
        )}
      </div>
      <div className="p-4">
        <div className="font-semibold text-[13.5px] tracking-[-0.015em] truncate">{p.name}</div>
        <div className="flex items-center justify-between mt-1.5">
          <span className="font-extrabold text-[15px] tracking-[-0.03em] tabular-nums">Rs. {Number(p.price).toLocaleString()}</span>
          <span className="font-mono text-[10.5px] text-zinc-400">{images.length} img</span>
        </div>
        <div className="mt-3.5 flex gap-1.5">
          <button type="button" onClick={() => onEdit(p)} className={`${BTN_DARK} flex-1 h-9 text-[12px]`}>Edit</button>
          <button type="button" aria-label="Delete product" title="Delete this product" onClick={() => onDelete(p.id)} className={`${BTN_LIGHT} w-9 h-9 !p-0 text-zinc-500 hover:!border-red-300 hover:!text-red-600 hover:!bg-red-50`}>
            <IconX c="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}

/* -------------------- MAIN DASHBOARD -------------------- */
export default function Dashboard() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [premiumCustom, setPremiumCustom] = useState<any>({})
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [businessName, setBusinessName] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [storeLanguage, setStoreLanguage] = useState<'en' | 'ur'>('en')
  const [deliveryEnabled, setDeliveryEnabled] = useState(false)
  const [deliveryFee, setDeliveryFee] = useState('0')
  const [deliveryAreas, setDeliveryAreas] = useState('')
  const [pickupEnabled, setPickupEnabled] = useState(true)
  const [codEnabled, setCodEnabled] = useState(true)
  const [codDetails, setCodDetails] = useState('Cash on delivery details are confirmed on WhatsApp.')
  const [seoTitle, setSeoTitle] = useState('')
  const [seoDescription, setSeoDescription] = useState('')
  const [slug, setSlug] = useState('')
  const [theme, setTheme] = useState('clothing-noor')
  const [saved, setSaved] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [prodName, setProdName] = useState('')
  const [prodPrice, setProdPrice] = useState('')
  const [prodDesc, setProdDesc] = useState('')
  const [prodCategory, setProdCategory] = useState('General')
  const [prodStock, setProdStock] = useState('100')
  const [prodSizes, setProdSizes] = useState('')
  const [prodColors, setProdColors] = useState('')
  const [prodOrigPrice, setProdOrigPrice] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [existingImages, setExistingImages] = useState<string[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [activeTab, setActiveTab] = useState<'overview' | 'store' | 'themes' | 'products' | 'orders' | 'analytics' | 'payments'>('overview')
  const [ordersCount, setOrdersCount] = useState(0)
  const [newOrdersCount, setNewOrdersCount] = useState(0)
  const [totalRevenue, setTotalRevenue] = useState(0)
  const [selectedPlan, setSelectedPlan] = useState<PlanDef | null>(null)
  const [billing, setBilling] = useState<Billing>('monthly')
  const [txnId, setTxnId] = useState('')
  const [purchasing, setPurchasing] = useState(false)
  const [copiedTill, setCopiedTill] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [myPayments, setMyPayments] = useState<any[]>([])
  const [showStatusModal, setShowStatusModal] = useState<null | { type: 'approved' | 'rejected', payment: any }>(null)
  const [justSubmitted, setJustSubmitted] = useState<any>(null)

  const plans: PlanDef[] = [
    { id: 'basic', name: 'Basic', monthly: 0, yearlyMonthly: 0, yearlyTotal: 0, products: 5, imagesPerProduct: 1, advancedAllowed: 3, premiumAllowed: 0, stores: 1, features: ['5 Products', '1 Image / product', 'All 3 Basic Themes', '3 of 8 Advanced Themes', 'COD Only', 'Watermark'] },
    { id: 'advanced', name: 'Advanced', monthly: 899, yearlyMonthly: 699, yearlyTotal: 8388, products: 25, imagesPerProduct: 5, advancedAllowed: 8, premiumAllowed: 0, stores: 3, features: ['25 Products', '5 Images / product', 'All 3 Basic Themes', 'All 8 Advanced Themes', 'Premium themes locked', 'Orders Dashboard', 'Delivery areas, fees, pickup & COD'] },
    { id: 'premium', name: 'Premium', monthly: 2999, yearlyMonthly: 2499, yearlyTotal: 29988, products: 999999, imagesPerProduct: 999999, advancedAllowed: 'all', premiumAllowed: 'all', stores: 999999, features: ['Unlimited Products', 'Unlimited Images', 'Every Theme (3 Basic + 8 Advanced + 12 Premium)', 'No Watermark', 'Live Analytics', 'Orders Dashboard + delivery settings'] },
  ]

  const storeGrowthReady = Boolean(profile && Object.prototype.hasOwnProperty.call(profile, 'store_language'))
  const currentPlanId = (profile?.current_plan || 'basic') as 'basic' | 'advanced' | 'premium'
  const currentPlanDef = plans.find(p => p.id === currentPlanId) || plans[0]
  const isPremium = currentPlanId === 'premium'
  const isAdvanced = currentPlanId === 'advanced' || isPremium
  const productLimit = currentPlanDef.products
  const imageLimit = currentPlanDef.imagesPerProduct

  /* theme buckets — mirrors original logic exactly */
  const PREMIUM_NEW_IDS = ['spike-premium', 'shoe-app-premium', 'trenzo-luxury', 'saffron-table', 'atelier-bloom', 'mono-market', 'noir-gilt', 'aero-drift']
  const advancedGlassRaw = getAdvancedThemes()
  const premiumNewRaw = getPremiumThemes()
  const premiumThemes = [...advancedGlassRaw, ...premiumNewRaw]
  const premiumIds = premiumThemes.map(t => t.id)
  const finalAdvancedList = getAdvancedList().slice(0, 8)
  const basicAllowedAdvancedIds = finalAdvancedList.slice(0, 3).map(t => t.id)

  const isPremiumTheme = (t: any) => premiumIds.includes(t.id) || PREMIUM_NEW_IDS.includes(t.id) || (t.category as string) === 'premium' || (t as any).tier === 'premium'
  const isAdvancedTheme = (t: any) => !isPremiumTheme(t) && (finalAdvancedList.some((a: any) => a.id === t.id) || (t.category as string) === 'advanced')
  const isThemeLocked = (t: any) => {
    if (isPremium) return false
    if (isPremiumTheme(t)) return true
    if (isAdvancedTheme(t)) {
      if (isAdvanced) return false
      return !basicAllowedAdvancedIds.includes(t.id)
    }
    return false
  }

  const GLASS_TILTS = [-10, 8, -8, 9, -7, 10, -12, 11]

  /* ---------------- INIT ---------------- */
  useEffect(() => {
    let active = true
    const init = async () => {
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) throw sessionError
        if (!sessionData.session) { window.location.href = '/login'; return }
        const { data: userData, error: userError } = await supabase.auth.getUser()
        if (userError) throw userError
        const user = userData.user
        if (!user) { window.location.href = '/login'; return }

        const { data: profileData, error: profileError } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
        if (profileError) throw profileError
        let prof = profileData
        if (!prof) {
          const metaName = String(user.user_metadata?.business_name || user.email?.split('@')[0] || 'My Store').trim() || 'My Store'
          const baseSlug = metaName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'my-store'
          const newProfile = { id: user.id, business_name: metaName, whatsapp_number: '', store_slug: `${baseSlug}-${user.id.slice(0, 6)}`, store_theme: 'clothing-noor' }
          const { data: created, error: createError } = await supabase.from('profiles').upsert(newProfile, { onConflict: 'id' }).select().single()
          if (createError) throw createError
          if (!created) throw new Error('Your store profile could not be created. Please refresh or contact support.')
          prof = created
        }

        if (!active) return
        setProfile(prof)
        setBusinessName(prof.business_name || '')
        setWhatsapp(prof.whatsapp_number || '')
        setStoreLanguage(prof.store_language === 'ur' ? 'ur' : 'en')
        setDeliveryEnabled(Boolean(prof.delivery_enabled))
        setDeliveryFee(String(prof.delivery_fee ?? 0))
        setDeliveryAreas(Array.isArray(prof.delivery_areas) ? prof.delivery_areas.join(', ') : '')
        setPickupEnabled(prof.pickup_enabled !== false)
        setCodEnabled(prof.cod_enabled !== false)
        setCodDetails(prof.cod_details || 'Cash on delivery details are confirmed on WhatsApp.')
        setSeoTitle(prof.seo_title || '')
        setSeoDescription(prof.seo_description || '')
        setSlug(prof.store_slug || '')
        setTheme(prof.store_theme || 'clothing-noor')
        setPremiumCustom((prof as any).premium_custom || {})

        const { data: prods, error: productsError } = await supabase.from('products').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
        if (productsError) throw productsError
        if (active) setProducts(prods || [])

        const { data: ords } = await supabase.from('store_orders').select('id,total,status').eq('store_owner_id', user.id)
        if (active && ords) {
          setOrdersCount(ords.length)
          setNewOrdersCount(ords.filter((o: any) => o.status === 'new').length)
          setTotalRevenue(ords.filter((o: any) => o.status !== 'cancelled').reduce((s: number, o: any) => s + Number(o.total || 0), 0))
        }

        const { data: pays, error: paymentsError } = await supabase.from('plan_payments').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
        if (paymentsError) {
          if (active) setErrorMsg(`Store loaded, but payment history could not be loaded: ${paymentsError.message}`)
          return
        }
        if (active && pays) {
          setMyPayments(pays)
          const lastSeenId = localStorage.getItem('dw_last_seen_payment')
          const latest = pays[0]
          if (latest && latest.id !== lastSeenId) {
            if (latest.status === 'approved' || latest.status === 'rejected') {
              setShowStatusModal({ type: latest.status, payment: latest })
              localStorage.setItem('dw_last_seen_payment', latest.id)
            } else if (latest.status === 'pending') {
              localStorage.setItem('dw_last_seen_payment_pending', latest.id)
            }
          } else if (latest && latest.status !== 'pending') {
            const lastStatus = localStorage.getItem('dw_last_seen_status_' + latest.id)
            if (lastStatus !== latest.status && (latest.status === 'approved' || latest.status === 'rejected')) {
              setShowStatusModal({ type: latest.status, payment: latest })
              localStorage.setItem('dw_last_seen_status_' + latest.id, latest.status)
            }
          }
          if (latest) localStorage.setItem('dw_last_seen_status_' + latest.id, latest.status)
        }
      } catch (e: any) {
        if (active) setErrorMsg(e?.message || 'Your store could not be loaded. Please try again.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void init()
    return () => { active = false }
  }, [])

  /* ---------------- HANDLERS ---------------- */
    const handleThemeClick = async (t: any) => {
    if (isThemeLocked(t)) {
      if (isPremiumTheme(t)) {
        alert(`🔒 Premium Glass Locked
Basic: 0/3 Premium
Advanced: 0/3 Premium
Need Premium — Till ${TILL_ID} Rs. 2999/mo

This glass animation theme is Premium only.`)
        setActiveTab('payments'); return
      }
      alert(`🔒 Advanced Theme Locked
Basic allows 3/8 Advanced
This theme needs Advanced — Till ${TILL_ID} Rs. 899/mo

Upgrade to unlock all 8 Advanced themes.`)
      setActiveTab('payments'); return
    }
    // Migrate old flat Premium edits before changing the selected theme, then keep future edits per-theme.
    const oldCustom = profile?.premium_custom || {}
    let migratedCustom = oldCustom
    if (!Object.keys(oldCustom.themes || {}).length && Object.keys(oldCustom).length) {
      const { themes: _ignored, ...legacyEdits } = oldCustom
      migratedCustom = { ...oldCustom, themes: { [profile?.store_theme || theme]: legacyEdits } }
    }
    setTheme(t.id)
    setSaved(false)
    if (migratedCustom !== oldCustom) setPremiumCustom(migratedCustom)
    setProfile((prev: any) => prev ? ({ ...prev, store_theme: t.id, premium_custom: migratedCustom }) : prev)
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError) throw userError
      if (!user || !profile) throw new Error('Sign in again to publish this theme.')
      const patch: any = { store_theme: t.id }
      if (migratedCustom !== oldCustom) patch.premium_custom = migratedCustom
      const { data, error } = await supabase.from('profiles').update(patch).eq('id', user.id).select('id').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('Theme was selected but not saved. Use Save & publish to retry.')
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2500)
    } catch (error: any) {
      setErrorMsg(error?.message || 'Theme was selected but could not be saved. Use Save & publish to retry.')
    }
    if (['spike-premium','shoe-app-premium','trenzo-luxury','sleek-beige','sleek-dark','sleek-editorial','saffron-table','atelier-bloom','mono-market','noir-gilt','kicks-3d','vert-slide','aero-drift'].includes(t.id)) {
      setTimeout(()=> {
        document.getElementById('premium-editor-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 150)
    }
  }

  const saveStore = async () => {
    if (!profile || saving) return
    const cleanName = businessName.trim()
    const cleanSlug = slug.trim().toLowerCase()
    let cleanWhatsApp = whatsapp.replace(/\D/g, '')
    if (!cleanName) { setErrorMsg('Enter a business name before saving your store.'); return }
    if (cleanName.length > 80) { setErrorMsg('Business name must be 80 characters or fewer.'); return }
    if (cleanSlug.length < 3 || cleanSlug.length > 40 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
      setErrorMsg('Store URL must be 3–40 characters using lowercase letters, numbers, and single hyphens.')
      return
    }
    if (cleanWhatsApp.startsWith('0')) cleanWhatsApp = `92${cleanWhatsApp.slice(1)}`
    else if (cleanWhatsApp.length === 10 && cleanWhatsApp.startsWith('3')) cleanWhatsApp = `92${cleanWhatsApp}`
    if (cleanWhatsApp && (cleanWhatsApp.length < 10 || cleanWhatsApp.length > 15)) {
      setErrorMsg('Enter a valid WhatsApp number with its country code, for example 923001234567.')
      return
    }
    const cleanDeliveryFee = Number(deliveryFee)
    const cleanDeliveryAreas = [...new Set(deliveryAreas.split(',').map(value => value.trim()).filter(Boolean))]
    if (storeGrowthReady) {
      if (!Number.isInteger(cleanDeliveryFee) || cleanDeliveryFee < 0 || cleanDeliveryFee > 1000000) {
        setErrorMsg('Delivery fee must be a whole number between Rs. 0 and Rs. 1,000,000.')
        return
      }
      if (!deliveryEnabled && !pickupEnabled) {
        setErrorMsg('Enable delivery or pickup so customers have a way to receive their order.')
        return
      }
      if (deliveryEnabled && cleanDeliveryAreas.length === 0) {
        setErrorMsg('Add at least one delivery area before enabling delivery.')
        return
      }
      if (cleanDeliveryAreas.length > 50 || cleanDeliveryAreas.some(area => area.length > 80)) {
        setErrorMsg('Use no more than 50 delivery areas, with each area 80 characters or fewer.')
        return
      }
      if (codDetails.trim().length > 300) {
        setErrorMsg('Cash-on-delivery details must be 300 characters or fewer.')
        return
      }
    }

    setSaving(true)
    setErrorMsg(null)
    try {
      const updatedProfile = {
        business_name: cleanName,
        whatsapp_number: cleanWhatsApp,
        store_slug: cleanSlug,
        store_theme: theme,
        premium_custom: premiumCustom,
        ...(storeGrowthReady ? {
          store_language: storeLanguage,
          delivery_enabled: deliveryEnabled,
          delivery_fee: cleanDeliveryFee,
          delivery_areas: cleanDeliveryAreas,
          pickup_enabled: pickupEnabled,
          cod_enabled: codEnabled,
          cod_details: codDetails.trim().slice(0, 300),
          seo_title: seoTitle.trim().slice(0, 80) || null,
          seo_description: seoDescription.trim().slice(0, 250) || null,
        } : {}),
      }
      const { data, error } = await supabase.from('profiles').update(updatedProfile).eq('id', profile.id).select('id').maybeSingle()
      if (error) {
        if (error.code === '23505') throw new Error('That store URL is already taken. Choose a different URL.')
        throw error
      }
      if (!data) throw new Error('Your store changes were not saved. Check your account permissions and try again.')
      setProfile((current: any) => current ? { ...current, ...updatedProfile } : current)
      setBusinessName(cleanName)
      setWhatsapp(cleanWhatsApp)
      setSlug(cleanSlug)
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2500)
    } catch (e: any) {
      setErrorMsg(e?.message || 'Store changes could not be saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }
  const copyLink = async () => {
    const cleanSlug = slug.trim().toLowerCase()
    if (!cleanSlug || cleanSlug !== profile?.store_slug) { setErrorMsg('Save your store URL before copying the link.'); return }
    try {
      await copyText(`${window.location.origin}/s/${cleanSlug}`)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch { setErrorMsg('Could not copy the store link. Please copy it from the address bar.') }
  }
  const copyTill = async () => {
    try {
      await copyText(TILL_ID)
      setCopiedTill(true)
      setTimeout(() => setCopiedTill(false), 2000)
    } catch { setErrorMsg('Could not copy the Till ID.') }
  }

  const readImagePreview = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not preview image.'))
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`))
    reader.readAsDataURL(file)
  })

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    const selected = Array.from(input.files || [])
    if (!selected.length) return
    const invalidType = selected.find(file => !file.type.startsWith('image/'))
    const oversized = selected.find(file => file.size > 5 * 1024 * 1024)
    if (invalidType || oversized) {
      setErrorMsg(invalidType ? `${invalidType.name} is not a supported image.` : `${oversized?.name} is larger than 5 MB.`)
      input.value = ''
      return
    }
    const maxImages = imageLimit === 999999 ? 20 : imageLimit
    const remaining = Math.max(0, maxImages - existingImages.length - files.length)
    const accepted = selected.slice(0, remaining)
    if (!accepted.length) {
      setErrorMsg(`Your plan allows ${maxImages} image${maxImages === 1 ? '' : 's'} per product. Remove an image or upgrade to add more.`)
      input.value = ''
      return
    }
    try {
      const previewsForNewFiles = await Promise.all(accepted.map(readImagePreview))
      setFiles(current => [...current, ...accepted].slice(0, remaining + files.length))
      setPreviews(current => [...current, ...previewsForNewFiles].slice(0, maxImages))
      if (accepted.length < selected.length) setErrorMsg(`Only ${maxImages} image${maxImages === 1 ? '' : 's'} per product are allowed on your plan.`)
    } catch (error: any) {
      setErrorMsg(error.message || 'Could not read the selected images.')
    }
    input.value = ''
  }

  const removeFileAt = (idx: number) => {
    if (idx < existingImages.length) {
      setExistingImages(current => current.filter((_, index) => index !== idx))
      setPreviews(current => current.filter((_, index) => index !== idx))
      return
    }
    const fileIndex = idx - existingImages.length
    setFiles(current => current.filter((_, index) => index !== fileIndex))
    setPreviews(current => current.filter((_, index) => index !== idx))
  }

  const uploadOne = async (file: File, userId: string) => {
    const ext = file.name.split('.').pop()
    const fileName = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const { error } = await supabase.storage.from('product-images').upload(fileName, file)
    if (error) throw error
    const { data } = supabase.storage.from('product-images').getPublicUrl(fileName)
    return data.publicUrl
  }

  const startEdit = (p: any) => {
    setEditingId(p.id)
    setProdName(p.name)
    setProdPrice(String(p.price))
    setProdDesc(p.description || '')
    setProdCategory(p.category || 'General')
    setProdStock(String(p.stock ?? 100))
    setProdSizes(Array.isArray(p.sizes) ? p.sizes.join(', ') : p.sizes || '')
    setProdColors(Array.isArray(p.colors) ? p.colors.join(', ') : p.colors || '')
    setProdOrigPrice(p.original_price ? String(p.original_price) : '')
    const images = normalizeProductImages(p)
    setExistingImages(images)
    setPreviews(images)
    setFiles([])
    setActiveTab('products')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setProdName(''); setProdPrice(''); setProdDesc(''); setProdCategory('General')
    setProdStock('100'); setProdSizes(''); setProdColors(''); setProdOrigPrice('')
    setFiles([]); setExistingImages([]); setPreviews([])
  }

  const addProduct = async () => {
    if (!editingId && products.length >= productLimit) {
      setErrorMsg(`Your ${currentPlanDef.name} plan allows ${productLimit === 999999 ? 'unlimited' : productLimit} products. Choose a plan to upgrade.`)
      setTimeout(() => setErrorMsg(null), 4000)
      setActiveTab('payments')
      return
    }
    const price = Number(prodPrice)
    const stock = prodStock.trim() === '' ? 100 : Number(prodStock)
    const originalPrice = prodOrigPrice.trim() ? Number(prodOrigPrice) : 0
    if (!prodName.trim()) { setErrorMsg('Enter a product name.'); return }
    if (!Number.isFinite(price) || price <= 0) { setErrorMsg('Enter a price greater than zero.'); return }
    if (!Number.isInteger(stock) || stock < 0) { setErrorMsg('Stock must be a whole number of zero or more.'); return }
    if (prodOrigPrice.trim() && (!Number.isFinite(originalPrice) || originalPrice <= price)) { setErrorMsg('Compare price must be a number greater than the product price.'); return }
    if (!editingId && files.length === 0) { setErrorMsg('Select at least one product image.'); return }
    const maxImages = imageLimit === 999999 ? 20 : imageLimit
    if (files.length + existingImages.length > maxImages) { setErrorMsg(`Your plan allows ${maxImages} image${maxImages === 1 ? '' : 's'} per product.`); return }

    setUploading(true)
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError || !user) throw new Error('Your session has expired. Please sign in again.')
      const uploadedUrls: string[] = []
      for (const file of files) uploadedUrls.push(await uploadOne(file, user.id))
      const urls = [...existingImages, ...uploadedUrls]
      if (!urls.length) throw new Error('Add at least one product image before saving.')
      const sizes = prodSizes.split(',').map(value => value.trim()).filter(Boolean)
      const colors = prodColors.split(',').map(value => value.trim()).filter(Boolean)
      const payload = {
        name: prodName.trim(), price, image_url: urls[0], image_urls: urls,
        description: prodDesc.trim(), category: prodCategory, stock,
        sizes, colors, original_price: originalPrice,
      }

      if (editingId) {
        const { data, error } = await supabase.from('products').update(payload).eq('id', editingId).eq('user_id', user.id).select().single()
        if (error) throw error
        setProducts(current => current.map(product => product.id === editingId ? data : product))
        setEditingId(null)
      } else {
        const { data, error } = await supabase.from('products').insert({ ...payload, user_id: user.id }).select().single()
        if (error) throw error
        setProducts(current => [data, ...current])
      }
      setProdName(''); setProdPrice(''); setProdDesc(''); setProdCategory('General')
      setProdStock('100'); setProdSizes(''); setProdColors(''); setProdOrigPrice('')
      setFiles([]); setExistingImages([]); setPreviews([])
    } catch (e: any) {
      setErrorMsg(e.message || 'Product could not be saved.')
      setTimeout(() => setErrorMsg(null), 5000)
    } finally {
      setUploading(false)
    }
  }

  const deleteProduct = async (id: string) => {
    if (!window.confirm('Delete this product? This cannot be undone.')) return
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError || !user) throw new Error('Your session has expired. Please sign in again.')
      const { error } = await supabase.from('products').delete().eq('id', id).eq('user_id', user.id)
      if (error) throw error
      setProducts(current => current.filter(product => product.id !== id))
    } catch (reason: any) {
      setErrorMsg(reason.message || 'Product could not be deleted.')
      setTimeout(() => setErrorMsg(null), 5000)
    }
  }

  const handleBuyPlan = async () => {
    if (!selectedPlan) return
    if (selectedPlan.monthly === 0) { setSelectedPlan(null); return }
    if (!txnId.trim()) { setErrorMsg('Enter Transaction ID'); setTimeout(() => setErrorMsg(null), 3000); return }
    setPurchasing(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Your session has expired. Please sign in again.')
      const response = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ planId: selectedPlan.id, billing, transactionId: txnId }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Payment could not be submitted.')
      const { data: pays, error } = await supabase.from('plan_payments').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false })
      if (error) throw error
      if (pays) { setMyPayments(pays); if (pays[0]) setJustSubmitted(pays[0]) }
      setSelectedPlan(null); setTxnId('')
    } catch (e: any) { setErrorMsg(e.message); setTimeout(() => setErrorMsg(null), 4000) }
    finally { setPurchasing(false) }
  }

  const getDisplayPrice = (p: PlanDef) => billing === 'monthly' ? p.monthly : p.yearlyMonthly

  if (loading) return <DukaanWhatsLoader message="Loading your store..." />

  /* ---------------- DERIVED THEME VIEWS ---------------- */
  const basicThemes = getBasicThemes()
  const currentTheme: any =
    [...finalAdvancedList, ...basicThemes, ...premiumThemes].find(t => t.id === theme) ||
    basicThemes[0] ||
    { name: 'Theme', colors: { bg: '#F8F7F5', accent: '#000' } }
  const currentTier = finalAdvancedList.some(t => t.id === theme) ? 'Advanced'
    : basicThemes.some(t => t.id === theme) ? 'Basic' : 'Premium'


  const sidebarNav = [
    { id: 'overview', label: 'Overview', Icon: IconHome },
    { id: 'themes', label: 'Themes', Icon: IconThemes },
    { id: 'products', label: 'Products', Icon: IconProducts, badge: `${products.length}/${productLimit === 999999 ? '∞' : productLimit}` },
    { id: 'orders', label: 'Orders', Icon: IconOrders, pro: !isAdvanced },
    { id: 'store', label: 'Store', Icon: IconStore },
    { id: 'analytics', label: 'Analytics', Icon: IconAnalytics, pro: !isPremium },
    { id: 'payments', label: 'Plans & Billing', Icon: IconBilling },
  ] as const

  /* ---------------- SHARED VIEW HELPERS ---------------- */
  const tabLabel: Record<string, string> = { overview: 'Overview', themes: 'Themes', products: 'Products', orders: 'Orders', store: 'Store', analytics: 'Analytics', payments: 'Plans & billing' }
  const mobileLabel: Record<string, string> = { overview: 'Home', themes: 'Themes', products: 'Products', orders: 'Orders', store: 'Store', analytics: 'Analytics', payments: 'Plans' }
  const maxLabel = (n: number) => (n === 999999 ? '∞' : String(n))
  const productPct = productLimit === 999999 ? 3 : Math.min(100, (products.length / productLimit) * 100)
  const limitReached = products.length >= productLimit
  const publishedSlug = String(profile?.store_slug || '')
  const hasStoreIdentity = Boolean(profile?.business_name?.trim() && /^\d{10,15}$/.test(String(profile.whatsapp_number || '').replace(/\D/g, '')) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(publishedSlug))
  const storeSetupSteps = [
    { title: 'Store details', detail: 'Add your business name, WhatsApp number, and store URL.', done: hasStoreIdentity, tab: 'store' as const },
    { title: 'First product', detail: 'Add at least one product customers can order.', done: products.length > 0, tab: 'products' as const },
    { title: 'Storefront design', detail: 'Choose a theme that fits your business.', done: Boolean(profile?.store_theme), tab: 'themes' as const },
    { title: 'Delivery or pickup', detail: 'Turn on at least one way for customers to receive orders.', done: storeGrowthReady && Boolean(profile?.delivery_enabled || profile?.pickup_enabled), tab: 'store' as const },
  ]
  const completedSetupSteps = storeSetupSteps.filter(step => step.done).length
  const activeIdx = Math.max(0, sidebarNav.findIndex(n => n.id === activeTab))

  const CurrentPlanButton = () => (
    <button
      type="button"
      onClick={() => setActiveTab('payments')}
      className={`flex items-center gap-2 h-9 pl-3 pr-3.5 rounded-full border border-zinc-200/80 bg-white cursor-pointer transition-colors hover:border-zinc-300 ${UI.focus}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${isPremium ? 'bg-[#E8FF86] shadow-[0_0_0_3px_rgba(232,255,134,0.35),0_0_0_1px_#0A0A0A]' : isAdvanced ? 'bg-black' : 'bg-zinc-400'}`} />
      <span className="text-[12.5px] font-semibold tracking-[-0.01em]">{currentPlanDef.name}</span>
      <span className="text-[11px] text-zinc-400 font-mono hidden lg:inline">{maxLabel(productLimit)} products, {maxLabel(imageLimit)} img</span>
      {isPremium && <span className="bg-[#0A0A0A] text-[#E8FF86] text-[10px] px-2 h-[18px] rounded-full font-bold hidden md:inline-flex items-center">Live</span>}
    </button>
  )

  /* ---------------- OVERVIEW PAGE ---------------- */
  const setupSteps = [
    { key: 'name', label: 'Add your business name', done: Boolean(profile?.business_name && profile.business_name.length > 2) },
    { key: 'wa', label: 'Connect your WhatsApp number', done: Boolean(profile?.whatsapp_number && String(profile.whatsapp_number).length >= 10) },
    { key: 'slug', label: 'Choose your store URL', done: Boolean(publishedSlug && publishedSlug.length >= 3) },
    { key: 'product', label: 'Add your first product', done: products.length > 0 },
    { key: 'theme', label: 'Pick and publish a theme', done: Boolean(profile?.store_theme) },
  ]
  const setupDone = setupSteps.filter(s => s.done).length
  const setupPct = Math.round((setupDone / setupSteps.length) * 100)
  const recentProducts = products.slice(0, 4)

  const overviewPage = (
    <div className="dw-page dw-stagger">
      {/* Welcome hero */}
      <section className="mb-6 overflow-hidden rounded-[24px] border border-zinc-200/80 bg-white shadow-[0_14px_38px_-28px_rgba(10,10,10,0.22)]">
        <div className="flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between md:px-7 md:py-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-600">
                <span className={`h-1.5 w-1.5 rounded-full ${publishedSlug && products.length ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                Dashboard
              </span>
              <span>{!publishedSlug ? 'Finish setup to publish your link' : products.length ? 'Your storefront is ready to share' : 'Add your first product to get started'}</span>
            </div>
            <h2 className="mt-3 truncate text-[25px] font-extrabold tracking-[-0.04em] text-zinc-950 md:text-[30px]">
              Welcome back, {profile?.business_name || 'store owner'}
            </h2>
            <p className="mt-1 max-w-xl text-[12.5px] leading-5 text-zinc-500">
              Your products, storefront design, and customer orders — all in one place.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {publishedSlug ? (
              <a href={`/s/${publishedSlug}`} target="_blank" rel="noopener noreferrer" className={`${BTN_LIGHT} h-10 px-4 text-[12px]`}><IconExternal c="h-3.5 w-3.5" />View storefront</a>
            ) : (
              <button type="button" onClick={() => setActiveTab('store')} className={`${BTN_LIGHT} h-10 px-4 text-[12px]`}>Finish store setup <span aria-hidden>→</span></button>
            )}
            <button type="button" onClick={() => { setActiveTab('products'); setTimeout(() => document.getElementById('dw-add-product')?.scrollIntoView({ behavior: 'smooth' }), 150) }} className={`${BTN_DARK} h-10 px-4 text-[12px]`}><IconPlus c="h-3.5 w-3.5" />Add product</button>
          </div>
        </div>
        <div className="grid border-t border-zinc-200/80 sm:grid-cols-4">
          <button type="button" onClick={() => setActiveTab('products')} className="group border-b border-zinc-200/80 px-5 py-4 text-left transition hover:bg-zinc-50 sm:border-b-0 sm:border-r md:px-7">
            <span className="flex items-center justify-between gap-3 text-[11px] font-medium text-zinc-500"><span>Products</span><span className="font-mono text-zinc-400">{maxLabel(productLimit)} max</span></span>
            <span className="mt-1 block text-[21px] font-bold tracking-[-0.04em] text-zinc-950">{products.length}<span className="ml-1 text-[12px] font-medium text-zinc-400">items</span></span>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-zinc-100"><span className="block h-full rounded-full bg-[#0A0A0A] transition-all" style={{ width: `${productPct}%` }} /></span>
          </button>
          <button type="button" onClick={() => setActiveTab('orders')} className="group border-b border-zinc-200/80 px-5 py-4 text-left transition hover:bg-zinc-50 sm:border-b-0 sm:border-r md:px-7">
            <span className="flex items-center justify-between gap-3 text-[11px] font-medium text-zinc-500"><span>Orders</span>{newOrdersCount > 0 && <span className="rounded-full bg-[#E8FF86] px-1.5 py-0.5 text-[10px] font-bold text-black">{newOrdersCount} new</span>}</span>
            <span className="mt-1 block text-[21px] font-bold tracking-[-0.04em] text-zinc-950">{ordersCount}<span className="ml-1 text-[12px] font-medium text-zinc-400">total</span></span>
            <span className="mt-2 block text-[10.5px] text-zinc-400 font-mono">{isAdvanced ? `${money(totalRevenue)} revenue` : 'Upgrade to Advanced →'}</span>
          </button>
          <button type="button" onClick={() => setActiveTab('themes')} className="group border-b border-zinc-200/80 px-5 py-4 text-left transition hover:bg-zinc-50 sm:border-b-0 sm:border-r md:px-7">
            <span className="block text-[11px] font-medium text-zinc-500">Active theme</span>
            <span className="mt-1 flex items-center gap-2 text-[16px] font-bold tracking-[-0.03em] text-zinc-950"><span className="grid h-7 w-7 place-items-center rounded-lg" style={{ background: currentTheme.colors?.accent || '#E8FF86' }}>✦</span>{currentTheme.name}</span>
            <span className="mt-1 block text-[10.5px] text-zinc-400">{currentTier} · click to customize</span>
          </button>
          <button type="button" onClick={() => setActiveTab('payments')} className="group px-5 py-4 text-left transition hover:bg-zinc-50 md:px-7">
            <span className="block text-[11px] font-medium text-zinc-500">Your plan</span>
            <span className="mt-1 block text-[21px] font-bold tracking-[-0.04em] text-zinc-950">{currentPlanDef.name}</span>
            <span className="mt-1 block text-[10.5px] text-zinc-400">{maxLabel(productLimit)} products · {maxLabel(imageLimit)} img</span>
          </button>
        </div>
      </section>

      {/* Quick actions + Setup checklist */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 mb-6">
        <section className="lg:col-span-2 rounded-[24px] border border-zinc-200/80 bg-white p-5 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[15px] font-extrabold tracking-[-0.025em]">Quick actions</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button type="button" onClick={() => { setActiveTab('products'); setTimeout(() => document.getElementById('dw-add-product')?.scrollIntoView({ behavior: 'smooth' }), 150) }} className={`${BTN_DARK} dw-shine h-auto !py-4 !px-4 !justify-start !rounded-2xl text-left`}>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10"><IconPlus c="h-5 w-5" /></span>
              <span className="ml-3">
                <span className="block text-[14px] font-bold">Add product</span>
                <span className="block text-[11.5px] text-white/60">Upload photo, set price, publish</span>
              </span>
            </button>
            <button type="button" onClick={copyLink} className={`${BTN_LIME} dw-shine h-auto !py-4 !px-4 !justify-start !rounded-2xl text-left`}>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/10"><IconUpload c="h-5 w-5 rotate-[-25deg]" /></span>
              <span className="ml-3">
                <span className="block text-[14px] font-bold">Share store link</span>
                <span className="block text-[11.5px] text-black/60">Copy link & send to customers</span>
              </span>
            </button>
            <button type="button" onClick={() => setActiveTab('themes')} className={`${BTN_LIGHT} h-auto !py-4 !px-4 !justify-start !rounded-2xl text-left`}>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100"><IconThemes c="h-5 w-5" /></span>
              <span className="ml-3">
                <span className="block text-[14px] font-bold">Customize theme</span>
                <span className="block text-[11.5px] text-zinc-500">{currentTier} · {currentTheme.name}</span>
              </span>
            </button>
            {publishedSlug ? (
              <a href={`/s/${publishedSlug}`} target="_blank" rel="noopener noreferrer" className={`${BTN_LIGHT} h-auto !py-4 !px-4 !justify-start !rounded-2xl text-left no-underline`}>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100"><IconExternal c="h-5 w-5" /></span>
                <span className="ml-3">
                  <span className="block text-[14px] font-bold">Preview storefront</span>
                  <span className="block text-[11.5px] text-zinc-500 font-mono truncate">/s/{publishedSlug}</span>
                </span>
              </a>
            ) : (
              <button type="button" onClick={() => setActiveTab('store')} className={`${BTN_LIGHT} h-auto !py-4 !px-4 !justify-start !rounded-2xl text-left`}>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100"><IconStore c="h-5 w-5" /></span>
                <span className="ml-3">
                  <span className="block text-[14px] font-bold">Finish setup</span>
                  <span className="block text-[11.5px] text-zinc-500">Complete your store profile</span>
                </span>
              </button>
            )}
          </div>
        </section>

        <section className="rounded-[24px] border border-zinc-200/80 bg-white p-5 md:p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[15px] font-extrabold tracking-[-0.025em]">Setup checklist</h3>
            <span className="text-[11px] font-mono text-zinc-500">{setupDone}/{setupSteps.length}</span>
          </div>
          <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden mb-4">
            <div className="dw-grow h-full rounded-full bg-[#0A0A0A]" style={{ width: `${setupPct}%` }} />
          </div>
          <ul className="space-y-2">
            {setupSteps.map((s, i) => (
              <li key={s.key} className={cn(
                'flex items-center gap-3 rounded-xl p-2.5 transition-colors',
                s.done ? 'bg-emerald-50/60' : i === setupDone ? 'bg-[#E8FF86]/20' : ''
              )}>
                <div className={cn(
                  'grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold',
                  s.done ? 'bg-emerald-500 text-white' : i === setupDone ? 'bg-[#0A0A0A] text-white' : 'bg-zinc-200 text-zinc-500'
                )}>
                  {s.done ? <IconCheck c="w-3 h-3" /> : i + 1}
                </div>
                <span className={cn('text-[12.5px]', s.done ? 'text-zinc-500 line-through' : 'text-zinc-800 font-medium')}>{s.label}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Recent products + Plan card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 rounded-[24px] border border-zinc-200/80 bg-white p-5 md:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-[15px] font-extrabold tracking-[-0.025em]">Recent products</h3>
            <button type="button" onClick={() => setActiveTab('products')} className={`${UI.focus} text-[12px] font-semibold text-zinc-600 hover:text-zinc-900 bg-transparent border-none cursor-pointer inline-flex items-center gap-1`}>
              View all <IconExternal c="w-3 h-3" />
            </button>
          </div>
          {recentProducts.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-zinc-200 p-8 text-center">
              <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-zinc-100"><IconProducts c="h-6 w-6 text-zinc-400" /></div>
              <div className="text-[14px] font-bold text-zinc-800">No products yet</div>
              <div className="mt-1 text-[12px] text-zinc-500">Add your first product to start selling</div>
              <button type="button" onClick={() => { setActiveTab('products'); setTimeout(() => document.getElementById('dw-add-product')?.scrollIntoView({ behavior: 'smooth' }), 150) }} className={`${BTN_DARK} mt-4 h-9 px-4 text-[12px]`}><IconPlus c="w-3.5 h-3.5" />Add product</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {recentProducts.map(p => {
                const imgs = normalizeProductImages(p)
                return (
                  <button key={p.id} type="button" onClick={() => setActiveTab('products')} className="group overflow-hidden rounded-xl border border-zinc-200/80 bg-white text-left transition hover:border-zinc-300 hover:shadow-[0_12px_24px_-18px_rgba(0,0,0,0.2)]">
                    <div className="aspect-square bg-zinc-50 overflow-hidden">
                      <img src={imgs[0]} alt={p.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    </div>
                    <div className="p-2.5">
                      <div className="truncate text-[12.5px] font-semibold tracking-[-0.01em]">{p.name}</div>
                      <div className="mt-0.5 font-mono text-[11.5px] text-zinc-500">Rs. {Number(p.price).toLocaleString('en-PK')}</div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        <section className="rounded-[24px] bg-[#0A0A0A] text-white p-5 md:p-6 relative overflow-hidden">
          <div aria-hidden className="dw-aurora a" />
          <div className="relative">
            <div className="flex items-center gap-2">
              {isPremium && <LiveDot />}
              <span className="text-[12px] font-semibold">{currentPlanDef.name} plan</span>
            </div>
            <div className="mt-3 text-[11px] text-white/40 leading-relaxed">
              {maxLabel(productLimit)} products · {maxLabel(imageLimit)} images per product
            </div>
            <div className="mt-4 h-1 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full rounded-full bg-[#E8FF86] shadow-[0_0_12px_rgba(232,255,134,0.6)]" style={{ width: `${productPct}%` }} />
            </div>
            <div className="mt-3 font-mono text-[11px] text-white/50">{products.length} / {maxLabel(productLimit)}</div>
            <div className="mt-5 space-y-2">
              {!isPremium ? (
                <button type="button" onClick={() => setActiveTab('payments')} className={`${BTN} w-full h-10 bg-[#E8FF86] text-black text-[13px] hover:brightness-95 dw-shine dw-magnet`}>Upgrade plan</button>
              ) : (
                <div className={`${BTN} w-full h-10 bg-[#E8FF86]/10 text-[#E8FF86] text-[13px] border border-[#E8FF86]/30 dw-idle inline-flex items-center justify-center gap-1.5`}><IconCheck c="w-4 h-4" /> Premium active</div>
              )}
              {publishedSlug && (
                <a href={`/s/${publishedSlug}`} target="_blank" rel="noopener noreferrer" className={`${BTN} w-full h-10 bg-white/5 text-white text-[12px] border border-white/10 hover:bg-white/10 no-underline inline-flex items-center justify-center gap-1.5`}>
                  <IconExternal c="w-3.5 h-3.5" /> View live store
                </a>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )

  /* ---------------- THEMES PAGE ---------------- */
  const themesPage = (
    <div className="dw-page dw-stagger">
      {profile && (
        <section className="mb-6 overflow-hidden rounded-[24px] border border-zinc-200/80 bg-white shadow-[0_14px_38px_-28px_rgba(10,10,10,0.22)]">
          <div className="flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between md:px-7 md:py-6">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-600"><span className={`h-1.5 w-1.5 rounded-full ${publishedSlug ? 'bg-emerald-500' : 'bg-amber-500'}`} />Store overview</span>
                <span>{!publishedSlug ? 'Finish setup to publish your link' : products.length ? 'Your storefront is ready to share' : 'Add your first product to get started'}</span>
              </div>
              <h2 className="mt-3 truncate text-[25px] font-extrabold tracking-[-0.04em] text-zinc-950 md:text-[30px]">Welcome back, {profile.business_name || 'store owner'}</h2>
              <p className="mt-1 max-w-xl text-[12.5px] leading-5 text-zinc-500">Your products, storefront design, and customer orders — all in one place.</p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {publishedSlug ? (
                <Link href={`/s/${publishedSlug}`} target="_blank" rel="noopener noreferrer" className={`${BTN_LIGHT} h-10 px-4 text-[12px]`}><IconExternal c="h-3.5 w-3.5" />View storefront</Link>
              ) : (
                <button type="button" onClick={() => setActiveTab('store')} className={`${BTN_LIGHT} h-10 px-4 text-[12px]`}>Finish store setup <span aria-hidden>→</span></button>
              )}
              <button type="button" onClick={() => setActiveTab('products')} className={`${BTN_DARK} h-10 px-4 text-[12px]`}><IconPlus c="h-3.5 w-3.5" />Add product</button>
            </div>
          </div>
          <div className="grid border-t border-zinc-200/80 sm:grid-cols-3">
            <button type="button" onClick={() => setActiveTab('products')} className="group border-b border-zinc-200/80 px-5 py-4 text-left transition hover:bg-zinc-50 sm:border-b-0 sm:border-r md:px-7">
              <span className="flex items-center justify-between gap-3 text-[11px] font-medium text-zinc-500"><span>Product catalog</span><span className="font-mono text-zinc-400">{maxLabel(productLimit)} max</span></span>
              <span className="mt-1 block text-[21px] font-bold tracking-[-0.04em] text-zinc-950">{products.length}<span className="ml-1 text-[12px] font-medium text-zinc-400">products</span></span>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-zinc-100"><span className="block h-full rounded-full bg-[#0A0A0A] transition-all" style={{ width: `${productPct}%` }} /></span>
            </button>
            <button type="button" onClick={() => setActiveTab('themes')} className="group border-b border-zinc-200/80 px-5 py-4 text-left transition hover:bg-zinc-50 sm:border-b-0 sm:border-r md:px-7">
              <span className="block text-[11px] font-medium text-zinc-500">Current storefront design</span>
              <span className="mt-1 flex items-center gap-2 text-[16px] font-bold tracking-[-0.03em] text-zinc-950"><span className="grid h-7 w-7 place-items-center rounded-lg" style={{ background: currentTheme.colors?.accent || '#E8FF86' }}>✦</span>{currentTheme.name}</span>
              <span className="mt-1 block text-[10.5px] text-zinc-400">{currentTier} theme · select to customize</span>
            </button>
            <button type="button" onClick={() => setActiveTab('payments')} className="group px-5 py-4 text-left transition hover:bg-zinc-50 md:px-7">
              <span className="block text-[11px] font-medium text-zinc-500">Your plan</span>
              <span className="mt-1 block text-[21px] font-bold tracking-[-0.04em] text-zinc-950">{currentPlanDef.name}</span>
              <span className="mt-1 block text-[10.5px] text-zinc-400">{maxLabel(productLimit)} products · manage plan →</span>
            </button>
          </div>
        </section>
      )}
      {profile && completedSetupSteps < storeSetupSteps.length && (
        <section aria-labelledby="setup-checklist-title" className="mb-6 rounded-[22px] border border-zinc-200/80 bg-white p-5 shadow-[0_12px_32px_-28px_rgba(10,10,10,0.25)] md:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">Getting started</p>
              <h2 id="setup-checklist-title" className="mt-1 text-lg font-extrabold tracking-tight text-zinc-950">Set up your store</h2>
              <p className="mt-1 text-xs text-zinc-500">Complete the essentials to get your storefront ready for customers.</p>
            </div>
            <span className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-bold text-zinc-700">{completedSetupSteps} of {storeSetupSteps.length} complete</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-zinc-100" role="progressbar" aria-label="Store setup progress" aria-valuemin={0} aria-valuemax={storeSetupSteps.length} aria-valuenow={completedSetupSteps}>
            <span className="block h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(completedSetupSteps / storeSetupSteps.length) * 100}%` }} />
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {storeSetupSteps.map((step, index) => (
              <button key={step.title} type="button" onClick={() => setActiveTab(step.tab)} className="group flex min-h-[88px] items-start gap-3 rounded-2xl border border-zinc-200 p-3.5 text-left transition hover:border-zinc-400 hover:bg-zinc-50">
                <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${step.done ? 'bg-emerald-100 text-emerald-700' : 'bg-zinc-100 text-zinc-500'}`} aria-hidden="true">{step.done ? <IconCheck c="h-3.5 w-3.5" /> : index + 1}</span>
                <span><span className="block text-xs font-bold text-zinc-900">{step.title}{step.done && <span className="ml-1.5 font-medium text-emerald-700">Done</span>}</span><span className="mt-1 block text-[11px] leading-4 text-zinc-500">{step.detail}</span></span>
              </button>
            ))}
          </div>
        </section>
      )}
      <PageHeader
        title="Themes"
        subtitle={currentPlanId === 'basic' ? 'All 3 Basic themes + 3 of 8 Advanced. Premium is locked.'
          : currentPlanId === 'advanced' ? 'All Basic and Advanced themes unlocked. Premium is locked.'
            : 'All themes unlocked.'}
        actions={
          <>
            {saved && (
              <span className="dw-pop h-10 px-3.5 inline-flex items-center gap-1.5 text-[12.5px] text-emerald-700 font-medium bg-emerald-50 rounded-full border border-emerald-200">
                <IconCheck c="w-3.5 h-3.5" /> Saved — {getTheme(theme).name}
              </span>
            )}
            <button type="button" onClick={saveStore} disabled={saving} className={`${BTN_DARK} h-10 px-5 text-[13px]`}>
              {saving ? <><Spinner /> Saving...</> : 'Save & publish'}
            </button>
          </>
        }
      />

      {/* Active theme — the one bold moment on this screen */}
      <section
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
          e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
        }}
        className="dw-hero relative rounded-[28px] overflow-hidden mb-6 md:mb-8 bg-[#0A0A0A] text-white border border-zinc-900"
      >
        <div className="absolute inset-0 opacity-[0.07] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)', backgroundSize: '20px 20px' }} />
        <div aria-hidden className="dw-aurora a" />
        <div aria-hidden className="dw-aurora b" />
        <div aria-hidden className="dw-spot" />
        <div className="relative grid md:grid-cols-[1fr_340px] gap-8 md:gap-10 p-6 md:p-10 items-center">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-white/[0.06] border border-white/10 backdrop-blur-md text-[12px] font-medium text-white/80">
              <LiveDot /> Active theme
            </div>
            <h2 key={currentTheme.id} aria-label={currentTheme.name} className="mt-5 text-[40px] md:text-[60px] font-extrabold tracking-[-0.045em] leading-[0.95] [perspective:600px]">
              {String(currentTheme.name).split(' ').map((w: string, wi: number, arr: string[]) => (
                <span key={wi} aria-hidden className="inline-block whitespace-nowrap">
                  {Array.from(w).map((ch, i) => (
                    <span key={i} className="dw-char" style={{ animationDelay: `${(wi * 5 + i) * 28}ms` }}>{ch}</span>
                  ))}
                  {wi < arr.length - 1 ? '\u00A0' : ''}
                </span>
              ))}
            </h2>
            <div className="mt-4 flex items-center gap-2.5 flex-wrap">
              <span className="text-[12.5px] font-medium text-white/60">{currentTier} tier</span>
              <span className="font-mono text-[12px] text-[#E8FF86] bg-white/[0.06] border border-white/10 rounded-md px-2 py-0.5">/s/{slug || 'your-slug'}</span>
            </div>
            <div className="flex gap-2 mt-7 flex-wrap">
              {publishedSlug ? (
                <Link href={`/s/${publishedSlug}`} target="_blank" rel="noopener noreferrer" className={`${BTN} dw-shine h-10 px-5 bg-[#E8FF86] text-black text-[13px] no-underline hover:brightness-95`}>
                  View live <IconExternal c="w-3.5 h-3.5" />
                </Link>
              ) : (
                <button type="button" disabled title="Save your store URL before previewing" className={`${BTN} h-10 px-5 bg-zinc-200 text-zinc-500 text-[13px] cursor-not-allowed`}>
                  Save URL to preview <IconExternal c="w-3.5 h-3.5" />
                </button>
              )}
              <button type="button" onClick={saveStore} disabled={saving} className={`${BTN} h-10 px-5 bg-white/10 text-white border border-white/15 text-[13px] hover:bg-white/15 backdrop-blur-md`}>
                {saving ? <><Spinner /> Publishing...</> : 'Republish'}
              </button>
            </div>
          </div>
          <div key={`frame-${currentTheme.id}`} className="dw-swap">
            <div className="dw-spin">
              <BrowserFrame tone="dark" url={`dukaanwhats.pk/s/${slug || 'your-slug'}`} theme={currentTheme} tall={premiumThemes.some(p => p.id === currentTheme.id)} />
            </div>
          </div>
        </div>
      </section>

      {/* Basic themes */}
      <section className={`${UI.card} mb-4`}>
        <SectionHead title="Basic" meta="3 themes · included with every plan" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 p-1">
          {basicThemes.map(t => (
            <ThemeTile
              key={t.id}
              t={t}
              active={theme === t.id}
              locked={false}
              label="Basic"
              onSelect={() => handleThemeClick(t)}
            />
          ))}
        </div>
      </section>

      {/* Advanced */}
      <section className={`${UI.card} mb-4`}>
        <SectionHead
          title="Advanced"
          meta={currentPlanId === 'basic' ? `${basicAllowedAdvancedIds.length}/8 unlocked` : '8/8 unlocked'}
          action={currentPlanId === 'basic' ? (
            <button type="button" onClick={() => setActiveTab('payments')} className={`${BTN_LIGHT} h-8 px-3.5 text-[12px]`}>Unlock all</button>
          ) : undefined}
        />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4 p-1">
          {finalAdvancedList.map(t => (
            <ThemeTile
              key={t.id}
              t={t}
              active={theme === t.id}
              locked={isThemeLocked(t)}
              label="Advanced"
              lockPrice="Rs. 899/mo"
              onSelect={() => handleThemeClick(t)}
            />
          ))}
        </div>
      </section>

      {/* Premium glass */}
      <section className="rounded-2xl border border-zinc-900 overflow-hidden bg-white">
        <div className="px-5 md:px-6 py-4 md:py-5 bg-[#0A0A0A] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-black text-[11px] font-bold px-2.5 h-6 rounded-full flex items-center bg-[#E8FF86]">Premium</span>
            <span className="font-semibold text-[15px] tracking-[-0.02em]">Glass collection</span>
            <span className="text-[12px] text-white/40 hidden md:inline">Animated showcase themes</span>
          </div>
          <span className="bg-white/10 border border-white/15 backdrop-blur-md text-white text-[12px] px-3 h-7 rounded-full font-medium inline-flex items-center gap-1.5">
            {isPremium ? <><IconCheck c="w-3 h-3 text-[#E8FF86]" /> All unlocked</> : <>Locked <span className="font-mono text-white/50">Rs. 2999/mo</span></>}
          </span>
        </div>
        <div className="bg-[#FAFAF9] relative">
          <div className="glass-container">
            {premiumThemes.map((t, i) => {
              const isActive = theme === t.id
              const locked = isThemeLocked(t)
              const r = isActive ? 0 : GLASS_TILTS[i % GLASS_TILTS.length]
              const styleObj: any = { '--r': r, '--i': i, scrollSnapAlign: 'start' }
              return (
                <div
                  key={t.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isActive}
                  aria-label={t.name}
                  className={`glass ${isActive ? 'selected' : ''}`}
                  data-text={t.name}
                  style={styleObj}
                  onClick={() => handleThemeClick(t)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleThemeClick(t) } }}
                >
                  <div className="relative w-[88%] h-[256px] rounded-2xl overflow-hidden border border-black/[0.06] mt-4">
                    <ScaledPreview theme={t} />
                  </div>
                  {isActive && <div className="absolute top-3 right-3 w-7 h-7 bg-[#E8FF86] text-black rounded-full flex items-center justify-center shadow-lg"><IconCheck c="w-3.5 h-3.5" /></div>}
                  {locked && (
                    <div className="glass-lock-overlay">
                      <div className="dw-lock w-12 h-12 rounded-2xl bg-[#0A0A0A] flex items-center justify-center shadow-xl"><IconLock c="w-6 h-6 text-[#E8FF86]" /></div>
                      <div className="text-[12px] font-semibold text-zinc-900 mt-1">Premium</div>
                      <div className="font-mono text-[10px] text-zinc-500 text-center leading-tight">Rs. 2999/mo</div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <div className="hidden md:flex absolute bottom-3 inset-x-0 justify-center pointer-events-none text-[10.5px] font-mono text-black/35">← scroll →</div>
        </div>
      </section>

      {/* Premium theme editor — THEME-SPECIFIC REAL PREVIEW — AUTO-SWITCH */}
      <div id="premium-editor-anchor" />
      {profile && (isPremium && isPremiumTheme(getTheme(theme) || { id: theme }) ? (
        <div className="dw-static mt-6">
          <PremiumThemeEditor
            profile={{ ...profile, store_theme: theme, premium_custom: premiumCustom }}
            onSave={(d: any) => { setPremiumCustom(d); setProfile((prev: any) => prev ? { ...prev, premium_custom: d } : prev) }}
          />
        </div>
      ) : (
        <div className="dw-static mt-6 rounded-[24px] border border-zinc-200/80 bg-white p-5 md:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-zinc-950">Make your storefront yours</div>
            <p className="mt-1 max-w-2xl text-[12.5px] leading-5 text-zinc-500">Choose an unlocked Premium theme above to open its live editor. Your saved design stays attached to that theme.</p>
          </div>
          {!isPremium && <button type="button" onClick={() => setActiveTab('payments')} className="h-10 shrink-0 rounded-full bg-[#0A0A0A] px-5 text-xs font-semibold text-white hover:bg-zinc-800">Explore Premium</button>}
        </div>
      ))}
    </div>
  )

  /* ---------------- PRODUCTS PAGE ---------------- */
  const productsPage = (
    <div id="dw-add-product" className="dw-page dw-stagger">
      <PageHeader
        title="Products"
        subtitle={`${products.length} of ${productLimit === 999999 ? '∞' : productLimit} used, ${imageLimit === 999999 ? 'unlimited' : imageLimit} image${imageLimit !== 1 ? 's' : ''} per product`}
      />

      {/* Usage strip */}
      <div className="grid grid-cols-3 divide-x divide-zinc-200/80 bg-white border border-zinc-200/80 rounded-2xl mb-5">
        <div className="p-4 md:p-5">
          <div className="text-[12px] text-zinc-500 font-medium">Products</div>
          <div className="mt-1 text-[22px] md:text-[28px] font-extrabold tracking-[-0.035em] tabular-nums leading-none">
            <CountUp value={products.length} /><span className="text-zinc-300 font-semibold">/{maxLabel(productLimit)}</span>
          </div>
          <div className="mt-3 h-1 rounded-full bg-zinc-100 overflow-hidden">
            <div className={`dw-grow h-full rounded-full transition-all duration-500 ${limitReached ? 'bg-red-500' : 'bg-[#0A0A0A]'}`} style={{ width: `${productPct}%` }} />
          </div>
        </div>
        <div className="p-4 md:p-5">
          <div className="text-[12px] text-zinc-500 font-medium">Images each</div>
          <div className="mt-1 text-[22px] md:text-[28px] font-extrabold tracking-[-0.035em] tabular-nums leading-none">{imageLimit === 999999 ? '∞' : <CountUp value={imageLimit} />}</div>
          <div className="mt-3 text-[11.5px] text-zinc-400">{currentPlanDef.name} plan</div>
        </div>
        <div className="p-4 md:p-5">
          <div className="text-[12px] text-zinc-500 font-medium">Remaining</div>
          {limitReached ? (
            <span className="mt-1.5 inline-flex items-center h-7 px-2.5 rounded-full bg-red-500 text-white text-[11px] font-bold">Limit reached</span>
          ) : (
            <div className="mt-1 text-[22px] md:text-[28px] font-extrabold tracking-[-0.035em] tabular-nums leading-none">
              {productLimit === 999999 ? '∞' : <CountUp value={productLimit - products.length} />}
              <span className="text-zinc-300 font-semibold text-[14px] md:text-[16px] ml-1">left</span>
            </div>
          )}
          <div className="mt-3 text-[11.5px] text-zinc-400">{limitReached ? 'Upgrade to add more' : 'before upgrade'}</div>
        </div>
      </div>

      {/* Editor */}
      <div className={`${UI.card} mb-6`}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-[15px] font-semibold tracking-[-0.02em]">{editingId ? 'Edit product' : 'New product'}</h3>
          {editingId && <button type="button" onClick={cancelEdit} className="text-[12px] font-semibold text-zinc-500 hover:text-black bg-transparent border-none cursor-pointer">Cancel edit</button>}
        </div>

        <div className="grid lg:grid-cols-[300px_1fr] gap-6">
          <label className="group/drop block self-start rounded-2xl border border-dashed border-zinc-300 bg-[#FAFAF9] p-4 cursor-pointer hover:border-zinc-900 hover:bg-white transition-colors focus-within:ring-2 focus-within:ring-black focus-within:ring-offset-2">
            <input type="file" accept="image/*" multiple onChange={handleFile} className="sr-only" />
            {previews.length ? (
              <div className="grid grid-cols-3 gap-2">
                {previews.map((src, i) => (
                  <div key={i} className="relative group/img">
                    <img src={src} alt="" className="w-full aspect-square object-cover rounded-xl border border-zinc-200/80" />
                    <button type="button" aria-label="Remove image" title="Remove this image" onClick={(e) => { e.preventDefault(); removeFileAt(i) }} className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-[#0A0A0A] text-white rounded-full opacity-100 md:opacity-0 md:group-hover/img:opacity-100 transition-opacity border-none cursor-pointer flex items-center justify-center">
                      <IconX c="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
                <div className="aspect-square rounded-xl border border-dashed border-zinc-300 bg-white flex flex-col items-center justify-center group-hover/drop:border-zinc-900 transition-colors">
                  <IconPlus c="w-4 h-4 text-zinc-400" />
                  <span className="text-[10.5px] font-medium mt-1 text-zinc-400">Add</span>
                </div>
              </div>
            ) : (
              <div className="py-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#0A0A0A] mx-auto flex items-center justify-center mb-3.5 transition-transform duration-300 group-hover/drop:-translate-y-1.5 group-hover/drop:rotate-[-6deg]"><IconUpload c="w-5 h-5 text-[#E8FF86]" /></div>
                <div className="font-semibold text-[13.5px] tracking-[-0.015em]">Drop images or click to upload</div>
                <div className="text-[11.5px] text-zinc-500 mt-1">PNG, JPG, WEBP, up to 5MB each</div>
                <div className="flex items-center justify-center gap-1.5 mt-4 flex-wrap">
                  {[['basic', 'Basic', '1'], ['advanced', 'Advanced', '5'], ['premium', 'Premium', '∞']].map(([id, n, v]) => (
                    <span key={id} className={`font-mono text-[10.5px] px-2 h-6 rounded-full inline-flex items-center border ${currentPlanId === id ? 'bg-[#E8FF86] border-[#E8FF86] text-black font-semibold' : 'bg-white border-zinc-200/80 text-zinc-500'}`}>{n} {v}</span>
                  ))}
                </div>
              </div>
            )}
          </label>

          <div className="grid md:grid-cols-2 gap-x-3.5 gap-y-4 content-start">
            <Field label="Product name *" className="md:col-span-2">
              <input placeholder="Linen kurta" value={prodName} onChange={e => setProdName(e.target.value)} className={UI.input} />
            </Field>
            <Field label="Price *">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-[12px] text-zinc-400 pointer-events-none">Rs.</span>
                <input placeholder="3500" type="number" value={prodPrice} onChange={e => setProdPrice(e.target.value)} className={`${UI.input} !pl-11 tabular-nums`} />
              </div>
            </Field>
            <Field label="Compare price (optional)">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-[12px] text-zinc-400 pointer-events-none">Rs.</span>
                <input placeholder="4500" type="number" value={prodOrigPrice} onChange={e => setProdOrigPrice(e.target.value)} className={`${UI.input} !pl-11 tabular-nums`} />
              </div>
            </Field>
            <Field label="Category">
              <select value={prodCategory} onChange={e => setProdCategory(e.target.value)} className={UI.input}>
                <option>General</option><option>Clothing</option><option>Shoes</option><option>Bags</option><option>Beauty</option><option>Electronics</option><option>Food</option><option>Other</option>
              </select>
            </Field>
            <Field label="Stock quantity">
              <input placeholder="100" type="number" value={prodStock} onChange={e => setProdStock(e.target.value)} className={`${UI.input} tabular-nums`} />
            </Field>
            <Field label="Sizes" hint="Comma separated">
              <input placeholder="S, M, L, XL" value={prodSizes} onChange={e => setProdSizes(e.target.value)} className={UI.input} />
            </Field>
            <Field label="Colors" hint="Comma separated">
              <input placeholder="Black, White, Red" value={prodColors} onChange={e => setProdColors(e.target.value)} className={UI.input} />
            </Field>
            <Field label="Description" className="md:col-span-2">
              <textarea placeholder="Materials, fit, care instructions..." value={prodDesc} onChange={e => setProdDesc(e.target.value)} className={`${UI.input} !h-auto min-h-[96px] py-3 resize-none`} />
            </Field>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6 pt-5 border-t border-zinc-200/80">
          {editingId && <button type="button" onClick={cancelEdit} className={`${BTN_LIGHT} h-10 px-5 text-[13px]`}>Cancel</button>}
          <button
            type="button"
            onClick={addProduct}
            disabled={uploading || (!editingId && products.length >= productLimit)}
            className={`${BTN_DARK} h-10 px-6 text-[13px]`}
          >
            {uploading ? <><Spinner /> Uploading...</> : !editingId && products.length >= productLimit ? `Limit ${productLimit === 999999 ? '∞' : productLimit} — Upgrade` : `${editingId ? 'Update' : 'Add'} product`}
          </button>
        </div>
      </div>

      <div className="dw-sg grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
        {products.length === 0 ? (
          <div className="col-span-2 md:col-span-3 lg:col-span-4 bg-white border border-dashed border-zinc-300 rounded-2xl p-12 flex flex-col items-center justify-center text-center">
            <div className="dw-float w-12 h-12 rounded-2xl bg-[#0A0A0A] flex items-center justify-center mb-3.5"><IconProducts c="w-5 h-5 text-[#E8FF86]" /></div>
            <div className="font-semibold text-[15px] tracking-[-0.02em]">No products yet</div>
            <div className="text-[12.5px] text-zinc-500 mt-1">Add your first product above. {productLimit === 999999 ? 'Unlimited' : productLimit} allowed on {currentPlanDef.name}.</div>
          </div>
        ) : products.map(p => (
          <PremiumProductCard key={p.id} p={p} imageLimit={imageLimit} onEdit={startEdit} onDelete={deleteProduct} />
        ))}
      </div>
    </div>
  )

  /* ---------------- STORE PAGE ---------------- */
  const storePage = (
    <div className="dw-page dw-stagger">
      <PageHeader
        title="Store"
        subtitle="How customers see and reach your business."
        actions={<button type="button" onClick={saveStore} disabled={saving} className={`${BTN_DARK} h-10 px-5 text-[13px]`}>{saving ? <><Spinner /> Saving...</> : saved ? <><IconCheck c="w-3.5 h-3.5" /> Saved</> : 'Save changes'}</button>}
      />

      <div className="grid lg:grid-cols-[1fr_340px] gap-4">
        <div className={`${UI.card} space-y-5`}>
          <Field label="Business name">
            <input value={businessName} onChange={e => { setBusinessName(e.target.value); setSaved(false) }} maxLength={80} className={UI.input} />
          </Field>
          <Field label="WhatsApp number" hint="Include country code, no spaces (e.g. 923001234567)">
            <input value={whatsapp} onChange={e => { setWhatsapp(e.target.value); setSaved(false) }} placeholder="923001234567" inputMode="tel" autoComplete="tel" maxLength={24} className={`${UI.input} font-mono`} />
          </Field>
          <Field label="Store URL" hint="3–40 lowercase letters or numbers, separated by single hyphens.">
            <div className="flex items-center rounded-xl border border-zinc-200/80 overflow-hidden bg-white transition-[border-color,box-shadow] focus-within:border-zinc-900 focus-within:ring-4 focus-within:ring-[#E8FF86]/70">
              <span className="pl-3.5 pr-3 mr-2.5 self-stretch flex items-center text-[12.5px] text-zinc-400 font-mono shrink-0 bg-zinc-50 border-r border-zinc-200/80">dukaanwhats.pk/s/</span>
              <input value={slug} onChange={e => { setSlug(e.target.value.toLowerCase()); setSaved(false) }} maxLength={40} autoComplete="off" spellCheck={false} className="flex-1 min-w-0 h-11 pr-3.5 bg-transparent text-[13.5px] font-mono outline-none border-none" />
            </div>
          </Field>
          {storeGrowthReady ? <section className="space-y-4 border-t border-zinc-200/80 pt-5">
            <div><h3 className="text-sm font-bold">Store experience</h3><p className="mt-1 text-xs text-zinc-500">Set your storefront language, delivery and search preview.</p></div>
            <Field label="Storefront language">
              <select value={storeLanguage} onChange={event => { setStoreLanguage(event.target.value as 'en' | 'ur'); setSaved(false) }} className={UI.input}><option value="en">English</option><option value="ur">اردو</option></select>
            </Field>
            <div className="space-y-3 rounded-xl border border-zinc-200 p-4">
              <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={deliveryEnabled} onChange={event => { setDeliveryEnabled(event.target.checked); setSaved(false) }} className="mt-0.5 accent-black" /><span><strong>Offer delivery</strong><span className="mt-0.5 block text-xs text-zinc-500">Customers can request delivery from supported areas.</span></span></label>
              <Field label="Delivery fee (PKR)"><input type="number" min="0" step="1" value={deliveryFee} onChange={event => { setDeliveryFee(event.target.value); setSaved(false) }} className={UI.input} /></Field>
              <Field label="Delivery areas" hint="Separate areas with commas. Example: Islamabad, Rawalpindi">
                <input value={deliveryAreas} onChange={event => { setDeliveryAreas(event.target.value); setSaved(false) }} maxLength={500} placeholder="Islamabad, Rawalpindi" className={UI.input} />
              </Field>
              <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={pickupEnabled} onChange={event => { setPickupEnabled(event.target.checked); setSaved(false) }} className="accent-black" /><span>Allow customer pickup</span></label>
              <label className="flex items-start gap-3 border-t border-zinc-100 pt-3 text-sm"><input type="checkbox" checked={codEnabled} onChange={event => { setCodEnabled(event.target.checked); setSaved(false) }} className="mt-0.5 accent-black" /><span><strong>Cash on delivery</strong><span className="mt-0.5 block text-xs text-zinc-500">Customers can choose COD before confirming on WhatsApp.</span></span></label>
              <Field label="COD details" hint="For example: cash only; payment is collected when your order arrives."><textarea value={codDetails} onChange={event => { setCodDetails(event.target.value); setSaved(false) }} maxLength={300} className={`${UI.input} !h-auto min-h-[70px] py-3 resize-none`} /></Field>
            </div>
            <Field label="Search title" hint="Optional page title shown in search and link previews (up to 80 characters).">
              <input value={seoTitle} onChange={event => { setSeoTitle(event.target.value); setSaved(false) }} maxLength={80} className={UI.input} placeholder={`${businessName || 'Your store'} | DukaanWhats`} />
            </Field>
            <Field label="Search description" hint="Optional description for search and social previews (up to 250 characters).">
              <textarea value={seoDescription} onChange={event => { setSeoDescription(event.target.value); setSaved(false) }} maxLength={250} className={`${UI.input} !h-auto min-h-[76px] py-3 resize-none`} placeholder="Describe your store and what customers can find." />
            </Field>
          </section> : <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">Storefront growth settings are temporarily unavailable while the database update is being prepared. Your existing store settings remain usable.</div>}
          <div className="flex gap-2 pt-1 flex-wrap">
            <button type="button" onClick={copyLink} title="Copy your store link to share" className={`${BTN_LIGHT} h-10 px-5 text-[13px]`}>
              {copied ? <><IconCheck c="w-3.5 h-3.5" /> Copied</> : <><IconCopy c="w-3.5 h-3.5" /> Copy link</>}
            </button>
            {publishedSlug && slug.trim().toLowerCase() === publishedSlug ? (
              <Link href={`/s/${publishedSlug}`} target="_blank" rel="noopener noreferrer" className={`${BTN_LIGHT} h-10 px-5 text-[13px] no-underline`}>Preview <IconExternal c="w-3 h-3" /></Link>
            ) : (
              <button type="button" disabled title="Save this store URL before previewing" className={`${BTN_LIGHT} h-10 px-5 text-[13px] cursor-not-allowed opacity-50`}>Save URL to preview</button>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className={UI.card}>
            <div className="text-[12px] font-medium text-zinc-500">Current plan</div>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="text-[26px] font-extrabold tracking-[-0.035em] leading-none">{currentPlanDef.name}</span>
              {currentPlanId === 'advanced' && <span className="text-[10.5px] font-bold px-2 h-5 inline-flex items-center rounded-full text-black bg-[#E8FF86]">Popular</span>}
            </div>
            <ul className="mt-4 space-y-2">
              {currentPlanDef.features.slice(0, 3).map(f => (
                <li key={f} className="flex items-center gap-2 text-[12.5px] text-zinc-600"><IconCheck c="w-3 h-3 text-zinc-900 shrink-0" />{f}</li>
              ))}
            </ul>
            {!isPremium && <button type="button" onClick={() => setActiveTab('payments')} className={`${BTN_DARK} mt-5 w-full h-10 text-[13px]`}>Upgrade plan</button>}
          </div>
          <div className={UI.card}>
            <div className="text-[12px] font-medium text-zinc-500 mb-3">Store preview</div>
            <BrowserFrame url={`dukaanwhats.pk/s/${slug || 'your-slug'}`} theme={currentTheme} tall={premiumThemes.some(p => p.id === currentTheme.id)} />
          </div>
        </div>
      </div>
    </div>
  )

  /* ---------------- ORDERS PAGE ---------------- */
  const ordersPage = (
    <div className="dw-page dw-stagger">
      {!profile ? <div className="p-8 text-center text-zinc-500">Loading orders…</div> : !storeGrowthReady ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm leading-6 text-amber-950">The order inbox is being prepared. It will become available once the store database update is complete.</div> : <OrdersDashboard userId={profile.id} isAdvanced={isAdvanced} />}
    </div>
  )

  /* ---------------- ANALYTICS PAGE ---------------- */
  const analyticsPage = (
    <div className="dw-page dw-stagger">
      <PageHeader title="Analytics" subtitle="Real-time store performance." />
      {!profile ? (
        <div className="p-8 text-center text-zinc-500 text-[13px]">Loading analytics...</div>
      ) : currentPlanId === 'premium' ? (
        <RealAnalytics userId={profile.id} currentPlanId={currentPlanId} />
      ) : (
        <div className={`${UI.card} relative overflow-hidden min-h-[440px]`}>
          <div aria-hidden className="grid grid-cols-2 md:grid-cols-4 gap-3 blur-[3px] opacity-60 select-none pointer-events-none">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="dw-skel rounded-xl border border-zinc-200/80 p-4">
                <div className="h-2 w-14 rounded bg-zinc-200" />
                <div className="h-6 w-20 rounded bg-zinc-900/80 mt-3" />
                <div className="h-9 mt-4 rounded bg-zinc-100" />
              </div>
            ))}
            <div className="dw-skel col-span-2 md:col-span-4 h-32 rounded-xl border border-zinc-200/80 bg-zinc-50" />
          </div>
          <div className="absolute inset-0 flex items-center justify-center p-5">
            <div className="w-full max-w-[420px] rounded-2xl border border-zinc-200/80 bg-white/85 backdrop-blur-md p-6 md:p-7 text-center shadow-[0_24px_60px_-28px_rgba(10,10,10,0.4)]">
              <div className="dw-float w-12 h-12 rounded-2xl bg-[#0A0A0A] flex items-center justify-center mx-auto">
                <IconAnalytics c="w-6 h-6 text-[#E8FF86]" />
              </div>
              <h3 className="font-extrabold text-[22px] tracking-[-0.03em] mt-4">Analytics is Premium</h3>
              <p className="text-[13px] text-zinc-500 mt-2 leading-relaxed">
                You&apos;re on <b className="text-black font-semibold">{currentPlanDef.name}</b>. Upgrade to Premium to unlock real-time visitors, orders, conversion rate and revenue insights.
              </p>
              <div className="flex flex-wrap gap-1.5 justify-center mt-4">
                {['Live Visitors', 'Conversion Rate', 'Revenue', 'Orders', 'Traffic Sources', 'Retention'].map(f => (
                  <span key={f} className="text-[11px] font-medium bg-zinc-100 border border-zinc-200/80 px-2.5 h-6 rounded-full flex items-center text-zinc-600">{f}</span>
                ))}
              </div>
              <button type="button" onClick={() => setActiveTab('payments')} className={`${BTN_DARK} dw-idle mt-6 h-11 px-7 text-[13px]`}>
                Upgrade to Premium
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  /* ---------------- PAYMENTS PAGE ---------------- */
  const paymentsPage = (
    <div className="dw-page dw-stagger">
      <PageHeader title="Plans & billing" subtitle={`You are on ${currentPlanDef.name}.`} />

      {myPayments.length > 0 && (
        <div className={`${UI.card} mb-4`}>
          <SectionHead
            title="Payment history"
            action={myPayments.filter((p: any) => p.status === 'pending').length > 0 ? (
              <span className="text-[11.5px] font-medium bg-amber-50 border border-amber-200 text-amber-800 px-2.5 h-6 rounded-full flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse" />
                {myPayments.filter((p: any) => p.status === 'pending').length} pending
              </span>
            ) : undefined}
          />
          <div className="divide-y divide-zinc-200/80 border border-zinc-200/80 rounded-xl overflow-hidden">
            {myPayments.slice(0, 5).map((p: any) => {
              const s = paymentStatusUI(p.status)
              return (
                <div key={p.id} className="flex items-center justify-between gap-3 bg-[#FAFAF9] p-3.5">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className={`shrink-0 h-6 px-2.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 border ${s.chip}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                      {s.label}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-bold tracking-[-0.01em]">{p.plan_id.toUpperCase()}</span>
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-zinc-600">{p.billing_cycle || 'monthly'}</span>
                        <span className="text-[12.5px] font-medium text-zinc-600 tabular-nums">Rs. {p.amount}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className={UI.chipMono}>{p.txn_id}</span>
                        <span className="font-mono text-[10.5px] text-zinc-400 hidden md:inline">{new Date(p.created_at).toLocaleDateString()} · Till {p.till_id}</span>
                      </div>
                    </div>
                  </div>
                  <div className={`text-[12px] font-semibold shrink-0 text-right ${s.rightCls}`}>{s.right}</div>
                </div>
              )
            })}
          </div>
          {justSubmitted && justSubmitted.status === 'pending' && (
            <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-3">
              <span className="w-2 h-2 mt-1.5 bg-amber-500 rounded-full animate-pulse shrink-0" />
              <div>
                <div className="text-[13px] font-semibold text-amber-900">Payment submitted — pending verification</div>
                <div className="text-[12px] text-amber-800/80 mt-0.5 leading-[1.55]">
                  Verifying Txn ID <span className="font-mono bg-white px-1.5 py-0.5 rounded-md border border-amber-200">{justSubmitted.txn_id}</span>. WhatsApp notification within 1 hour.
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className={UI.card}>
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <h3 className="text-[17px] font-extrabold tracking-[-0.025em]">Pay to JazzCash Till <span className="font-mono font-medium text-zinc-400">{TILL_ID}</span></h3>
            <p className="text-[12.5px] text-zinc-500 mt-1">Send payment, then submit the Transaction ID.</p>
          </div>
          <div role="group" aria-label="Billing period" className="relative grid grid-cols-2 bg-zinc-100 border border-zinc-200/80 rounded-full p-1 min-w-[220px]">
            <span aria-hidden className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#0A0A0A] shadow-[0_6px_16px_-6px_rgba(10,10,10,0.6)] transition-transform duration-500 ease-[cubic-bezier(.2,.9,.25,1.1)]" style={{ transform: billing === 'yearly' ? 'translateX(100%)' : 'translateX(0)' }} />
            <button type="button" aria-pressed={billing === 'monthly'} onClick={() => setBilling('monthly')} className={`relative z-10 h-8 px-4 rounded-full text-[12.5px] font-semibold border-none cursor-pointer bg-transparent transition-colors duration-300 ${billing === 'monthly' ? 'text-white' : 'text-zinc-500 hover:text-zinc-900'}`}>Monthly</button>
            <button type="button" aria-pressed={billing === 'yearly'} onClick={() => setBilling('yearly')} className={`relative z-10 h-8 px-4 rounded-full text-[12.5px] font-semibold border-none cursor-pointer bg-transparent transition-colors duration-300 flex items-center justify-center gap-1.5 ${billing === 'yearly' ? 'text-white' : 'text-zinc-500 hover:text-zinc-900'}`}>
              Yearly <span className="text-[10px] px-1.5 py-0.5 rounded-full text-black font-bold bg-[#E8FF86]">-22%</span>
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-[320px_1fr] gap-5">
          <div className="bg-[#0A0A0A] text-white rounded-2xl p-5 relative overflow-hidden self-start">
            <div className="absolute inset-0 opacity-[0.07] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)', backgroundSize: '18px 18px' }} />
            <div className="relative">
              <div className="flex justify-between items-center mb-3">
                <div className="text-[12px] font-medium text-white/55">JazzCash till</div>
                <button type="button" onClick={copyTill} title="Copy JazzCash Till ID" className="h-7 px-3 bg-white/10 border border-white/10 backdrop-blur-md rounded-full text-[11.5px] font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer inline-flex items-center gap-1.5">
                  {copiedTill ? <><IconCheck c="w-3 h-3 text-[#E8FF86]" /> Copied</> : <><IconCopy c="w-3 h-3" /> Copy</>}
                </button>
              </div>
              <div className="bg-white/[0.06] border border-white/[0.08] rounded-xl p-4">
                <div className="text-[11px] text-white/40">Till ID</div>
                <div className="text-[28px] font-semibold font-mono tracking-[0.04em] text-[#E8FF86] mt-0.5">{TILL_ID}</div>
              </div>
              <div className="mt-3 bg-white rounded-xl p-3">
                <img src={`https://barcodeapi.org/api/code128/${TILL_ID}`} alt="Barcode" className="w-full h-[40px] object-contain" />
                <div className="text-center text-[10.5px] font-mono text-black font-semibold tracking-[0.3em] mt-1">{TILL_ID}</div>
              </div>
              <div className="mt-3 bg-white rounded-xl p-2.5 flex justify-center">
                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=JAZZCASH_TILL_${TILL_ID}`} alt="QR" className="w-[100px] h-[100px]" />
              </div>
            </div>
          </div>

          <div role="radiogroup" aria-label="Choose a plan" className="space-y-3">
            {plans.map(p => {
              const displayPrice = getDisplayPrice(p)
              const isCurrent = currentPlanId === p.id
              const isSelected = selectedPlan?.id === p.id
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  key={p.id}
                  onClick={() => setSelectedPlan(p)}
                  className={`w-full text-left rounded-2xl border p-4 md:p-5 transition-all cursor-pointer bg-white ${UI.focus} ${isSelected ? 'border-zinc-900 shadow-[0_0_0_1px_#0A0A0A,0_0_0_5px_#E8FF86]' : isCurrent ? 'border-zinc-400 bg-[#FAFAF9]' : 'border-zinc-200/80 hover:border-zinc-400'}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span className={`mt-1 w-4 h-4 rounded-full border grid place-items-center shrink-0 transition-colors ${isSelected ? 'border-zinc-900 bg-[#0A0A0A]' : 'border-zinc-300 bg-white'}`}>
                        {isSelected && <span className="dw-dot w-1.5 h-1.5 rounded-full bg-[#E8FF86]" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-[16px] tracking-[-0.025em]">{p.name}</span>
                          {isCurrent && <span className="bg-[#0A0A0A] text-white text-[10px] px-2 h-[18px] rounded-full font-semibold flex items-center">Current</span>}
                          {p.id === 'advanced' && <span className="text-black text-[10px] px-2 h-[18px] rounded-full font-bold flex items-center bg-[#E8FF86]">Popular</span>}
                        </div>
                        <ul className="mt-3 grid sm:grid-cols-2 gap-x-4 gap-y-1.5">
                          {p.features.map(f => (
                            <li key={f} className="flex items-center gap-2 text-[12px] text-zinc-600"><IconCheck c="w-3 h-3 text-zinc-900 shrink-0" />{f}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-[18px] tracking-[-0.035em] tabular-nums">Rs. {displayPrice}</div>
                      <div className="text-[11px] text-zinc-400 font-mono mt-0.5">{billing === 'yearly' && p.yearlyTotal > 0 ? `Rs. ${p.yearlyTotal.toLocaleString()}/yr` : '/month'}</div>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {selectedPlan && selectedPlan.monthly > 0 && (
          <div className="mt-5 rounded-2xl border border-zinc-900 bg-white p-5 md:p-6 shadow-[0_0_0_5px_rgba(232,255,134,0.55)]">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="w-8 h-8 rounded-full bg-[#0A0A0A] text-[#E8FF86] flex items-center justify-center text-[12px] font-bold">₨</div>
              <div className="text-[14px] font-semibold tracking-[-0.015em]">Pay Rs. {(billing === 'monthly' ? selectedPlan.monthly : selectedPlan.yearlyTotal).toLocaleString()} to Till <span className="font-mono">{TILL_ID}</span></div>
              <span className="ml-auto text-[11px] font-semibold bg-zinc-100 border border-zinc-200/80 text-zinc-700 px-2.5 h-6 rounded-full flex items-center capitalize">{billing}</span>
            </div>
            <div className="mt-4">
              <Field label="Transaction ID" hint="Find it in the JazzCash confirmation SMS.">
                <input
                  value={txnId}
                  onChange={e => setTxnId(e.target.value)}
                  placeholder="Enter Transaction ID from JazzCash SMS"
                  className={`${UI.input} font-mono !text-[13px]`}
                />
              </Field>
            </div>
            <button
              type="button"
              onClick={handleBuyPlan}
              disabled={purchasing}
              className={`${BTN_DARK} mt-4 w-full h-11 text-[13px]`}
            >
              {purchasing ? <><Spinner /> Submitting...</> : `I Paid — Activate ${selectedPlan.name}`}
            </button>
          </div>
        )}
      </div>
    </div>
  )

  /* ---------------- LAYOUT ---------------- */
  return (
    <div
      data-app-page
      className="dw-root min-h-screen bg-[#FAFAF9] text-zinc-900"
      onPointerMove={(e) => {
        const t = e.target as HTMLElement
        const card = t.closest?.('.dw-spot-card') as HTMLElement | null
        if (card) {
          const r = card.getBoundingClientRect()
          card.style.setProperty('--px', `${e.clientX - r.left}px`)
          card.style.setProperty('--py', `${e.clientY - r.top}px`)
        }
        const m = t.closest?.('.dw-magnet') as HTMLElement | null
        if (m && e.pointerType === 'mouse') {
          const r = m.getBoundingClientRect()
          m.style.setProperty('--tx', `${(((e.clientX - (r.left + r.width / 2)) / r.width) * 7).toFixed(1)}px`)
          m.style.setProperty('--ty', `${(((e.clientY - (r.top + r.height / 2)) / r.height) * 6).toFixed(1)}px`)
        }
      }}
      onPointerOut={(e) => {
        const m = (e.target as HTMLElement).closest?.('.dw-magnet') as HTMLElement | null
        if (m && !m.contains(e.relatedTarget as Node | null)) { m.style.setProperty('--tx', '0px'); m.style.setProperty('--ty', '0px') }
      }}
      onPointerDown={(e) => {
        const b = (e.target as HTMLElement).closest?.('.dw-ripple') as HTMLButtonElement | null
        if (!b || b.disabled) return
        const r = b.getBoundingClientRect()
        const size = Math.max(r.width, r.height) * 2
        const dot = document.createElement('span')
        dot.className = 'dw-ripple-dot'
        dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`
        b.appendChild(dot)
        dot.addEventListener('animationend', () => dot.remove())
      }}
    >
      <div aria-hidden className="dw-progress" />
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700;800&family=Geist+Mono:wght@400;500;600&display=swap');
        .dw-root { font-family: 'Inter Tight', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
        .dw-root input, .dw-root select, .dw-root textarea, .dw-root button { font-family: inherit; }
        .dw-root .font-mono { font-family: 'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-variant-numeric: tabular-nums; }
        .dw-root .no-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }
        .dw-root .no-scrollbar::-webkit-scrollbar { display: none; }
        /* ---------- safety: nothing may ever widen the page ---------- */
        body { overflow-x: hidden; }
        .dw-root { overflow-x: clip; }
        .dw-root ::selection { background: #E8FF86; color: #0A0A0A; }
        /* wrappers around third-party previews must never carry a transform/filter (they would re-anchor fixed drawers) */
        .dw-root .dw-stagger > .dw-static { animation: none !important; transform: none !important; filter: none !important; opacity: 1 !important; }

        /* ---------- motion system ---------- */
        @keyframes dwRise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        .dw-stagger > * { animation: dwRise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
        .dw-stagger > *:nth-child(2) { animation-delay: 0.07s; }
        .dw-stagger > *:nth-child(3) { animation-delay: 0.14s; }
        .dw-stagger > *:nth-child(4) { animation-delay: 0.21s; }
        .dw-stagger > *:nth-child(n+5) { animation-delay: 0.28s; }
        @supports (animation-timeline: view()) {
          .dw-stagger > *:nth-child(n+4) { animation: dwRise linear both; animation-timeline: view(); animation-range: entry 0% entry 38%; }
        }
        ${Array.from({ length: 12 }, (_, i) => `.dw-sg > *:nth-child(${i + 1}) { animation: dwRise 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) ${0.12 + i * 0.05}s both; }`).join('\n        ')}

        @keyframes dwChar { from { opacity: 0; transform: translateY(0.55em) rotateX(-55deg); filter: blur(8px); } to { opacity: 1; transform: none; filter: none; } }
        .dw-char { display: inline-block; animation: dwChar 0.75s cubic-bezier(0.2, 0.9, 0.2, 1) both; transform-origin: 50% 100%; }
        @keyframes dwSwap { from { opacity: 0; transform: translateY(10px) scale(0.95); filter: blur(10px); } to { opacity: 1; transform: none; filter: none; } }
        .dw-swap { animation: dwSwap 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) 0.1s both; }

        @keyframes dwSpin { to { transform: rotate(1turn); } }
        .dw-spin { position: relative; padding: 1px; border-radius: 13px; overflow: hidden; background: rgba(255,255,255,0.08); }
        .dw-spin::before { content: ''; position: absolute; inset: -100%; background: conic-gradient(from 0deg, transparent 0 70%, rgba(232,255,134,0.95) 86%, transparent 100%); animation: dwSpin 6s linear infinite; }
        .dw-spin > * { position: relative; }

        @keyframes dwDrift { to { transform: translate3d(-70px, 46px, 0) scale(1.18); } }
        .dw-aurora { position: absolute; border-radius: 9999px; filter: blur(80px); pointer-events: none; }
        .dw-aurora.a { width: 340px; height: 340px; background: #E8FF86; opacity: 0.16; top: -130px; right: -50px; animation: dwDrift 16s ease-in-out infinite alternate; }
        .dw-aurora.b { width: 300px; height: 300px; background: #ffffff; opacity: 0.07; bottom: -160px; left: 18%; animation: dwDrift 22s ease-in-out infinite alternate-reverse; }
        .dw-spot { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 0.4s; background: radial-gradient(460px circle at var(--mx, 70%) var(--my, 30%), rgba(232,255,134,0.13), transparent 60%); }
        .dw-hero:hover .dw-spot { opacity: 1; }

        .dw-root .dw-tilt { transform: perspective(900px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) translateY(var(--ty, 0px)); transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.3s, border-color 0.2s; will-change: transform; }
        .dw-root .dw-tilt:hover { --ty: -5px; }
        .dw-tilt::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0; transition: opacity 0.3s; background: radial-gradient(260px circle at var(--gx, 50%) var(--gy, 50%), rgba(232,255,134,0.32), transparent 62%); }
        .dw-tilt:hover::after { opacity: 1; }

        .dw-shine::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.32) 50%, transparent 70%); transform: translateX(-120%); transition: transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1); }
        .dw-shine:hover::after { transform: translateX(120%); }

        @keyframes dwGrow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .dw-grow { transform-origin: left; animation: dwGrow 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) 0.25s both; }
        @keyframes dwWiggle { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-12deg) scale(1.06); } 60% { transform: rotate(9deg) scale(1.06); } }
        .group:hover .dw-lock { animation: dwWiggle 0.55s ease; }

        @keyframes dwToast { from { opacity: 0; transform: translateY(18px) scale(0.96); filter: blur(4px); } to { opacity: 1; transform: none; filter: none; } }
        .dw-toast { animation: dwToast 0.42s cubic-bezier(0.2, 0.9, 0.25, 1.1) both; }
        @keyframes dwFade { from { opacity: 0; } to { opacity: 1; } }
        .dw-fade { animation: dwFade 0.25s ease both; }
        @keyframes dwPop { from { opacity: 0; transform: translateY(26px) scale(0.93); } to { opacity: 1; transform: none; } }
        .dw-pop { animation: dwPop 0.5s cubic-bezier(0.2, 0.9, 0.25, 1.1) both; }
        @keyframes dwDraw { to { stroke-dashoffset: 0; } }
        .dw-draw polyline { stroke-dasharray: 30; stroke-dashoffset: 30; animation: dwDraw 0.5s ease-out 0.35s forwards; }
        @keyframes dwRing { from { opacity: 0.7; transform: scale(0.9); } to { opacity: 0; transform: scale(2.1); } }
        .dw-ring { animation: dwRing 1.3s ease-out 0.25s 2 both; }
        @keyframes dwBurst { 0% { opacity: 1; transform: rotate(var(--a)) translateX(0) scale(1); } 100% { opacity: 0; transform: rotate(var(--a)) translateX(var(--d)) scale(0.35); } }
        .dw-confetti { position: absolute; width: 6px; height: 6px; border-radius: 2px; opacity: 0; animation: dwBurst 0.95s cubic-bezier(0.15, 0.8, 0.3, 1) both; }

        /* ---------- buttons & surfaces ---------- */
        .dw-root .dw-magnet { translate: var(--tx, 0px) var(--ty, 0px); }
        .dw-btn svg { transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1); }
        .dw-btn:hover svg { transform: translate(1.5px, -1.5px); }
        .dw-ripple-dot { position: absolute; border-radius: 9999px; background: currentColor; opacity: 0.22; pointer-events: none; transform: scale(0); animation: dwRipple 0.65s cubic-bezier(0.2, 0.7, 0.3, 1) forwards; }
        @keyframes dwRipple { to { transform: scale(1); opacity: 0; } }
        .dw-idle::before { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(110deg, transparent 38%, rgba(255,255,255,0.65) 50%, transparent 62%); transform: translateX(-130%); animation: dwIdle 4.4s ease-in-out 1.6s infinite; }
        @keyframes dwIdle { 0%, 55% { transform: translateX(-130%); } 100% { transform: translateX(130%); } }
        .dw-spot-card::before { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0; transition: opacity 0.35s; background: radial-gradient(340px circle at var(--px, 50%) var(--py, 50%), rgba(232,255,134,0.26), transparent 65%); }
        .dw-spot-card:hover::before { opacity: 1; }
        .dw-spot-card { transition: border-color 0.25s, box-shadow 0.3s; }
        .dw-spot-card:hover { border-color: rgba(10,10,10,0.22); box-shadow: 0 18px 40px -26px rgba(10,10,10,0.3); }
        @keyframes dwSkel { to { transform: translateX(100%); } }
        .dw-skel { position: relative; overflow: hidden; }
        .dw-skel::after { content: ''; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,0.8) 50%, transparent 70%); transform: translateX(-100%); animation: dwSkel 2.2s ease-in-out infinite; }
        @keyframes dwFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        .dw-float { animation: dwFloat 3.4s ease-in-out infinite; }
        @keyframes dwDot { 0% { transform: scale(0); } 60% { transform: scale(1.9); } 100% { transform: scale(1); } }
        .dw-dot { animation: dwDot 0.45s cubic-bezier(0.2, 0.9, 0.25, 1.3) both; }
        @keyframes dwBounce { 0% { transform: scale(0.65) translateY(3px); } 55% { transform: scale(1.2) translateY(-2px); } 100% { transform: none; } }
        .dw-nav-on svg { animation: dwBounce 0.55s cubic-bezier(0.2, 0.9, 0.25, 1.2) both; }
        .dw-logo { transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.25, 1.5); }
        a:hover > .dw-logo { transform: rotate(-10deg) scale(1.08); }

        /* scroll-linked chrome: progress bar + top-bar shadow (progressive enhancement) */
        .dw-progress { display: none; }
        @supports (animation-timeline: scroll()) {
          .dw-progress { display: block; position: fixed; top: 0; left: 0; right: 0; height: 2px; z-index: 70; pointer-events: none; background: linear-gradient(90deg, #0A0A0A, #E8FF86); box-shadow: 0 0 12px rgba(232,255,134,0.8); transform: scaleX(0); transform-origin: left; animation: dwProg linear both; animation-timeline: scroll(root); }
          @keyframes dwProg { to { transform: scaleX(1); } }
          .dw-bar { animation: dwBar linear both; animation-timeline: scroll(root); animation-range: 0 90px; }
          @keyframes dwBar { from { box-shadow: 0 0 0 rgba(10,10,10,0); } to { box-shadow: 0 10px 28px -18px rgba(10,10,10,0.35); } }
        }

        .glass-container { position: relative; display: flex; justify-content: flex-start; align-items: center; min-height: 480px; padding: 76px 56px 84px 96px; gap: 0; overflow-x: auto; overflow-y: visible; scroll-snap-type: x proximity; -webkit-overflow-scrolling: touch; }
        .glass-container::-webkit-scrollbar { height: 5px; }
        .glass-container::-webkit-scrollbar-thumb { background: rgba(10,10,10,0.12); border-radius: 999px; }
        .glass-container .glass { position: relative; width: 260px; height: 340px; flex-shrink: 0; background: rgba(255,255,255,0.9); border: 1px solid rgba(10,10,10,0.08); box-shadow: 0 20px 50px rgba(10,10,10,0.08), 0 1px 0 rgba(255,255,255,1) inset; display: flex; justify-content: flex-start; align-items: center; flex-direction: column; transition: all 0.55s cubic-bezier(0.23,1,0.32,1); border-radius: 20px; margin: 0 -36px; backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); transform: rotate(calc(var(--r) * 1deg)) translateY(0); cursor: pointer; overflow: hidden; outline: none; animation: dwDrop 0.85s cubic-bezier(0.2, 0.9, 0.2, 1) calc(var(--i, 0) * 75ms) backwards; }
        @keyframes dwDrop { from { opacity: 0; transform: translateY(54px) rotate(calc(var(--r) * 1deg)) scale(0.9); } }
        @keyframes dwHalo { 0%, 100% { box-shadow: 0 32px 80px rgba(10,10,10,0.25), 0 0 0 5px #E8FF86; } 50% { box-shadow: 0 32px 80px rgba(10,10,10,0.25), 0 0 0 10px rgba(232,255,134,0.4); } }
        .glass-container .glass::after { content: ''; position: absolute; inset: 0; z-index: 5; pointer-events: none; background: linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.55) 50%, transparent 65%); transform: translateX(-130%); transition: transform 0.9s cubic-bezier(0.2, 0.8, 0.2, 1); }
        .glass-container .glass:hover::after { transform: translateX(130%); }
        .glass-container .glass:hover, .glass-container .glass:focus-visible { transform: rotate(0deg) translateY(-12px) scale(1.05); margin: 0 20px; box-shadow: 0 32px 80px rgba(10,10,10,0.16), 0 0 0 1px rgba(10,10,10,0.06); z-index: 10; background: #fff; }
        .glass-container .glass:focus-visible { box-shadow: 0 0 0 2px #0A0A0A, 0 0 0 5px #E8FF86; }
        .glass-container .glass::before { content: attr(data-text); position: absolute; bottom: 0; width: 100%; height: 46px; background: #fff; border-top: 1px solid rgba(10,10,10,0.06); display: flex; justify-content: center; align-items: center; color: #0A0A0A; font-size: 13px; font-weight: 600; letter-spacing: -0.015em; }
        .glass-container .glass.selected { background: #0A0A0A; border: 1px solid #0A0A0A; transform: rotate(0deg) translateY(-16px) scale(1.07); margin: 0 24px; z-index: 20; box-shadow: 0 32px 80px rgba(10,10,10,0.25), 0 0 0 5px #E8FF86; animation: dwDrop 0.85s cubic-bezier(0.2, 0.9, 0.2, 1) calc(var(--i, 0) * 75ms) backwards, dwHalo 2.8s ease-in-out 1.3s infinite; }
        .glass-container .glass.selected::before { background: #0A0A0A; color: #fff; border-top: 1px solid rgba(255,255,255,0.1); }
        .glass-lock-overlay { position: absolute; inset: 0; background: rgba(255,255,255,0.8); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; z-index: 10; border-radius: 20px; }
        @media (max-width: 768px) {
          .glass-container .glass { width: 190px; height: 260px; margin: 0 -22px; }
          .glass-container { min-height: 400px; padding: 56px 48px 64px 56px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .dw-root *, .dw-root *::before, .dw-root *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; scroll-behavior: auto !important; }
        }
      `}</style>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-[#0A0A0A] text-white fixed inset-y-0 left-0 z-40 border-r border-white/[0.06]">
        <div className="px-5 pt-6 pb-5 border-b border-white/[0.06]">
          <Link href="/" className="flex items-center gap-3 no-underline text-inherit">
            <div className="dw-logo w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-[15px] text-black bg-[#E8FF86]">D</div>
            <div>
              <div className="font-bold text-[15px] tracking-[-0.025em] leading-none">DukaanWhats</div>
              <div className="text-[11.5px] text-white/40 mt-1">Dashboard</div>
            </div>
          </Link>
        </div>

        <nav aria-label="Dashboard" className="relative flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          <span aria-hidden className="absolute left-3 right-3 top-4 h-10 rounded-xl bg-white/[0.07] transition-transform duration-500 ease-[cubic-bezier(.2,.9,.25,1.05)]" style={{ transform: `translateY(${activeIdx * 42}px)` }}>
            <span className="absolute -left-3 top-2.5 bottom-2.5 w-[3px] rounded-full bg-[#E8FF86] shadow-[0_0_14px_2px_rgba(232,255,134,0.55)]" />
          </span>
          {sidebarNav.map(item => {
            const active = activeTab === item.id
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => item.id === 'orders' && !isAdvanced ? setActiveTab('payments') : setActiveTab(item.id as any)}
                aria-current={active ? 'page' : undefined}
                className={`group relative z-10 w-full flex items-center gap-3 px-3 h-10 rounded-xl text-[13.5px] font-medium tracking-[-0.01em] transition-colors border-none cursor-pointer bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8FF86]/70 ${active ? 'text-white' : 'text-white/55 hover:text-white hover:bg-white/[0.04]'}`}
              >
                <item.Icon c={`w-[17px] h-[17px] transition-colors duration-300 ${active ? 'text-[#E8FF86]' : ''}`} />
                <span className="flex-1 text-left transition-transform duration-300 group-hover:translate-x-0.5">{item.label}</span>
                {'badge' in item && item.badge && <span className="text-[11px] font-mono text-white/40">{item.badge}</span>}
                {'pro' in item && item.pro && <span className="text-[10px] font-bold text-black px-1.5 h-4 inline-flex items-center rounded-full bg-[#E8FF86]">Pro</span>}
              </button>
            )
          })}
        </nav>

        <div className="p-3 border-t border-white/[0.06]">
          <div className="bg-[#18181B] border border-white/[0.07] rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                {isPremium ? <LiveDot /> : <span className="w-2 h-2 rounded-full bg-white/30" />}
                <span className="text-[12.5px] font-semibold tracking-[-0.01em]">{currentPlanDef.name} plan</span>
              </div>
              <span className="font-mono text-[11px] text-white/40"><CountUp value={products.length} />/{maxLabel(productLimit)}</span>
            </div>
            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
              <div className="dw-grow h-full rounded-full bg-[#E8FF86] transition-all duration-500 shadow-[0_0_10px_rgba(232,255,134,0.6)]" style={{ width: `${productPct}%` }} />
            </div>
            <div className="text-[11.5px] text-white/40 leading-snug mt-2.5 mb-3.5">
              {maxLabel(productLimit)} products, {maxLabel(imageLimit)} img each
            </div>
            {!isPremium ? (
              <button type="button" onClick={() => setActiveTab('payments')} className={`${BTN_LIME} dw-idle w-full h-9 text-[12.5px] !rounded-xl focus-visible:!ring-offset-[#18181B] focus-visible:!ring-[#E8FF86]`}>
                Upgrade plan
              </button>
            ) : (
              <div className="dw-idle relative overflow-hidden w-full h-9 rounded-xl text-[12.5px] font-semibold text-[#E8FF86] border border-[#E8FF86]/30 bg-[#E8FF86]/10 flex items-center justify-center gap-1.5">
                <IconCheck c="w-3.5 h-3.5" /> Premium active
              </div>
            )}
          </div>
        </div>

        <div className="px-3 pb-3 pt-0">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <div className="w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-black shrink-0 bg-[#E8FF86]">{(businessName || 'S')[0].toUpperCase()}</div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold truncate tracking-[-0.01em]">{businessName || 'Your Store'}</div>
              <div className="text-[11px] text-white/40 font-mono truncate">/s/{slug || 'your-slug'}</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="dw-bar md:hidden sticky top-0 z-30 bg-[#FAFAF9]/80 backdrop-blur-md border-b border-zinc-200/80 pt-[env(safe-area-inset-top)]">
        <div className="flex items-center justify-between px-4 h-14">
          <Link href="/" className="flex items-center gap-2.5 no-underline text-inherit">
            <div className="dw-logo w-8 h-8 rounded-lg flex items-center justify-center font-extrabold text-[13px] text-black bg-[#E8FF86]">D</div>
            <span className="font-bold text-[15px] tracking-[-0.025em]">DukaanWhats</span>
          </Link>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setActiveTab('payments')} className={`${BTN} h-8 px-3 text-[11.5px] bg-[#0A0A0A] text-white`}>
              {currentPlanDef.name}
            </button>
            {!isPremium && (
              <button type="button" onClick={() => setActiveTab('payments')} className={`${BTN_LIME} dw-idle h-8 px-3 text-[11.5px]`}>Upgrade</button>
            )}
          </div>
        </div>
      </header>

      <div className="md:pl-64">
        {/* Desktop top bar */}
        <div className="dw-bar hidden md:flex sticky top-0 z-30 h-14 items-center justify-between px-8 bg-[#FAFAF9]/80 backdrop-blur-md border-b border-zinc-200/80">
          <div className="flex items-center gap-2 text-[13px]">
            <span className="text-zinc-400">Dashboard</span>
            <span className="text-zinc-300">/</span>
            <span className="font-semibold tracking-[-0.01em]">{tabLabel[activeTab]}</span>
          </div>
          <div className="flex items-center gap-2">
            <CurrentPlanButton />
            <button
              type="button"
              onClick={copyLink}
              title="Copy store link"
              className={`flex items-center gap-2 h-9 pl-3 pr-3 rounded-full border border-zinc-200/80 bg-white cursor-pointer transition-colors hover:border-zinc-300 ${UI.focus}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#E8FF86] shadow-[0_0_0_1px_#0A0A0A]" />
              <span className="font-mono text-[11.5px] text-zinc-600 max-w-[160px] truncate">/s/{slug || 'your-slug'}</span>
              {copied ? <IconCheck c="w-3.5 h-3.5 text-emerald-600" /> : <IconCopy c="w-3.5 h-3.5 text-zinc-400" />}
            </button>
          </div>
        </div>

        <main className="max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-10 pb-28 md:pb-14">
          {activeTab === 'overview' && overviewPage}
          {activeTab === 'themes' && themesPage}
          {activeTab === 'products' && productsPage}
          {activeTab === 'orders' && ordersPage}
          {activeTab === 'store' && storePage}
          {activeTab === 'analytics' && analyticsPage}
          {activeTab === 'payments' && paymentsPage}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav aria-label="Primary" className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/80 backdrop-blur-md border-t border-zinc-200/80 pb-[env(safe-area-inset-bottom)]">
        <div className="relative grid grid-cols-6 px-1.5 pt-2 pb-2">
          <span aria-hidden className="absolute top-[10px] h-7 w-11 rounded-full bg-[#E8FF86] transition-[left] duration-500 ease-[cubic-bezier(.2,.9,.25,1.05)]" style={{ left: `calc(6px + (100% - 12px) * ${(Math.min(activeIdx, 5) + 0.5) / 6} - 22px)` }} />
          {sidebarNav.slice(0, 6).map(item => {
            const active = activeTab === item.id
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => item.id === 'orders' && !isAdvanced ? setActiveTab('payments') : setActiveTab(item.id as any)}
                aria-current={active ? 'page' : undefined}
                className="flex flex-col items-center gap-1 py-0.5 bg-transparent border-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black rounded-xl"
              >
                <span className={`relative z-10 h-7 w-12 rounded-full grid place-items-center transition-colors duration-300 ${active ? 'dw-nav-on text-black' : 'text-zinc-500'}`}>
                  <item.Icon c="w-[19px] h-[19px]" />
                  {'pro' in item && item.pro && !active && <span className="absolute top-0.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#0A0A0A]" />}
                </span>
                <span className={`text-[10.5px] tracking-[-0.01em] ${active ? 'font-semibold text-zinc-900' : 'font-medium text-zinc-500'}`}>{mobileLabel[item.id]}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* Toast for errorMsg */}
      {errorMsg && (
        <div role="status" className="dw-toast fixed bottom-24 md:bottom-6 left-4 right-4 md:left-auto md:right-6 z-[100] bg-[#0A0A0A] text-white pl-4 pr-5 py-3 rounded-2xl text-[13px] font-medium shadow-[0_16px_40px_rgba(0,0,0,0.3)] border border-white/10 flex items-center gap-2.5 md:max-w-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E8FF86] shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Status modal */}
      {showStatusModal && (
        <div role="dialog" aria-modal="true" className="dw-fade fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="dw-pop bg-white rounded-3xl w-full max-w-[400px] overflow-hidden shadow-[0_30px_80px_rgba(0,0,0,0.4)]">
            {showStatusModal.type === 'approved' ? (
              <div>
                <div className="relative overflow-hidden bg-[#0A0A0A] text-white p-8 text-center">
                  <Confetti />
                  <div className="relative w-16 h-16 mx-auto">
                    <span aria-hidden className="dw-ring absolute inset-0 rounded-full border-2 border-[#E8FF86]" />
                    <div className="relative w-16 h-16 rounded-full flex items-center justify-center bg-[#E8FF86] text-black shadow-[0_0_0_8px_rgba(232,255,134,0.15)]"><IconCheck c="w-7 h-7 dw-draw" /></div>
                  </div>
                  <h2 className="font-extrabold text-[24px] tracking-[-0.035em] mt-5">Payment approved</h2>
                  <p className="text-[13px] text-white/60 mt-1.5">Your store is now {showStatusModal.payment.plan_id.toUpperCase()}</p>
                </div>
                <div className="p-6">
                  <div className="bg-[#FAFAF9] border border-zinc-200/80 rounded-xl divide-y divide-zinc-200/80">
                    <div className="flex justify-between items-center px-4 py-3"><span className="text-[12px] text-zinc-500">Plan</span><span className="text-[13px] font-bold tracking-[-0.01em]">{showStatusModal.payment.plan_id.toUpperCase()} · Rs. {showStatusModal.payment.amount}</span></div>
                    <div className="flex justify-between items-center px-4 py-3"><span className="text-[12px] text-zinc-500">Txn ID</span><span className={UI.chipMono}>{showStatusModal.payment.txn_id}</span></div>
                  </div>
                  <button type="button" onClick={() => setShowStatusModal(null)} className={`${BTN_DARK} mt-5 w-full h-11 text-[13px]`}>Continue</button>
                </div>
              </div>
            ) : (
              <div>
                <div className="bg-[#FAFAF9] p-8 text-center border-b border-zinc-200/80">
                  <div className="w-16 h-16 bg-red-50 border border-red-200 text-red-600 rounded-full flex items-center justify-center mx-auto"><IconX c="w-6 h-6" /></div>
                  <h2 className="font-extrabold text-[22px] tracking-[-0.035em] mt-5">Payment rejected</h2>
                  <p className="text-[13px] text-zinc-500 mt-1.5">Check the Txn ID and try again</p>
                </div>
                <div className="p-6">
                  <p className="text-[13px] text-zinc-600 leading-relaxed">Txn ID could not be verified in Till <span className="font-mono">{TILL_ID}</span>. Please ensure correct amount and ID.</p>
                  <button type="button" onClick={() => setShowStatusModal(null)} className={`${BTN_DARK} mt-5 w-full h-11 text-[13px]`}>Try again</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
