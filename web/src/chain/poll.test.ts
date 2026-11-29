import { describe, expect, it } from 'vitest'
import { nextDelay } from './poll'

describe('nextDelay', () => {
  it('uses the base interval while things work', () => {
    expect(nextDelay(15_000, 0)).toBe(15_000)
  })
  it('doubles after each failure', () => {
    expect(nextDelay(1000, 1)).toBe(2000)
    expect(nextDelay(1000, 2)).toBe(4000)
    expect(nextDelay(1000, 3)).toBe(8000)
  })
  it('stops growing at the cap', () => {
    expect(nextDelay(15_000, 10)).toBe(60_000)
    expect(nextDelay(1000, 20, 5000)).toBe(5000)
  })
  it('treats a negative count as no failures', () => {
    expect(nextDelay(1000, -3)).toBe(1000)
  })
})
