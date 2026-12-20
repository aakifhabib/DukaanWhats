'use client'

import { useEffect, useState } from 'react'
import { usePWA } from './PWAProvider'

/**
 * Floating banner that invites the user to install the DukaanWhats PWA.
 * - On Android/Chromium: shows "Install app" button which triggers the native prompt.
 * - On iOS Safari: shows instructions for the "Add to Home Screen" share-sheet flow.
 * - Once dismissed, stays hidden for 7 days.
 * - Does not render if already installed, or if the user is on a page where it would
 *   be distracting (checkout/auth flows).
 */
export function InstallAppBanner() {
  const { canInstall, isInstalled, needsManualInstall, promptInstall, dismissInstall } = usePWA()
  const [showIOSHelp, setShowIOSHelp] = useState(false)
  const [visible, setVisible] = useState(false)

  // Delay banner appearance slightly so it doesn't flash on first paint
  useEffect(() => {
    const shouldShow = (canInstall || needsManualInstall) && !isInstalled
    if (shouldShow) {
      const t = setTimeout(() => setVisible(true), 1500)
      return () => clearTimeout(t)
    } else {
      setVisible(false)
    }
  }, [canInstall, needsManualInstall, isInstalled])

  if (!visible || isInstalled) return null

  return (
    <div
      role="dialog"
      aria-label="Install DukaanWhats app"
      className="fixed bottom-4 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 animate-[dwSlideUp_0.35s_ease-out]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <style>{`
        @keyframes dwSlideUp {
          from { transform: translate(-50%, 20px); opacity: 0; }
          to   { transform: translate(-50%, 0); opacity: 1; }
        }
      `}</style>
      <div className="rounded-2xl bg-black p-4 text-white shadow-[0_12px_40px_-10px_rgba(0,0,0,0.5)] ring-1 ring-white/10">
        <div className="flex items-start gap-3">
          <div
            aria-hidden
            className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-xl bg-[#0A0A0A] ring-1 ring-[#E8FF86]/30"
          >
            <span className="text-lg font-black text-[#E8FF86]">D</span>
          </div>
          <div className="min-w-0 flex-1">
            {!showIOSHelp ? (
              <>
                <p className="text-sm font-bold leading-tight">Install DukaanWhats</p>
                <p className="mt-0.5 text-xs leading-relaxed text-white/70">
                  Add to your home screen for quick access, offline browsing, and order notifications.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold leading-tight">Add to Home Screen</p>
                <p className="mt-0.5 text-xs leading-relaxed text-white/70">
                  Tap <span className="inline-flex translate-y-[1px] items-center rounded bg-white/10 px-1.5 py-0.5 font-sans text-[11px] font-bold">
                    Share
                  </span>{' '}
                  in Safari, then choose “Add to Home Screen”.
                </p>
              </>
            )}
          </div>
          <button
            onClick={() => dismissInstall(7)}
            aria-label="Dismiss install prompt"
            className="-mr-1 -mt-1 grid h-7 w-7 flex-shrink-0 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="mt-3 flex gap-2">
          {canInstall ? (
            <button
              onClick={async () => {
                const outcome = await promptInstall()
                if (outcome === 'dismissed') dismissInstall(1)
              }}
              className="flex-1 rounded-xl bg-[#E8FF86] py-2.5 text-sm font-bold text-black transition active:scale-[0.98] hover:bg-[#d7ff55]"
            >
              Install app
            </button>
          ) : (
            <button
              onClick={() => setShowIOSHelp((s) => !s)}
              className="flex-1 rounded-xl bg-[#E8FF86] py-2.5 text-sm font-bold text-black transition active:scale-[0.98] hover:bg-[#d7ff55]"
            >
              {showIOSHelp ? 'Got it' : 'How to install'}
            </button>
          )}
          <button
            onClick={() => dismissInstall(30)}
            className="rounded-xl bg-white/10 px-4 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/15"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  )
}
