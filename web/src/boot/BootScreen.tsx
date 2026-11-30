import { useEffect, useRef } from 'react'
import { CELL, TIMING, TOTAL_MS, buildGrid, markCell, revealTimes } from './boot'

const BARS = 9

/**
 * The intro: the grid fills from the middle with fragments of real errors and
 * fingerprint IDs, dims, and resolves into the cairn mark.
 *
 * Cheap on purpose. Characters are drawn once each, as they appear, onto a
 * canvas that is never redrawn; the dimming is a CSS opacity change; the mark
 * is a second small canvas. Skip, Escape, and a CSS-only failsafe (see
 * boot.css) mean nobody is ever stuck behind it.
 */
export function BootScreen({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLCanvasElement>(null)
  const mark = useRef<HTMLCanvasElement>(null)
  const skipBtn = useRef<HTMLButtonElement>(null)
  const skipRef = useRef<() => void>(() => {})

  useEffect(() => {
    const overlay = root.current!
    const baseCv = base.current!
    const markCv = mark.current!
    const app = document.getElementById('top')
    const style = getComputedStyle(document.documentElement)
    const ink = style.getPropertyValue('--ink').trim() || '#e8e2d0'
    const accent = style.getPropertyValue('--accent').trim() || '#ffb340'

    // While the overlay is up the page behind it can't be scrolled or tabbed into.
    const prevOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    app?.setAttribute('inert', '')
    skipBtn.current?.focus({ preventScroll: true })

    const W = window.innerWidth
    const H = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const cols = Math.floor(W / CELL.w)
    const rows = Math.floor(H / CELL.h)
    for (const cv of [baseCv, markCv]) {
      cv.width = Math.floor(W * dpr)
      cv.height = Math.floor(H * dpr)
    }
    const bctx = baseCv.getContext('2d')!
    const mctx = markCv.getContext('2d')!
    bctx.scale(dpr, dpr)
    mctx.scale(dpr, dpr)
    bctx.font = `${CELL.fontPx}px "IBM Plex Mono", ui-monospace, monospace`
    bctx.textBaseline = 'top'
    bctx.fillStyle = ink
    bctx.globalAlpha = 0.55

    // Cells ordered by when they appear; each is drawn once.
    const grid = buildGrid(cols, rows)
    const times = revealTimes(cols, rows)
    const order = Array.from({ length: cols * rows }, (_, i) => i).sort((a, b) => times[a] - times[b])
    let next = 0

    let raf = 0
    let fadeTimer: ReturnType<typeof setTimeout> | undefined
    let resolved = false
    let ended = false
    const start = performance.now()

    const drawMark = () => {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const k = markCell(c, r, cols, rows)
          if (k === '.') continue
          const x = c * CELL.w
          const y = r * CELL.h
          if (k === 'A') {
            mctx.shadowColor = accent
            mctx.shadowBlur = 14
            mctx.fillStyle = accent
            mctx.globalAlpha = 1
          } else if (k === 'a') {
            mctx.shadowBlur = 0
            mctx.fillStyle = accent
            mctx.globalAlpha = 0.4
          } else {
            mctx.shadowBlur = 0
            mctx.fillStyle = ink
            mctx.globalAlpha = k === 's' ? 0.6 : 1
          }
          mctx.fillRect(x, y, CELL.w, CELL.h)
        }
      }
    }

    const finish = () => {
      if (ended) return
      ended = true
      cancelAnimationFrame(raf)
      overlay.classList.add('out')
      fadeTimer = setTimeout(onDone, TIMING.fadeMs)
    }
    skipRef.current = finish

    const frame = (now: number) => {
      const t = now - start
      while (next < order.length && times[order[next]] * TIMING.fillMs <= t) {
        const i = order[next++]
        const ch = grid[Math.floor(i / cols)][i % cols]
        if (ch !== ' ') bctx.fillText(ch, (i % cols) * CELL.w, Math.floor(i / cols) * CELL.h + 1)
      }
      if (!resolved && t >= TIMING.fillMs) {
        resolved = true
        drawMark()
        baseCv.classList.add('dim')
        markCv.classList.add('show')
      }
      if (t >= TOTAL_MS) return finish()
      raf = requestAnimationFrame(frame)
    }

    // Start after the web fonts are ready (or 500 ms, whichever is first), so the
    // characters aren't drawn in a fallback face and then left that way.
    let started = false
    const begin = () => {
      if (started || ended) return
      started = true
      raf = requestAnimationFrame(frame)
    }
    const fontWait = setTimeout(begin, 500)
    document.fonts?.ready.then(() => {
      clearTimeout(fontWait)
      begin()
    })

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish()
    }
    window.addEventListener('keydown', onKey)
    // A different window size would need a different grid: just end the intro.
    window.addEventListener('resize', finish, { once: true })

    return () => {
      ended = true
      cancelAnimationFrame(raf)
      clearTimeout(fontWait)
      if (fadeTimer) clearTimeout(fadeTimer)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', finish)
      document.documentElement.style.overflow = prevOverflow
      app?.removeAttribute('inert')
    }
  }, [onDone])

  return (
    <div className="boot" ref={root} role="region" aria-label="Intro animation">
      <canvas className="boot-base" ref={base} aria-hidden="true" />
      <canvas className="boot-mark" ref={mark} aria-hidden="true" />
      <div className="boot-scan" aria-hidden="true" />
      <div className="boot-bars" aria-hidden="true">
        {Array.from({ length: BARS }, (_, i) => (
          <span key={i} style={{ animationDelay: `${(i * 97) % 520}ms`, animationDuration: `${520 + ((i * 131) % 380)}ms` }} />
        ))}
      </div>
      <button type="button" className="btn boot-skip" ref={skipBtn} onClick={() => skipRef.current()}>
        Skip intro →
      </button>
    </div>
  )
}
