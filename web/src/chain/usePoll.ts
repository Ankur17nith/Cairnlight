import { useEffect, useRef, useState } from 'react'
import { nextDelay } from './poll'

export interface PollState<T> {
  data: T | undefined
  error: Error | undefined
  /** True until the first answer (or error) arrives. */
  loading: boolean
  /** When data last arrived, as a Date.now() value. */
  updatedAt: number | undefined
}

interface Options {
  intervalMs: number
  enabled?: boolean
}

/**
 * Runs fn now and then every intervalMs. Requests never overlap, are cancelled
 * when the component goes away, back off after failures, and pause while the
 * tab is hidden.
 */
export function usePoll<T>(fn: (signal: AbortSignal) => Promise<T>, { intervalMs, enabled = true }: Options): PollState<T> {
  const [state, setState] = useState<PollState<T>>({ data: undefined, error: undefined, loading: true, updatedAt: undefined })
  const fnRef = useRef(fn)
  fnRef.current = fn

  useEffect(() => {
    if (!enabled) return
    const ctl = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let failures = 0
    let stopped = false

    const schedule = () => {
      if (stopped) return
      timer = setTimeout(run, nextDelay(intervalMs, failures))
    }

    const run = async () => {
      if (stopped) return
      if (document.hidden) {
        // try again shortly; the visibility handler below also wakes us up
        timer = setTimeout(run, 1000)
        return
      }
      try {
        const data = await fnRef.current(ctl.signal)
        if (stopped) return
        failures = 0
        setState({ data, error: undefined, loading: false, updatedAt: Date.now() })
      } catch (e) {
        if (stopped || ctl.signal.aborted) return
        failures++
        setState((s) => ({ ...s, error: e instanceof Error ? e : new Error(String(e)), loading: false }))
      }
      schedule()
    }

    const onVisible = () => {
      if (!document.hidden && timer !== undefined) {
        clearTimeout(timer)
        void run()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    void run()

    return () => {
      stopped = true
      ctl.abort()
      if (timer !== undefined) clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs, enabled])

  return state
}
