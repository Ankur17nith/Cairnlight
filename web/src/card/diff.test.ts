import { describe, expect, it } from 'vitest'
import { diffLines } from './diff'

describe('diffLines', () => {
  it('marks identical text as unchanged', () => {
    expect(diffLines('a\nb', 'a\nb').every((r) => r.kind === 'same')).toBe(true)
  })

  it('pairs a replaced line across the two columns', () => {
    const rows = diffLines('x\nold\ny', 'x\nnew\ny')
    expect(rows).toEqual([
      { kind: 'same', left: 'x', right: 'x' },
      { kind: 'change', left: 'old', right: 'new' },
      { kind: 'same', left: 'y', right: 'y' },
    ])
  })

  it('leaves a gap on the short side when lines were only added or removed', () => {
    expect(diffLines('a', 'a\nb')).toEqual([
      { kind: 'same', left: 'a', right: 'a' },
      { kind: 'change', left: null, right: 'b' },
    ])
    expect(diffLines('a\nb', 'a')).toEqual([
      { kind: 'same', left: 'a', right: 'a' },
      { kind: 'change', left: 'b', right: null },
    ])
  })

  it('rebuilds both inputs from the rows', () => {
    const before = 'package t\n\nimport "std"\n\nfunc F() {\n\tcrossing()\n}'
    const after = 'package t\n\nimport "chain"\n\nfunc F(cur realm) {\n}'
    const rows = diffLines(before, after)
    const left = rows.flatMap((r) => (r.left === null ? [] : [r.left])).join('\n')
    const right = rows.flatMap((r) => (r.right === null ? [] : [r.right])).join('\n')
    expect(left).toBe(before)
    expect(right).toBe(after)
  })
})
