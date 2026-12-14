'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { RealAnalytics } from '@/components/RealAnalytics'
import { OrdersDashboard } from '@/components/OrdersDashboard'

const TILL_ID = '984837533'

/* ========================================================================
   TYPES
   ====================================================================== */
type Profile = {
  id: string
  business_name: string
  whatsapp_number: string
  store_slug: string
  store_theme?: string
  current_plan?: 'basic' | 'advanced' | 'premium'
  store_language?: 'en' | 'ur'
  delivery_enabled?: boolean
  delivery_fee?: number
  delivery_areas?: string[]
  pickup_enabled?: boolean
  cod_enabled?: boolean
  cod_details?: string
  seo_title?: string | null
  seo_description?: string | null
  premium_custom?: any
}
type Billing = 'monthly' | 'yearly'
type PlanDef = { id: 'basic' | 'advanced' | 'premium'; name: string; monthly: number; yearlyMonthly: number; yearlyTotal: number; products: number; imagesPerProduct: number; features: string[] }
type Product = {
  id: string
  name: string
  price: number
  image_url: string
  image_urls?: string[] | string
  user_id: string
  created_at?: string
  category?: string
}
type Order = {
  id: string
  customer_name: string
  customer_phone: string
  items: any
  total: number
  status: 'new' | 'confirmed' | 'completed' | 'cancelled'
  created_at: string
}
type NavKey = 'overview' | 'products' | 'orders' | 'theme' | 'analytics' | 'settings' | 'billing'

/* ========================================================================
   ICONS — stroke-based, consistent 1.75 weight
   ====================================================================== */
const I = {
  Home: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>,
  Box: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>,
  Cart: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 3h2l2.7 12.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L22 7H6"/></svg>,
  Palette: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2 2 2 0 0 1-2 2"/></svg>,
  Chart: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 3v18h18"/><path d="m7 15 4-5 4 3 5-7"/></svg>,
  Gear: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  Card: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M6 15h4"/></svg>,
  Search: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>,
  Plus: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M12 5v14M5 12h14"/></svg>,
  ArrowRight: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M5 12h14M13 5l7 7-7 7"/></svg>,
  ExternalLink: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/></svg>,
  Copy: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>,
  Check: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" {...p}><polyline points="20 6 9 17 4 12"/></svg>,
  Share: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>,
  Eye: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>,
  Upload: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>,
  Trash: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/></svg>,
  Bell: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M18 8A6 6 0 1 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></svg>,
  Sparkle: (p: any) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M12 2l1.9 5.8L20 9.5l-5.1 2.4L13 18l-2-5.8L6 9.5l5-1.7zM19 14l.9 2.6L22 17.5l-2.1 1-.9 2.5-.9-2.6-2.1-.9 2.1-.9z"/></svg>,
  WhatsApp: (p: any) => <svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9s-.5-.1-.7.1c-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.2-1.2-.4-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5 0-.2 0-.3-.1-.5 0-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.6-.5h-.6c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.5s1 2.9 1.2 3.1c.1.2 2 3.1 4.9 4.3 2.4 1 2.9.8 3.4.8.5-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 2C6.5 2 2 6.5 2 12c0 1.8.5 3.5 1.3 4.9L2 22l5.2-1.3c1.4.8 3 1.3 4.8 1.3 5.5 0 10-4.5 10-10S17.5 2 12 2z"/></svg>,
  Logout: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>,
  Lock: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" {...p}><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>,
  Chevron: (p: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><polyline points="9 18 15 12 9 6"/></svg>,
}

/* ========================================================================
   UTILITIES
   ====================================================================== */
const money = (n: number) => `Rs. ${Math.round(n).toLocaleString('en-PK')}`
const cn = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ')
const initials = (s: string) => (s || 'S').trim().slice(0, 1).toUpperCase()

function normalizeImages(p: Product): string[] {
  const raw = p.image_urls
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === 'string' && Boolean(v))
  if (typeof raw === 'string' && raw.trim()) {
    try { const par = JSON.parse(raw); if (Array.isArray(par)) return par.filter((v): v is string => typeof v === 'string' && Boolean(v)) }
    catch { return [raw] }
    return [raw]
  }
  return typeof p.image_url === 'string' && p.image_url ? [p.image_url] : []
}

async function copyText(s: string) {
  try { await navigator.clipboard.writeText(s) } catch {
    const t = document.createElement('textarea'); t.value = s; t.style.position = 'fixed'; t.style.opacity = '0'
    document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove()
  }
}

/* ========================================================================
   SPARKLINE — tiny SVG bar chart
   ====================================================================== */
function Sparkline({ data, color = '#E8FF86', height = 48 }: { data: number[]; color?: string; height?: number }) {
  const max = Math.max(1, ...data)
  const w = 120, h = height
  const barW = w / data.length - 2
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
      {data.map((v, i) => {
        const bh = (v / max) * (h - 4)
        return (
          <rect
            key={i}
            x={i * (barW + 2)}
            y={h - bh}
            width={barW}
            height={bh}
            rx={2}
            fill={color}
            opacity={0.25 + (i / data.length) * 0.75}
          />
        )
      })}
    </svg>
  )
}

/* ========================================================================
   KPI CARD
   ====================================================================== */
function KpiCard({ label, value, delta, deltaTone = 'up', icon: Icon, spark, accent = 'black' }: {
  label: string; value: string; delta?: string; deltaTone?: 'up' | 'down' | 'flat'; icon: any; spark?: number[]; accent?: 'black' | 'lime' | 'blue' | 'rose'
}) {
  const accentMap: Record<string, string> = {
    black: 'bg-[#0A0A0A] text-white',
    lime: 'bg-[#E8FF86] text-black',
    blue: 'bg-[#EFF6FF] text-[#1D4ED8]',
    rose: 'bg-[#FFF1F2] text-[#BE123C]',
  }
  return (
    <div className="group relative bg-white rounded-2xl border border-zinc-200/80 p-5 transition-all hover:border-zinc-300 hover:shadow-[0_12px_28px_-16px_rgba(0,0,0,0.18)]">
      <div className="flex items-start justify-between">
        <div className={cn('w-10 h-10 rounded-xl grid place-items-center', accentMap[accent])}>
          <Icon className="w-[18px] h-[18px]" />
        </div>
        {delta && (
          <span className={cn(
            'text-[11px] font-semibold px-2 py-0.5 rounded-full',
            deltaTone === 'up' ? 'bg-emerald-50 text-emerald-700' : deltaTone === 'down' ? 'bg-rose-50 text-rose-700' : 'bg-zinc-100 text-zinc-600'
          )}>
            {deltaTone === 'up' ? '↑' : deltaTone === 'down' ? '↓' : '→'} {delta}
          </span>
        )}
      </div>
      <div className="mt-4">
        <div className="text-[12px] text-zinc-500 font-medium">{label}</div>
        <div className="text-[26px] font-bold tracking-[-0.03em] text-zinc-900 leading-tight mt-0.5">{value}</div>
      </div>
      {spark && (
        <div className="absolute right-3 bottom-3 opacity-70 group-hover:opacity-100 transition-opacity">
          <Sparkline data={spark} color={accent === 'black' ? '#0A0A0A' : accent === 'lime' ? '#84CC16' : accent === 'blue' ? '#3B82F6' : '#F43F5E'} height={32} />
        </div>
      )}
    </div>
  )
}

/* ========================================================================
   QUICK ACTION BUTTON
   ====================================================================== */
function QuickAction({ icon: Icon, title, desc, onClick, tone = 'light' }: { icon: any; title: string; desc: string; onClick?: () => void; tone?: 'light' | 'dark' | 'lime' }) {
  const tones = {
    light: 'bg-white border-zinc-200/80 hover:border-zinc-300 hover:shadow-[0_8px_20px_-12px_rgba(0,0,0,0.15)]',
    dark: 'bg-[#0A0A0A] text-white border-[#0A0A0A] hover:bg-zinc-800',
    lime: 'bg-[#E8FF86] text-black border-[#E8FF86] hover:brightness-95',
  }
  return (
    <button onClick={onClick} className={cn(
      'group flex items-center gap-3 p-4 rounded-2xl border text-left transition-all cursor-pointer w-full',
      tones[tone]
    )}>
      <div className={cn('w-9 h-9 rounded-xl grid place-items-center shrink-0', tone === 'dark' ? 'bg-white/10' : tone === 'lime' ? 'bg-black/10' : 'bg-zinc-100')}>
        <Icon className="w-[17px] h-[17px]" />
      </div>
      <div className="flex-1 min-w-0">
        <div className={cn('text-[13px] font-semibold tracking-[-0.01em]', tone === 'dark' ? 'text-white' : 'text-zinc-900')}>{title}</div>
        <div className={cn('text-[11.5px] truncate', tone === 'dark' ? 'text-white/50' : 'text-zinc-500')}>{desc}</div>
      </div>
      <I.ArrowRight className={cn('w-4 h-4 transition-transform group-hover:translate-x-1', tone === 'dark' ? 'text-white/40' : 'text-zinc-400')} />
    </button>
  )
}

/* ========================================================================
   TOGGLE SWITCH
   ====================================================================== */
