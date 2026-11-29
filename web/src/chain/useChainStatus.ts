import { status } from './rpc'
import type { ChainStatus } from './types'
import { usePoll, type PollState } from './usePoll'

/** Live status of the node the site points at, refreshed every 15 seconds. */
export function useChainStatus(): PollState<ChainStatus> {
  return usePoll((signal) => status({ signal }), { intervalMs: 15_000 })
}
