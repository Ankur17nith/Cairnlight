import { describe, expect, it } from 'vitest'
import { changeOf, DRIFT, fromMatrix, gasShift, summarize } from './data'

const [a, b] = DRIFT.versions
const card = (ra: string, rb?: string) => ({
  id: 'x',
  title: 'x',
  runs: { [a]: { verdict: ra as never }, ...(rb ? { [b]: { verdict: rb as never } } : {}) },
})

describe('drift', () => {
  it('reads the real matrix between its first and last release', () => {
    expect(DRIFT.source).toBe('matrix')
    expect(DRIFT.versions).toEqual(['v1.7.1', 'v1.8.0'])
    expect(DRIFT.cards.length).toBeGreaterThanOrEqual(30)
  })
  it('flags a proven card whose bug vanished as gone', () => {
    expect(changeOf(card('proven', 'gone'), a, b)).toBe('gone')
  })
  it('flags stopped and changed separately', () => {
    expect(changeOf(card('proven', 'stopped'), a, b)).toBe('stopped')
    expect(changeOf(card('proven', 'changed'), a, b)).toBe('changed')
  })
  it('treats a card first run on the newer release as new, not as a change', () => {
    expect(changeOf(card('proven'), b, a)).toBe('new')
  })
  it('counts every card exactly once', () => {
    const s = summarize(DRIFT.cards, a, b)
    expect(s.gone + s.stopped + s.changed + s.new + s.same).toBe(DRIFT.cards.length)
  })
  it('finds the flips the matrix measured, all of them proven to gone', () => {
    const flips = DRIFT.cards.filter((c) => changeOf(c, a, b) !== 'same')
    expect(flips.length).toBeGreaterThanOrEqual(4)
    for (const c of flips) expect(changeOf(c, a, b)).toBe('gone')
  })
  it('maps an unknown verdict to invalid instead of trusting it', () => {
    const d = fromMatrix({ releases: ['v1', 'v2'], cards: [{ id: 'q', title: 'q', runs: { v1: { verdict: 'weird' }, v2: { verdict: 'proven' } } }] })
    expect(d.cards[0].runs.v1.verdict).toBe('invalid')
  })
  it('reports the median gas shift', () => {
    expect(gasShift(DRIFT.cards, a, b)).toBe(28)
  })
})
