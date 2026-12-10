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

## After FE-2 (2026-11-30)

Measured the same way, after adding the chain client and the live chip. Each figure is a single run.

| | Performance | Accessibility | Best practices | SEO | CLS | LCP |
|---|---|---|---|---|---|---|
| Mobile | 99 | 100 | 100 | 100 | 0.015 | 1.7 s |
| Desktop | 100 | 100 | 100 | 100 | 0.005 | 0.4 s |

JS is 49.6 kB gzipped (up from 47.8 kB), CSS 9.9 kB.

### A regression this caught

The first re-measure after FE-2 scored **87 on mobile, with a layout shift of 0.242**, three runs in a row. The first baseline had been 99 and 0.001.

I first suspected the new chip, which changes text when the chain answers. Measuring showed the headline didn't move at all between the "connecting" and "live" states, at phone or desktop width. The real cause, found by recording the browser's own layout-shift entries on a throttled load (`scripts/web-layout-shift.cjs`):

- In the fallback font the three status chips wrapped onto two lines. When Pixelify Sans loaded they fit on one, so the headline, paragraph, buttons and sample box all jumped up 35 px together.
- The first baseline passed only because its chips were short enough to fit on one line even in the fallback font. The longer "connecting to onyx-1…" text tipped it over.

The fix doesn't depend on which font is showing: chips can't wrap inside themselves, and on narrow screens the row reserves the height of two lines. Layout shift went from 0.242 to 0.015. The 0.015 left is one chip moving from the second row to the first when the font arrives; nothing below it moves.

The lesson for the animation work: the first paint uses a fallback font, so anything whose wrapping depends on text width needs its space reserved. Re-run `scripts/web-layout-shift.cjs` after FE-3 and FE-4.

## After FE-3, the boot screen (2026-12-01)

Measured with the intro playing, which is what a first visit sees (Lighthouse starts every run with an empty session). Each figure is a single run.

| | Performance | Accessibility | Best practices | SEO | CLS | LCP | TBT | Speed Index |
|---|---|---|---|---|---|---|---|---|
| Mobile | 100 | 100 | 100 | 100 | 0.015 | 1.4 s | 20 ms | 2.4 s |
| Desktop | 100 | 100 | 100 | 100 | 0.004 | 0.4 s | 0 ms | 1.0 s |

