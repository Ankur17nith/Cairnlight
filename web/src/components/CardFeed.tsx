import { useEffect, useId, useMemo, useState } from 'react'
import { CardView } from '../card/CardView'
import type { FixCard } from '../chain/types'

const PAGE = 6
const LABEL: Record<string, string> = { local: 'run locally', sample: 'sample' }

/** Every word in the query has to appear somewhere in the card's text. */
export function matchCards(cards: FixCard[], query: string): FixCard[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return cards
  return cards.filter((c) => {
    const hay = `${c.title} ${c.fingerprint} ${c.category} ${(c.tags ?? []).join(' ')} ${c.explanation}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

export function pageOf<T>(items: T[], page: number, size = PAGE): { slice: T[]; pages: number; page: number } {
  const pages = Math.max(1, Math.ceil(items.length / size))
  const p = Math.min(Math.max(1, page), pages)
  return { slice: items.slice((p - 1) * size, p * size), pages, page: p }
}

function Skeleton() {
  return (
    <ul className="cards-list" aria-hidden="true">
      {Array.from({ length: PAGE }, (_, i) => (
        <li key={i} className="card-item skel">
          <span className="skel-bar a" />
          <span className="skel-bar b" />
        </li>
      ))}
    </ul>
  )
}

/**
 * The cards list: loads the card data (a separate chunk, so there is a real
 * loading state), filters it as you type and pages through it. Until a realm is
 * deployed the data is the cards under cards/, run locally. The note says so.
 */
export function CardFeed() {
  const [cards, setCards] = useState<FixCard[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<string | null>(null)
  const qid = useId()

  useEffect(() => {
    let live = true
    import('../data/seedCards.json')
      .then((m) => live && setCards(m.default as FixCard[]))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [])

  const found = useMemo(() => matchCards(cards ?? [], query), [cards, query])
  const view = pageOf(found, page)

  return (
    <div className="cards" aria-busy={cards === null && !failed}>
      <p className="cards-note">
        These cards were run on gno v1.8.0 with <code>cairnlight seed</code> on a development machine: the broken code reproduces the error and the fixed code
        passes. They are not on the chain yet and no verifier has attested any of them, so none counts as proven.
      </p>
      {failed && <p role="alert">The card data did not load. Reload the page to try again.</p>}
      {!failed && cards === null && <Skeleton />}
      {cards && (
        <>
          <div className="feed-search">
            <label htmlFor={qid}>Search the cards</label>
            <input
              id={qid}
              type="search"
              value={query}
              placeholder="crossing, panic, avl, banker…"
              onChange={(e) => {
                setQuery(e.target.value)
                setPage(1)
                setOpen(null)
              }}
            />
            <span className="feed-count" role="status" aria-live="polite">
              {found.length} of {cards.length} cards
            </span>
          </div>
          {found.length === 0 ? (
            <p>No card matches “{query}”.</p>
          ) : (
            <ul className="cards-list" key={view.page}>
              {view.slice.map((c, i) => {
                const isOpen = open === c.id
                return (
                  <li key={c.id} className="card-item arrive" style={{ ['--i' as string]: i }}>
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
                      <span className={`status status-${c.status}`}>{LABEL[c.status] ?? c.status}</span>
                    </button>
                    <div id={`card-${c.id}`} hidden={!isOpen}>
                      {isOpen && <CardView card={c} />}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {view.pages > 1 && (
            <nav className="pager" aria-label="Card pages">
              <button type="button" disabled={view.page === 1} onClick={() => { setPage(view.page - 1); setOpen(null) }}>
                previous
              </button>
              <span>
                page {view.page} of {view.pages}
              </span>
              <button type="button" disabled={view.page === view.pages} onClick={() => { setPage(view.page + 1); setOpen(null) }}>
                next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  )
}
