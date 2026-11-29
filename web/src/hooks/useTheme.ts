import { useCallback, useState } from 'react'

export type Theme = 'night' | 'day'

const read = (): Theme =>
  document.documentElement.getAttribute('data-theme') === 'day' ? 'day' : 'night'

/** Theme is applied to <html data-theme> by a script in index.html before first paint. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(read)
  const toggle = useCallback(() => {
    const next: Theme = read() === 'night' ? 'day' : 'night'
    document.documentElement.setAttribute('data-theme', next)
    try {
      localStorage.setItem('cl-theme', next)
    } catch {
      /* private mode: the toggle still works for this visit */
    }
    setTheme(next)
  }, [])
  return { theme, toggle }
}
