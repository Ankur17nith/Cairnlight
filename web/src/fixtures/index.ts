import cardsJson from './cards.json'
import type { FixCard } from '../chain/types'

/**
 * Example cards for building the UI before anything is deployed. They are made
 * from the local proof of concept and are NOT read from the chain: every one has
 * status "sample", and nothing may present them as proven.
 *
 * `corpusCase` ties a card to a real gno error output; a Go test checks that the
 * fingerprint here is what the matcher produces for it.
 */
export const SAMPLE_CARDS: FixCard[] = cardsJson.map(({ corpusCase: _corpusCase, ...card }) => card as FixCard)
