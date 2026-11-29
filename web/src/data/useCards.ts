import { SAMPLE_CARDS } from '../fixtures'
import type { DataSource, FixCard } from '../chain/types'

export interface CardsResult {
  cards: FixCard[]
  /** Always say where the data came from; fixtures must never look live. */
  source: DataSource
}

/**
 * The cards the site shows. Until a realm is deployed (and the chain reader is
 * written, Day 6 and 7) this is the fixtures. The shape stays the same, so the
 * components don't change when it switches.
 */
export function useCards(): CardsResult {
  return { cards: SAMPLE_CARDS, source: 'fixtures' }
}
