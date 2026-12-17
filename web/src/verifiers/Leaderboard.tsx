import { Avatar } from './Avatar'
import { shortAddress } from './avatar'
import { rank, SAMPLE_VERIFIERS } from './data'

export function Leaderboard() {
  const rows = rank(SAMPLE_VERIFIERS)
  return (
    <div className="board">
      <p className="cards-note">
        Sample addresses. Nobody has attested on onyx-1 yet, so these rows are made up; the realm's Reputation function
        will fill this in.
      </p>
      <ol className="board-list" aria-label="Verifiers by reputation (sample data)">
        {rows.map((v, i) => (
          <li key={v.address} className="board-row">
            <span className="board-rank">{i + 1}</span>
            <Avatar address={v.address} />
            <span className="board-addr" title={v.address}>
              {shortAddress(v.address)}
            </span>
            <span className="board-rep">
              {v.reputation} <span className="board-sub">reputation · {v.attestations} attestations</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
