import { useId, useMemo, useState } from 'react'
import { useCards } from '../data/useCards'
import { useReveal } from '../hooks/useReveal'
import { CATEGORIES, type Category } from './categories'
import { buildTiles, filterTiles } from './classes'

/** A 7x7 dot icon. The dots pulse one after another; the pulse is CSS, so reduced motion stops it. */
function Icon({ category }: { category: Category }) {
  const dots: { x: number; y: number; n: number }[] = []
  let n = 0
  category.icon.forEach((row, y) => {
    for (let x = 0; x < 7; x++) if (row[x] === '#') dots.push({ x, y, n: n++ })
  })
  return (
    <svg className="cat-icon" viewBox="0 0 7 7" aria-hidden="true" focusable="false">
      {dots.map((d) => (
        <rect key={`${d.x}-${d.y}`} x={d.x + 0.1} y={d.y + 0.1} width="0.8" height="0.8" style={{ animationDelay: `${d.n * 70}ms` }} />
      ))}
    </svg>
  )
}

/** One tile per error category, with a filter. Counts come from the same cards the list below uses. */
export function ClassGrid() {
  const { cards, source } = useCards()
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const inputId = useId()
  const ref = useReveal<HTMLDivElement>()
  const tiles = useMemo(() => buildTiles(cards), [cards])
  const shown = useMemo(() => filterTiles(tiles, category, query), [tiles, category, query])

  return (
    <div className="classes" ref={ref}>
      <div className="class-filter">
        <label htmlFor={inputId} className="visually-hidden">
          Filter error categories
        </label>
        <input id={inputId} type="search" placeholder="Filter: a word, or a fingerprint" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="chip-row" role="group" aria-label="Category">
          <button type="button" className={category === '' ? 'chip on' : 'chip'} aria-pressed={category === ''} onClick={() => setCategory('')}>
            all
          </button>
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" className={category === c.id ? 'chip on' : 'chip'} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
              {c.id}
            </button>
          ))}
        </div>
      </div>
      <p className="class-count" aria-live="polite">
        {shown.length} of {tiles.length} categories{source === 'fixtures' ? ' · card counts are from the sample data, not the chain' : ''}
      </p>
      <ul className="class-grid">
        {shown.map((t) => (
          <li key={t.category.id} className={t.cards > 0 ? 'tile has' : 'tile'}>
            <Icon category={t.category} />
            <h3>{t.category.label}</h3>
            <p>{t.category.blurb}</p>
            <p className="tile-count">
              {t.cards} {t.cards === 1 ? 'card' : 'cards'}
            </p>
            {t.classes.length > 0 && (
              <ul className="tile-classes">
                {t.classes.map((c) => (
                  <li key={c.key}>
                    <code>{c.key}</code> · {c.cards}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="cards-note">No category matches that.</p>}
    </div>
  )
}
