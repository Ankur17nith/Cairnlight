/**
 * Address-derived halftone avatars. The same address always gives the same
 * picture: nothing random, nothing stored. The grid is mirrored so it reads as
 * a face, and two of its dots are the eyes, which blink.
 */

export const GRID = 8 // 8 x 8 dots, the left four columns are drawn and the right four mirror them
export const LEVELS = 4 // dot sizes 0 (empty) to 3 (full)
export const TONES = ['accent', 'proven', 'ink'] as const
export type Tone = (typeof TONES)[number]

/** FNV-1a, 32 bit. */
export function hash32(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** xorshift32 seeded from a hash; never returns the same stream for different non-zero seeds. */
function stream(seed: number) {
  let x = seed || 0x9e3779b9
  return () => {
    x ^= x << 13
    x >>>= 0
    x ^= x >>> 17
    x ^= x << 5
    x >>>= 0
    return x
  }
}

export interface Halftone {
  /** GRID rows of GRID dot levels (0 to LEVELS - 1), already mirrored. */
  dots: number[][]
  tone: Tone
  /** Seconds before the first blink, and the gap between blinks. Differs per address. */
  blinkDelay: number
  blinkEvery: number
  /** The two dots that blink, as [row, col]. */
  eyes: [number, number][]
}

export function halftone(address: string): Halftone {
  const h = hash32(address)
  const next = stream(h)
  const half = GRID / 2
  const dots: number[][] = []
  for (let r = 0; r < GRID; r++) {
    const left: number[] = []
    for (let c = 0; c < half; c++) {
      // Dots fade out toward the edge so the shape reads as a head, not noise.
      const edge = Math.abs(r - (GRID - 1) / 2) / GRID + (half - 1 - c) / GRID
      const v = (next() % 1000) / 1000
      left.push(v > 0.15 + edge * 0.9 ? 1 + (next() % (LEVELS - 1)) : 0)
    }
    dots.push([...left, ...[...left].reverse()])
  }
  // Eyes: row 3, one dot either side of the middle, always drawn full so a blink shows.
  const eyeRow = 3
  const eyes: [number, number][] = [
    [eyeRow, half - 2],
    [eyeRow, half + 1],
  ]
  for (const [r, c] of eyes) dots[r][c] = LEVELS - 1
  return {
    dots,
    tone: TONES[h % TONES.length],
    blinkDelay: 1 + (h % 40) / 10, // 1.0 to 4.9 s
    blinkEvery: 4 + ((h >>> 8) % 30) / 10, // 4.0 to 6.9 s
    eyes,
  }
}

/** First and last characters of an address, for people to compare by eye. */
export function shortAddress(a: string): string {
  return a.length <= 14 ? a : `${a.slice(0, 7)}…${a.slice(-4)}`
}
