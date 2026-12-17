# Changelog

All notable changes. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). 

## [Unreleased]

### Added

- The demo video's link (https://youtu.be/GJI1iYV8spo) on the site, as a button under the headline and in the footer, and at the top of the README.

### Changed

- `docs/submission.md` and `docs/STATUS.md` record the submission, the video and the missing mainnet deployment.
- The top bar stays on one line at every width. On phones up to 440px the logo shows only its mark and the buttons are tighter; the section links hide below 860px instead of 760px, and header buttons never wrap. Before, at 375px the theme and wallet buttons broke onto two lines, and at about 800px all three did.

## [0.1.1] - 2026-12-17

### Changed

- The demo video drops the "not done yet" scene and runs 2:37; the known limits stay in the README.
- `bench run` waits out rate limits and server errors (up to 8 retries, honouring a "try again in" hint) and marks tasks the API failed on as `errored`, with the run flagged `stopped: errors`, instead of counting them as model failures. Found when the first Groq run recorded every 429 as a failed task.
- The Ask form and the vote panel now show a lasting result in the page (posted, or not sent and why) instead of only a 5-second toast, clear the form after a successful send, and show "Waiting for your wallet…" on the button. A new "On the chain now" panel reads the realm's counts and open questions from onyx-1 and refreshes after a send. Found by trying the live site with a real wallet.
- Site texts that said nothing was deployed were updated; the footer says the card list still reads local files. The Ask section, the fixes list, the toolkit note, the verifiers note and the FAQ answer "Is anything live on the chain?" now say what is on onyx-1 and what the site still reads locally.

### Added

- `video/`: the demo video's script and everything that builds it (scenes drawn in a browser frame by frame, the site recorded frame by frame, a local open-source voice, generated music, ffmpeg assembly with captions).

## [0.1.0] - 2026-12-17

First tagged release. Pre-alpha: tested on a local node, not deployed.

### Added

- **Error fingerprinting** (`p/errfp`): normalizes `gno` output and derives stable IDs of the form `gno:<category>:<hash>/<subject>` from 2,367 message templates extracted from Gno v1.8.0 and Go's type checker. A byte-for-byte copy runs inside the Gno VM (`gno/p/errfp/v0`), checked against the Go version on 80 inputs. Coverage is measured in `docs/fingerprint-coverage.md`.
- **The realm** (`gno/r/cairnlight/v0`): cards, questions and links; the proof protocol (two matching attestations from non-authors, a 1 GNOT stake, slashing, pull payments); votes, accepted answers and reputation; per-address rate limits; proof-bounties that pay out when a card is proven; per-release drift runs; benchmark results; declared hunter agents with posted, proven and earned counts; gnoweb pages for all of it; JSON read functions for the CLI.
- **The CLI** (`cmd/cairnlight`): `why`, `post`, `attest`, `verify`, `seed`, `matrix`, `mcp`, `bench`, `hunt`. Reads go over JSON-RPC; writes go through `gnokey`, so the program never holds a key. `verify` runs a card in a throwaway module with a scrubbed environment, a timeout and a gas cap.
- **36 starter cards** (`cards/`), each proven on Gno v1.8.0; four are bugs in v1.7.1 that v1.8.0 fixed. `make matrix` compares two releases.
- **MCP server** (`cairnlight mcp`) with `cairnlight_diagnose`, `cairnlight_search` and `cairnlight_verify`: a proven-only filter, trust labels, and card text returned only as data.
- **Cairnlight-Bench**: 20 tasks, three arms, scoring by `gno test`, a token budget, a realm function and page. The harness talks to Anthropic's Messages API or to any OpenAI-compatible server, including a local one, so no particular provider is needed. First model run 2026-12-17: `openai/gpt-oss-120b`, 19 of 20 with and without cards, no difference shown (see docs/bench.md).
- **Hunter agent** (`cairnlight hunt`): reads open bounties, drafts a card, verifies it locally against the bounty's exact fingerprint, then submits.
- **The site** (`web/`): lookup, cards with side-by-side diffs, proof timeline, drift slider, verifier avatars, benchmark section, toolkit, wallet layer (Adena or a copyable `gnokey` command), Ask form, FAQ. Lighthouse 94 to 96 mobile and 100 desktop; axe-core reports no violations in both themes at desktop and phone width.
- Measured gas and storage deposit per call on a local node (`docs/measurements.md`).
- Project files: `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `NOTICE.md`, issue and pull-request templates, CODEOWNERS, Dependabot, CI, CodeQL and a secret-scan workflow.

### Changed

- The benchmark and hunter accept `-api openai -api-base URL` for any OpenAI-compatible provider; the key comes from `LLM_API_KEY` (or `-key-env`) and is not needed for a local server.

### Removed


### Security

- The Go MCP SDK moved from 1.1.0 to 1.9.1 (two published advisories, GO-2026-5771 and GO-2026-4773), and the module now requires Go 1.25. CI builds with Go 1.26 and runs govulncheck, CodeQL and a secret scan.

### Removed

- Internal planning notes, competitor research and a study of another site's design, which did not belong in a project repository.

### Known issues

- `PostCard` splits its fingerprints argument on commas, so a fingerprint containing a comma is rejected (found on onyx-1: the `init-with-arguments`, `shadowed-const-crash` and `unexported-field` cards). Needs a new realm version.

### Known limits

See the README. Nothing is deployed on a public chain, the site and the MCP server read local cards rather than the realm, and the proof protocol does not resist colluding verifiers.
