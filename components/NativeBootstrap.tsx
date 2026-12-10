'use client'

/**
 * NativeBootstrap runs once inside a Capacitor web view to:
 *   - Set the Android/iOS status bar to match the DukaanWhats dark header
 *   - Wire the hardware back button to browser history (instead of killing app)
 *   - Intercept external links (WhatsApp, payment gateways, etc.) so they
 *     open in the in-app Browser / external browser rather than replacing
 *     the web view with a site we don't control
 *
 * For web/PWA visitors, this component renders nothing and does no work.
 */

import { useEffect } from 'react'

export function NativeBootstrap() {
  useEffect(() => {
    // Guard: only run inside the Capacitor native web view
    const w = window as Window & {
      Capacitor?: { isNative?: boolean }
    }
    if (!w.Capacitor?.isNative) return

    let cancelled = false
    ;(async () => {
      try {
        const [
          { App },
          { StatusBar, Style },
          { SplashScreen },
          { Browser },
        ] = await Promise.all([
          import('@capacitor/app'),
          import('@capacitor/status-bar'),
          import('@capacitor/splash-screen'),
          import('@capacitor/browser'),
        ])
        if (cancelled) return

        // Status bar: dark background with light icons
        try {
          await StatusBar.setStyle({ style: Style.Dark })
          await StatusBar.setBackgroundColor({ color: '#0A0A0A' })
          await StatusBar.setOverlaysWebView({ overlay: false })
        } catch {}

        // Hide splash after a brief delay to prevent white flash
        setTimeout(() => SplashScreen.hide().catch(() => {}), 300)

        // Hardware back button: go back in history, or exit app if nothing to go back to
        App.addListener('backButton', ({ canGoBack }) => {
          if (canGoBack) {
            window.history.back()
          } else {
            App.exitApp()
          }
        })

        // App URL open (deep links from other apps)
        App.addListener('appUrlOpen', (data) => {
          const url = data?.url
          if (!url) return
          // If it's our own domain, navigate internally; otherwise open in Browser
          try {
            const parsed = new URL(url)
            if (/dukaanwhats\.pk$/.test(parsed.hostname) || parsed.hostname.endsWith('.dukaanwhats.pk')) {
              window.location.href = url
            } else {
              Browser.open({ url })
            }
          } catch {
            window.location.href = url
          }
        })

        // Intercept external link clicks and open in Browser plugin
        const handleExternalClick = (e: MouseEvent) => {
          const anchor = (e.target as HTMLElement)?.closest('a') as HTMLAnchorElement | null
          if (!anchor) return
          const href = anchor.getAttribute('href') || ''
          if (!href) return
          // Allow in-app navigation (relative, hash, same host)
          if (
            href.startsWith('#') ||
            href.startsWith('/') ||
            href.startsWith('?') ||
            href.startsWith('mailto:') ||
            href.startsWith('tel:') ||
            href.startsWith('javascript:')
          ) {
            return
          }
          try {
            const url = new URL(href, window.location.origin)
            if (url.hostname === window.location.hostname) return
            // WhatsApp links, payment gateways, external sites → open in system browser tab
            if (url.protocol === 'https:' || url.protocol === 'http:') {
              e.preventDefault()
              Browser.open({ url: url.toString() })
            }
          } catch {}
        }
        document.addEventListener('click', handleExternalClick, true)

        // Cleanup on unmount (mostly for dev HMR)
        return () => {
          document.removeEventListener('click', handleExternalClick, true)
        }
      } catch (err) {
        console.warn('[NativeBootstrap] failed to initialize Capacitor plugins', err)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  return null
}
