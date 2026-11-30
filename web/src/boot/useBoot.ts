import { useCallback, useState } from 'react'
import { shouldShowBoot } from './boot'

const KEY = 'cl-intro'

function readSeen(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return false // storage blocked: show it, it is short
  }
}

function writeSeen() {
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    /* nothing to remember it with */
  }
}

/** Whether the intro is showing. Decided once, synchronously, so the first render already has it. */
export function useBoot(): { show: boolean; finish: () => void } {
  const [show, setShow] = useState(() =>
    shouldShowBoot({ reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches, seen: readSeen() }),
  )
  const finish = useCallback(() => setShow(false), [])
  // Mark it seen as soon as it starts, so a reload during the intro doesn't replay it.
  if (show) writeSeen()
  return { show, finish }
}
