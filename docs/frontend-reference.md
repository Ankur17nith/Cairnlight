# Frontend: design spec and animation map

Reference: nearhackathon.com. Studied 2026-11-27 (view-only: public HTML, CSS, JS and scroll screenshots).
Nothing is built yet. This is the spec FE-1…FE-16 will follow.

## What the reference actually is

- **Next.js** site with **no GSAP, Lenis or Three.js.** Every effect is custom CSS keyframes, a 2D `<canvas>`, `IntersectionObserver` and a few `requestAnimationFrame` loops. 22 keyframes in total.
- Retro-terminal / pixel language: **IBM Plex Mono** body, **Pixelify Sans** for dot-matrix numerals, **zero border radius**, thin 1px rules, `[ 01 / DFI ]` style index labels, ASCII corner brackets.
- Light "paper" theme and a dark theme, switched with `data-theme`; theme and intro state remembered in `localStorage`; 10 `prefers-reduced-motion` checks.
- Page order: boot screen → hero with sphere → scrolling tape → at-a-glance numbers → tracks grid → process timeline → project list → judges → ecosystem → toolkit → apply form → FAQ.

**Takeaway:** nothing here needs a heavy animation library. We won't use one either, which keeps the bundle small.

## Rules for borrowing

I reproduce the **techniques and structure**. I don't copy their code, art, copy, logo, fonts' arrangement or palette values, and I don't use any third-party characters (their judge grid uses cartoon portraits; we won't). Cairnlight gets its own palette, icons and words. Fonts used are open-licence (IBM Plex Mono, Pixelify Sans, both OFL).

## Every animation, mapped to Cairnlight

| # | In the reference | What it does | Cairnlight version | How |
|---|---|---|---|---|
| 1 | **Boot screen** (`boot-bar`, `boot-failsafe`, fade .26s, "Skip intro") | Full-screen glyph grid fills, equaliser bars pulse, then fades out; hard failsafe hides it at 8 s | Grid fills with fragments of real Gno errors and `gno:…` fingerprints, resolves into the cairn mark. Under 2.5 s, **Skip**, once per session | CSS overlay + one `<canvas>` or span grid; failsafe via `animation-delay`; `sessionStorage` flag |
| 2 | **Hero sphere** (`.sphere-canvas`, pointer drag, **Pause** button, floating letters, corner brackets, pager dots) | Dotted 3D sphere you can drag; letters cycle | Sphere of ~900 points on a Fibonacci lattice, each point a glyph. **The cursor is the light:** points within a radius glow amber. Drag rotates. Pause button. Cycling labels are real fingerprints (`gno:stdlib-missing:std`) | Canvas 2D, DPR capped at 2, `ResizeObserver`, pause when off-screen or tab hidden |
| 3 | **Signal tape** (`tape` translateX −50%, separators) | Infinite marquee of slogans | Tape of live facts: "PASTE THE ERROR · GET A FIX THAT RAN · v1.8.0 · N CARDS PROVEN…" fed from chain | Duplicated track, CSS `translateX` loop, pauses on hover |
| 4 | **Dot-matrix big number** (`$250,000`, `bits` flicker .12↔.65) | Pixel-font numerals that shimmer | Big counters: cards proven, verifiers, errors fingerprinted, gas of a fix | Pixelify Sans, per-digit `bits` delay, count-up on first reveal |
| 5 | **Section reveal** (`.reveal`: opacity .22→1, translateY 14px→0, .6 s) | Headings fade up when scrolled into view; last words coloured | Same on every heading, plus stagger for lists | One `IntersectionObserver` hook, `data-reveal` |
| 6 | **Index labels** (`[ 01 / DFI ]`, `00 / HACKATHON INFO`) | Mono section tags | `[ 01 / ERR ]`, `[ 02 / PRF ]`, `[ 03 / DFT ]`… | Component |
| 7 | **Tracks grid** with animated pixel icons (`pixel`, `pixel-wave`, `signal`) | Dot-matrix icon per card pulses/ripples | One card per **error class** (stdlib, crossing, banker, avl, gas, tx-decode…) with its own dot-matrix icon, fingerprint, proven count, tags | Icons are tiny 12×12 bit-maps rendered as CSS grid dots; wave via `animation-delay` by index |
| 8 | **Process timeline** (4 steps, top accent bar, numerals) | Four numbered stages | **PASTE > FINGERPRINT > PROVE > SHIP** | Static + reveal; bar fills on scroll |
| 9 | **Project list** (`projects_arrive`, `projects_loading` pulse, pagination "1 / 307") | Rows slide in; skeleton pulses while loading | Live feed of fix cards from the chain: skeleton rows pulse, rows arrive staggered, paged, searchable | `vm/qrender` + `vm/qeval`; skeleton while fetching |
| 10 | **Judges grid** (`glance`, `naturalWink`, `softSmile`: idle micro-animations) | Portraits that blink and look around | **Verifiers:** deterministic halftone avatars generated from each address, with idle blink/glance. No faces, no characters | Canvas/SVG identicon from address hash, random-interval blink |
| 11 | **Ecosystem cards** with link row | Logos and Website/Docs/Git links | "Works with": gnoweb, gno-mcp, Adena, Claude Code, Cursor, GitHub Actions | Static cards |
| 12 | **Toolkit** (huge dot-matrix logo, `bits` pulse, "Download HACKATHON.md") | Logo formed from dots, buttons | Cairnlight mark in dots; **Download CAIRNLIGHT.md** (agent skill) + install blocks with copy buttons | Reuse dot renderer |
| 13 | **FAQ accordion** (`answer-in`: opacity+translateY −5 px, `aria-expanded`) | Answers drop in | FAQ about proofs, drift, safety | Accessible disclosure |
| 14 | **Apply form** | Labelled inputs, hints, disabled submit | "Ask" form: error text, tags, then Adena or the `gnokey` command | Form + wallet helper |
| 15 | **Cookie banner** (`slide-in`) | Toast slides in from the bottom | We set no cookies and run no analytics, so no banner. The same slide-in is reused for **wallet / transaction toasts** | Toast component |
| 16 | **Header** (`logo-signal` flicker, nav, theme toggle, Submit CTA) | Logo flickers like a signal | Cairnlight mark flickers like a lamp; theme toggle; "Ask" CTA | CSS keyframe, `data-theme` + `localStorage` |
| 17 | **Scan line** (`scan` sweep) | Bar sweeps across an element | Sweeps across a fix card while it's **verifying**, and across the proof strip | CSS |
| 18 | **Cursor blink** (`cursor`) | Terminal caret | Caret in the error input and boot text | CSS |
| 19 | **Spinner** (`spin`), **bits**, **pixel** | Loading and ambient flicker | Loading states and ambient dot shimmer | CSS |
| 20 | **Pixel-grid background** | Faint grid behind the hero | Same, subtle | CSS gradients |
| 21 | **Countdown** | Timer to hackathon dates | Live block height + "last verified N s ago" + next Gno release check | Polling hook |
| 22 | **Anchor scrolling** (`scrollIntoView`) | Smooth jumps from the nav | Same | `scroll-behavior` + `scrollIntoView` |

