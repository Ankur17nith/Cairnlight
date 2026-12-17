/** A verifier as the leaderboard shows one: an address and what the realm's Reputation says. */
export interface Verifier {
  address: string
  reputation: number
  attestations: number
}

export type VerifierSource = 'sample' | 'chain'

/**
 * Made-up rows, because nobody has attested on onyx-1 yet. The addresses are not real
 * accounts. When the realm is live this reads Reputation(address) instead, and
 * the interface drops the notice.
 */
export const SAMPLE_VERIFIERS: Verifier[] = [
  { address: 'g1alder0sample00000000000000000000alde', reputation: 14, attestations: 15 },
  { address: 'g1birch0sample00000000000000000000birc', reputation: 11, attestations: 11 },
  { address: 'g1cedar0sample00000000000000000000ceda', reputation: 11, attestations: 12 },
  { address: 'g1dogwood0sample00000000000000000000dogw', reputation: 6, attestations: 8 },
  { address: 'g1elm0sample00000000000000000000elm', reputation: 3, attestations: 3 },
  { address: 'g1fir0sample00000000000000000000fir', reputation: -1, attestations: 4 },
]

/** Highest reputation first; ties by more attestations, then by address so the order never flickers. */
export function rank(list: Verifier[]): Verifier[] {
  return [...list].sort(
    (a, b) => b.reputation - a.reputation || b.attestations - a.attestations || a.address.localeCompare(b.address),
  )
}
