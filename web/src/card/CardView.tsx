import { useState } from 'react'
import type { FixCard } from '../chain/types'
import { diffLines } from './diff'

/** Verifiers a card needs before it counts as proven. Same number as the realm. */
const NEEDED = 2

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
    window.setTimeout(() => setState('idle'), 1800)
  }
  return (
    <button type="button" className="copy" onClick={copy}>
      {state === 'copied' ? 'copied' : state === 'failed' ? 'copy failed' : label}
      <span className="sr-only" role="status" aria-live="polite">
        {state === 'copied' ? 'Copied to the clipboard' : ''}
      </span>
    </button>
  )
}

/** One dot per verifier slot, filled for each attestation so far. */
function ProofStrip({ card }: { card: FixCard }) {
  const sample = card.status === 'sample'
  const local = card.status === 'local'
  const done = Math.min(card.verifiedBy, NEEDED)
  return (
    <div className="proof" aria-label="proof status">
      <span className="proof-dots" aria-hidden="true">
        {Array.from({ length: NEEDED }, (_, i) => (
          <i key={i} className={i < done ? 'on' : ''} />
        ))}
      </span>
      <span>
        {sample
          ? 'Sample data. Nobody has run this card; it was written from the local proof of concept.'
          : local
            ? `Run on ${card.gnoVersion} on a development machine: the broken code reproduces the error and the fixed code passes${card.gas ? ` (${card.gas.toLocaleString('en-US')} gas)` : ''}. Not on the chain yet, so no verifier has attested it.`
            : card.status === 'proven'
            ? `Run by ${card.verifiedBy} verifiers on ${card.gnoVersion}.`
            : `${done} of ${NEEDED} verifiers so far.`}
      </span>
    </div>
  )
}

/** The card itself: the error it fixes, the code before and after, the proof. */
export function CardView({ card }: { card: FixCard }) {
  const rows = diffLines(card.broken, card.fixed)
  return (
    <article className="cardview" aria-label={card.title}>
      <p className="cardview-explain">{card.explanation}</p>
      <div className="diff" data-scan>
        <div className="diff-head">
          <span>broken</span>
          <span>
            fixed <CopyButton text={card.fixed} label="copy fixed" />
          </span>
        </div>
        <div className="diff-body" role="table" aria-label="broken and fixed code, side by side">
          {rows.map((r, i) => (
            <div key={i} className={`diff-row ${r.kind}`} role="row">
              <pre className={r.kind === 'change' && r.left !== null ? 'del' : ''} role="cell">
                {r.left ?? ' '}
              </pre>
              <pre className={r.kind === 'change' && r.right !== null ? 'add' : ''} role="cell">
                {r.right ?? ' '}
              </pre>
            </div>
          ))}
        </div>
      </div>
      <ProofStrip card={card} />
      <p className="cardview-meta">
        Written for {card.gnoVersion}. Filed under <code>{card.fingerprint}</code>.
      </p>
    </article>
  )
}
