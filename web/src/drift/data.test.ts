import { describe, expect, it } from 'vitest'
import { changeOf, DRIFT_FIXTURE, summarize } from './data'

describe('drift', () => {
  const [a, b] = DRIFT_FIXTURE.versions
  it('flags a proven card that breaks as stopped', () => {
    expect(changeOf({ id: 'x', title: 'x', runs: { [a]: 'proven', [b]: 'broken' } }, a, b)).toBe('stopped')
  })
  it('flags a broken card that now passes as started', () => {
    expect(changeOf({ id: 'x', title: 'x', runs: { [a]: 'broken', [b]: 'proven' } }, a, b)).toBe('started')
  })
  it('treats a card first run on the newer release as new, not as a change', () => {
    expect(changeOf({ id: 'x', title: 'x', runs: { [b]: 'proven' } }, a, b)).toBe('new')
  })
  it('counts every card exactly once', () => {
    const s = summarize(DRIFT_FIXTURE.cards, a, b)
    expect(s.stopped + s.started + s.new + s.same).toBe(DRIFT_FIXTURE.cards.length)
  })
  it('reads the fixture as marked, not measured', () => {
    expect(DRIFT_FIXTURE.source).toBe('fixtures')
  })
})
