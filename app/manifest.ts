// Web App Manifest (PWA) for DukaanWhats.pk
// https://nextjs.org/docs/app/api-reference/file-conventions/metadata/manifest

export default function manifest() {
  return {
    name: 'DukaanWhats.pk — WhatsApp Store Builder',
    short_name: 'DukaanWhats',
    description:
      'Create a beautiful online store in minutes. Share your products and receive orders directly on WhatsApp — built for Pakistani sellers.',
    start_url: '/',
    id: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F8F7F5',
    theme_color: '#0A0A0A',
    lang: 'en',
    dir: 'ltr',
    categories: ['business', 'productivity', 'shopping'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Dashboard', short_name: 'Dashboard', description: 'Open your seller dashboard', url: '/dashboard?utm_source=pwa', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Pricing', short_name: 'Pricing', description: 'View plans and pricing', url: '/pricing?utm_source=pwa', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
}
