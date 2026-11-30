import { MARK_ROWS } from '../brand/mark'
import fragments from './fragments.json'

/** Milliseconds. The whole intro is fill + resolve + hold, then a short fade. */
export const TIMING = { fillMs: 1500, resolveMs: 700, holdMs: 350, fadeMs: 260 } as const
export const TOTAL_MS = TIMING.fillMs + TIMING.resolveMs + TIMING.holdMs

/** One grid cell on screen, in CSS pixels. Cells are twice as tall as wide. */
export const CELL = { w: 8, h: 16, fontPx: 13 } as const

export type Phase = 'fill' | 'resolve' | 'hold' | 'done'

export function phaseAt(ms: number): Phase {
  if (ms < TIMING.fillMs) return 'fill'
  if (ms < TIMING.fillMs + TIMING.resolveMs) return 'resolve'
  if (ms < TOTAL_MS) return 'hold'
  return 'done'
}

/** The intro plays once per session, and never for someone who asked for less motion. */
export function shouldShowBoot(o: { reducedMotion: boolean; seen: boolean }): boolean {
  return !o.reducedMotion && !o.seen
}

/** A small seeded generator, so the same screen size always fills the same way. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The text the grid is filled with: real error lines and fingerprint IDs, shuffled. */
export function fragmentStream(seed: number): string {
  const rand = mulberry32(seed)
  const pool = [...fragments.errors, ...fragments.fingerprints]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.join('  ·  ') + '  ·  '
}

/** The characters of a cols x rows grid, filled row by row from the stream. */
export function buildGrid(cols: number, rows: number, seed = 7): string[][] {
  const stream = fragmentStream(seed)
  const grid: string[][] = []
  let k = Math.floor(mulberry32(seed + 1)() * stream.length)
  for (let r = 0; r < rows; r++) {
    const row: string[] = []
    for (let c = 0; c < cols; c++) {
      row.push(stream[k % stream.length])
      k++
    }
    grid.push(row)
  }
  return grid
}

/**
 * When each cell appears, as a fraction of the fill phase (0 to 1). Cells near
 * the middle come first, with some noise so the front is ragged, not a circle.
 */
export function revealTimes(cols: number, rows: number, seed = 7): Float32Array {
  const rand = mulberry32(seed + 2)
  const out = new Float32Array(cols * rows)
  const cx = (cols - 1) / 2
  const cy = (rows - 1) / 2
  // distance in screen pixels, so the front is round on screen
  const maxD = Math.hypot(cx * CELL.w, cy * CELL.h) || 1
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const d = Math.hypot((c - cx) * CELL.w, (r - cy) * CELL.h) / maxD
      out[r * cols + c] = Math.min(1, d * 0.78 + rand() * 0.22)
    }
  }
  return out
}

/** How many grid cells make up one pixel of the mark: wider than tall, to look square. */
export function markScale(cols: number, rows: number): { kx: number; ky: number } {
  const n = MARK_ROWS.length
  const ky = Math.max(1, Math.floor(Math.min((rows * 0.6) / n, cols / (n * 2 * 1.8))))
  return { kx: ky * 2, ky }
}

/** The mark's kind at a grid cell: '#', 's', 'A', 'a', or '.' outside the mark. */
export function markCell(c: number, r: number, cols: number, rows: number): string {
  const { kx, ky } = markScale(cols, rows)
  const n = MARK_ROWS.length
  const ox = Math.floor((cols - n * kx) / 2)
  const oy = Math.floor((rows - n * ky) / 2)
  const mx = Math.floor((c - ox) / kx)
  const my = Math.floor((r - oy) / ky)
  if (c < ox || r < oy || mx < 0 || my < 0 || mx >= n || my >= n) return '.'
  return MARK_ROWS[my][mx] ?? '.'
}
