import { useId, useState } from 'react'
import { changeOf, DRIFT_FIXTURE, summarize, type Change } from './data'

const LABEL: Record<Change, string> = {
  stopped: 'stopped working',
  started: 'works now',
  new: 'first run',
  same: 'unchanged',
}

/**
 * A two-stop scrubber between two Gno releases. It is a native range input, so
 * the arrow keys, Home and End work with no extra code. At the newer stop each
 * card shows what changed against the older one.
 */
export function Scrubber() {
  const data = DRIFT_FIXTURE
  const [from, to] = data.versions
  const [pos, setPos] = useState(0)
  const id = useId()
  const atNew = pos === 1
  const s = summarize(data.cards, from, to)

  return (
    <div className="drift">
      {data.source === 'fixtures' && (
        <p className="cards-note">
          Example data. These verdicts were not measured: the two releases have not been run against real cards yet.
        </p>
      )}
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
          ? `${s.stopped} stopped working, ${s.started} work now, ${s.new} first run, ${s.same} unchanged.`
          : `Showing each card as it ran on ${from}.`}
      </p>
      <ul className="drift-list">
        {data.cards.map((c) => {
          const change = changeOf(c, from, to)
          const verdict = c.runs[atNew ? to : from] ?? 'untested'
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
