import { describe, expect, it } from 'vitest'
import { SAMPLE_CARDS } from './index'

describe('sample cards', () => {
  it('has some', () => {
    expect(SAMPLE_CARDS.length).toBeGreaterThan(0)
  })

  it('are always marked as sample, never proven or verified', () => {
    for (const c of SAMPLE_CARDS) {
      expect(c.status, c.id).toBe('sample')
      expect(c.verifiedBy, c.id).toBe(0)
    }
  })

  it('have every field filled in', () => {
    for (const c of SAMPLE_CARDS) {
      for (const k of ['id', 'fingerprint', 'category', 'title', 'explanation', 'broken', 'fixed', 'gnoVersion'] as const) {
        expect(c[k], `${c.id}.${k}`).toBeTruthy()
      }
    }
  })

  it('use fingerprint keys in the errfp format', () => {
    for (const c of SAMPLE_CARDS) {
      expect(c.fingerprint, c.id).toMatch(/^gno:[a-z]+:[0-9a-f]{8}(\/.+)?$/)
    }
  })

  it('have unique ids and keys', () => {
    expect(new Set(SAMPLE_CARDS.map((c) => c.id)).size).toBe(SAMPLE_CARDS.length)
    expect(new Set(SAMPLE_CARDS.map((c) => c.fingerprint)).size).toBe(SAMPLE_CARDS.length)
  })

  it('do not leak the corpusCase bookkeeping field', () => {
    for (const c of SAMPLE_CARDS) expect(c).not.toHaveProperty('corpusCase')
  })
})
