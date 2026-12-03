import type { FixCard } from '../chain/types'
import { CATEGORIES, type Category } from './categories'

export interface ClassTile {
  category: Category
  /** The errfp class keys (without the subject) of the cards in this category, with how many cards each has. */
  classes: { key: string; cards: number }[]
  cards: number
}

/** The class part of an errfp key: gno:typecheck:1ba61c8e/crossing -> gno:typecheck:1ba61c8e. */
export function classKey(fingerprint: string): string {
  return fingerprint.split('/')[0]
}

/** One tile per category, in a fixed order, counting the cards filed under it. */
export function buildTiles(cards: FixCard[]): ClassTile[] {
  return CATEGORIES.map((category) => {
    const mine = cards.filter((c) => c.category === category.id)
    const counts = new Map<string, number>()
    for (const c of mine) counts.set(classKey(c.fingerprint), (counts.get(classKey(c.fingerprint)) ?? 0) + 1)
    const classes = [...counts].map(([key, n]) => ({ key, cards: n })).sort((a, b) => a.key.localeCompare(b.key))
    return { category, classes, cards: mine.length }
  })
}

/** Which tiles match the chosen category chip and the typed words. Empty filters match everything. */
export function filterTiles(tiles: ClassTile[], category: string, query: string): ClassTile[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return tiles.filter((t) => {
    if (category && t.category.id !== category) return false
    if (words.length === 0) return true
    const hay = `${t.category.id} ${t.category.label} ${t.category.blurb} ${t.classes.map((c) => c.key).join(' ')}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}
