import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { project, shade, sphereDots, type Projected } from './sphere'

const DOTS = sphereDots(720)

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/**
 * A sphere of dots on a canvas. Drag to turn it; the dots near the pointer light
 * up. It stops drawing when it scrolls out of view, when the tab is hidden, or
 * when the Pause button is on, and under reduced motion it draws one still frame.
 */
export function Sphere() {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  pausedRef.current = paused
  const startRef = useRef<() => void>(() => {})

  useEffect(() => {
    const el = canvas.current
    const wrap = box.current
    if (!el || !wrap) return
    const ctx = el.getContext('2d')
    if (!ctx) return

    let size = 0
    let yaw = 0.6
    let pitch = 0.35
    let pointer: { x: number; y: number } | null = null
    let drag: { x: number; y: number } | null = null
    let visible = true
    let raf = 0
    let last = 0
    let ink = cssVar('--ink')
    let glow = cssVar('--accent')
    const out: Projected[] = []

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      size = wrap.clientWidth
      el.width = Math.round(size * dpr)
      el.height = Math.round(size * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = () => {
      ctx.clearRect(0, 0, size, size)
      const r = size * 0.42
      project(DOTS, yaw, pitch, r, size / 2, size / 2, out)
      const reach = size * 0.22
      // Far dots first, so near ones sit on top.
      const order = out.map((_, i) => i).sort((a, b) => out[a].depth - out[b].depth)
      for (const i of order) {
        const p = out[i]
        const b = shade(p, pointer?.x ?? null, pointer?.y ?? null, reach)
        const lit = pointer !== null && b > 0.2 + 0.5 * p.depth + 0.15
        ctx.globalAlpha = b
        ctx.fillStyle = lit ? glow : ink
        const s = 1.2 + p.depth * 1.6
        ctx.fillRect(p.sx - s / 2, p.sy - s / 2, s, s)
      }
      ctx.globalAlpha = 1
    }

    const frame = (t: number) => {
      raf = 0
      if (!visible || pausedRef.current || document.hidden) return
      const dt = last ? Math.min(t - last, 50) : 16
      last = t
      if (!drag) yaw += dt * 0.00018
      draw()
      raf = requestAnimationFrame(frame)
    }
    const start = () => {
      if (reduced || raf || !visible || pausedRef.current) return
      last = 0
      raf = requestAnimationFrame(frame)
    }

    startRef.current = start

    const local = (e: PointerEvent) => {
      const b = el.getBoundingClientRect()
      return { x: e.clientX - b.left, y: e.clientY - b.top }
    }
    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId)
      drag = local(e)
    }
    const move = (e: PointerEvent) => {
      const p = local(e)
      pointer = p
      if (drag) {
        yaw += (p.x - drag.x) * 0.008
        pitch = Math.max(-1.2, Math.min(1.2, pitch + (p.y - drag.y) * 0.008))
        drag = p
      }
      if (reduced || pausedRef.current) draw()
    }
    const up = () => {
      drag = null
    }
    const leave = () => {
      pointer = null
      drag = null
      if (reduced || pausedRef.current) draw()
    }

    const ro = new ResizeObserver(() => {
      resize()
      draw()
    })
    ro.observe(wrap)
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) start()
    })
    io.observe(wrap)
    const vis = () => {
      if (!document.hidden) start()
    }
    // Theme changes recolour the dots.
    const mo = new MutationObserver(() => {
      ink = cssVar('--ink')
      glow = cssVar('--accent')
      draw()
    })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointerleave', leave)
    document.addEventListener('visibilitychange', vis)

    resize()
    draw()
    start()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      mo.disconnect()
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [reduced])

  // Resume when Pause is released.
  useEffect(() => {
    if (!paused) startRef.current()
  }, [paused])

  return (
    <div className="sphere" ref={box}>
      <canvas ref={canvas} aria-hidden="true" />
      {!reduced && (
        <button type="button" className="sphere-pause" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
          {paused ? 'Play' : 'Pause'}
        </button>
      )}
    </div>
  )
}
