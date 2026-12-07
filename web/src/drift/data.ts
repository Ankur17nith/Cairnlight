import matrixJson from '../data/matrix.json'

/** A card's result on one release, as `cairnlight matrix` names it. */
export type Verdict = 'proven' | 'gone' | 'stopped' | 'changed' | 'invalid' | 'untested'

export interface Run {
  verdict: Verdict
  gas?: number
}

export interface DriftCard {
  id: string
  title: string
  /** Result of running the card on each release, keyed by version. */
  runs: Record<string, Run>
}

export interface DriftData {
  /** 'matrix' is a real `make matrix` run on a developer machine. It is not read from a chain. */
  source: 'matrix' | 'chain'
  versions: [string, string]
  cards: DriftCard[]
}

interface MatrixFile {
  releases: string[]
  cards: { id: string; title: string; runs: Record<string, { verdict: string; gas?: number }> }[]
}

const KNOWN = new Set<string>(['proven', 'gone', 'stopped', 'changed', 'invalid'])

/** Turns the matrix file into drift data between its first and last release. */
export function fromMatrix(m: MatrixFile): DriftData {
  const versions: [string, string] = [m.releases[0], m.releases[m.releases.length - 1]]
  return {
    source: 'matrix',
    versions,
    cards: m.cards.map((c) => ({
      id: c.id,
      title: c.title,
      runs: Object.fromEntries(
        Object.entries(c.runs).map(([v, r]) => [
          v,
          { verdict: (KNOWN.has(r.verdict) ? r.verdict : 'invalid') as Verdict, gas: r.gas },
        ]),
      ),
    })),
  }
}

export const DRIFT: DriftData = fromMatrix(matrixJson as MatrixFile)

/**
 * What happened to one card between two releases. 'gone' means the bug the card
 * documents no longer reproduces on the newer release, which is what a fix
 * upstream looks like.
 */
export type Change = 'gone' | 'stopped' | 'changed' | 'new' | 'same'

export function changeOf(c: DriftCard, from: string, to: string): Change {
  const a = c.runs[from]?.verdict ?? 'untested'
  const b = c.runs[to]?.verdict ?? 'untested'
  if (a === b) return 'same'
  if (a === 'untested') return 'new'
  if (b === 'gone') return 'gone'
  if (b === 'stopped') return 'stopped'
  return 'changed'
}

export type Summary = Record<Change, number>

export function summarize(cards: DriftCard[], from: string, to: string): Summary {
  const s: Summary = { gone: 0, stopped: 0, changed: 0, new: 0, same: 0 }
  for (const c of cards) s[changeOf(c, from, to)]++
  return s
}

/** Median change in gas of the fixed code between two releases, over cards run on both. */
export function gasShift(cards: DriftCard[], from: string, to: string): number | null {
  const d: number[] = []
  for (const c of cards) {
    const a = c.runs[from]?.gas
    const b = c.runs[to]?.gas
    if (a && b) d.push(b - a)
  }
  if (d.length === 0) return null
  d.sort((x, y) => x - y)
  return d[Math.floor(d.length / 2)]
}
