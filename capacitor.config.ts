import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Capacitor configuration for DukaanWhats native apps (Android + iOS).
 *
 * Strategy (MVP):
 *   - The native web view loads the live production site at https://dukaanwhats.pk
 *     so all existing Next.js SSR / Supabase auth / API routes keep working
 *     without a static-export refactor.
 *   - Native features (Camera, Share, LocalNotifications, SplashScreen, StatusBar)
 *     are surfaced through lib/nativeBridge.ts which lazy-loads the Capacitor
 *     plugins only when running inside the native shell — desktop and mobile-web
 *     visitors pay zero bundle cost for native code.
 *
 * When you're ready to ship a fully-bundled offline build:
 *   1. Switch Next.js to `output: 'export'` and refactor any server-only routes
 *      to use client-side Supabase calls.
 *   2. Set `webDir: 'out'` and remove the `server` block below.
 */

const PRODUCTION_URL = 'https://dukaanwhats.pk'
// Override via CAP_SERVER_URL env var for local dev, e.g.:
//   CAP_SERVER_URL=http://10.0.2.2:3000 npx cap sync android
const devServerUrl = process.env.CAP_SERVER_URL

const config: CapacitorConfig = {
  appId: 'pk.dukaanwhats.app',
  appName: 'DukaanWhats',
  webDir: 'capacitor-web',

  // Android package signing & versioning (overridden by build.gradle in native project)
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: process.env.CAP_DEBUG === '1',
  },

  ios: {
    scheme: 'DukaanWhats',
    contentInset: 'always',
    limitsNavigationsToAppBoundDomains: true,
    webContentsDebuggingEnabled: process.env.CAP_DEBUG === '1',
  },

  // Live server for the web view. In production, the app streams from the
  // deployed Next.js site; in local dev you can point to your dev server over
  // the Android emulator bridge at http://10.0.2.2:3000.
  server: {
    url: devServerUrl || PRODUCTION_URL,
    cleartext: !!devServerUrl, // allow http:// only when pointing at a dev server
    // Never allow navigating away from our domain inside the app webview —
    // external links (WhatsApp, payment gateways) are opened by the Browser
    // plugin / system browser handler.
    allowNavigation: ['dukaanwhats.pk', '*.dukaanwhats.pk', 'dukaan-whats.vercel.app'],
    androidScheme: 'https',
    hostname: 'dukaanwhats.pk',
  },

  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#0a0a0a',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0a0a0a',
      overlaysWebView: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon',
      iconColor: '#E8FF86',
      sound: 'beep.wav',
    },
    Camera: {
      permissions: {
        photos: 'DukaanWhats needs photo access so you can add product images.',
        camera: 'DukaanWhats needs camera access so you can take product photos.',
      },
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
}

export default config
