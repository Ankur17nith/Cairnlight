import { useCards } from '../data/useCards'

/** The cards list. While the data is fixtures it says so, in the first line. */
export function SampleCards() {
  const { cards, source } = useCards()
  return (
    <div className="cards">
      {source === 'fixtures' && (
        <p className="cards-note">
          Sample data from the local proof of concept. Nothing here was read from the chain, and no card is proven.
        </p>
      )}
      <ul className="cards-list">
        {cards.map((c) => (
          <li key={c.id} className="card-row">
            <div className="card-main">
              <span className="card-title">{c.title}</span>
              <code className="card-key">{c.fingerprint}</code>
            </div>
            <span className={`status status-${c.status}`}>{c.status}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
