'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type PWAContextValue = {
  /** True once the service worker is registered and controlling the page. */
  isReady: boolean
  /** True when the browser has fired beforeinstallprompt and the banner can be shown. */
  canInstall: boolean
  /** True if running as standalone PWA or inside Capacitor native shell. */
  isInstalled: boolean
  /** True on iOS Safari, which requires a manual "Add to Home Screen" flow. */
  needsManualInstall: boolean
  /** Shows the native install prompt when available; returns the user's choice. */
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>
  /** Dismiss the "install" banner for a number of days. */
  dismissInstall: (days?: number) => void
  /** When was the banner dismissed (epoch ms) or 0 if never. */
  dismissedAt: number
}

const PWAContext = createContext<PWAContextValue | null>(null)

const DISMISS_KEY = 'dw_pwa_install_dismissed'
const INSTALLED_KEY = 'dw_pwa_installed_flag'

export function PWAProvider({ children }: { children: ReactNode }) {
  const [isReady, setIsReady] = useState(false)
  const [canInstall, setCanInstall] = useState(false)
  const [isInstalled, setIsInstalled] = useState(false)
  const [dismissedAt, setDismissedAt] = useState<number>(0)
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null)

  // Detect iOS Safari (no beforeinstallprompt event — must be added manually)
  const needsManualInstall =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as Window & { MSStream?: unknown }).MSStream &&
    'safari' in window === false // crude detection refined below
      ? false
      : false

  const detectStandalone = useCallback(() => {
    if (typeof window === 'undefined') return false
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      // iOS Safari non-standard property
      ((window.navigator as Navigator & { standalone?: boolean }).standalone === true) ||
      // Capacitor native web view
      (window as Window & { Capacitor?: { isNative?: boolean } }).Capacitor?.isNative === true
    return standalone
  }, [])

  // Install status on mount + listen for display-mode changes
  useEffect(() => {
    const check = () => setIsInstalled(detectStandalone())
    check()
    const mq = window.matchMedia('(display-mode: standalone)')
    mq.addEventListener?.('change', check)

    // Dismissed timestamp
    try {
      const d = Number(localStorage.getItem(DISMISS_KEY) || '0')
      setDismissedAt(Number.isFinite(d) ? d : 0)
    } catch {}

    // Remember if user already installed (in case detection misses)
    try {
      if (localStorage.getItem(INSTALLED_KEY) === '1') setIsInstalled(true)
    } catch {}

    return () => mq.removeEventListener?.('change', check)
  }, [detectStandalone])

  // Mark native app shell (Capacitor) on <html> so CSS can apply safe-area rules
  useEffect(() => {
    if ((window as Window & { Capacitor?: { isNative?: boolean } }).Capacitor?.isNative) {
      document.documentElement.setAttribute('data-native-app', '1')
    }
  }, [])

  // Service worker registration
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
    // Don't register SW on dev server by default (Next.js dev has HMR/fast refresh)
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      // Still expose context as "ready" but skip SW registration in dev
      setIsReady(true)
      return
    }
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        setIsReady(true)
        // Update detection when SW takes control
        if (reg.active) setIsInstalled(detectStandalone())
        reg.addEventListener?.('updatefound', () => {
          const installing = reg.installing
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              // New update available — post message to activate
              installing.postMessage?.('SKIP_WAITING')
            }
          })
        })
      })
      .catch((err) => console.warn('[PWA] SW registration failed', err))

    const onControllerChange = () => {
      if (navigator.serviceWorker.controller) window.location.reload()
    }
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
  }, [detectStandalone])

  // beforeinstallprompt event
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      deferredPrompt.current = e as BeforeInstallPromptEvent
      // Don't show if recently dismissed or already installed
      try {
        const d = Number(localStorage.getItem(DISMISS_KEY) || '0')
        const dismissedRecently = d && Date.now() - d < 7 * 24 * 60 * 60 * 1000
        if (!dismissedRecently && !detectStandalone()) setCanInstall(true)
      } catch {
        setCanInstall(true)
      }
    }
    window.addEventListener('beforeinstallprompt', handler)

    const onAppInstalled = () => {
      setCanInstall(false)
      setIsInstalled(true)
      deferredPrompt.current = null
      try {
        localStorage.setItem(INSTALLED_KEY, '1')
      } catch {}
    }
    window.addEventListener('appinstalled', onAppInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handler)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [detectStandalone])

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const prompt = deferredPrompt.current
    if (!prompt) return 'unavailable'
    await prompt.prompt()
    const choice = await prompt.userChoice
    deferredPrompt.current = null
    setCanInstall(false)
    if (choice.outcome === 'accepted') {
      try {
        localStorage.setItem(INSTALLED_KEY, '1')
      } catch {}
    }
    return choice.outcome
  }, [])

  const dismissInstall = useCallback((days: number = 7) => {
    setCanInstall(false)
    const until = Date.now() + days * 24 * 60 * 60 * 1000
    setDismissedAt(until)
    try {
      localStorage.setItem(DISMISS_KEY, String(until))
    } catch {}
  }, [])

  // iOS detection done properly after mount
  const [isiOS, setIsiOS] = useState(false)
  useEffect(() => {
    const ua = navigator.userAgent
    const ios =
      (/iPad|iPhone|iPod/.test(ua) && !(window as Window & { MSStream?: unknown }).MSStream) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) // iPadOS 13+
    setIsiOS(!!ios && !isInstalled && !canInstall)
  }, [isInstalled, canInstall])

  const value: PWAContextValue = {
    isReady,
    canInstall,
    isInstalled,
    needsManualInstall: isiOS,
    promptInstall,
    dismissInstall,
    dismissedAt,
  }

  return <PWAContext.Provider value={value}>{children}</PWAContext.Provider>
}

export function usePWA() {
  const ctx = useContext(PWAContext)
  if (!ctx) throw new Error('usePWA must be used within a PWAProvider')
  return ctx
}
