import { describe, expect, it } from 'vitest'
import { SAMPLE_CARDS } from '../fixtures'
import { CATEGORIES } from './categories'
import { buildTiles, classKey, filterTiles } from './classes'

describe('categories', () => {
  it('have unique ids and 7x7 icons', () => {
    expect(new Set(CATEGORIES.map((c) => c.id)).size).toBe(CATEGORIES.length)
    for (const c of CATEGORIES) {
      expect(c.icon).toHaveLength(7)
      for (const row of c.icon) expect(row).toMatch(/^[#.]{7}$/)
      expect(c.icon.join('')).toContain('#')
    }
  })
  it('cover every category used by the sample cards', () => {
    const ids = new Set(CATEGORIES.map((c) => c.id))
    for (const card of SAMPLE_CARDS) expect(ids.has(card.category)).toBe(true)
  })
})

describe('buildTiles', () => {
  const tiles = buildTiles(SAMPLE_CARDS)
  it('makes one tile per category, in order', () => {
    expect(tiles.map((t) => t.category.id)).toEqual(CATEGORIES.map((c) => c.id))
  })
  it('counts every card exactly once', () => {
    expect(tiles.reduce((n, t) => n + t.cards, 0)).toBe(SAMPLE_CARDS.length)
  })
  it('groups subjects under their class', () => {
    const tc = tiles.find((t) => t.category.id === 'typecheck')!
    expect(tc.classes).toEqual([{ key: 'gno:typecheck:1ba61c8e', cards: 2 }])
  })
  it('classKey drops the subject', () => {
    expect(classKey('gno:typecheck:1ba61c8e/runtime.OriginCaller')).toBe('gno:typecheck:1ba61c8e')
    expect(classKey('gno:test:failed')).toBe('gno:test:failed')
  })
})

describe('filterTiles', () => {
  const tiles = buildTiles(SAMPLE_CARDS)
  it('returns everything for empty filters', () => {
    expect(filterTiles(tiles, '', '')).toHaveLength(tiles.length)
  })
  it('narrows by category', () => {
    expect(filterTiles(tiles, 'panic', '').map((t) => t.category.id)).toEqual(['panic'])
  })
  it('matches words in the label, blurb and class keys, all of them', () => {
    expect(filterTiles(tiles, '', 'syntax').map((t) => t.category.id)).toEqual(['parse'])
    expect(filterTiles(tiles, '', '1ba61c8e').map((t) => t.category.id)).toEqual(['typecheck'])
    expect(filterTiles(tiles, '', 'syntax 1ba61c8e')).toHaveLength(0)
  })
  it('is not case sensitive', () => {
    expect(filterTiles(tiles, '', 'TYPE CHECK').length).toBeGreaterThan(0)
  })
})