function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer border-none',
        checked ? 'bg-[#0A0A0A]' : 'bg-zinc-200')}>
      <span className={cn('inline-block h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-[2px]')} />
    </button>
  )
}

/* ========================================================================
   SETUP CHECKLIST
   ====================================================================== */
function Checklist({ steps, current }: { steps: { key: string; label: string; done: boolean }[]; current: number }) {
  const doneCount = steps.filter(s => s.done).length
  const pct = Math.round((doneCount / steps.length) * 100)
  return (
    <div className="bg-white rounded-2xl border border-zinc-200/80 p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[13px] font-semibold text-zinc-900 tracking-[-0.01em]">Complete your setup</div>
        <span className="text-[11px] font-mono text-zinc-500">{doneCount}/{steps.length}</span>
      </div>
      <div className="h-1.5 bg-zinc-100 rounded-full overflow-hidden mb-4">
        <div className="h-full bg-[#0A0A0A] rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
      <ul className="space-y-2">
        {steps.map((s, i) => (
          <li key={s.key} className={cn(
            'flex items-center gap-3 p-2.5 rounded-xl transition-colors',
            s.done ? 'bg-emerald-50/50' : i === current ? 'bg-[#E8FF86]/20' : ''
          )}>
            <div className={cn(
              'w-5 h-5 rounded-full grid place-items-center shrink-0',
              s.done ? 'bg-emerald-500 text-white' : i === current ? 'bg-[#0A0A0A] text-white' : 'bg-zinc-200 text-zinc-500'
            )}>
              {s.done ? <I.Check className="w-3 h-3" /> : <span className="text-[10px] font-bold">{i + 1}</span>}
            </div>
            <span className={cn('text-[12.5px] flex-1', s.done ? 'text-zinc-500 line-through' : 'text-zinc-800 font-medium')}>{s.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ========================================================================
   MAIN PAGE
   ====================================================================== */
export default function DashboardNew() {
  const router = useRouter()
  const [active, setActive] = useState<NavKey>('overview')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQ, setSearchQ] = useState('')
  const [userId, setUserId] = useState<string>('')

  /* product form state */
  const [pName, setPName] = useState('')
  const [pPrice, setPPrice] = useState('')
  const [pCat, setPCat] = useState('General')
  const [pDesc, setPDesc] = useState('')
  const [pStock, setPStock] = useState('100')
  const [pSizes, setPSizes] = useState('')
  const [pColors, setPColors] = useState('')
  const [pOrigPrice, setPOrigPrice] = useState('')
  const [pFiles, setPFiles] = useState<File[]>([])
  const [pExistingImages, setPExistingImages] = useState<string[]>([])
  const [pPreviews, setPPreviews] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showProductForm, setShowProductForm] = useState(false)
  const [saveFlash, setSaveFlash] = useState(false)

  /* settings form */
  const [bName, setBName] = useState('')
  const [bWhatsapp, setBWhatsapp] = useState('')
  const [bSlug, setBSlug] = useState('')
  const [bLanguage, setBLanguage] = useState<'en' | 'ur'>('en')
  const [bDeliveryEnabled, setBDeliveryEnabled] = useState(false)
  const [bDeliveryFee, setBDeliveryFee] = useState('0')
  const [bDeliveryAreas, setBDeliveryAreas] = useState('')
  const [bPickupEnabled, setBPickupEnabled] = useState(true)
  const [bCodEnabled, setBCodEnabled] = useState(true)
  const [bCodDetails, setBCodDetails] = useState('Cash on delivery details are confirmed on WhatsApp.')
  const [bSeoTitle, setBSeoTitle] = useState('')
  const [bSeoDescription, setBSeoDescription] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)

  /* billing */
  const [billing, setBilling] = useState<Billing>('monthly')
  const [selectedPlan, setSelectedPlan] = useState<PlanDef | null>(null)
  const [txnId, setTxnId] = useState('')
  const [purchasing, setPurchasing] = useState(false)
  const [copiedTill, setCopiedTill] = useState(false)
  const [myPayments, setMyPayments] = useState<any[]>([])
  const [showPayModal, setShowPayModal] = useState(false)
  const [justSubmitted, setJustSubmitted] = useState<any>(null)

  const plans: PlanDef[] = [
    { id: 'basic', name: 'Basic', monthly: 0, yearlyMonthly: 0, yearlyTotal: 0, products: 5, imagesPerProduct: 1, features: ['5 Products', '1 Image / product', '3 Basic Themes', '3 of 8 Advanced Themes', 'COD Only', 'Watermark'] },
    { id: 'advanced', name: 'Advanced', monthly: 899, yearlyMonthly: 699, yearlyTotal: 8388, products: 25, imagesPerProduct: 5, features: ['25 Products', '5 Images / product', 'All 8 Advanced Themes', 'Orders Dashboard', 'Delivery areas, fees, pickup & COD'] },
    { id: 'premium', name: 'Premium', monthly: 2999, yearlyMonthly: 2499, yearlyTotal: 29988, products: 999999, imagesPerProduct: 999999, features: ['Unlimited Products', 'Unlimited Images', 'Every Theme (23 total)', 'Live Analytics', 'No Watermark', 'Priority support'] },
  ]

  /* ---------- INIT ---------- */
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) { router.push('/login'); return }
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) { router.push('/login'); return }

        const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
        let profile = prof
        if (!profile) {
          const meta = String(user.user_metadata?.business_name || user.email?.split('@')[0] || 'My Store').trim()
          const base = meta.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'my-store'
          const { data: created } = await supabase.from('profiles').upsert({
            id: user.id, business_name: meta, whatsapp_number: '', store_slug: `${base}-${user.id.slice(0, 6)}`, store_theme: 'clothing-noor'
          }, { onConflict: 'id' }).select().single()
          profile = created
        }

        const { data: prods } = await supabase.from('products').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
        const { data: ords } = await supabase.from('store_orders').select('*').eq('store_owner_id', user.id).order('created_at', { ascending: false }).limit(50)
        const { data: pays } = await supabase.from('plan_payments').select('*').eq('user_id', user.id).order('created_at', { ascending: false })

        if (!alive) return
        setUserId(user.id)
        setProfile(profile)
        setProducts(prods || [])
        setOrders(ords || [])
        setMyPayments(pays || [])
        setBName(profile.business_name || '')
        setBWhatsapp(profile.whatsapp_number || '')
        setBSlug(profile.store_slug || '')
        setBLanguage(profile.store_language === 'ur' ? 'ur' : 'en')
        setBDeliveryEnabled(Boolean(profile.delivery_enabled))
        setBDeliveryFee(String(profile.delivery_fee ?? 0))
        setBDeliveryAreas(Array.isArray(profile.delivery_areas) ? profile.delivery_areas.join(', ') : '')
        setBPickupEnabled(profile.pickup_enabled !== false)
        setBCodEnabled(profile.cod_enabled !== false)
        setBCodDetails(profile.cod_details || 'Cash on delivery details are confirmed on WhatsApp.')
        setBSeoTitle(profile.seo_title || '')
        setBSeoDescription(profile.seo_description || '')
      } catch (e: any) {
        if (alive) setError(e?.message || 'Failed to load dashboard')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [router])

  /* keyboard shortcut: cmd-k */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setSearchOpen(true) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const plan = (profile?.current_plan || 'basic') as 'basic' | 'advanced' | 'premium'
  const isPremium = plan === 'premium'
  const isAdvanced = plan === 'advanced' || isPremium
  const storeUrl = profile?.store_slug ? `/s/${profile.store_slug}` : '#'
  const storeFullUrl = typeof window !== 'undefined' ? `${window.location.origin}${storeUrl}` : ''

  /* ---------- SETUP STEPS ---------- */
  const setupSteps = useMemo(() => [
    { key: 'name', label: 'Add your business name', done: Boolean(profile?.business_name && profile.business_name.length > 2) },
    { key: 'wa', label: 'Connect your WhatsApp number', done: Boolean(profile?.whatsapp_number && profile.whatsapp_number.length >= 10) },
    { key: 'slug', label: 'Choose your store URL', done: Boolean(profile?.store_slug && profile.store_slug.length >= 3) },
    { key: 'product', label: 'Add your first product', done: products.length > 0 },
    { key: 'theme', label: 'Pick a theme for your store', done: Boolean(profile?.store_theme) },
  ], [profile, products.length])
  const currentSetupStep = setupSteps.findIndex(s => !s.done)

  /* ---------- HANDLERS ---------- */
  const handleCopyLink = async () => {
    await copyText(storeFullUrl); setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  const handleFilePick = (files: FileList | null) => {
    if (!files) return
    const arr = Array.from(files).slice(0, 8 - pPreviews.length)
    const newFiles = [...pFiles, ...arr]
    setPFiles(newFiles)
    setPPreviews(prev => [...prev, ...arr.map(f => URL.createObjectURL(f))])
  }

  const uploadImages = async (files: File[]): Promise<string[]> => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not signed in')
    const urls: string[] = []
    for (const f of files) {
      const ext = f.name.split('.').pop() || 'jpg'
      const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      const { error } = await supabase.storage.from('products').upload(path, f)
      if (error) throw error
      const { data } = supabase.storage.from('products').getPublicUrl(path)
      urls.push(data.publicUrl)
    }
    return urls
  }

  const handleSaveProduct = async () => {
    if (!pName.trim()) { setError('Enter a product name'); return }
    const price = Number(pPrice)
    if (!price || price <= 0) { setError('Enter a valid price'); return }
    setUploading(true); setError(null)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not signed in')
      const newUrls = pFiles.length ? await uploadImages(pFiles) : []
      const allUrls = editingId ? [...pExistingImages, ...newUrls] : newUrls
      const imageUrl = allUrls[0] || (editingId ? pExistingImages[0] : 'https://images.unsplash.com/photo-1558655146-d09347e92766?w=400&h=400&fit=crop')
      const origPrice = pOrigPrice ? Number(pOrigPrice) : null
      const row: any = {
        user_id: user.id,
        name: pName.trim(),
        price,
        category: pCat,
        description: pDesc.trim() || null,
        stock: Number(pStock) || 0,
        sizes: pSizes.trim() || null,
        colors: pColors.trim() || null,
        original_price: origPrice,
        image_url: imageUrl,
        image_urls: allUrls,
      }
      if (editingId) {
        await supabase.from('products').update(row).eq('id', editingId).eq('user_id', user.id)
      } else {
        await supabase.from('products').insert(row)
      }
      const { data: fresh } = await supabase.from('products').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
      setProducts(fresh || [])
      setPName(''); setPPrice(''); setPCat('General'); setPDesc(''); setPStock('100'); setPSizes(''); setPColors(''); setPOrigPrice(''); setPFiles([]); setPExistingImages([]); setPPreviews([]); setEditingId(null); setShowProductForm(false)
      setSaveFlash(true); setTimeout(() => setSaveFlash(false), 2000)
    } catch (e: any) {
      setError(e?.message || 'Could not save product')
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Delete this product?')) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('products').delete().eq('id', id).eq('user_id', user.id)
    setProducts(prev => prev.filter(p => p.id !== id))
  }

  const handleSaveSettings = async () => {
    if (!profile) return
    setSavingSettings(true); setError(null)
    try {
      const cleanName = bName.trim()
      const cleanSlug = bSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
      let wa = bWhatsapp.replace(/\D/g, '')
      if (wa.startsWith('0')) wa = '92' + wa.slice(1)
      if (wa.length === 10 && wa.startsWith('3')) wa = '92' + wa
      if (!cleanName) throw new Error('Enter a business name')
      if (cleanSlug.length < 3 || cleanSlug.length > 40) throw new Error('Store URL must be 3–40 characters')
      if (wa && (wa.length < 10 || wa.length > 15)) throw new Error('Enter a valid WhatsApp number with country code (e.g. 923001234567)')
      const cleanDeliveryFee = Number(bDeliveryFee)
      const cleanDeliveryAreas = [...new Set(bDeliveryAreas.split(',').map(v => v.trim()).filter(Boolean))]
      if (!Number.isInteger(cleanDeliveryFee) || cleanDeliveryFee < 0 || cleanDeliveryFee > 1000000) throw new Error('Delivery fee must be a whole number between 0 and 1,000,000')
      if (!bDeliveryEnabled && !bPickupEnabled) throw new Error('Enable delivery or pickup so customers can receive orders')
      if (bDeliveryEnabled && cleanDeliveryAreas.length === 0) throw new Error('Add at least one delivery area')
      if (bCodDetails.trim().length > 300) throw new Error('COD details must be 300 characters or fewer')
      const patch = {
        business_name: cleanName,
        store_slug: cleanSlug,
        whatsapp_number: wa,
        store_language: bLanguage,
        delivery_enabled: bDeliveryEnabled,
        delivery_fee: cleanDeliveryFee,
        delivery_areas: cleanDeliveryAreas,
        pickup_enabled: bPickupEnabled,
        cod_enabled: bCodEnabled,
        cod_details: bCodDetails.trim().slice(0, 300),
        seo_title: bSeoTitle.trim().slice(0, 80) || null,
        seo_description: bSeoDescription.trim().slice(0, 250) || null,
      }
      const { error } = await supabase.from('profiles').update(patch).eq('id', profile.id)
      if (error) { if (error.code === '23505') throw new Error('That store URL is already taken.'); throw error }
      setProfile(p => p ? { ...p, ...patch } : p)
      setSaveFlash(true); setTimeout(() => setSaveFlash(false), 2000)
    } catch (e: any) {
      setError(e?.message || 'Save failed')
    } finally {
      setSavingSettings(false)
    }
  }

  const copyTill = async () => { try { await copyText(TILL_ID); setCopiedTill(true); setTimeout(() => setCopiedTill(false), 2000) } catch {} }

  const handleBuyPlan = async () => {
    if (!selectedPlan) return
    if (selectedPlan.monthly === 0) { setShowPayModal(false); setSelectedPlan(null); return }
    if (!txnId.trim()) { setError('Enter Transaction ID'); setTimeout(() => setError(null), 3000); return }
    setPurchasing(true); setError(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Session expired. Sign in again.')
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ planId: selectedPlan.id, billing, transactionId: txnId }),
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error || 'Payment submission failed')
      const { data: pays } = await supabase.from('plan_payments').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false })
      if (pays) { setMyPayments(pays); if (pays[0]) setJustSubmitted(pays[0]) }
      setSelectedPlan(null); setTxnId(''); setShowPayModal(false)
    } catch (e: any) {
      setError(e?.message || 'Payment failed'); setTimeout(() => setError(null), 4000)
    } finally { setPurchasing(false) }
  }

  const handleLogout = async () => { await supabase.auth.signOut(); router.push('/') }

  /* ---------- FILTERED DATA for search ---------- */
  const filteredProducts = searchQ
    ? products.filter(p => p.name.toLowerCase().includes(searchQ.toLowerCase()))
    : products

  /* ---------- SAMPLE SPARK DATA ---------- */
  const sampleSpark = useMemo(() => Array.from({ length: 14 }, () => Math.round(Math.random() * 40 + 20)), [])
  const orderSpark = useMemo(() => Array.from({ length: 14 }, () => Math.round(Math.random() * 15 + 5)), [])

  /* ---------- LOADING SKELETON ---------- */
  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#E8FF86] grid place-items-center text-black font-extrabold text-lg animate-pulse">D</div>
          <div className="text-[13px] text-zinc-500 font-medium">Loading your dashboard…</div>
        </div>
      </div>
    )
  }

  /* ====================================================================
     NAV
     ==================================================================== */
  const navItems: { key: NavKey; label: string; icon: any; badge?: number }[] = [
    { key: 'overview', label: 'Overview', icon: I.Home },
    { key: 'products', label: 'Products', icon: I.Box, badge: products.length },
    { key: 'orders', label: 'Orders', icon: I.Cart, badge: orders.filter(o => o.status === 'new').length },
    { key: 'theme', label: 'Theme', icon: I.Palette },
    { key: 'analytics', label: 'Analytics', icon: I.Chart },
    { key: 'billing', label: 'Billing', icon: I.Card },
    { key: 'settings', label: 'Settings', icon: I.Gear },
  ]

  /* ====================================================================
     RENDER
     ==================================================================== */
  return (
    <div className="min-h-screen bg-[#FAFAF9] text-zinc-900 font-['Inter_Tight',ui-sans-serif,system-ui,sans-serif] antialiased">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700;800&family=Geist+Mono:wght@400;500;600&display=swap');
        * { -webkit-font-smoothing: antialiased; }
        .font-mono { font-family: 'Geist Mono', ui-monospace, monospace; font-variant-numeric: tabular-nums; }
        ::selection { background: #E8FF86; color: #0A0A0A; }
        @keyframes rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        .rise > * { animation: rise 0.5s cubic-bezier(.2,.8,.2,1) both; }
        .rise > *:nth-child(2) { animation-delay: .06s; }
        .rise > *:nth-child(3) { animation-delay: .12s; }
        .rise > *:nth-child(4) { animation-delay: .18s; }
        .rise > *:nth-child(5) { animation-delay: .24s; }
        .rise > *:nth-child(6) { animation-delay: .30s; }
        @keyframes slideUp { from { opacity:0; transform: translateY(20px) scale(.98); } to { opacity:1; transform:none; } }
        .modal-enter { animation: slideUp .3s cubic-bezier(.2,.8,.2,1) both; }
        @keyframes ping-dot { 0% { transform: scale(1); opacity:1 } 100% { transform: scale(2.4); opacity:0 } }
        .live-ping::before { content:''; position:absolute; inset:0; border-radius:9999px; background: currentColor; animation: ping-dot 1.8s ease-out infinite; }
      `}</style>

      {/* ======================= SIDEBAR ======================= */}
      <aside className={cn(
        'hidden md:flex flex-col fixed inset-y-0 left-0 z-40 bg-white border-r border-zinc-200/80 transition-[width] duration-300',
        sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
      )}>
        {/* Logo */}
        <div className={cn('flex items-center h-16 px-4 border-b border-zinc-200/80', sidebarCollapsed ? 'justify-center' : 'justify-between')}>
          <Link href="/" className="flex items-center gap-2.5 no-underline text-inherit">
            <div className="w-9 h-9 rounded-xl bg-[#0A0A0A] text-[#E8FF86] grid place-items-center font-extrabold text-[15px] shrink-0">D</div>
            {!sidebarCollapsed && (
              <div>
                <div className="font-bold text-[14px] tracking-[-0.02em] leading-none">DukaanWhats</div>
                <div className="text-[11px] text-zinc-400 mt-1 font-medium">Dashboard v2</div>
              </div>
            )}
          </Link>
          {!sidebarCollapsed && (
            <button onClick={() => setSidebarCollapsed(true)} className="w-7 h-7 rounded-lg grid place-items-center text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition" title="Collapse">
              <I.Chevron className="w-4 h-4 rotate-180" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <button onClick={() => setSidebarCollapsed(false)} className="mx-auto mt-2 w-9 h-9 rounded-lg grid place-items-center text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition" title="Expand">
            <I.Chevron className="w-4 h-4" />
          </button>
        )}

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map(item => {
            const isActive = active === item.key
            return (
              <button
                key={item.key}
                onClick={() => setActive(item.key)}
                title={sidebarCollapsed ? item.label : undefined}
                className={cn(
                  'group relative w-full flex items-center gap-3 rounded-xl transition-all cursor-pointer border-none',
                  sidebarCollapsed ? 'h-11 justify-center px-0' : 'h-10 px-3',
                  isActive
                    ? 'bg-[#0A0A0A] text-white shadow-sm'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                )}
              >
                <item.icon className={cn('shrink-0', sidebarCollapsed ? 'w-[20px] h-[20px]' : 'w-[18px] h-[18px]')} />
                {!sidebarCollapsed && (
                  <>
                    <span className="flex-1 text-left text-[13px] font-medium tracking-[-0.01em]">{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className={cn(
                        'text-[10.5px] font-bold px-1.5 h-[18px] min-w-[20px] rounded-full grid place-items-center',
                        isActive ? 'bg-[#E8FF86] text-black' : 'bg-zinc-200 text-zinc-700'
                      )}>
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
                {sidebarCollapsed && item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#E8FF86] ring-2 ring-white" />
                )}
              </button>
            )
          })}
        </nav>

        {/* Plan card */}
        {!sidebarCollapsed && (
          <div className="p-3 border-t border-zinc-200/80">
            <div className="rounded-2xl bg-gradient-to-br from-[#0A0A0A] to-zinc-800 text-white p-4 relative overflow-hidden">
              <div className="absolute -top-8 -right-8 w-24 h-24 bg-[#E8FF86]/20 rounded-full blur-2xl" />
              <div className="flex items-center gap-2 mb-2">
                {isPremium && <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-[#E8FF86] live-ping text-[#E8FF86]" />}
                <span className="text-[12px] font-semibold capitalize">{plan} Plan</span>
              </div>
              <div className="text-[11px] text-white/50 mb-3">{products.length} products added</div>
              {!isPremium && (
                <button onClick={() => setActive('billing')} className="w-full h-8 rounded-lg bg-[#E8FF86] text-black text-[11.5px] font-bold hover:brightness-95 transition cursor-pointer border-none">
                  Upgrade →
                </button>
              )}
              {isPremium && (
                <div className="w-full h-8 rounded-lg border border-[#E8FF86]/30 bg-[#E8FF86]/10 text-[#E8FF86] text-[11.5px] font-semibold grid place-items-center">
                  <span className="flex items-center gap-1"><I.Check className="w-3.5 h-3.5" /> Premium active</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Classic link */}
        {!sidebarCollapsed && (
          <div className="px-3 pb-2">
            <Link href="/dashboard-classic" className="flex items-center gap-2 px-3 h-8 rounded-lg text-[11.5px] text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 transition no-underline">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5"><path d="M15 18l-6-6 6-6"/></svg>
              Advanced editor
            </Link>
          </div>
        )}

        {/* Profile */}
        <div className={cn('border-t border-zinc-200/80 p-3', sidebarCollapsed ? 'flex justify-center' : '')}>
          <button onClick={handleLogout} className={cn(
            'group flex items-center gap-2.5 rounded-xl transition-colors cursor-pointer border-none bg-transparent w-full',
            sidebarCollapsed ? 'p-2 justify-center hover:bg-zinc-100' : 'p-2 hover:bg-zinc-100'
          )} title="Sign out">
            <div className="w-8 h-8 rounded-full bg-[#0A0A0A] text-[#E8FF86] grid place-items-center font-extrabold text-[12px] shrink-0">
              {initials(bName)}
            </div>
            {!sidebarCollapsed && (
              <>
                <div className="flex-1 min-w-0 text-left">
                  <div className="text-[12.5px] font-semibold truncate tracking-[-0.01em]">{bName || 'Your Store'}</div>
                  <div className="text-[11px] text-zinc-400 font-mono truncate">/s/{bSlug}</div>
                </div>
                <I.Logout className="w-4 h-4 text-zinc-400 group-hover:text-zinc-700" />
              </>
            )}
          </button>
        </div>
      </aside>

      {/* ======================= MAIN AREA ======================= */}
      <div className={cn('transition-[padding] duration-300', sidebarCollapsed ? 'md:pl-[72px]' : 'md:pl-[248px]')}>

        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-[#FAFAF9]/80 backdrop-blur-xl border-b border-zinc-200/70">
          <div className="flex items-center gap-3 px-4 md:px-8 h-16">
            {/* Mobile logo */}
            <Link href="/" className="md:hidden flex items-center gap-2 no-underline text-inherit">
              <div className="w-8 h-8 rounded-lg bg-[#0A0A0A] text-[#E8FF86] grid place-items-center font-extrabold text-sm">D</div>
            </Link>

            {/* Search */}
            <button onClick={() => setSearchOpen(true)} className="flex-1 max-w-md flex items-center gap-2.5 h-9 px-3 rounded-xl bg-white border border-zinc-200/80 hover:border-zinc-300 transition cursor-pointer text-left">
              <I.Search className="w-4 h-4 text-zinc-400 shrink-0" />
              <span className="text-[13px] text-zinc-400 flex-1">Search products, orders…</span>
              <kbd className="hidden sm:inline-flex font-mono text-[10px] text-zinc-400 bg-zinc-100 px-1.5 py-0.5 rounded border border-zinc-200">⌘K</kbd>
            </button>

            <div className="flex items-center gap-1 ml-auto">
              <button onClick={handleCopyLink} className="hidden sm:flex items-center gap-2 h-9 px-3 rounded-xl bg-white border border-zinc-200/80 hover:border-zinc-300 transition cursor-pointer" title="Copy store link">
                {copied ? <I.Check className="w-4 h-4 text-emerald-600" /> : <I.Copy className="w-4 h-4 text-zinc-500" />}
                <span className="font-mono text-[11.5px] text-zinc-600">dukaanwhats.pk/s/{bSlug || '…'}</span>
              </button>

              <a href={storeUrl} target="_blank" rel="noopener noreferrer" className="hidden sm:flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white border border-zinc-200/80 hover:border-zinc-300 transition cursor-pointer no-underline text-inherit" title="View store">
                <I.ExternalLink className="w-4 h-4 text-zinc-500" />
                <span className="text-[12px] font-medium text-zinc-700">View</span>
              </a>

              <button className="relative w-9 h-9 rounded-xl grid place-items-center hover:bg-white transition cursor-pointer bg-transparent border-none">
                <I.Bell className="w-[18px] h-[18px] text-zinc-600" />
                {orders.filter(o => o.status === 'new').length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E8FF86] ring-2 ring-[#FAFAF9]" />
                )}
              </button>

              <button onClick={handleLogout} className="md:hidden w-9 h-9 rounded-xl grid place-items-center hover:bg-white transition cursor-pointer bg-transparent border-none">
                <I.Logout className="w-[18px] h-[18px] text-zinc-600" />
              </button>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="px-4 md:px-8 py-6 md:py-8 pb-24 md:pb-10 max-w-[1400px] mx-auto">

          {/* ===================== OVERVIEW ===================== */}
          {active === 'overview' && (
            <div className="rise">
              {/* Hero welcome */}
              <div className="relative overflow-hidden rounded-3xl bg-[#0A0A0A] text-white p-6 md:p-10 mb-6">
                <div className="absolute -top-20 -right-20 w-80 h-80 bg-[#E8FF86]/15 rounded-full blur-3xl" />
                <div className="absolute -bottom-20 -left-20 w-60 h-60 bg-[#E8FF86]/5 rounded-full blur-3xl" />
                <div className="relative">
                  <div className="flex items-center gap-2 mb-3">
                    {isPremium ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E8FF86] text-black">
                        <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-black live-ping text-black" />
                        Live
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/10 text-white/70">
                        {plan.toUpperCase()} plan
                      </span>
                    )}
                    <span className="text-[11px] text-white/40">Welcome back</span>
                  </div>
                  <h1 className="text-[28px] md:text-[38px] font-bold tracking-[-0.035em] leading-[1.05] max-w-xl">
                    {bName ? `${bName}` : 'Set up your store'}
                  </h1>
                  <p className="text-[13px] md:text-[14px] text-white/50 mt-2 max-w-md">
                    {products.length === 0
                      ? 'Start by adding your first product — customers will be able to order directly on WhatsApp.'
                      : `You have ${products.length} product${products.length !== 1 ? 's' : ''} live${orders.length ? ` and ${orders.length} order${orders.length !== 1 ? 's' : ''}` : ''}. Keep growing.`}
                  </p>

                  <div className="flex flex-wrap gap-2 mt-6">
                    <button onClick={() => { setShowProductForm(true); setActive('products') }} className="flex items-center gap-2 h-10 px-4 rounded-xl bg-[#E8FF86] text-black text-[13px] font-bold cursor-pointer border-none hover:brightness-95 transition">
                      <I.Plus className="w-4 h-4" /> Add product
                    </button>
                    <button onClick={() => setActive('theme')} className="flex items-center gap-2 h-10 px-4 rounded-xl bg-white/10 text-white text-[13px] font-semibold cursor-pointer border border-white/10 hover:bg-white/15 transition">
                      <I.Palette className="w-4 h-4" /> Customize theme
                    </button>
                    <a href={storeUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 h-10 px-4 rounded-xl bg-transparent text-white/70 text-[13px] font-medium cursor-pointer border border-white/15 hover:text-white hover:border-white/30 transition no-underline">
                      <I.Eye className="w-4 h-4" /> Preview store
                    </a>
                  </div>
                </div>
              </div>

              {/* KPI row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <KpiCard label="Store views" value="—" delta="0%" deltaTone="flat" icon={I.Eye} spark={sampleSpark} accent="black" />
                <KpiCard label="Products" value={String(products.length)} delta={products.length > 0 ? '+1 new' : undefined} deltaTone={products.length > 0 ? 'up' : 'flat'} icon={I.Box} spark={products.length ? undefined : undefined} accent="blue" />
                <KpiCard label="Orders" value={String(orders.length)} delta={orders.filter(o => o.status === 'new').length ? `${orders.filter(o => o.status === 'new').length} new` : undefined} deltaTone={orders.filter(o => o.status === 'new').length ? 'up' : 'flat'} icon={I.Cart} spark={orderSpark} accent="lime" />
                <KpiCard label="Revenue" value={money(orders.reduce((s, o) => s + (o.total || 0), 0))} icon={I.Chart} accent="rose" />
              </div>

              {/* Grid: quick actions + setup + recent */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Quick actions */}
                <div className="lg:col-span-2 space-y-6">
                  <div>
                    <h2 className="text-[12px] font-bold text-zinc-500 tracking-[0.1em] uppercase mb-3">Quick actions</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <QuickAction icon={I.Plus} title="Add product" desc="Upload photo, set price, publish" onClick={() => { setShowProductForm(true); setActive('products') }} tone="dark" />
                      <QuickAction icon={I.Share} title="Share store" desc="Copy link & send to customers" onClick={handleCopyLink} tone="lime" />
                      <QuickAction icon={I.Palette} title="Change theme" desc="Browse premium store designs" onClick={() => setActive('theme')} />
                      <QuickAction icon={I.WhatsApp} title="WhatsApp orders" desc="Orders come straight to your WA" />
                    </div>
                  </div>

                  {/* Recent products */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-[12px] font-bold text-zinc-500 tracking-[0.1em] uppercase">Recent products</h2>
                      <button onClick={() => setActive('products')} className="text-[12px] font-semibold text-zinc-600 hover:text-zinc-900 flex items-center gap-1 cursor-pointer bg-transparent border-none">
                        View all <I.ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {products.length === 0 ? (
                      <div className="rounded-2xl border-2 border-dashed border-zinc-200 p-10 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-zinc-100 grid place-items-center mx-auto mb-3">
                          <I.Box className="w-6 h-6 text-zinc-400" />
                        </div>
                        <div className="text-[14px] font-semibold text-zinc-800">No products yet</div>
                        <div className="text-[12px] text-zinc-500 mt-1 mb-4">Add your first product to start selling</div>
                        <button onClick={() => { setShowProductForm(true); setActive('products') }} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#0A0A0A] text-white text-[12px] font-bold cursor-pointer border-none hover:bg-zinc-800 transition">
                          <I.Plus className="w-4 h-4" /> Add product
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                        {products.slice(0, 4).map(p => {
                          const imgs = normalizeImages(p)
                          return (
                            <div key={p.id} className="group bg-white rounded-2xl border border-zinc-200/80 overflow-hidden transition-all hover:shadow-[0_12px_28px_-16px_rgba(0,0,0,0.2)] hover:border-zinc-300">
                              <div className="aspect-square bg-zinc-50 relative overflow-hidden">
                                <img src={imgs[0]} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                              </div>
                              <div className="p-3">
                                <div className="text-[12.5px] font-semibold truncate tracking-[-0.01em]">{p.name}</div>
                                <div className="text-[11.5px] text-zinc-500 font-mono mt-0.5">{money(p.price)}</div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {/* Recent orders */}
                  {orders.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h2 className="text-[12px] font-bold text-zinc-500 tracking-[0.1em] uppercase">Recent orders</h2>
                        <button onClick={() => setActive('orders')} className="text-[12px] font-semibold text-zinc-600 hover:text-zinc-900 flex items-center gap-1 cursor-pointer bg-transparent border-none">
                          View all <I.ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="bg-white rounded-2xl border border-zinc-200/80 divide-y divide-zinc-100 overflow-hidden">
                        {orders.slice(0, 5).map(o => (
                          <div key={o.id} className="flex items-center gap-3 p-4">
                            <div className="w-9 h-9 rounded-full bg-zinc-100 grid place-items-center font-bold text-[12px] text-zinc-700 shrink-0">
                              {initials(o.customer_name)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-[13px] font-semibold truncate">{o.customer_name}</div>
                              <div className="text-[11.5px] text-zinc-500 font-mono">{new Date(o.created_at).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
                            </div>
                            <span className={cn(
                              'text-[10.5px] font-bold px-2 py-0.5 rounded-full capitalize',
                              o.status === 'new' ? 'bg-[#E8FF86] text-black' :
                              o.status === 'confirmed' ? 'bg-blue-50 text-blue-700' :
                              o.status === 'completed' ? 'bg-emerald-50 text-emerald-700' :
                              'bg-rose-50 text-rose-700'
                            )}>
                              {o.status}
                            </span>
                            <div className="text-[13px] font-bold font-mono">{money(o.total)}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right column */}
                <div className="space-y-6">
                  <Checklist steps={setupSteps} current={currentSetupStep} />

                  {/* Store link card */}
                  <div className="bg-white rounded-2xl border border-zinc-200/80 p-5">
                    <div className="flex items-center gap-2 mb-2">
                      <I.Share className="w-4 h-4 text-zinc-500" />
                      <h3 className="text-[13px] font-semibold tracking-[-0.01em]">Your store link</h3>
                    </div>
                    <div className="flex items-center gap-2 bg-zinc-50 rounded-xl p-2 mb-3">
                      <span className="flex-1 font-mono text-[11.5px] text-zinc-600 truncate px-1">dukaanwhats.pk/s/{bSlug || '…'}</span>
                      <button onClick={handleCopyLink} className={cn(
                        'h-7 px-3 rounded-lg text-[11px] font-bold cursor-pointer border-none transition',
                        copied ? 'bg-emerald-500 text-white' : 'bg-[#0A0A0A] text-white hover:bg-zinc-800'
                      )}>
                        {copied ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>
                    <a href={storeUrl} target="_blank" rel="noopener noreferrer" className="w-full flex items-center justify-center gap-1.5 h-9 rounded-xl border border-zinc-200 text-[12px] font-semibold text-zinc-700 hover:bg-zinc-50 transition no-underline">
                      <I.Eye className="w-4 h-4" /> Open store
                    </a>
                  </div>

                  {/* Upgrade card for non-premium */}
                  {!isPremium && (
                    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#E8FF86] to-[#D4FF40] p-5 text-black">
                      <I.Sparkle className="absolute top-3 right-3 w-5 h-5 text-black/30" />
                      <div className="text-[11px] font-bold uppercase tracking-[0.1em] mb-1">Go Premium</div>
                      <div className="text-[15px] font-bold tracking-[-0.02em] leading-snug mb-2">Unlock all themes, unlimited products & analytics</div>
                      <button onClick={() => setActive('billing')} className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-black text-white text-[11.5px] font-bold cursor-pointer border-none hover:bg-zinc-800 transition mt-1">
                        See plans <I.ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ===================== PRODUCTS ===================== */}
          {active === 'products' && (
            <div className="rise">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <div>
                  <h1 className="text-[28px] font-bold tracking-[-0.03em]">Products</h1>
                  <p className="text-[13px] text-zinc-500 mt-1">{products.length} total{isPremium ? ' · Unlimited' : ` · ${plan} plan`}</p>
                </div>
                <button onClick={() => { setShowProductForm(true); setEditingId(null); setPName(''); setPPrice(''); setPCat('General'); setPDesc(''); setPStock('100'); setPSizes(''); setPColors(''); setPOrigPrice(''); setPFiles([]); setPExistingImages([]); setPPreviews([]) }} className="flex items-center gap-2 h-10 px-4 rounded-xl bg-[#0A0A0A] text-white text-[13px] font-bold cursor-pointer border-none hover:bg-zinc-800 transition">
                  <I.Plus className="w-4 h-4" /> Add product
                </button>
              </div>

              {products.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-zinc-200 p-16 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-zinc-100 grid place-items-center mx-auto mb-4">
                    <I.Box className="w-7 h-7 text-zinc-400" />
                  </div>
                  <div className="text-[16px] font-bold text-zinc-800">No products yet</div>
                  <div className="text-[13px] text-zinc-500 mt-1 mb-5 max-w-sm mx-auto">Add your products with photos and prices. Customers will see them instantly on your store.</div>
                  <button onClick={() => setShowProductForm(true)} className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-[#0A0A0A] text-white text-[13px] font-bold cursor-pointer border-none">
                    <I.Plus className="w-4 h-4" /> Add your first product
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {products.map(p => {
                    const imgs = normalizeImages(p)
                    return (
                      <div key={p.id} className="group bg-white rounded-2xl border border-zinc-200/80 overflow-hidden transition-all hover:shadow-[0_16px_32px_-18px_rgba(0,0,0,0.2)] hover:border-zinc-300">
                        <div className="aspect-square bg-zinc-50 relative overflow-hidden">
                          <img src={imgs[0]} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 gap-2">
                            <button onClick={() => { setEditingId(p.id); setPName(p.name); setPPrice(String(p.price)); setPCat(p.category || 'General'); setPDesc((p as any).description || ''); setPStock(String((p as any).stock ?? 100)); setPSizes((p as any).sizes || ''); setPColors((p as any).colors || ''); setPOrigPrice((p as any).original_price ? String((p as any).original_price) : ''); setPFiles([]); setPExistingImages(imgs); setPPreviews(imgs); setShowProductForm(true) }} className="w-8 h-8 rounded-lg bg-white grid place-items-center cursor-pointer border-none">
                              <I.Gear className="w-4 h-4 text-zinc-700" />
                            </button>
                            <button onClick={() => handleDeleteProduct(p.id)} className="w-8 h-8 rounded-lg bg-white grid place-items-center cursor-pointer border-none">
                              <I.Trash className="w-4 h-4 text-rose-600" />
                            </button>
                          </div>
                        </div>
                        <div className="p-3">
                          <div className="text-[13px] font-semibold truncate tracking-[-0.01em]">{p.name}</div>
                          <div className="flex items-center justify-between mt-1">
                            <div className="text-[12px] text-zinc-500 font-mono">{money(p.price)}</div>
                            <div className="text-[10px] text-zinc-400 uppercase font-medium">{p.category || 'General'}</div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* ===================== ORDERS ===================== */}
          {active === 'orders' && (
            <div className="rise">
              <div className="mb-6">
                <h1 className="text-[28px] font-bold tracking-[-0.03em]">Orders</h1>
                <p className="text-[13px] text-zinc-500 mt-1">Track and manage customer orders</p>
              </div>
              {!isAdvanced ? (
                <div className="rounded-2xl bg-white border border-zinc-200/80 p-10 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-[#0A0A0A] text-[#E8FF86] grid place-items-center mx-auto mb-4">
                    <I.Lock className="w-7 h-7" />
                  </div>
                  <div className="text-[16px] font-bold">Orders dashboard requires Advanced plan</div>
                  <div className="text-[13px] text-zinc-500 mt-1 mb-5">Upgrade to Advanced or Premium to track and manage orders.</div>
                  <button onClick={() => setActive('billing')} className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-[#E8FF86] text-black text-[13px] font-bold cursor-pointer border-none">
                    Upgrade plan <I.ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : userId ? (
                <OrdersDashboard userId={userId} isAdvanced={isAdvanced} />
              ) : null}
            </div>
          )}

          {/* ===================== THEME ===================== */}
          {active === 'theme' && (
            <div className="rise">
              <div className="mb-6">
                <h1 className="text-[28px] font-bold tracking-[-0.03em]">Theme</h1>
                <p className="text-[13px] text-zinc-500 mt-1">Choose and customize your store design</p>
              </div>
              <div className="rounded-2xl bg-white border border-zinc-200/80 p-8 text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#E8FF86] grid place-items-center mx-auto mb-4">
                  <I.Palette className="w-7 h-7 text-black" />
                </div>
                <div className="text-[16px] font-bold">Full theme editor</div>
                <div className="text-[13px] text-zinc-500 mt-1 mb-5 max-w-md mx-auto">The complete theme picker with 20+ designs (including all 12 Premium themes) is available in the main dashboard.</div>
                <Link href="/dashboard-classic" className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-[#0A0A0A] text-white text-[13px] font-bold no-underline hover:bg-zinc-800 transition">
                  Open advanced theme editor <I.ArrowRight className="w-4 h-4" />
                </Link>
                <div className="mt-4 text-[12px] text-zinc-400">Current theme: <span className="font-mono font-semibold text-zinc-600">{profile?.store_theme || 'clothing-noor'}</span></div>
              </div>
            </div>
          )}

          {/* ===================== ANALYTICS ===================== */}
          {active === 'analytics' && (
            <div className="rise">
              <div className="mb-6">
                <h1 className="text-[28px] font-bold tracking-[-0.03em]">Analytics</h1>
                <p className="text-[13px] text-zinc-500 mt-1">See how your store is performing</p>
              </div>
              {!isPremium ? (
                <div className="rounded-2xl bg-white border border-zinc-200/80 p-10 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-[#0A0A0A] text-[#E8FF86] grid place-items-center mx-auto mb-4">
                    <I.Chart className="w-7 h-7" />
                  </div>
                  <div className="text-[16px] font-bold">Live analytics requires Premium</div>
                  <div className="text-[13px] text-zinc-500 mt-1 mb-5">Track views, clicks, and conversion rates in real-time.</div>
                  <button onClick={() => setActive('billing')} className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-[#E8FF86] text-black text-[13px] font-bold cursor-pointer border-none">
                    Upgrade to Premium <I.ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : userId ? (
                <RealAnalytics userId={userId} currentPlanId={plan} />
              ) : null}
            </div>
          )}

          {/* ===================== BILLING ===================== */}
          {active === 'billing' && (
            <div className="rise">
              <div className="mb-6">
                <h1 className="text-[28px] font-bold tracking-[-0.03em]">Plans & Billing</h1>
                <p className="text-[13px] text-zinc-500 mt-1">Choose the plan that fits your business</p>
              </div>

              <div className="flex gap-2 mb-5">
                <button onClick={() => setBilling('monthly')} className={cn('h-9 px-4 rounded-xl text-[12px] font-bold cursor-pointer border transition', billing === 'monthly' ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'bg-white text-zinc-700 border-zinc-200')}>Monthly</button>
                <button onClick={() => setBilling('yearly')} className={cn('h-9 px-4 rounded-xl text-[12px] font-bold cursor-pointer border transition', billing === 'yearly' ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'bg-white text-zinc-700 border-zinc-200')}>Yearly <span className="ml-1 text-[10px] text-emerald-600 font-normal">Save 17%</span></button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {plans.map(p => {
                  const price = billing === 'monthly' ? p.monthly : p.yearlyMonthly
                  const featured = p.id === 'premium'
                  const isCurrent = plan === p.id
                  return (
                    <div key={p.id} className={cn('rounded-2xl border p-6 relative', featured ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'bg-white border-zinc-200/80')}>
                      {featured && <span className="absolute -top-3 left-6 bg-[#E8FF86] text-black text-[10px] font-bold px-2 py-0.5 rounded-full">MOST POPULAR</span>}
                      <div className={cn('text-[12px] font-bold uppercase tracking-wider mb-1', featured ? 'text-[#E8FF86]' : 'text-zinc-500')}>{p.name}</div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-[32px] font-bold tracking-[-0.03em]">{p.monthly === 0 ? 'Free' : `Rs. ${price.toLocaleString()}`}</span>
                        {p.monthly > 0 && <span className={cn('text-[12px]', featured ? 'text-white/50' : 'text-zinc-500')}>/month{billing === 'yearly' ? ' · billed yearly' : ''}</span>}
                      </div>
                      <ul className="mt-5 space-y-2.5">
                        {p.features.map(f => (
                          <li key={f} className="flex items-start gap-2 text-[12.5px]">
                            <I.Check className={cn('w-4 h-4 mt-0.5 shrink-0', featured ? 'text-[#E8FF86]' : 'text-emerald-500')} />
                            <span className={featured ? 'text-white/80' : 'text-zinc-700'}>{f}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-6">
                        {isCurrent ? (
                          <div className={cn('h-10 rounded-xl grid place-items-center text-[12px] font-bold', featured ? 'bg-[#E8FF86]/20 text-[#E8FF86] border border-[#E8FF86]/30' : 'bg-emerald-50 text-emerald-700 border border-emerald-200')}>
                            <span className="flex items-center gap-1.5"><I.Check className="w-4 h-4" /> Current plan</span>
                          </div>
                        ) : p.monthly === 0 ? (
                          <button className="w-full h-10 rounded-xl bg-zinc-100 text-zinc-600 text-[12px] font-bold cursor-pointer border-none opacity-60" disabled>Free plan</button>
                        ) : (
                          <button onClick={() => { setSelectedPlan(p); setTxnId(''); setShowPayModal(true) }} className={cn('w-full h-10 rounded-xl grid place-items-center text-[12px] font-bold cursor-pointer border-none', featured ? 'bg-[#E8FF86] text-black hover:brightness-95' : 'bg-[#0A0A0A] text-white hover:bg-zinc-800')}>
                            Upgrade →
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Payment history */}
              {myPayments.length > 0 && (
                <div className="mt-8 bg-white rounded-2xl border border-zinc-200/80 overflow-hidden">
                  <div className="px-5 py-4 border-b border-zinc-100"><h3 className="text-[14px] font-bold">Payment history</h3></div>
                  <div className="divide-y divide-zinc-100">
                    {myPayments.slice(0, 5).map(p => (
                      <div key={p.id} className="flex items-center gap-3 px-5 py-3">
                        <span className={cn('text-[10.5px] font-bold px-2 py-0.5 rounded-full capitalize', p.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : p.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700')}>{p.status}</span>
                        <span className="text-[13px] font-semibold uppercase">{p.plan_id}</span>
                        <span className="text-[11px] font-mono text-zinc-400 ml-auto">{p.txn_id}</span>
                        <span className="text-[12px] font-bold font-mono">Rs. {p.amount?.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ===================== SETTINGS ===================== */}
          {active === 'settings' && (
            <div className="rise max-w-3xl">
              <div className="mb-6">
                <h1 className="text-[28px] font-bold tracking-[-0.03em]">Store Settings</h1>
                <p className="text-[13px] text-zinc-500 mt-1">Manage your store information, delivery, and checkout</p>
              </div>

              <div className="bg-white rounded-2xl border border-zinc-200/80 p-6 space-y-5 mb-6">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-zinc-400 pb-1 border-b border-zinc-100">Store info</h2>

                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Business name</label>
                  <input value={bName} onChange={e => setBName(e.target.value)} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 bg-white text-[14px] focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="Your business name" />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">WhatsApp number</label>
                  <input value={bWhatsapp} onChange={e => setBWhatsapp(e.target.value)} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 bg-white text-[14px] font-mono focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="923001234567" />
                  <p className="text-[11px] text-zinc-500 mt-1">Include country code (e.g. 923001234567). Orders come here.</p>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Store URL</label>
                  <div className="flex items-center h-10 rounded-xl border border-zinc-200 bg-zinc-50 overflow-hidden">
                    <span className="px-3 text-[12px] font-mono text-zinc-400 shrink-0">dukaanwhats.pk/s/</span>
                    <input value={bSlug} onChange={e => setBSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} className="flex-1 h-full px-0 bg-transparent text-[14px] font-mono focus:outline-none" placeholder="your-store" />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Store language</label>
                  <div className="flex gap-2">
                    {(['en', 'ur'] as const).map(l => (
                      <button key={l} onClick={() => setBLanguage(l)} className={cn('h-9 px-4 rounded-xl text-[12px] font-semibold cursor-pointer border transition', bLanguage === l ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400')}>
                        {l === 'en' ? 'English' : 'اردو (Urdu)'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-zinc-200/80 p-6 space-y-5 mb-6">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-zinc-400 pb-1 border-b border-zinc-100">Delivery & pickup</h2>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-semibold">Delivery enabled</div>
                    <div className="text-[11.5px] text-zinc-500">Offer delivery to customer areas</div>
                  </div>
                  <Toggle checked={bDeliveryEnabled} onChange={setBDeliveryEnabled} />
                </div>
                {bDeliveryEnabled && (
                  <>
                    <div>
                      <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Delivery fee (Rs.)</label>
                      <input type="number" value={bDeliveryFee} onChange={e => setBDeliveryFee(e.target.value)} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 text-[14px] font-mono focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="0" />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Delivery areas</label>
                      <textarea value={bDeliveryAreas} onChange={e => setBDeliveryAreas(e.target.value)} rows={2} className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-[13px] focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100 resize-none" placeholder="Islamabad, Rawalpindi, Lahore (comma separated)" />
                      <p className="text-[11px] text-zinc-500 mt-1">Separate areas with commas</p>
                    </div>
                  </>
                )}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-semibold">Pickup enabled</div>
                    <div className="text-[11.5px] text-zinc-500">Allow customers to pick up orders</div>
                  </div>
                  <Toggle checked={bPickupEnabled} onChange={setBPickupEnabled} />
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-zinc-200/80 p-6 space-y-5 mb-6">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-zinc-400 pb-1 border-b border-zinc-100">Payment</h2>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-semibold">Cash on Delivery (COD)</div>
                    <div className="text-[11.5px] text-zinc-500">Accept cash on delivery orders</div>
                  </div>
                  <Toggle checked={bCodEnabled} onChange={setBCodEnabled} />
                </div>
                {bCodEnabled && (
                  <div>
                    <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">COD details (shown to customers)</label>
                    <textarea value={bCodDetails} onChange={e => setBCodDetails(e.target.value)} rows={2} maxLength={300} className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-[13px] focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100 resize-none" />
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-zinc-200/80 p-6 space-y-5 mb-6">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-zinc-400 pb-1 border-b border-zinc-100">SEO</h2>
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Meta title</label>
                  <input value={bSeoTitle} onChange={e => setBSeoTitle(e.target.value)} maxLength={80} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 text-[14px] focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="Your Store — Best products in Pakistan" />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Meta description</label>
                  <textarea value={bSeoDescription} onChange={e => setBSeoDescription(e.target.value)} rows={2} maxLength={250} className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-[13px] focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100 resize-none" placeholder="Shop quality products with fast delivery across Pakistan" />
                </div>
              </div>

              <button onClick={handleSaveSettings} disabled={savingSettings} className="flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#0A0A0A] text-white text-[13px] font-bold cursor-pointer border-none hover:bg-zinc-800 transition disabled:opacity-50 w-full sm:w-auto">
                {savingSettings ? 'Saving…' : 'Save all changes'}
              </button>

              <div className="mt-6 bg-white rounded-2xl border border-zinc-200/80 p-6">
                <h3 className="text-[14px] font-bold mb-3">Account</h3>
                <button onClick={handleLogout} className="flex items-center gap-2 h-10 px-4 rounded-xl bg-rose-50 text-rose-700 text-[12px] font-semibold cursor-pointer border border-rose-200 hover:bg-rose-100 transition">
                  <I.Logout className="w-4 h-4" /> Sign out
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ===================== MOBILE BOTTOM NAV ===================== */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/90 backdrop-blur-xl border-t border-zinc-200/80 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 px-2 pt-1.5 pb-2">
          {navItems.slice(0, 5).map(item => {
            const isActive = active === item.key
            return (
              <button
                key={item.key}
                onClick={() => setActive(item.key)}
                className="flex flex-col items-center gap-0.5 py-1 bg-transparent border-none cursor-pointer"
              >
                <div className={cn(
                  'w-10 h-8 rounded-xl grid place-items-center transition-all',
                  isActive ? 'bg-[#E8FF86] text-black' : 'text-zinc-500'
                )}>
                  <item.icon className="w-[18px] h-[18px]" />
                </div>
                <span className={cn('text-[10px]', isActive ? 'font-bold text-zinc-900' : 'font-medium text-zinc-500')}>{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* ===================== PRODUCT FORM MODAL ===================== */}
      {showProductForm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4" onClick={() => setShowProductForm(false)}>
          <div className="modal-enter bg-white w-full md:max-w-lg md:rounded-2xl rounded-t-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-zinc-100 px-5 py-4 flex items-center justify-between">
              <h2 className="text-[16px] font-bold tracking-[-0.02em]">{editingId ? 'Edit product' : 'Add product'}</h2>
              <button onClick={() => setShowProductForm(false)} className="w-8 h-8 rounded-lg grid place-items-center hover:bg-zinc-100 text-zinc-500 cursor-pointer bg-transparent border-none">✕</button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Photos</label>
                <div className="grid grid-cols-4 gap-2">
                  {pPreviews.map((src, i) => {
                    const isExisting = pExistingImages.includes(src) && !pFiles.length
                    return (
                      <div key={i} className="aspect-square rounded-xl overflow-hidden bg-zinc-100 relative group">
                        <img src={src} className="w-full h-full object-cover" alt="" />
                        {editingId && isExisting && (
                          <button onClick={() => { setPExistingImages(prev => prev.filter((_, idx) => idx !== i)); setPPreviews(prev => prev.filter((_, idx) => idx !== i)) }} className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white grid place-items-center opacity-0 group-hover:opacity-100 transition cursor-pointer border-none">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-3 h-3"><path d="M18 6L6 18M6 6l12 12"/></svg>
                          </button>
                        )}
                      </div>
                    )
                  })}
                  {pPreviews.length < 8 && (
                    <label className="aspect-square rounded-xl border-2 border-dashed border-zinc-300 grid place-items-center cursor-pointer hover:border-zinc-500 hover:bg-zinc-50 transition">
                      <I.Upload className="w-5 h-5 text-zinc-400" />
                      <input type="file" accept="image/*" multiple className="hidden" onChange={e => handleFilePick(e.target.files)} />
                    </label>
                  )}
                </div>
                {editingId && pExistingImages.length > 0 && <p className="text-[11px] text-zinc-400 mt-1">Hover on an image and tap × to remove it.</p>}
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Product name</label>
                <input value={pName} onChange={e => setPName(e.target.value)} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 text-[14px] focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="e.g. Nike Air Max 270" />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Description <span className="text-zinc-400 font-normal">(optional)</span></label>
                <textarea value={pDesc} onChange={e => setPDesc(e.target.value)} rows={2} className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-[13px] focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100 resize-none" placeholder="Short product description" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Price (Rs.)</label>
                  <input type="number" value={pPrice} onChange={e => setPPrice(e.target.value)} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 text-[14px] font-mono focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="2999" />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Original price <span className="text-zinc-400 font-normal">(optional)</span></label>
                  <input type="number" value={pOrigPrice} onChange={e => setPOrigPrice(e.target.value)} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 text-[14px] font-mono focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="3999" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Category</label>
                  <input value={pCat} onChange={e => setPCat(e.target.value)} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 text-[14px] focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="General" />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Stock</label>
                  <input type="number" value={pStock} onChange={e => setPStock(e.target.value)} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 text-[14px] font-mono focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="100" />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Sizes</label>
                  <input value={pSizes} onChange={e => setPSizes(e.target.value)} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 text-[14px] focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="S,M,L" />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Colors <span className="text-zinc-400 font-normal">(optional)</span></label>
                <input value={pColors} onChange={e => setPColors(e.target.value)} className="w-full h-10 px-3.5 rounded-xl border border-zinc-200 text-[14px] focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="Black, White, Red" />
              </div>

              <div className="flex gap-2 pt-2">
                <button onClick={() => setShowProductForm(false)} className="flex-1 h-11 rounded-xl border border-zinc-200 text-[13px] font-semibold cursor-pointer hover:bg-zinc-50 transition bg-white">Cancel</button>
                <button onClick={handleSaveProduct} disabled={uploading} className="flex-1 h-11 rounded-xl bg-[#0A0A0A] text-white text-[13px] font-bold cursor-pointer hover:bg-zinc-800 transition disabled:opacity-50 border-none">
                  {uploading ? 'Uploading…' : editingId ? 'Save changes' : 'Add product'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SEARCH MODAL ===================== */}
      {searchOpen && (
        <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-start justify-center pt-20 md:pt-32 p-4" onClick={() => setSearchOpen(false)}>
          <div className="modal-enter bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 px-4 h-14 border-b border-zinc-100">
              <I.Search className="w-5 h-5 text-zinc-400" />
              <input
                autoFocus
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                placeholder="Search products, orders…"
                className="flex-1 h-full text-[14px] focus:outline-none bg-transparent"
              />
              <button onClick={() => setSearchOpen(false)} className="text-[11px] font-mono text-zinc-400 bg-zinc-100 px-2 py-1 rounded">ESC</button>
            </div>
            <div className="max-h-[400px] overflow-y-auto p-2">
              {filteredProducts.slice(0, 8).map(p => {
                const imgs = normalizeImages(p)
                return (
                  <button key={p.id} onClick={() => { setSearchOpen(false); setActive('products') }} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-zinc-50 cursor-pointer border-none bg-transparent text-left">
                    <div className="w-10 h-10 rounded-lg bg-zinc-100 overflow-hidden shrink-0">
                      <img src={imgs[0]} className="w-full h-full object-cover" alt="" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-semibold truncate">{p.name}</div>
                      <div className="text-[11px] text-zinc-500 font-mono">{money(p.price)} · {p.category || 'General'}</div>
                    </div>
                  </button>
                )
              })}
              {filteredProducts.length === 0 && searchQ && (
                <div className="p-8 text-center text-[13px] text-zinc-400">No results for "{searchQ}"</div>
              )}
              {!searchQ && (
                <div className="p-4 text-center text-[12px] text-zinc-400">
                  <div className="mb-2 font-medium text-zinc-500">Quick jump</div>
                  <div className="flex flex-wrap gap-2 justify-center">
                    {navItems.map(n => (
                      <button key={n.key} onClick={() => { setActive(n.key); setSearchOpen(false) }} className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[12px] font-medium cursor-pointer border-none">{n.label}</button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================== PAYMENT MODAL ===================== */}
      {showPayModal && selectedPlan && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4" onClick={() => setShowPayModal(false)}>
          <div className="modal-enter bg-white w-full md:max-w-md rounded-t-3xl md:rounded-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white border-b border-zinc-100 px-5 py-4 flex items-center justify-between">
              <h2 className="text-[16px] font-bold">Upgrade to {selectedPlan.name}</h2>
              <button onClick={() => setShowPayModal(false)} className="w-8 h-8 rounded-lg grid place-items-center hover:bg-zinc-100 text-zinc-500 cursor-pointer bg-transparent border-none">✕</button>
            </div>
            <div className="p-5">
              <div className="rounded-2xl bg-[#0A0A0A] text-white p-5 mb-5 relative overflow-hidden">
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-[#E8FF86]/10 rounded-full blur-2xl" />
                <div className="text-[11px] text-white/50 font-semibold uppercase tracking-wider mb-2">Pay via JazzCash Till</div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-white/50">Till ID</div>
                    <div className="text-[28px] font-mono font-bold text-[#E8FF86] tracking-wider">{TILL_ID}</div>
                  </div>
                  <button onClick={copyTill} className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer border-none">
                    {copiedTill ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
                <div className="mt-4 pt-4 border-t border-white/10 text-[13px]">
                  <span className="text-white/50">Amount: </span>
                  <span className="font-bold">Rs. {(billing === 'monthly' ? selectedPlan.monthly : selectedPlan.yearlyTotal).toLocaleString()}</span>
                  {billing === 'yearly' && <span className="text-white/50 text-[11px] ml-1">(billed yearly)</span>}
                </div>
              </div>

              <ol className="space-y-2 mb-5 text-[12.5px] text-zinc-600">
                <li>1. Send <strong>Rs. {(billing === 'monthly' ? selectedPlan.monthly : selectedPlan.yearlyTotal).toLocaleString()}</strong> to JazzCash Till <span className="font-mono font-bold text-black">{TILL_ID}</span></li>
                <li>2. Copy the Transaction ID (Txn ID) from your confirmation</li>
                <li>3. Paste it below and submit — we'll verify within 1 hour</li>
              </ol>

              <label className="block text-[12px] font-semibold text-zinc-700 mb-1.5">Transaction ID (Txn ID)</label>
              <input value={txnId} onChange={e => setTxnId(e.target.value)} className="w-full h-11 px-4 rounded-xl border border-zinc-200 text-[14px] font-mono focus:outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100" placeholder="e.g. TID1234567890123" />

              <div className="flex gap-2 mt-5">
                <button onClick={() => setShowPayModal(false)} className="flex-1 h-11 rounded-xl border border-zinc-200 text-[13px] font-semibold cursor-pointer bg-white hover:bg-zinc-50">Cancel</button>
                <button onClick={handleBuyPlan} disabled={purchasing} className="flex-1 h-11 rounded-xl bg-[#0A0A0A] text-white text-[13px] font-bold cursor-pointer border-none hover:bg-zinc-800 disabled:opacity-50">
                  {purchasing ? 'Submitting…' : 'Submit payment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {justSubmitted && (
        <div className="fixed inset-0 z-[65] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setJustSubmitted(null)}>
          <div className="modal-enter bg-white rounded-3xl w-full max-w-sm p-8 text-center" onClick={e => e.stopPropagation()}>
            <div className="w-14 h-14 rounded-full bg-amber-50 text-amber-600 grid place-items-center mx-auto mb-4">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-7 h-7"><circle cx="12" cy="12" r="10"/><polyline points="12 6v6l4 2"/></svg>
            </div>
            <div className="text-[18px] font-bold">Payment submitted</div>
            <div className="text-[13px] text-zinc-500 mt-2">Txn ID <span className="font-mono font-semibold text-zinc-800">{justSubmitted.txn_id}</span> is being verified. You'll get a WhatsApp confirmation within 1 hour.</div>
            <button onClick={() => setJustSubmitted(null)} className="mt-5 w-full h-10 rounded-xl bg-[#0A0A0A] text-white text-[13px] font-bold cursor-pointer border-none">Got it</button>
          </div>
        </div>
      )}

      {/* ===================== TOASTS ===================== */}
      {error && (
        <div className="fixed bottom-6 left-4 right-4 md:left-auto md:right-6 z-[70] bg-[#0A0A0A] text-white px-4 py-3 rounded-2xl text-[13px] font-medium shadow-xl border border-white/10 flex items-center gap-2.5 md:max-w-sm modal-enter">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-white/60 hover:text-white cursor-pointer bg-transparent border-none">✕</button>
        </div>
      )}
      {saveFlash && (
        <div className="fixed bottom-6 left-4 right-4 md:left-auto md:right-6 z-[70] bg-emerald-500 text-white px-4 py-3 rounded-2xl text-[13px] font-medium shadow-xl flex items-center gap-2.5 md:max-w-sm modal-enter">
          <I.Check className="w-4 h-4 shrink-0" />
          Saved successfully
        </div>
      )}
    </div>
  )
}
