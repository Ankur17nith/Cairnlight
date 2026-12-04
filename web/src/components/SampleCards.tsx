import { useState } from 'react'
import { CardView } from '../card/CardView'
import { useCards } from '../data/useCards'

/** The cards list. While the data is fixtures it says so, in the first line. */
export function SampleCards() {
  const { cards, source } = useCards()
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="cards">
      {source === 'fixtures' && (
        <p className="cards-note">
          Sample data from the local proof of concept. Nothing here was read from the chain, and no card is proven.
        </p>
      )}
      <ul className="cards-list">
        {cards.map((c) => {
          const isOpen = open === c.id
          return (
            <li key={c.id} className="card-item">
              <button
                type="button"
                className="card-row"
                aria-expanded={isOpen}
                aria-controls={`card-${c.id}`}
                onClick={() => setOpen(isOpen ? null : c.id)}
              >
                <span className="card-main">
                  <span className="card-title">{c.title}</span>
                  <code className="card-key">{c.fingerprint}</code>
                </span>
                <span className={`status status-${c.status}`}>{c.status}</span>
              </button>
              <div id={`card-${c.id}`} hidden={!isOpen}>
                {isOpen && <CardView card={c} />}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
