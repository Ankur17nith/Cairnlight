import { useId, useState } from 'react'
import { useCards } from '../data/useCards'
import { lookupSamples } from './lookup'

/** Paste an error, press Enter or the button. Shift+Enter adds a line. */
export function ErrorInput() {
  const id = useId()
  const { cards, source } = useCards()
  const [text, setText] = useState('')
  const [asked, setAsked] = useState('')

  const submit = () => setAsked(text.trim())
  const hits = asked ? lookupSamples(asked, cards) : []

  return (
    <div className="prompt-wrap">
      <label className="prompt-label" htmlFor={id}>
        Paste an error from gno
      </label>
      <div className="prompt">
        <span className="prompt-sigil" aria-hidden="true">
          &gt;
        </span>
        <textarea
          id={id}
          rows={2}
          spellCheck={false}
          autoComplete="off"
          placeholder="tipjar.gno:3:8: package std is not in std"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
        />
        <button type="button" className="btn primary" onClick={submit} disabled={text.trim() === ''}>
          Look up
        </button>
      </div>
      <div className="prompt-result" aria-live="polite">
        {asked && hits.length === 0 && <p>Nothing in the {source === 'fixtures' ? 'sample list' : 'registry'} matches that yet.</p>}
        {hits.length > 0 && (
          <>
            <p>
              {hits.length} {source === 'fixtures' ? 'sample ' : ''}
              {hits.length === 1 ? 'card shares' : 'cards share'} words with it. This is a word match; the real lookup uses the error's fingerprint.
            </p>
            <ul>
              {hits.map((c) => (
                <li key={c.id}>
                  <span>{c.title}</span> <code>{c.fingerprint}</code>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
