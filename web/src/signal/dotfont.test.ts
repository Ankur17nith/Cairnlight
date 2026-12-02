import { describe, expect, it } from 'vitest'
import { GLYPH_H, GLYPH_W, easeOut, format, glyph, layout } from './dotfont'

describe('glyphs', () => {
  it('are all 7 rows of 5 columns', () => {
    for (const ch of '0123456789,') {
      const g = glyph(ch)!
      expect(g).toHaveLength(GLYPH_H)
      for (const row of g) expect(row).toMatch(new RegExp(`^[01]{${GLYPH_W}}$`))
    }
  })
  it('are all different', () => {
    const seen = new Set('0123456789'.split('').map((c) => glyph(c)!.join('|')))
    expect(seen.size).toBe(10)
  })
})

describe('layout', () => {
  it('is empty for text with no glyphs', () => {
    expect(layout('abc')).toEqual({ cells: [], width: 0 })
  })
  it('places two digits side by side with a gap', () => {
    const { cells, width } = layout('11')
    expect(width).toBe(GLYPH_W * 2 + 1)
    expect(cells.some((c) => c.x >= GLYPH_W + 1)).toBe(true)
  })
  it('keeps every cell inside its width and height', () => {
    const { cells, width } = layout('2,367')
    for (const c of cells) {
      expect(c.x).toBeGreaterThanOrEqual(0)
      expect(c.x).toBeLessThan(width)
      expect(c.y).toBeLessThan(GLYPH_H)
    }
  })
})

describe('layout while counting', () => {
  it('is as wide as the final number at every step', () => {
    const final = layout('2,367').width
    for (const n of ['0', '9', '12', '367', '1,204', '2,367']) {
      expect(layout(n, '2,367').width).toBe(final)
    }
  })
})

describe('count-up', () => {
  it('starts at 0 and ends at 1', () => {
    expect(easeOut(0)).toBe(0)
    expect(easeOut(1)).toBe(1)
  })
  it('never goes backwards and clamps', () => {
    let prev = 0
    for (let i = 0; i <= 20; i++) {
      const v = easeOut(i / 20)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
    expect(easeOut(-3)).toBe(0)
    expect(easeOut(9)).toBe(1)
  })
  it('formats with thousands separators', () => {
    expect(format(2367)).toBe('2,367')
    expect(format(0.4)).toBe('0')
  })
})
