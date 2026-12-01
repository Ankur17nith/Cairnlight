import { describe, expect, it } from 'vitest'
import { SAMPLE_CARDS } from '../fixtures'
import { keywords, lookupSamples } from './lookup'

describe('keywords', () => {
  it('drops paths, positions and short words', () => {
    const k = keywords('/home/ana/proj/tipjar.gno:3:8: package std is not in std (/x/y)')
    expect(k).toContain('package')
    expect(k).not.toContain('home')
    expect(k).not.toContain('tipjar')
    expect(k.every((w) => w.length >= 4)).toBe(true)
  })
  it('handles windows paths', () => {
    expect(keywords('C:\\Users\\bo\\tipjar.gno:9:2: undefined: crossing')).toContain('crossing')
  })
  it('is empty for noise', () => {
    expect(keywords('3:8 ok')).toEqual([])
  })
})

describe('lookupSamples', () => {
  it('finds the std card from a std error', () => {
    const hits = lookupSamples('tipjar.gno:3:8: package std is not in std', SAMPLE_CARDS)
    expect(hits.some((c) => c.title.includes('std'))).toBe(true)
  })
  it('returns nothing for empty input', () => {
    expect(lookupSamples('   ', SAMPLE_CARDS)).toEqual([])
  })
})
