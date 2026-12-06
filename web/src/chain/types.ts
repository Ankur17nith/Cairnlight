export interface ChainStatus {
  chainId: string
  height: number
  catchingUp: boolean
  /** ISO timestamp of the latest block. */
  blockTime: string
}

/** A value from vm/qeval, which prints results as "(value type)". */
export interface TypedValue {
  value: string
  type: string
}

/** 'local' means run by `cairnlight seed` on a development machine, not on the chain. */
export type CardStatus = 'sample' | 'local' | 'draft' | 'proven' | 'stale'

/** One error-to-fix card. */
export interface FixCard {
  id: string
  /** errfp key: class ID plus subject, e.g. gno:typecheck:1ba61c8e/crossing */
  fingerprint: string
  category: string
  title: string
  explanation: string
  broken: string
  fixed: string
  /** "sample" means made up from the local proof of concept, not read from the chain. */
  status: CardStatus
  gnoVersion: string
  verifiedBy: number
  tags?: string[]
  /** Gas the fixed code's test used, when it was measured. */
  gas?: number
}

/** Where a piece of data came from, so the UI never presents a fixture as live. */
export type DataSource = 'fixtures' | 'chain'
