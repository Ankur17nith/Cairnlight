export type Verdict = 'proven' | 'broken' | 'untested'

export interface DriftCard {
  id: string
  title: string
  /** Result of running the card on each release, keyed by version. */
  runs: Record<string, Verdict>
}

export interface DriftData {
  /** Where this came from. Until real runs exist this is always 'fixtures'. */
  source: 'fixtures' | 'chain'
  versions: [string, string]
  cards: DriftCard[]
}

/**
 * Made-up verdicts to build the scrubber against. They were not measured: the
 * two releases have not been run against these cards yet (that is the drift
 * engine, planned for Day 10). The interface says so.
 */
export const DRIFT_FIXTURE: DriftData = {
  source: 'fixtures',
  versions: ['v1.7.1', 'v1.8.0'],
  cards: [
    { id: 'sample-1', title: 'package std is not in std', runs: { 'v1.7.1': 'broken', 'v1.8.0': 'proven' } },
    { id: 'sample-2', title: 'undefined: crossing', runs: { 'v1.7.1': 'proven', 'v1.8.0': 'proven' } },
    { id: 'sample-3', title: 'undefined: runtime.OriginCaller', runs: { 'v1.7.1': 'proven', 'v1.8.0': 'broken' } },
    { id: 'sample-4', title: 'example: renamed banker call', runs: { 'v1.7.1': 'untested', 'v1.8.0': 'proven' } },
  ],
}

export type Change = 'stopped' | 'started' | 'same' | 'new'

/** What happened to one card between two releases. */
export function changeOf(c: DriftCard, from: string, to: string): Change {
  const a = c.runs[from] ?? 'untested'
  const b = c.runs[to] ?? 'untested'
  if (a === 'untested') return b === 'untested' ? 'same' : 'new'
  if (a === 'proven' && b === 'broken') return 'stopped'
  if (a === 'broken' && b === 'proven') return 'started'
  return 'same'
}

export interface Summary {
  stopped: number
  started: number
  new: number
  same: number
}

export function summarize(cards: DriftCard[], from: string, to: string): Summary {
  const s: Summary = { stopped: 0, started: 0, new: 0, same: 0 }
  for (const c of cards) s[changeOf(c, from, to)]++
  return s
}
