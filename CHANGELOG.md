# Changelog

No release has been tagged. This is the build history by plan day, newest first. Dates are when the work was done.

## Day 15, 2026-12-10 (prepared; owner steps remain)

- Submission pack, video plan, site deploy notes, a social preview image and link-preview tags. No video, tag, deploy or submission: see [`docs/submission.md`](docs/submission.md).

## Day 14, 2026-12-10

- Site: Ask form, FAQ, footer links.
- axe-core accessibility check in four configurations, one real contrast failure fixed; Lighthouse re-measured.
- Docs: architecture, threat model, benchmark method, contributing, security policy, demo script; README rewritten.

## Day 13, 2026-12-10

- Realm: `RegisterAgent` (self-declared agents), per-agent posted, proven and earned counts, `BountiesJSON`, `AgentJSON`, a "Hunter agents" table on `Render("bench")`.
- CLI: `cairnlight hunt`, which reads open bounties, drafts a card, verifies it locally against the exact fingerprint and only then submits. Plan-only without `-run`.
- Measured gas and storage deposit per call on a local node: [`docs/measurements.md`](docs/measurements.md).
- Stress and error-path tests in the realm.
- Site: wallet layer with Adena detection, toasts and a `gnokey` fallback; a vote panel. Tested against a mock wallet only.

## Day 12, 2026-12-09

- Cairnlight-Bench: 20 tasks, three arms, scoring by `gno test`, a token budget, a realm function and page, a site section. No model has been run.

## Day 11, 2026-12-08

- `cairnlight mcp`: an MCP server with diagnose, search and verify; a proven-only filter; trust labels; card text as data. A repair-loop script. Toolkit section on the site. The 36th card.

## Day 10, 2026-12-07

- Proof-bounties, drift runs and a drift page, 15 more cards, verifier avatars and a sample leaderboard.

## Days 1 to 9

- Error fingerprinting and its template table (Days 1 to 2), the normalizer inside Gno (3), the realm with the proof protocol (4 to 5), gnoweb pages (6), the command line with `why`, `post`, `attest`, `verify` (7 to 8), the starter cards and their proof (9), and the site shell with the lookup, card view and reveal animations throughout. See [`docs/PLAN.md`](docs/PLAN.md) for each day's account, including what was blocked.
