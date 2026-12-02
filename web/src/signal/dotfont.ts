/** A 5x7 dot-matrix font for digits and the thousands comma. Each glyph is 7 rows of 5 bits, top row first. */
export const GLYPH_W = 5
export const GLYPH_H = 7

const ROWS: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ',': ['00000', '00000', '00000', '00000', '00000', '00100', '01000'],
}

export function glyph(ch: string): string[] | undefined {
  return ROWS[ch]
}

export interface Cell {
  x: number
  y: number
}

function slotWidth(ch: string): number {
  return ch === ',' ? 2 : GLYPH_W
}

/**
 * Lit dots of a string, left to right, one blank column between glyphs.
 * `like` is a string with the same slots (for example the final number while
 * the current one is still counting up): a space in `text` leaves its slot
 * empty and takes the width of the matching slot in `like`, so the whole thing
 * is always as wide as `like` and nothing moves.
 */
export function layout(text: string, like: string = text): { cells: Cell[]; width: number } {
  const cells: Cell[] = []
  let x = 0
  const slots = Math.max(text.length, like.length)
  const t = text.padStart(slots, ' ')
  const l = like.padStart(slots, ' ')
  for (let i = 0; i < slots; i++) {
    const ch = t[i]
    const g = ROWS[ch]
    const w = slotWidth(ROWS[l[i]] ? l[i] : ch)
    if (g) {
      const off = ch === ',' ? 2 : 0 // the comma sits in the middle columns of its glyph
      g.forEach((row, y) => {
        for (let c = 0; c < GLYPH_W; c++) if (row[c] === '1') cells.push({ x: x + c - off, y })
      })
    }
    if (g || ROWS[l[i]]) x += w + 1
  }
  return { cells, width: Math.max(0, x - 1) }
}

/** Ease-out for the count-up: fast at first, settling on the target. t is 0..1. */
export function easeOut(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t
  return 1 - Math.pow(1 - c, 3)
}

export function format(n: number): string {
  return Math.round(n).toLocaleString('en-US')
}
