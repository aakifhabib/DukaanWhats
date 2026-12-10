/**
 * Lightweight runtime detection + typed accessors for the Capacitor native
 * bridge. Web code can call `isNativeApp()` to decide whether to use native
 * features (Camera, Share, LocalNotifications) or fall back to web behavior.
 *
 * Native plugins are dynamically imported so the web bundle doesn't pull in
 * Capacitor code for ordinary browser visitors.
 */

declare global {
  interface Window {
    Capacitor?: {
      isNative?: boolean
      platform?: string
    }
  }
}

export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false
  return window.Capacitor?.isNative === true
}

export function nativePlatform(): 'ios' | 'android' | 'web' {
  if (!isNativeApp()) return 'web'
  const p = window.Capacitor?.platform
  return p === 'ios' ? 'ios' : p === 'android' ? 'android' : 'web'
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function isInstalledApp(): boolean {
  return isNativeApp() || isStandalonePWA()
}

/* ---------- Native feature wrappers (lazy-load Capacitor plugins) ---------- */

export async function nativeShareStore(storeUrl: string, storeName: string): Promise<boolean> {
  if (!isNativeApp()) {
    // Web fallback: use Web Share API if available
    if (navigator.share) {
      try {
        await navigator.share({ title: storeName, text: `Shop at ${storeName}`, url: storeUrl })
        return true
      } catch {
        return false
      }
    }
    return false
  }
  try {
    const { Share } = await import('@capacitor/share')
    await Share.share({ title: storeName, text: `Shop at ${storeName} on DukaanWhats`, url: storeUrl, dialogTitle: `Share ${storeName}` })
    return true
  } catch {
    return false
  }
}

export async function nativePickImage(source: 'camera' | 'photos' = 'photos'): Promise<{ dataUrl: string; path?: string } | null> {
  if (!isNativeApp()) return null
  try {
    const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera')
    const photo = await Camera.getPhoto({
      quality: 85,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
      width: 1600,
      height: 1600,
      correctOrientation: true,
    })
    return photo.dataUrl ? { dataUrl: photo.dataUrl, path: photo.path } : null
  } catch {
    return null
  }
}

export async function nativeScheduleNotification(title: string, body: string): Promise<boolean> {
  if (!isNativeApp()) return false
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const perm = await LocalNotifications.checkPermissions()
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions()
      if (req.display !== 'granted') return false
    }
    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.floor(Math.random() * 1_000_000),
          title,
          body,
          schedule: { at: new Date(Date.now() + 1000) },
        },
      ],
    })
    return true
  } catch {
    return false
  }
}
