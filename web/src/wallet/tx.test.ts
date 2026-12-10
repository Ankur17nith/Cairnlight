import { describe, expect, it } from 'vitest'
import { askMessage, gnokeyAsk, validAskError, explainError, gnokeyVote, shortAddr, validCardId, voteMessage } from './tx'

describe('wallet tx helpers', () => {
  it('accepts only plain positive card ids', () => {
    for (const ok of ['1', '42', ' 7 ']) expect(validCardId(ok)).toBe(true)
    for (const bad of ['', '0', '-1', '1.5', 'abc', '1e3', '12345678901234567']) expect(validCardId(bad)).toBe(false)
  })
  it('builds the message Adena signs', () => {
    expect(voteMessage('g1abc', 'gno.land/r/ns/cairnlight/v0', '5', true)).toEqual({
      type: '/vm.m_call',
      value: { caller: 'g1abc', send: '', pkg_path: 'gno.land/r/ns/cairnlight/v0', func: 'Vote', args: ['5', 'true'] },
    })
    expect(voteMessage('g1', 'r', '5', false).value.args).toEqual(['5', 'false'])
  })
  it('builds a gnokey command that quotes its arguments', () => {
    const c = gnokeyVote("gno.land/r/n'x/v0", '5', true, 'https://rpc.example')
    expect(c).toContain("-pkgpath 'gno.land/r/n'\\''x/v0'")
    expect(c).toContain('-func Vote')
    expect(c).toContain("-args '5' -args true")
    expect(c).toContain('-broadcast YOUR_KEY_NAME')
  })
  it('shortens addresses', () => {
    expect(shortAddr('g1abcdefghijklmnopqrstuvwxyz0123')).toBe('g1abcde…0123')
    expect(shortAddr('g1abc')).toBe('g1abc')
  })
  it('explains the documented Adena errors in words', () => {
    expect(explainError({ type: 'TRANSACTION_REJECTED' })).toMatch(/nothing was sent/)
    expect(explainError({ type: 'NOT_CONNECTED' })).toMatch(/Connect/)
    expect(explainError({ type: 'TRANSACTION_FAILED', message: 'no such card' })).toMatch(/no such card/)
    expect(explainError({ type: 'WEIRD' })).toMatch(/WEIRD/)
    expect(explainError(new Error('boom'))).toMatch(/boom/)
  })
  it('builds an Ask call and checks the error text', () => {
    expect(validAskError('')).toBe(false)
    expect(validAskError('x'.repeat(513))).toBe(false)
    expect(validAskError('main.gno:1:1: undefined: x')).toBe(true)
    const m = askMessage('g1', 'r', ' t ', ' err ', ' b ')
    expect(m.value.func).toBe('Ask')
    expect(m.value.args).toEqual(['t', 'b', 'err', '', ''])
    const c = gnokeyAsk('r', "it's", 'e', '', 'https://rpc')
    expect(c).toContain("-args 'it'\\''s'")
    expect(c).toContain("-args '' -args ''")
  })
})
