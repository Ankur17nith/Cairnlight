import { describe, expect, it } from 'vitest'
import { parseSummary, parseUnanswered } from './onchain'

describe('parseSummary', () => {
  it('reads the counts from the realm front page', () => {
    const page = '1 cards, 0 proven on a past or current release, 3 questions. Attestations count for v1\\.8\\.0.'
    expect(parseSummary(page)).toEqual({ cards: 1, proven: 0, questions: 3 })
  })
  it('reads the live page as printed on onyx-1', () => {
    expect(parseSummary('33 cards, 0 proven on a past or current release, 1 questions.')).toEqual({ cards: 33, proven: 0, questions: 1 })
  })
  it('returns null for text it does not know', () => {
    expect(parseSummary('hello')).toBeNull()
  })
})

describe('parseUnanswered', () => {
  it('lists titles and removes markdown escapes', () => {
    const page = '# Waiting for a fix\n\nQuestions nobody has linked a card to yet.\n\n- Why does \\`std\\` not import in a new realm? · 0 linked cards\n- Another one · 1 linked card\n'
    expect(parseUnanswered(page)).toEqual(['Why does `std` not import in a new realm?', 'Another one'])
  })
  it('is empty when there are none', () => {
    expect(parseUnanswered('No unanswered questions.')).toEqual([])
  })
})
