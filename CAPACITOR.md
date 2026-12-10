# DukaanWhats — PWA & Android Build Guide

This document covers how to run DukaanWhats as an installable **Progressive Web
App** and how to build the **Android app** for Google Play via Capacitor. iOS
follows the same Capacitor setup once you add the `@capacitor/ios` platform.

---

## Quick summary

| Deliverable | Stack | Where |
|---|---|---|
| Website / PWA | Next.js 15 + service worker | `dukaanwhats.pk` (Vercel) |
| Install banner | `beforeinstallprompt` + iOS guide | `components/InstallAppBanner.tsx` |
| Native shell | Capacitor 8 | `capacitor.config.ts`, `android/` |
| Native features | Camera / Share / Local Notifications / Status Bar | `lib/nativeBridge.ts` |

---

## 1. PWA (already live after you deploy this branch)

- `app/manifest.ts` generates `/manifest.webmanifest`.
- `public/sw.js` registers automatically on non-localhost origins.
- Users see an **Install app** banner the first time they visit (Android Chrome /
  Edge / Samsung Internet). On iOS Safari the banner shows **Add to Home Screen**
  instructions (iOS does not support `beforeinstallprompt`).
- The service worker caches the app shell, static assets, and product images for
  offline access. Dashboard / auth / API routes always go to the network.

To test the PWA locally:
1. `npm run build && npm start` (the service worker is skipped on `localhost` by
   default in our register code; deploy to a preview URL to verify install).

---

## 2. Android app (Capacitor)

### Prerequisites

1. Install [Android Studio](https://developer.android.com/studio) (it installs
   the Android SDK, emulator, and platform tools).
2. Install Java 17 (JDK) — Android Studio bundles one.
3. In Android Studio → SDK Manager, install:
   - Android SDK Platform 34 (or newer — this project targets 36)
   - Android SDK Build-Tools (latest)
   - Android SDK Platform-Tools
4. Set `ANDROID_HOME` (or `ANDROID_SDK_ROOT`) to your SDK path.

   macOS: `~/Library/Android/sdk`
   Linux: `~/Android/Sdk`
   Windows: `%LOCALAPPDATA%\Android\Sdk`

   ```bash
   export ANDROID_HOME=$HOME/Android/Sdk
   export PATH=$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator
   ```

### One-time setup

The Android project is **already committed** in `android/`. You just need to:

```bash
# install dependencies if you haven't
npm install

# sync web assets + native plugins into the Android project
npm run cap:sync:android
```

### Run on an emulator or USB-connected device

```bash
# Start an emulator from Android Studio first, or plug in a phone with USB
# debugging enabled, then:
npm run cap:run:android
```

### Develop against your local dev server

By default, the Capacitor web view loads the **live production site**
(`https://dukaanwhats.pk`). To point it at your local Next.js dev server while
iterating on native features, run:

```bash
npm run cap:dev:android   # sets CAP_SERVER_URL=http://10.0.2.2:3000, syncs, runs
```

`10.0.2.2` is the Android-emulator alias for the host machine's `localhost`.
For a physical device, use your LAN IP (e.g. `http://192.168.1.10:3000`):

```bash
CAP_SERVER_URL=http://YOUR_LAN_IP:3000 npx cap run android
```

### Build a release bundle for Google Play

```bash
npm run cap:release:android
```

This produces `android/app/build/outputs/bundle/release/app-release.aab` — the
file you upload to Google Play Console.

### Signing the release AAB

Before uploading to Google Play you need an **upload keystore**. Keep this file
safe — losing it means you can never update the app again.

```bash
keytool -genkey -v -keystore dukaanwhats-upload.keystore \
        -alias dukaanwhats -keyalg RSA -keysize 2048 -validity 36500
```

Place it in `android/app/` (**do not commit** — it is already git-ignored via
`*.jks`/`*.keystore`), then create `android/keystore.properties`:

```properties
storeFile=dukaanwhats-upload.keystore
storePassword=YOUR_STORE_PASSWORD
keyAlias=dukaanwhats
keyPassword=YOUR_KEY_PASSWORD
```

Uncomment the signing config in `android/app/build.gradle` (or ask me and I'll
add it for you) so Gradle signs the release build automatically.

### Package & version

- Package name: `pk.dukaanwhats.app`
- Version code / name are in `android/app/build.gradle` (`versionCode`,
  `versionName`). Bump `versionCode` by 1 for every Play Store upload.

---

## 3. Adding iOS (later)

```bash
npm install @capacitor/ios
npm run cap:add:ios
npm run cap:sync
npx cap open ios   # requires Xcode on a Mac
```

iOS will use the same capacitor config and native plugins already installed.
You will need an Apple Developer account ($99/year).

---

## 4. Native features wired into DukaanWhats

`lib/nativeBridge.ts` detects whether the code is running inside the Capacitor
shell and lazy-loads plugins only then, so regular web visitors pay zero cost.

- `nativeShareStore(url, name)` — native share sheet (WhatsApp, etc.) with
  automatic fallback to the Web Share API on mobile web.
- `nativePickImage('camera'|'photos')` — opens native camera / photo library
  and returns a data URL you can upload to Supabase Storage.
- `nativeScheduleNotification(title, body)` — local notifications for new
  orders (use FCM/OneSignal for remote push later).
- `NativeBootstrap` component (`components/NativeBootstrap.tsx`):
  - Sets dark status bar to match DukaanWhats brand.
  - Handles hardware back button (navigates history, exits on root).
  - Intercepts external links (WhatsApp, payment gateways) and opens them in
    the system browser via `@capacitor/browser` instead of hijacking the webview.
  - Handles deep links to `dukaanwhats.pk` and `pk.dukaanwhats.app://`.

### To wire up the native camera in the product-upload flow

Find the file input(s) in the dashboard theme editor where sellers pick product
photos and replace the `<input type="file" capture="environment">` click handler
with something like:

```tsx
import { nativePickImage } from '@/lib/nativeBridge'

async function pickProductPhoto() {
  const photo = await nativePickImage('camera') // or 'photos'
  if (photo) {
    // photo.dataUrl is a base64 data: URL you can fetch() and upload to
    // Supabase storage as a Blob, same as any other file picker result.
    const res = await fetch(photo.dataUrl)
    const blob = await res.blob()
    // ...upload blob to Supabase storage, get public URL, add to product.images
  }
}
```

---

## 5. Google Play Console checklist

- [ ] Developer account created ($25 one-time).
- [ ] App name: DukaanWhats — Your WhatsApp store.
- [ ] Short description (80 chars): "Build your WhatsApp store in minutes. Made for Pakistani sellers."
- [ ] Full description (4000 chars): highlight plans, JazzCash, WhatsApp ordering.
- [ ] Icon (512×512 PNG), feature graphic (1024×500), at least one 16:9 phone
      screenshot (use an emulator to capture the storefront + dashboard).
- [ ] Privacy policy URL: `https://dukaanwhats.pk/privacy`.
- [ ] Data Safety form: declare email, store content, payment references; no
      sensitive device/location data collected.
- [ ] Content rating questionnaire (Business/Productivity — low maturity).
- [ ] Target audience: 13+.
- [ ] Subscription/selling decision: do NOT sell digital subscriptions via
      Google Play Billing to avoid the 15–30% cut — take payments on web only
      and let the app be a "manage your store" companion.
- [ ] Upload signed AAB, run internal testing first, then rollout to production.
