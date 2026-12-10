/**
 * The numbers the site states about itself. Each one is something measured in
 * this repo (see the docs named in `source`), and none is about the chain: until
 * the realm is deployed the chain count is 0 and says so.
 */
export interface Fact {
  value: number
  label: string
  source: string
}

export const FACTS: Fact[] = [
  { value: 2367, label: 'error templates extracted from gno v1.8.0', source: 'docs/fingerprint-coverage.md' },
  { value: 58, label: 'real error outputs in the corpus', source: 'docs/fingerprint-coverage.md' },
  { value: 80, label: 'inputs checked Go against the Gno VM', source: 'docs/gno-port.md' },
  { value: 0, label: 'cards on-chain (not deployed yet)', source: 'docs/STATUS.md' },
]

/** Lines for the scrolling tape. Plain statements of what exists. */
export const TAPE: string[] = [
  'fixes are run, not voted on',
  'one error, one stable id',
  'gno v1.8.0',
  'onyx-1 test network',
  'broken code + fixed code + a test',
  'two verifiers, each with a stake',
  'a wrong attestation loses its stake',
  'drift report on every release',
]
