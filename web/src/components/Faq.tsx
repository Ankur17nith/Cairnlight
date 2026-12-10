import { FAQ } from '../content'

/** Native disclosure elements: keyboard and screen-reader behaviour comes from the browser. */
export function Faq() {
  return (
    <div className="faq">
      {FAQ.map((q) => (
        <details key={q.q}>
          <summary>{q.q}</summary>
          <p>{q.a}</p>
        </details>
      ))}
    </div>
  )
}
