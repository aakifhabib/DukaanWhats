'use client'

import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'

/**
 * Animated sun ↔ moon theme switch.
 *
 * The visual is a pill track with a circular knob that slides side-to-side.
 * In light mode (unchecked) the knob is a sun with 8 rays.
 * In dark  mode (checked)   the knob morphs into a crescent moon.
 *
 * The outer <label> is position:fixed in the top-right. Inside it, a
 * .switch wrapper is sized to the track and uses position:relative to
 * host both the <input> (the visible pill track) and the absolutely-
 * positioned .switch__icon (the knob that slides across).
 *
 * NOTE: the label must remain position:fixed — never position:relative —
 * otherwise earlier bugs (toggle shunted out of place) will return.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const isDark = mounted && resolvedTheme === 'dark'

  // Reserve space during SSR / first paint to avoid layout shift.
  if (!mounted) {
    return (
      <div
        aria-hidden="true"
        className="fixed right-4 top-[calc(env(safe-area-inset-top)+5rem)] z-[95] h-11 w-14"
      />
    )
  }

  return (
    <label
      className="site-theme-toggle fixed right-4 top-[calc(env(safe-area-inset-top)+5rem)] z-[95] inline-flex h-11 w-14 cursor-pointer items-center justify-center rounded-full select-none"
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
    >
      <span className="switch relative inline-block">
        <input
          type="checkbox"
          className="switch__input"
          role="switch"
          aria-checked={isDark}
          aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
          checked={isDark}
          onChange={() => setTheme(isDark ? 'light' : 'dark')}
        />
        <span className="switch__icon" aria-hidden="true">
          <span className="switch__icon-part switch__icon-part--1" />
          <span className="switch__icon-part switch__icon-part--2" />
          <span className="switch__icon-part switch__icon-part--3" />
          <span className="switch__icon-part switch__icon-part--4" />
          <span className="switch__icon-part switch__icon-part--5" />
          <span className="switch__icon-part switch__icon-part--6" />
          <span className="switch__icon-part switch__icon-part--7" />
          <span className="switch__icon-part switch__icon-part--8" />
          <span className="switch__icon-part switch__icon-part--9" />
          <span className="switch__icon-part switch__icon-part--10" />
          <span className="switch__icon-part switch__icon-part--11" />
        </span>
      </span>
      <span className="sr-only">
        Switch to {isDark ? 'light' : 'dark'} mode
      </span>
    </label>
  )
}
