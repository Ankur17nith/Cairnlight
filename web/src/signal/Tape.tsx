import { TAPE } from './facts'

/** A slow strip of short statements. Static under reduced motion; hidden from screen readers, since it repeats the page. */
export function Tape() {
  const items = [...TAPE, ...TAPE] // twice, so the loop has no seam
  return (
    <div className="tape" aria-hidden="true">
      <div className="tape-track">
        {items.map((t, i) => (
          <span key={i}>{t}</span>
        ))}
      </div>
    </div>
  )
}
