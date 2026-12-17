import { qrender } from './rpc'

export interface OnchainSummary {
  cards: number
  proven: number
  questions: number
}

/** Undoes the markdown escaping the realm puts on text it prints. */
function unescapeMd(s: string): string {
  return s.replace(/\\(.)/g, '$1')
}

/** Reads "33 cards, 0 proven on a past or current release, 1 questions." from the realm's front page. */
export function parseSummary(render: string): OnchainSummary | null {
  const m = /(\d+) cards?, (\d+) proven[^,]*, (\d+) questions?/.exec(render)
  return m ? { cards: Number(m[1]), proven: Number(m[2]), questions: Number(m[3]) } : null
}

/** Titles from the "Waiting for a fix" page: lines like "- Title · 0 linked cards". */
export function parseUnanswered(render: string): string[] {
  const out: string[] = []
  for (const line of render.split('\n')) {
    const m = /^- (.+?) · \d+ linked cards?$/.exec(line.trim())
    if (m) out.push(unescapeMd(m[1]))
  }
  return out
}

export interface Onchain {
  summary: OnchainSummary | null
  questions: string[]
}

export async function readOnchain(realm: string, rpcUrl: string, signal?: AbortSignal): Promise<Onchain> {
  const opts = { url: rpcUrl, signal }
  const [front, waiting] = await Promise.all([qrender(realm, '', opts), qrender(realm, 'unanswered', opts)])
  return { summary: parseSummary(front), questions: parseUnanswered(waiting) }
}
