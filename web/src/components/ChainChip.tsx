import { useChainStatus } from '../chain/useChainStatus'

/** The "onyx-1 · block N" chip. It reads the live node; it never shows a made-up number. */
export function ChainChip() {
  const { data, error, loading, updatedAt } = useChainStatus()

  if (data) {
    const age = updatedAt ? `updated ${new Date(updatedAt).toLocaleTimeString()}` : ''
    return (
      <li className="chain ok" title={`Live from the node. ${age}`}>
        <span className="dot" aria-hidden="true" />
        {data.chainId} · block {data.height.toLocaleString('en-US')}
        {data.catchingUp ? ' · syncing' : ''}
      </li>
    )
  }
  if (loading) return <li className="chain">connecting to onyx-1…</li>
  return (
    <li className="chain bad" title={error?.message}>
      <span className="dot" aria-hidden="true" />
      node unreachable
    </li>
  )
}
