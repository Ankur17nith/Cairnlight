/** Benchmark results as the site reads them: a file written by `cairnlight bench report`. */

export type Arm = 'without' | 'cards' | 'cards-heldout'
export const ARMS: Arm[] = ['without', 'cards', 'cards-heldout']

export const ARM_LABEL: Record<Arm, string> = {
  without: 'no cards',
  cards: 'with cards (its own card included)',
  'cards-heldout': 'with cards (its own card held out)',
}

export interface BenchRunRow {
  model: string
  arm: Arm
  tasks: number
  passed: number
  date: string
  gno: string
  stopped?: string
}

export interface Baseline {
  date: string
  gno: string
  tasks: number
  unchangedPass: number
  oraclePass: number
}

export interface BenchData {
  taskCount: number
  gno: string
  runs: BenchRunRow[]
  baseline?: Baseline
}

const isArm = (a: unknown): a is Arm => typeof a === 'string' && (ARMS as string[]).includes(a)
const int = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null)

/**
 * Reads the results file defensively: a row that does not make sense (more
 * passes than tasks, an unknown arm) is dropped rather than drawn, so a bad
 * file shows less, never invented numbers.
 */
export function parseResults(raw: unknown): BenchData | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.schema !== 1 || int(r.taskCount) === null || !Array.isArray(r.runs)) return null
  const runs: BenchRunRow[] = []
  for (const x of r.runs as Record<string, unknown>[]) {
    const tasks = int(x?.tasks)
    const passed = int(x?.passed)
    if (!x || typeof x.model !== 'string' || !isArm(x.arm) || tasks === null || passed === null || tasks < 1 || passed > tasks) continue
    runs.push({
      model: x.model,
      arm: x.arm,
      tasks,
      passed,
      date: typeof x.date === 'string' ? x.date : '',
      gno: typeof x.gno === 'string' ? x.gno : '',
      stopped: typeof x.stopped === 'string' ? x.stopped : undefined,
    })
  }
  let baseline: Baseline | undefined
  const b = r.baseline as Record<string, unknown> | undefined
  if (b && int(b.tasks) && int(b.unchangedPass) !== null && int(b.oraclePass) !== null) {
    baseline = {
      date: String(b.date ?? ''),
      gno: String(b.gno ?? ''),
      tasks: b.tasks as number,
      unchangedPass: b.unchangedPass as number,
      oraclePass: b.oraclePass as number,
    }
  }
  return { taskCount: r.taskCount as number, gno: typeof r.gno === 'string' ? r.gno : '', runs, baseline }
}

export const rate = (r: { passed: number; tasks: number }): number => Math.round((r.passed / r.tasks) * 100)

export interface ModelRows {
  model: string
  arms: Partial<Record<Arm, BenchRunRow>>
}

/** One entry per model, in the order models first appear. */
export function byModel(runs: BenchRunRow[]): ModelRows[] {
  const out: ModelRows[] = []
  for (const r of runs) {
    let m = out.find((x) => x.model === r.model)
    if (!m) out.push((m = { model: r.model, arms: {} }))
    m.arms[r.arm] = r
  }
  return out
}
