import { useReveal } from '../hooks/useReveal'
import { DotNumber } from './DotNumber'
import { FACTS } from './facts'

/** Four numbers at a glance, drawn as dots. */
export function Counters() {
  const ref = useReveal<HTMLUListElement>()
  return (
    <ul className="counters wrap" ref={ref} aria-label="At a glance">
      {FACTS.map((f) => (
        <li key={f.label} title={`Source: ${f.source}`}>
          <DotNumber value={f.value} label={f.label} />
          <span className="counter-label">{f.label}</span>
        </li>
      ))}
    </ul>
  )
}
