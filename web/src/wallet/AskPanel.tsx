import { useState } from 'react'
import { CopyButton } from '../components/CopyButton'
import { CHAIN, hasRealm } from '../chain/config'
import { useWallet } from './Wallet'
import { askMessage, gnokeyAsk, shortAddr, validAskError } from './tx'
import { OnChainNow } from './OnChainNow'
import { SentNotice, type Sent } from './SentNotice'

/**
 * The Ask form. With a realm configured and a wallet it sends Ask; without, it
 * still builds the exact gnokey command. Putting GNOT on the error needs the
 * error's fingerprint, which the browser cannot compute yet, so that step is
 * described as a CLI one.
 */
export function AskPanel() {
  const { sendCall, busy } = useWallet()
  const [title, setTitle] = useState('')
  const [err, setErr] = useState('')
  const [body, setBody] = useState('')
  const [sent, setSent] = useState<Sent | null>(null)
  const [nonce, setNonce] = useState(0)
  const okTitle = title.trim().length > 0 && title.trim().length <= 120
  const okErr = validAskError(err)
  const ready = okTitle && okErr
  const realm = CHAIN.realm || 'gno.land/r/<namespace>/cairnlight/v0'
  const cmd = ready ? gnokeyAsk(realm, title, err, body, CHAIN.rpcUrl) : ''
  const submit = async () => {
    setSent(null)
    const hash = await sendCall((who) => askMessage(who, CHAIN.realm, title, err, body))
    if (hash === null) {
      setSent({ kind: 'error', text: 'The question was not sent. Nothing was posted; your text is still here, so you can try again.' })
      return
    }
    setSent({ kind: 'ok', text: `Question posted${hash ? ` (transaction ${shortAddr(hash)})` : ''}. It should show under "On the chain now" below within a few seconds.` })
    setTitle('')
    setErr('')
    setBody('')
    setNonce((n) => n + 1)
  }
  return (
    <>
    <form className="askform" onSubmit={(e) => { e.preventDefault(); if (ready && hasRealm) void submit() }}>
      <div className="ask-field">
        <label htmlFor="ask-q-title">Title</label>
        <input id="ask-q-title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="ask-field">
        <label htmlFor="ask-q-err">The error, as printed</label>
        <textarea id="ask-q-err" rows={3} value={err} onChange={(e) => setErr(e.target.value)} aria-invalid={err !== '' && !okErr} aria-describedby="ask-q-err-help" />
        <small id="ask-q-err-help">The realm needs one error line and keeps up to 512 bytes. Paths and line numbers are normalized away.</small>
      </div>
      <div className="ask-field">
        <label htmlFor="ask-q-body">What you tried (optional)</label>
        <textarea id="ask-q-body" rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
      </div>
      <button type="submit" className="btn primary" disabled={!ready || !hasRealm || busy}>
        {busy ? 'Waiting for your wallet…' : 'Post question'}
      </button>
      <SentNotice sent={sent} />
      {!hasRealm && (
        <p className="vote-note">
          This build has no realm to write to yet (none is configured), so posting is off. The command below is the same call.
        </p>
      )}
      {ready && (
        <>
          <pre className="vote-cmd">{cmd}</pre>
          <CopyButton text={cmd} label="copy gnokey command" />
        </>
      )}
      <p className="vote-note">
        To put GNOT on an error, use <code>FundBounty</code> with its fingerprint, which <code>cairnlight why</code> prints. The browser cannot work out a fingerprint yet.
      </p>
    </form>
    <OnChainNow nonce={nonce} />
    </>
  )
}
