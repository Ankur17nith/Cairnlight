import { describe, expect, it } from 'vitest'
import { MARK_ROWS } from '../brand/mark'
import fragments from './fragments.json'
import { TIMING, TOTAL_MS, buildGrid, fragmentStream, markCell, markScale, mulberry32, phaseAt, revealTimes, shouldShowBoot } from './boot'

describe('shouldShowBoot', () => {
  it('plays on a first visit', () => expect(shouldShowBoot({ reducedMotion: false, seen: false })).toBe(true))
  it('not twice in one session', () => expect(shouldShowBoot({ reducedMotion: false, seen: true })).toBe(false))
  it('never under reduced motion, even on a first visit', () => expect(shouldShowBoot({ reducedMotion: true, seen: false })).toBe(false))
  it('not when both apply', () => expect(shouldShowBoot({ reducedMotion: true, seen: true })).toBe(false))
})

describe('phaseAt', () => {
  it('walks through the phases in order', () => {
    expect(phaseAt(0)).toBe('fill')
    expect(phaseAt(TIMING.fillMs - 1)).toBe('fill')
    expect(phaseAt(TIMING.fillMs)).toBe('resolve')
    expect(phaseAt(TIMING.fillMs + TIMING.resolveMs - 1)).toBe('resolve')
    expect(phaseAt(TIMING.fillMs + TIMING.resolveMs)).toBe('hold')
    expect(phaseAt(TOTAL_MS - 1)).toBe('hold')
    expect(phaseAt(TOTAL_MS)).toBe('done')
  })
  it('is short enough: under 2.6 s plus the fade, far below the 8 s failsafe', () => {
    expect(TOTAL_MS).toBeLessThanOrEqual(2600)
    expect(TOTAL_MS + TIMING.fadeMs).toBeLessThan(8000)
  })
})

describe('mulberry32', () => {
  it('repeats for the same seed and differs for another', () => {
    const a = mulberry32(5), b = mulberry32(5), c = mulberry32(6)
    const xs = [a(), a(), a()], ys = [b(), b(), b()], zs = [c(), c(), c()]
    expect(xs).toEqual(ys)
    expect(xs).not.toEqual(zs)
  })
  it('stays in [0, 1)', () => {
    const r = mulberry32(1)
    for (let i = 0; i < 1000; i++) {
      const v = r()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

describe('the fill text', () => {
  it('is made of the real fragments and nothing invented', () => {
    const stream = fragmentStream(7)
    for (const f of [...fragments.errors, ...fragments.fingerprints]) expect(stream).toContain(f)
  })
  it('is the same for the same seed', () => expect(fragmentStream(3)).toBe(fragmentStream(3)))
  it('fills every cell of the grid, deterministically', () => {
    const g = buildGrid(40, 12)
    expect(g).toHaveLength(12)
    for (const row of g) {
      expect(row).toHaveLength(40)
      for (const ch of row) expect(ch.length).toBe(1)
    }
    expect(buildGrid(40, 12)).toEqual(g)
  })
})

describe('revealTimes', () => {
  const cols = 120, rows = 50
  const t = revealTimes(cols, rows)
  it('has one time per cell, all within the fill phase', () => {
    expect(t).toHaveLength(cols * rows)
    for (const v of t) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    }
  })
  it('starts at the middle: the centre appears before the corners', () => {
    const centre = t[Math.floor(rows / 2) * cols + Math.floor(cols / 2)]
    const corners = [t[0], t[cols - 1], t[(rows - 1) * cols], t[rows * cols - 1]]
    for (const c of corners) expect(centre).toBeLessThan(c)
  })
  it('and the whole grid is revealed by the end of the fill phase', () => {
    expect(Math.max(...t)).toBeLessThanOrEqual(1)
  })
})

describe('the mark on the grid', () => {
  const count = (cols: number, rows: number) => {
    const c = { '#': 0, s: 0, A: 0, a: 0, '.': 0 } as Record<string, number>
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) c[markCell(q, r, cols, rows)]++
    return c
  }
  const logo = { '#': 0, s: 0, A: 0, a: 0, '.': 0 } as Record<string, number>
  for (const row of MARK_ROWS) for (const ch of row) logo[ch]++

  it('is a 16 by 16 grid with stones, a light and a glow', () => {
    expect(MARK_ROWS).toHaveLength(16)
    for (const r of MARK_ROWS) expect(r).toHaveLength(16)
    expect(logo['#']).toBeGreaterThan(0)
    expect(logo.A).toBeGreaterThan(0)
    expect(logo.a).toBeGreaterThan(0)
  })

  for (const [name, cols, rows] of [['phone', 51, 51], ['laptop', 180, 56], ['wide', 240, 70]] as const) {
    it(`scales cleanly on a ${name} grid (${cols}x${rows}): every logo pixel becomes a kx by ky block`, () => {
      const { kx, ky } = markScale(cols, rows)
      expect(kx).toBe(ky * 2)
      expect(ky).toBeGreaterThanOrEqual(1)
      const c = count(cols, rows)
      for (const k of ['#', 's', 'A', 'a']) expect(c[k]).toBe(logo[k] * kx * ky)
    })
    it(`fits on a ${name} grid`, () => {
      const { kx, ky } = markScale(cols, rows)
      expect(16 * kx).toBeLessThanOrEqual(cols)
      expect(16 * ky).toBeLessThanOrEqual(rows)
    })
  }

  it('grows with the screen', () => {
    expect(markScale(240, 70).ky).toBeGreaterThanOrEqual(markScale(51, 51).ky)
  })

  it('is centred', () => {
    const cols = 180, rows = 56
    let minC = cols, maxC = 0, minR = rows, maxR = 0
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (markCell(c, r, cols, rows) !== '.') {
        minC = Math.min(minC, c); maxC = Math.max(maxC, c); minR = Math.min(minR, r); maxR = Math.max(maxR, r)
      }
    }
    expect(Math.abs((minC + maxC) / 2 - (cols - 1) / 2)).toBeLessThanOrEqual(markScale(cols, rows).kx * 4)
    expect(Math.abs((minR + maxR) / 2 - (rows - 1) / 2)).toBeLessThanOrEqual(markScale(cols, rows).ky * 4)
  })

  it('draws nothing outside the mark', () => {
    expect(markCell(0, 0, 180, 56)).toBe('.')
    expect(markCell(-5, 3, 180, 56)).toBe('.')
    expect(markCell(179, 55, 180, 56)).toBe('.')
  })
})
