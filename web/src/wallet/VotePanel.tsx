import { useState } from 'react'
import { CopyButton } from '../components/CopyButton'
import { CHAIN, hasRealm } from '../chain/config'
import { useWallet } from './Wallet'
import { gnokeyVote, shortAddr, validCardId, voteMessage } from './tx'
import { SentNotice, type Sent } from './SentNotice'

/**
 * A real write from the browser: Vote on a card by id. The command line
 * fallback is always shown, so the panel is useful without a wallet.
 */
export function VotePanel() {
  const { sendCall, busy } = useWallet()
  const [id, setId] = useState('')
  const [sent, setSent] = useState<Sent | null>(null)
  const valid = validCardId(id)
  const cmd = gnokeyVote(CHAIN.realm || 'gno.land/r/<namespace>/cairnlight/v0', valid ? id : '<card id>', true, CHAIN.rpcUrl)
  const vote = async (up: boolean) => {
    setSent(null)
    const hash = await sendCall((who) => voteMessage(who, CHAIN.realm, id, up))
    setSent(
      hash === null
        ? { kind: 'error', text: 'The vote was not sent. Nothing changed.' }
        : { kind: 'ok', text: `Vote ${up ? 'up' : 'down'} sent for card ${id}${hash ? ` (transaction ${shortAddr(hash)})` : ''}. A vote shows on the card's page on the chain.` },
    )
  }
  return (
    <div className="votepanel" aria-label="Vote on a card">
      <h3>Vote on a card</h3>
      <p>
        A vote is an opinion and never changes a card&apos;s status; only two verifiers do that. You cannot vote on your own card.
      </p>
      <div className="vote-row">
        <label htmlFor="vote-id">Card id</label>
        <input id="vote-id" inputMode="numeric" value={id} onChange={(e) => setId(e.target.value)} aria-invalid={id !== '' && !valid} />
        <button type="button" className="btn" disabled={!valid || !hasRealm || busy} onClick={() => void vote(true)}>
          Vote up
        </button>
        <button type="button" className="btn" disabled={!valid || !hasRealm || busy} onClick={() => void vote(false)}>
          Vote down
        </button>
      </div>
      {id !== '' && !valid && <p className="vote-note" role="alert">A card id is a whole number, 1 or more.</p>}
      {!hasRealm && (
        <p className="vote-note">
          This build has no realm to write to yet (none is configured), so the buttons are off. The command below is the same call.
        </p>
      )}
      <SentNotice sent={sent} />
      <pre className="vote-cmd">{cmd}</pre>
      <CopyButton text={cmd} label="copy gnokey command" />
    </div>
  )
}
