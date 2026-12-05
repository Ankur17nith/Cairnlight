import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../hooks/useReducedMotion'

const STEPS = [
  { name: 'Post', text: 'The author posts the broken code, the fixed code and a test. The realm hashes the three files together.' },
  { name: 'Fetch', text: 'A verifier fetches the card and recomputes the hash. A card that does not match its hash is not run.' },
  { name: 'Break', text: 'The broken code runs in a throwaway module. It has to fail with an error the card is filed under.' },
  { name: 'Fix', text: 'The fixed code runs with the card’s test. It has to pass, under a gas cap.' },
  { name: 'Attest', text: 'The verifier signs the result with a stake. Two matching attestations from other accounts make the card proven.' },
]

/** The five steps of a proof, lit one after another when the section scrolls into view. */
export function Timeline() {
  const reduced = useReducedMotion()
  const ref = useRef<HTMLOListElement>(null)
  const [lit, setLit] = useState(STEPS.length) // all lit until the effect decides to animate

  useEffect(() => {
    const el = ref.current
    if (!el || reduced || typeof IntersectionObserver === 'undefined') return
    if (el.getBoundingClientRect().top < window.innerHeight) return
    setLit(0)
    let timer = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      let n = 0
      const tick = () => {
        n++
        setLit(n)
        if (n < STEPS.length) timer = window.setTimeout(tick, 420)
      }
      timer = window.setTimeout(tick, 150)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      window.clearTimeout(timer)
    }
  }, [reduced])

  return (
    <ol className="timeline" ref={ref}>
      {STEPS.map((s, i) => (
        <li key={s.name} className={i < lit ? 'lit' : ''}>
          <span className="tl-n">{String(i + 1).padStart(2, '0')}</span>
          <span className="tl-name">{s.name}</span>
          <span className="tl-text">{s.text}</span>
        </li>
      ))}
    </ol>
  )
}
