import { describe, expect, it } from 'vitest'
import type { FixCard } from '../chain/types'
import { matchCards, pageOf } from './CardFeed'

const card = (id: string, title: string, tags: string[] = []): FixCard => ({
  id, title, tags, fingerprint: `gno:typecheck:x/${id}`, category: 'typecheck', explanation: '', broken: '', fixed: '', status: 'local', gnoVersion: 'v1.8.0', verifiedBy: 0,
})

describe('matchCards', () => {
  const cards = [card('a', 'undefined: crossing', ['crossing']), card('b', 'missing return'), card('c', 'goroutines are not permitted', ['language'])]
  it('returns everything for an empty query', () => expect(matchCards(cards, '  ')).toHaveLength(3))
  it('needs every word to match', () => {
    expect(matchCards(cards, 'undefined crossing').map((c) => c.id)).toEqual(['a'])
    expect(matchCards(cards, 'undefined return')).toEqual([])
  })
  it('looks in tags and the fingerprint too', () => {
    expect(matchCards(cards, 'language').map((c) => c.id)).toEqual(['c'])
    expect(matchCards(cards, 'x/b').map((c) => c.id)).toEqual(['b'])
  })
})

describe('pageOf', () => {
  const items = Array.from({ length: 14 }, (_, i) => i)
  it('slices pages of six', () => {
    expect(pageOf(items, 1).slice).toEqual([0, 1, 2, 3, 4, 5])
    expect(pageOf(items, 3).slice).toEqual([12, 13])
    expect(pageOf(items, 1).pages).toBe(3)
  })
  it('clamps an out-of-range page and handles no items', () => {
    expect(pageOf(items, 99).page).toBe(3)
    expect(pageOf([], 4)).toEqual({ slice: [], pages: 1, page: 1 })
  })
})
