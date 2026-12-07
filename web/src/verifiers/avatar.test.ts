import { describe, expect, it } from 'vitest'
import { GRID, halftone, hash32, LEVELS, shortAddress } from './avatar'
import { rank, SAMPLE_VERIFIERS } from './data'

describe('halftone avatar', () => {
  it('is the same for the same address, every time', () => {
    expect(halftone('g1abc')).toEqual(halftone('g1abc'))
  })
  it('differs between addresses', () => {
    expect(halftone('g1abc').dots).not.toEqual(halftone('g1abd').dots)
  })
  it('is mirrored left to right', () => {
    for (const row of halftone('g1mirror').dots) expect([...row].reverse()).toEqual(row)
  })
  it('has the right shape and only legal levels', () => {
    const { dots } = halftone('g1shape')
    expect(dots).toHaveLength(GRID)
    for (const row of dots) {
      expect(row).toHaveLength(GRID)
      for (const v of row) expect(v >= 0 && v < LEVELS).toBe(true)
    }
  })
  it('always draws its two eyes, so a blink has something to hide', () => {
    for (const a of ['', 'g1a', 'g1b', 'x'.repeat(50)]) {
      const h = halftone(a)
      for (const [r, c] of h.eyes) expect(h.dots[r][c]).toBe(LEVELS - 1)
    }
  })
  it('keeps blink timing in a calm range', () => {
    for (let i = 0; i < 200; i++) {
      const h = halftone('g1' + i)
      expect(h.blinkDelay).toBeGreaterThanOrEqual(1)
      expect(h.blinkDelay).toBeLessThan(5)
      expect(h.blinkEvery).toBeGreaterThanOrEqual(4)
      expect(h.blinkEvery).toBeLessThan(7)
    }
  })
  it('spreads addresses over the tones', () => {
    const tones = new Set(Array.from({ length: 60 }, (_, i) => halftone('g1t' + i).tone))
    expect(tones.size).toBe(3)
  })
  it('hashes to a stable 32 bit value', () => {
    expect(hash32('')).toBe(0x811c9dc5)
    expect(hash32('a')).toBe(0xe40c292c)
  })
  it('shortens only long addresses', () => {
    expect(shortAddress('g1short')).toBe('g1short')
    expect(shortAddress('g1abcdefghijklmnopqrstuvwxyz0123')).toBe('g1abcde…0123')
  })
})

describe('leaderboard order', () => {
  it('puts higher reputation first, then more attestations, then address', () => {
    const r = rank([
      { address: 'b', reputation: 5, attestations: 5 },
      { address: 'a', reputation: 5, attestations: 5 },
      { address: 'c', reputation: 5, attestations: 9 },
      { address: 'd', reputation: 9, attestations: 1 },
    ])
    expect(r.map((x) => x.address)).toEqual(['d', 'c', 'a', 'b'])
  })
  it('does not change its input', () => {
    const before = SAMPLE_VERIFIERS.map((v) => v.address)
    rank(SAMPLE_VERIFIERS)
    expect(SAMPLE_VERIFIERS.map((v) => v.address)).toEqual(before)
  })
  it('lists a negative reputation last', () => {
    const r = rank(SAMPLE_VERIFIERS)
    expect(r[r.length - 1].reputation).toBeLessThan(0)
  })
})
