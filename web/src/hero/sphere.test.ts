import { describe, expect, it } from 'vitest'
import { project, shade, sphereDots } from './sphere'

describe('sphereDots', () => {
  it('makes n points on the unit sphere', () => {
    const dots = sphereDots(300)
    expect(dots).toHaveLength(300)
    for (const d of dots) expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 9)
  })
  it('spreads them over both hemispheres', () => {
    const dots = sphereDots(300)
    expect(dots.filter((d) => d.y > 0).length).toBe(150)
  })
})

describe('project', () => {
  it('keeps every point inside the box', () => {
    const out = project(sphereDots(200), 1.1, 0.4, 100, 150, 150)
    for (const p of out) {
      expect(Math.hypot(p.sx - 150, p.sy - 150)).toBeLessThanOrEqual(100.0001)
      expect(p.depth).toBeGreaterThanOrEqual(0)
      expect(p.depth).toBeLessThanOrEqual(1)
    }
  })
  it('reuses the output array', () => {
    const dots = sphereDots(10)
    const a = project(dots, 0, 0, 50, 0, 0)
    const b = project(dots, 0.5, 0, 50, 0, 0, a)
    expect(b).toBe(a)
  })
  it('a full turn lands back where it started', () => {
    const dots = sphereDots(20)
    const a = project(dots, 0, 0.3, 80, 0, 0).map((p) => [p.sx, p.sy])
    const b = project(dots, Math.PI * 2, 0.3, 80, 0, 0).map((p) => [p.sx, p.sy])
    a.forEach(([x, y], i) => {
      expect(b[i][0]).toBeCloseTo(x, 6)
      expect(b[i][1]).toBeCloseTo(y, 6)
    })
  })
})

describe('shade', () => {
  const near = { sx: 0, sy: 0, depth: 1 }
  const far = { sx: 0, sy: 0, depth: 0 }
  it('is brighter on the near side', () => {
    expect(shade(near, null, null, 50)).toBeGreaterThan(shade(far, null, null, 50))
  })
  it('glows near the pointer and not far from it', () => {
    expect(shade(far, 0, 0, 50)).toBeGreaterThan(shade(far, 500, 500, 50))
  })
  it('never exceeds 1', () => {
    expect(shade(near, 0, 0, 50)).toBe(1)
  })
})
