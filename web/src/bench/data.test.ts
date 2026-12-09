import { describe, expect, it } from 'vitest'
import { byModel, parseResults, rate } from './data'

const good = {
  schema: 1,
  taskCount: 20,
  gno: 'v1.8.0',
  runs: [
    { model: 'm1', arm: 'without', tasks: 20, passed: 7, date: '2026-12-10', gno: 'v1.8.0' },
    { model: 'm1', arm: 'cards', tasks: 20, passed: 17, date: '2026-12-10', gno: 'v1.8.0' },
    { model: 'm2', arm: 'without', tasks: 20, passed: 9, date: '2026-12-10', gno: 'v1.8.0' },
  ],
  baseline: { date: '2026-12-09', gno: 'v1.8.0', tasks: 20, unchangedPass: 0, oraclePass: 20 },
}

describe('bench results', () => {
  it('reads a good file', () => {
    const d = parseResults(good)!
    expect(d.taskCount).toBe(20)
    expect(d.runs).toHaveLength(3)
    expect(d.baseline?.oraclePass).toBe(20)
  })
  it('reads the empty file the repository ships', () => {
    const d = parseResults({ schema: 1, taskCount: 20, gno: 'v1.8.0', runs: [] })!
    expect(d.runs).toEqual([])
  })
  it('refuses a file it does not understand', () => {
    for (const bad of [null, 5, 'x', {}, { schema: 2, taskCount: 1, runs: [] }, { schema: 1, taskCount: 'x', runs: [] }, { schema: 1, taskCount: 1, runs: 'no' }]) {
      expect(parseResults(bad)).toBeNull()
    }
  })
  it('drops rows that cannot be true instead of drawing them', () => {
    const d = parseResults({
      ...good,
      runs: [
        { model: 'a', arm: 'cards', tasks: 20, passed: 21 },
        { model: 'a', arm: 'magic', tasks: 20, passed: 3 },
        { model: 'a', arm: 'cards', tasks: 0, passed: 0 },
        { model: 'a', arm: 'cards', tasks: 20, passed: -1 },
        { model: 5, arm: 'cards', tasks: 20, passed: 3 },
        { model: 'ok', arm: 'cards', tasks: 20, passed: 3 },
      ],
    })!
    expect(d.runs.map((r) => r.model)).toEqual(['ok'])
  })
  it('rounds the pass rate', () => {
    expect(rate({ passed: 7, tasks: 20 })).toBe(35)
    expect(rate({ passed: 1, tasks: 3 })).toBe(33)
    expect(rate({ passed: 0, tasks: 20 })).toBe(0)
  })
  it('groups by model and arm', () => {
    const m = byModel(parseResults(good)!.runs)
    expect(m.map((x) => x.model)).toEqual(['m1', 'm2'])
    expect(m[0].arms.cards?.passed).toBe(17)
    expect(m[1].arms.cards).toBeUndefined()
  })
})
