export interface Dot {
  x: number
  y: number
  z: number
}

export interface Projected {
  sx: number
  sy: number
  /** depth in [0, 1]; 1 is the near side */
  depth: number
}

/** n points spread evenly over a unit sphere (Fibonacci lattice). */
export function sphereDots(n: number): Dot[] {
  const out: Dot[] = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n
    const r = Math.sqrt(1 - y * y)
    const a = golden * i
    out.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r })
  }
  return out
}

/** Rotate about Y then X, then project orthographically into a box of radius `radius` around (cx, cy). */
export function project(dots: Dot[], yaw: number, pitch: number, radius: number, cx: number, cy: number, into: Projected[] = []): Projected[] {
  const cyaw = Math.cos(yaw), syaw = Math.sin(yaw)
  const cp = Math.cos(pitch), sp = Math.sin(pitch)
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i]
    const x1 = d.x * cyaw + d.z * syaw
    const z1 = -d.x * syaw + d.z * cyaw
    const y2 = d.y * cp - z1 * sp
    const z2 = d.y * sp + z1 * cp
    const p = into[i] ?? (into[i] = { sx: 0, sy: 0, depth: 0 })
    p.sx = cx + x1 * radius
    p.sy = cy + y2 * radius
    p.depth = (z2 + 1) / 2
  }
  return into
}

/** Brightness 0..1 for a dot: its depth, plus a glow when the pointer is within `reach` pixels. */
export function shade(p: Projected, px: number | null, py: number | null, reach: number): number {
  let b = 0.18 + 0.5 * p.depth
  if (px !== null && py !== null) {
    const dx = p.sx - px, dy = p.sy - py
    const d = Math.sqrt(dx * dx + dy * dy)
    if (d < reach) b += (1 - d / reach) * 0.6
  }
  return b > 1 ? 1 : b
}
