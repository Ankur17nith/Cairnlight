import type { FixCard } from '../chain/types'

/** Words long enough to mean something. Paths, positions and numbers are dropped first. */
export function keywords(errorText: string): string[] {
  const cleaned = errorText
    .replace(/[A-Za-z]:\\[^\s:]*|(?:\/[\w.\-]+)+/g, ' ') // file paths
    .replace(/:\d+(?::\d+)?/g, ' ') // line:col
    .toLowerCase()
  const words = cleaned.match(/[a-z_][a-z0-9_]{3,}/g) ?? []
  return [...new Set(words)]
}

/**
 * Sample cards whose title or fingerprint shares a word with the pasted error.
 * This is a word match for the demo list, not the real lookup: the fingerprint
 * (errfp) is what the realm and the command-line tool use.
 */
export function lookupSamples(errorText: string, cards: FixCard[]): FixCard[] {
  const words = keywords(errorText)
  if (words.length === 0) return []
  return cards.filter((c) => {
    const hay = `${c.title} ${c.fingerprint}`.toLowerCase()
    return words.some((w) => hay.includes(w))
  })
}
