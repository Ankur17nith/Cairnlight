import { useId, useState } from 'react'
import { changeOf, DRIFT, gasShift, summarize, type Change } from './data'

const LABEL: Record<Change, string> = {
  gone: 'bug is gone',
  stopped: 'fix stopped working',
  changed: 'different error',
  new: 'first run',
  same: 'unchanged',
}

/**
 * A two-stop scrubber between two Gno releases. It is a native range input, so
 * the arrow keys, Home and End work with no extra code. At the newer stop each
 * card shows what changed against the older one.
 */
export function Scrubber() {
  const data = DRIFT
  const [from, to] = data.versions
  const [pos, setPos] = useState(0)
  const id = useId()
  const atNew = pos === 1
  const s = summarize(data.cards, from, to)
  const shift = gasShift(data.cards, from, to)

  return (
    <div className="drift">
      <p className="cards-note">
        {data.source === 'matrix'
          ? `Measured with make matrix on a development machine: ${data.cards.length} cards run on ${from} and ${to}. Not read from a chain.`
          : 'Read from the realm.'}
      </p>
      <div className="drift-bar">
        <label htmlFor={id} className="drift-label">
          Gno release
        </label>
        <span className={atNew ? '' : 'on'}>{from}</span>
        <input
          id={id}
          type="range"
          min={0}
          max={1}
          step={1}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-valuetext={atNew ? `${to}, compared with ${from}` : from}
        />
        <span className={atNew ? 'on' : ''}>{to}</span>
      </div>
      <p className="drift-summary" role="status" aria-live="polite">
        {atNew
          ? `${s.gone} bugs gone, ${s.stopped} fixes stopped working, ${s.changed} now fail differently, ${s.same} unchanged.${shift === null ? '' : ` The fixed code costs ${shift >= 0 ? '+' : ''}${shift} gas on ${to}.`}`
          : `Showing each card as it ran on ${from}.`}
      </p>
      <ul className="drift-list">
        {data.cards.map((c) => {
          const change = changeOf(c, from, to)
          const verdict = c.runs[atNew ? to : from]?.verdict ?? 'untested'
          return (
            <li key={c.id} className={`drift-row v-${verdict}${atNew ? ` c-${change}` : ''}`}>
              <span className="drift-title">{c.title}</span>
              <span className="drift-tag">{atNew && change !== 'same' ? LABEL[change] : verdict}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
