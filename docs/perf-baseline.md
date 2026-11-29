# Site performance baseline

Measured 2026-11-29 on the FE-1 shell (header, hero, eight empty sections, footer), before any animation work. Each number is a single Lighthouse 12.8.2 run against `vite preview` of the production build, headless Chromium, default simulated throttling. They are a starting point to compare against, not a promise.

| | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Mobile | 99 | 100 | 100 | 100 |
| Desktop | 100 | 100 | 100 | 100 |

| Mobile metric | Value |
|---|---|
| Largest contentful paint | 1.5 s and 1.8 s in two runs |
| Total blocking time | 10 ms |
| Cumulative layout shift | 0.001 |
| JS shipped | 47.8 kB gzipped (budget: 150 kB) |
| CSS shipped | 9.6 kB gzipped |

LCP moved by 0.3 s between two identical runs, so treat anything under about half a second of difference as noise.

## What the first run found

The first run scored accessibility 95 and SEO 92. Three real problems, all fixed before this baseline:

1. **Contrast in the day theme.** The logo amber `#c4670a` is only 3.25:1 on the paper background; small text needs 4.5:1. Text and button fills now use `--accent-ink` (`#9c4d00`, 4.94:1 on paper, 5.68:1 for cream text on it). The logo keeps its brighter amber, since graphics only need 3:1.
2. **Theme button name.** Its accessible name ("Switch to day theme") didn't contain its visible text ("[ NIGHT ]"). It now reads "Night theme, switch to day".
3. **No `robots.txt`.** The dev server answered with the HTML page, which Lighthouse reads as an invalid file. Added a real one.

## Reproducing

```bash
cd web && npm ci && npm run build && npx vite preview --port 4173
# in another shell
CHROME_PATH=/path/to/chromium npx lighthouse@12 http://localhost:4173/ \
  --chrome-flags="--headless --no-sandbox" --only-categories=performance,accessibility,best-practices,seo
```

Add `--preset=desktop` for the desktop run. One informational item remains ("network dependency tree": the font files load after the CSS); it doesn't affect any score.

## Budget for the rest of the site

JS stays at or under 150 kB gzipped and layout shift near zero. Re-measure after FE-3 (boot screen) and FE-4 (hero sphere), which are the first two things likely to cost something.