JS is 52.4 kB gzipped (up from 49.6 kB: the intro code, its 66 text fragments and the mark's pixel grid), CSS 10.3 kB.

The intro costs one thing you can see in these numbers: **mobile Speed Index went from 1.5 s to 2.4 s**, and total blocking time from 0 to 20 ms. Speed Index measures how soon the page looks finished, and for about 2.5 seconds a first-time visitor is looking at the overlay instead. It still scores 100, but it is a real cost, which is why the intro plays once per session, has a Skip button, and doesn't run at all under reduced motion. Layout shift is unchanged at 0.015, since the overlay is fixed-position and moves nothing.

Why it stays cheap: each character is drawn once, as it appears, onto a canvas that is never redrawn; the dimming is a CSS opacity change on that canvas; the mark is a second small canvas. There is no per-frame full redraw.

`scripts/web-boot-check.cjs` runs 14 checks in a real browser: the intro appears on a first visit, locks scroll and makes the page behind it inert, removes itself (2.8 s here), releases both afterwards, doesn't replay on reload, gives the Skip button focus, Skip and Escape both work (about 0.3 s), reduced motion never shows it, and with the script frozen the CSS failsafe still hides it by 8.8 s. It saves frames at four stages to look at.

## After FE-4, the hero (2026-12-01)

Sphere and input added; the intro still plays on a fresh session. Single runs.

| | Performance | Accessibility | Best practices | SEO | CLS | LCP | TBT |
|---|---|---|---|---|---|---|---|
| Mobile | 100 | 100 | 100 | 100 | 0.015 | 0.8 s | 70 ms |
| Desktop | 100 | 100 | 100 | 100 | 0.015 | 0.2 s | 0 ms |

JS is 54.3 kB gzipped (from 52.4 kB), CSS 10.9 kB. Mobile total blocking time rose from 20 ms to 70 ms, which is the sphere's first draw of 720 dots; still well under the 200 ms that starts to matter. Layout shift is unchanged: the canvas sits in an `aspect-ratio: 1` box, so it reserves its space before it draws.

The sphere is one canvas redrawn each frame (720 small rectangles, far to near). In headless Chromium it ran at 61 frames per second. It stops in four cases, each checked in `scripts/web-hero-check.cjs`: Pause, scrolled out of view, tab hidden, and reduced motion (one still frame, no loop, no Pause button). I did not measure it on a real mid-range laptop or phone, so "steady 60 fps" from the plan is only shown for headless desktop.

## After FE-5 and FE-6, the tape, counters and reveals (2026-12-02)

Intro playing, single runs.

| | Performance | Accessibility | Best practices | SEO | CLS | LCP | TBT | Speed Index |
|---|---|---|---|---|---|---|---|---|
| Mobile | 100 | 100 | 100 | 100 | 0.015 | 0.8 s | 90 ms | 2.2 s |
| Desktop | 100 | 100 | 100 | 100 | 0.015 | 0.2 s | 0 ms | 1.0 s |

JS is 55.6 kB gzipped (from 54.3 kB), CSS 11.2 kB. The first desktop run scored 98 with a CLS of 0.083, from a shift of the hero block; I ran it three more times and got CLS 0.015, 0.015 and 0.003, and I don't know what caused the first, so treat 0.015 as typical and the one bad run as unexplained.

Scrolling the whole page adds no layout shift: reveals change only opacity and transform, and the counters are laid out at their final width and draw fewer dots while counting, so the box never resizes. `scripts/web-reveal-check.cjs` checks this, that every section reveals once and stays revealed, that a counter really climbs (19, 46, 61 dots as it counts), that the anchor link lands the section under the 56 px header, and that reduced motion and a page with scripting off hide nothing.

## After FE-7, the categories grid (2026-12-03)

Intro playing, single runs.

| | Performance | Accessibility | Best practices | SEO | CLS | LCP | TBT | Speed Index |
|---|---|---|---|---|---|---|---|---|
| Mobile | 99 | 100 | 100 | 100 | 0.015 | 0.8 s | 130 ms | 2.1 s |
| Desktop | 100 | 100 | 100 | 100 | 0.005 | 0.3 s | 0 ms | 1.0 s |

JS is 56.8 kB gzipped (from 55.6 kB). Mobile total blocking time went from 90 ms to 130 ms, which cost one point of performance; I have not looked into what part of the page does it. The grid is below the fold and reveals on scroll, so it adds nothing to the first paint.

## Re-measured on 2026-12-10 (after the wallet layer, Ask form and FAQ)

Production build, `vite preview`, Lighthouse 12.8.2, headless Chromium, default throttling, first-visit intro playing. Single runs, so read them as a range.

| | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| Mobile, run 1 | 94 | 100 | 100 | 100 | 1.6 s | 270 ms | 0.017 |
| Mobile, run 2 | 96 | | | | 2.1 s | 140 ms | 0.017 |
| Mobile, run 3 | 96 | | | | 2.2 s | 90 ms | 0 |
| Desktop | 100 | | | | 0.5 s | 0 ms | 0.015 |

Mobile performance moved from 99 to 100 earlier to 94 to 96 now. TBT is what changed, and it varies a lot between runs on this machine, so I would not blame any one feature without a controlled comparison, which I have not done. JS is 68,956 bytes gzip in the main chunk plus 5,016 for the seed cards, against the 150 KB budget (it was about 65.5 KB before the wallet layer, Ask form and FAQ are the difference).

Accessibility: `scripts/web-a11y-check.cjs` runs axe-core 4.10.2 (WCAG 2 A/AA, 2.1 A/AA and best-practice rules) over the full page in night and day themes at 1280 and 375 px. It found one real problem on the first run (the notes under the vote panel were faded with `opacity`, 5 nodes failing contrast in the day theme); fixed, and all four combinations now report no violations. axe finds roughly a third of accessibility problems at most. I have not tested with a screen reader.

Dependencies: `npm audit --omit=dev` reports 0 vulnerabilities. `npm audit` reports 6 in the dev tooling (vitest, esbuild and the dev server), none shipped to the browser. I have not upgraded them because the fixes are breaking-version bumps of the test runner.