**Not in the reference, and I'm not adding:** parallax libraries, WebGL, smooth-scroll hijacking. The reference scrolls natively and so will we.

## Accessibility and performance rules (apply to every animation)

- `prefers-reduced-motion`: no boot screen, sphere drawn once and static, tape paused, reveals instant, counters jump to final value.
- Every animated control has a **Pause** or **Skip**.
- Focus rings visible, all interactive parts keyboard-reachable, `aria-expanded` on accordions, text contrast ≥ 4.5:1 in both themes.
- Canvas loops stop when off-screen (`IntersectionObserver`) or tab hidden (`visibilitychange`).
- Budget: JS ≤ 150 KB gzip, LCP < 2 s on a mid-range phone, CLS ≈ 0. Measured with Lighthouse and recorded in the README, whatever the number is.

## Design tokens (original to Cairnlight)

| Token | Night (default) | Day |
|---|---|---|
| `--bg` | `#0e1116` | `#efe8d6` |
| `--card` | `#151a21` | `#f6f0e0` |
| `--line` | `#2a313b` | `#cfc4a8` |
| `--ink` | `#e8e2d0` | `#2b2a24` |
| `--muted` | `#8d9487` | `#6d6556` |
| `--accent` (lamp amber) | `#ffb340` | `#c4670a` |
| `--accent-ink` (small text, button fills) | `#ffb340` | `#9c4d00` |
| `--proven` | `#5fd6c1` | `#1f7a5c` |
| `--danger` | `#ff6b5e` | `#b53124` |
| radius | 0 | 0 |

`--accent` is for the logo and large type (3:1 is enough). Anything small or on a button uses `--accent-ink`: on the day background `#c4670a` is only 3.25:1, which fails WCAG for body-size text.

Type: IBM Plex Mono (UI, code), Pixelify Sans (numerals, labels). Spacing on a 4 px grid. Default theme follows `prefers-color-scheme`.

## Page structure

```
[boot screen]  → skip
HEADER   cairnlight mark · cards · drift · bench · docs · [theme] [Ask ↗]
HERO     sphere + "Paste the error. Get a fix that was actually run."  [ error input▌ ] [find fix]
TAPE     live facts marquee
00 / AT A GLANCE      dot-matrix counters + current Gno version + block height
01 / ERROR CLASSES    grid of animated icon cards
02 / HOW IT PROVES    PASTE > FINGERPRINT > PROVE > SHIP
03 / DRIFT            v1.7.1 → v1.8.0 scrubber: stopped working / new errors / still fine
04 / LIVE FIX CARDS   feed, search, pages; card page = side-by-side diff + proof strip
05 / VERIFIERS        halftone avatar grid, leaderboard
06 / AI BENCH         pass@1 with vs without Cairnlight (empty until measured)
07 / TOOLKIT          CLI + MCP install, CAIRNLIGHT.md download
08 / ASK              form → Adena or gnokey command
FAQ · FOOTER
```

## Data and stack

Vite + React 18 + TypeScript, plain CSS (variables + keyframes), `@fontsource` fonts, `diff` for the card view, `@gnolang/gno-js-client` (or direct ABCI JSON-RPC) for reads, `window.adena` for signing with the `gnokey` command as fallback. No backend. Static hosting. A fixtures layer lets the UI run before the realm is deployed.

## Cut line (if time runs short)

First to drop: FE-11 verifier avatars, then the drift scrubber's animation (keep the static table), then the boot screen. Never drop: lookup, fix card, reduced-motion support.
