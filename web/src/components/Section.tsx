import type { ReactNode } from 'react'
import type { SectionContent } from '../content'
import { useReveal } from '../hooks/useReveal'

export function Section({ id, index, code, title, accent, body, children, built }: SectionContent & { children?: ReactNode; built?: boolean }) {
  const ref = useReveal<HTMLDivElement>()
  return (
    <section id={id} className="section" aria-labelledby={`${id}-title`}>
      <div className="wrap" ref={ref}>
        <p className="sec-label">
          [ {index} / {code} ]
        </p>
        <h2 id={`${id}-title`} className="sec-title">
          {title} <span className="accent">{accent}</span>
          <a className="anchor" href={`#${id}`} aria-label={`Link to this section: ${title} ${accent}`}>
            #
          </a>
        </h2>
        <div className="sec-body">
          {body.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {children}
          {!built && <span className="soon">not built yet</span>}
        </div>
      </div>
    </section>
  )
}
