import './globals.css'
import type { Metadata, Viewport } from 'next'
import { SiteFooter } from '@/components/SiteFooter'
import { AppThemeProvider } from '@/components/AppThemeProvider'
import { ThemeToggle } from '@/components/ThemeToggle'
import { FloatingLogoutButton } from '@/components/FloatingLogoutButton'
import { PageTransition } from '@/components/PageTransition'
import { PWAProvider } from '@/components/PWAProvider'
import { InstallAppBanner } from '@/components/InstallAppBanner'
import { NativeBootstrap } from '@/components/NativeBootstrap'

const SITE_URL = 'https://dukaanwhats.pk'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'DukaanWhats.pk — Your WhatsApp store, made simple',
    template: '%s | DukaanWhats.pk',
  },
  description:
    'Create a beautiful online store in minutes. Share your products and receive orders directly on WhatsApp — built for Pakistani sellers.',
  applicationName: 'DukaanWhats.pk',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.png', type: 'image/png', sizes: '32x32' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  appleWebApp: {
    capable: true,
    title: 'DukaanWhats',
    statusBarStyle: 'black-translucent',
  },
  openGraph: {
    title: 'DukaanWhats.pk — Your WhatsApp store, made simple',
    description:
      'Create a beautiful online store in minutes. Customers browse and order directly on WhatsApp.',
    url: SITE_URL,
    siteName: 'DukaanWhats.pk',
    type: 'website',
    images: [
      {
        url: '/icons/icon-512.png',
        width: 512,
        height: 512,
        alt: 'DukaanWhats',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DukaanWhats.pk — Your WhatsApp store, made simple',
    description: 'Build your WhatsApp store in minutes. Made for Pakistani sellers.',
    images: ['/icons/icon-512.png'],
  },
  alternates: {
    canonical: '/',
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0A0A0A' },
    { media: '(prefers-color-scheme: dark)', color: '#0A0A0A' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AppThemeProvider>
          <PWAProvider>
            <ThemeToggle />
            <div className="flex min-h-screen flex-col">
              <div className="flex-1">
                <PageTransition>{children}</PageTransition>
              </div>
              <SiteFooter />
            </div>
            <FloatingLogoutButton />
            <InstallAppBanner />
            <NativeBootstrap />
          </PWAProvider>
        </AppThemeProvider>
      </body>
    </html>
  )
}
