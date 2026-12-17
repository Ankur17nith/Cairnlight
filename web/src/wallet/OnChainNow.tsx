import { useCallback, useEffect, useRef, useState } from 'react'
import { CHAIN, hasRealm } from '../chain/config'
import { readOnchain, type Onchain } from '../chain/onchain'

/**
 * What the realm holds right now, read straight from the chain. It is the
 * visible proof that a submit did something: the counts change after a send.
 * `nonce` is bumped by the forms after a successful send; the panel then asks
 * the chain a few times, because a transaction takes a block or two to land.
 */
export function OnChainNow({ nonce }: { nonce: number }) {
  const [data, setData] = useState<Onchain | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const timers = useRef<number[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await readOnchain(CHAIN.realm, CHAIN.rpcUrl))
      setError('')
    } catch (e) {
      setError((e instanceof Error ? e.message : 'could not read the chain').slice(0, 140))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!hasRealm) return
    void load()
    // After a send, look again a few times while the block lands.
    if (nonce > 0) {
      timers.current = [3000, 7000, 12000].map((ms) => window.setTimeout(() => void load(), ms))
    }
    return () => timers.current.forEach((t) => window.clearTimeout(t))
  }, [nonce, load])

  if (!hasRealm) return null
  return (
    <div className="onchain" aria-live="polite">
      <h3>On the chain now</h3>
      {data?.summary ? (
        <p>
          <strong>{data.summary.cards}</strong> cards, <strong>{data.summary.proven}</strong> proven,{' '}
          <strong>{data.summary.questions}</strong> {data.summary.questions === 1 ? 'question' : 'questions'} on onyx-1.
        </p>
      ) : (
        <p className="vote-note">{loading ? 'Reading the chain…' : 'No answer from the chain yet.'}</p>
      )}
      {data && data.questions.length > 0 && (
        <ul>
          {data.questions.slice(0, 5).map((q, i) => (
            <li key={i}>{q}</li>
          ))}
        </ul>
      )}
      {error && <p className="vote-note" role="alert">Could not read the chain: {error}</p>}
      <button type="button" className="btn" onClick={() => void load()} disabled={loading}>
        {loading ? 'Refreshing…' : 'Refresh'}
      </button>
    </div>
  )
}
