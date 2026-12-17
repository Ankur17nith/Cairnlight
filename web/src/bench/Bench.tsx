import { useEffect, useState } from 'react'
import { ARMS, ARM_LABEL, byModel, parseResults, rate, type BenchData } from './data'

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: BenchData }

/**
 * The bench section. It shows what the results file holds and nothing else: no
 * runs means an empty state that says why, never placeholder bars.
 */
export function Bench({ src = `${import.meta.env.BASE_URL}bench/results.json` }: { src?: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' })
  useEffect(() => {
    let live = true
    fetch(src)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => {
        const data = parseResults(j)
        if (live) setState(data ? { kind: 'ready', data } : { kind: 'error' })
      })
      .catch(() => live && setState({ kind: 'error' }))
    return () => {
      live = false
    }
  }, [src])

  if (state.kind === 'loading') return <p className="cards-note" aria-busy="true">Loading the results…</p>
  if (state.kind === 'error') return <p className="cards-note">The results file could not be read.</p>
  const { data } = state
  const models = byModel(data.runs)

  return (
    <div className="bench">
      {data.baseline && (
        <p className="bench-baseline">
          Scoring check, no model, {data.baseline.date}: the unchanged code passes {data.baseline.unchangedPass} of{' '}
          {data.baseline.tasks} tasks and the cards’ own fixes pass {data.baseline.oraclePass} of {data.baseline.tasks}, so the
          tasks are neither already solved nor unsolvable.
        </p>
      )}
      {models.length === 0 ? (
        <div className="bench-empty">
          <p>
            <strong>No model has been run yet.</strong> The harness and its {data.taskCount} tasks are built, but each run
            calls a paid API and no key has been supplied. Nothing is estimated here: when runs exist, their pass rates
            appear below, with and without the cards.
          </p>
          <p>
            <code>cairnlight bench run -run -model &lt;id&gt;</code> with <code>ANTHROPIC_API_KEY</code> set produces them.
          </p>
        </div>
      ) : (
        <div className="bench-models">
          {models.map((m) => (
            <section key={m.model} className="bench-model" aria-label={`Results for ${m.model}`}>
              <h3>{m.model}</h3>
              {ARMS.map((arm) => {
                const r = m.arms[arm]
                if (!r) return null
                return (
                  <div key={arm} className="bench-row">
                    <span className="bench-arm">{ARM_LABEL[arm]}</span>
                    <span
                      className="bench-bar"
                      role="img"
                      aria-label={`${r.passed} of ${r.tasks} tasks passed, ${rate(r)} percent${r.stopped ? ', run stopped early' : ''}`}
                    >
                      <i style={{ width: `${rate(r)}%` }} />
                    </span>
                    <span className="bench-num">
                      {r.passed} of {r.tasks}
                      {r.stopped ? ' (stopped early)' : ''}
                    </span>
                  </div>
                )
              })}
            </section>
          ))}
        </div>
      )}
      <p className="cards-note">
        One try per task, scored by whether <code>gno test</code> passes with the test file untouched. The “own card
        included” arm is close to a lookup, since the task came from that card; the held-out arm is the fairer one. Twenty
        tasks is a small sample.
      </p>
      {models.length > 0 && (
        <p className="cards-note">
          Read this as a smoke test. The first model run found no difference between the arms: the model already knew
          most of these errors and used the card tool in only a few tasks. That says nothing for or against the cards
          on weaker models or harder tasks.
        </p>
      )}
    </div>
  )
}
