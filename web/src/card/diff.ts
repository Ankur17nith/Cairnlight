export type Row =
  | { kind: 'same'; left: string; right: string }
  | { kind: 'change'; left: string | null; right: string | null }

/**
 * Line diff for the two sides of a card. It finds the longest common run of
 * lines, then pairs each deleted block with the added block that follows so the
 * two columns line up. Cards are capped at 4 KB, so the quadratic table stays small.
 */
export function diffLines(before: string, after: string): Row[] {
  const a = before.split('\n')
  const b = after.split('\n')
  const n = a.length
  const m = b.length
  // lcs[i][j] is the length of the longest common subsequence of a[i:] and b[j:].
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }
  const rows: Row[] = []
  let dels: string[] = []
  let adds: string[] = []
  const flush = () => {
    const k = Math.max(dels.length, adds.length)
    for (let x = 0; x < k; x++) rows.push({ kind: 'change', left: dels[x] ?? null, right: adds[x] ?? null })
    dels = []
    adds = []
  }
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      flush()
      rows.push({ kind: 'same', left: a[i], right: b[j] })
      i++
      j++
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) dels.push(a[i++])
    else adds.push(b[j++])
  }
  while (i < n) dels.push(a[i++])
  while (j < m) adds.push(b[j++])
  flush()
  return rows
}
