import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { GLYPH_H, easeOut, format, layout } from './dotfont'

/** A number drawn as dots. It counts up from 0 the first time it is visible. The real value is in the label. */
export function DotNumber({ value, label }: { value: number; label: string }) {
  const reduced = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(reduced ? value : 0)

  useEffect(() => {
    if (reduced) {
      setShown(value)
      return
    }
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShown(value)
      return
    }
    let raf = 0
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const step = (t: number) => {
        const k = Math.min((t - t0) / 900, 1)
        setShown(value * easeOut(k))
        if (k < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [value, reduced])

  // Lay out the final number so the box is the same size at every step: no shift while counting.
  const full = layout(format(value))
  const { cells } = layout(format(shown), format(value))
  return (
    <span ref={ref} className="dotnum" role="img" aria-label={`${label}: ${format(value)}`}>
      <svg viewBox={`0 0 ${full.width} ${GLYPH_H}`} aria-hidden="true" focusable="false">
        {cells.map((c) => (
          <rect key={`${c.x}-${c.y}`} x={c.x + 0.12} y={c.y + 0.12} width="0.76" height="0.76" />
        ))}
      </svg>
    </span>
  )
}
