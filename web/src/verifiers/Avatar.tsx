import { halftone, GRID, LEVELS } from './avatar'

const CELL = 8
const MAX_R = CELL / 2 - 0.4

/**
 * The avatar for one address. It is decoration: the address is in the text
 * next to it, so the image has an empty alt-equivalent (aria-hidden).
 */
export function Avatar({ address, size = 40 }: { address: string; size?: number }) {
  const h = halftone(address)
  const eye = new Set(h.eyes.map(([r, c]) => `${r}:${c}`))
  return (
    <svg
      className={`avatar tone-${h.tone}`}
      width={size}
      height={size}
      viewBox={`0 0 ${GRID * CELL} ${GRID * CELL}`}
      aria-hidden="true"
      focusable="false"
      style={{ ['--blink-delay' as string]: `${h.blinkDelay}s`, ['--blink-every' as string]: `${h.blinkEvery}s` }}
    >
      {h.dots.flatMap((row, r) =>
        row.map((lvl, c) =>
          lvl === 0 ? null : (
            <circle
              key={`${r}:${c}`}
              className={eye.has(`${r}:${c}`) ? 'eye' : undefined}
              cx={c * CELL + CELL / 2}
              cy={r * CELL + CELL / 2}
              r={(MAX_R * lvl) / (LEVELS - 1)}
            />
          ),
        ),
      )}
    </svg>
  )
}
