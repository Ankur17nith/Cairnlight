# Submission pack

Prepared 2026-12-10. **Submitted on DoraHacks by the owner on 2026-12-17**, before the 2026-12-18 01:00 UTC close. Releases `v0.1.0` and `v0.1.1` are tagged on GitHub. Demo video: https://youtu.be/GJI1iYV8spo

## Rules check, against what exists today

The rules as I understood them. I could not re-read the official page from this environment, so check this list against the hackathon page before submitting.

| Rule | State | What is needed |
|---|---|---|
| Deployed on onyx-1, with the link | Met on 2026-12-17: `gno.land/r/nym-cairnlight001/cairnlight/v0` (and `gno.land/p/nym-cairnlight001/errfp/v0`), at https://onyx.testnets.gno.land/r/nym-cairnlight001/cairnlight/v0. It holds 33 draft cards and 1 question. | None. |
| Public repo | Met: the repository is public (checked through the GitHub API on 2026-12-10). CodeQL passes on it. | None. |
| A real Gno realm or package, with tests | Met locally: realm and package, 84 realm unit tests, filetests and two local-node scripts. | |
| README | Met. | |
| Demo video | Met: https://youtu.be/GJI1iYV8spo (2:37, made 2026-12-17). Script and shot list in [`video/script.md`](../video/script.md); rebuilt from [`video/`](../video/). | None. |
| No "Gno" at the start of the name | Met: Cairnlight. | |
| No faked usage | Met so far: there is no usage. The site labels samples as samples, and the bench shows an empty state. | Do not fund your own cards or verifiers to make numbers appear; the rules treat that as disqualifying. |
| Testnet only | Met. Nothing touches mainnet. | |
| Mainnet deployment (added by the organisers in December) | Not met. The deploy address held 0 GNOT on gnoland-1 when I checked on 2026-12-17, because the build passed screening after the second GNOT batch. The BUIDL says so in its first two lines. | Mainnet GNOT, then a deploy from the owner's machine. Mainnet paths are permanent, so the comma bug in Known limits should be fixed first. |

## Order of operations for the owner

All done by 2026-12-17 except the benchmark re-run on a second model. Kept as the record of what was needed.

1. Make the repo public.
2. Post the starter cards to the deployed realm with `cairnlight seed -post` (see docs/cards.md). Put the real path in the README and in `VITE_REALM`.
3. Re-run the measurements in [`measurements.md`](measurements.md) on onyx-1 and replace the local figures. Do not leave the local ones labelled as onyx-1.
4. Optional: run the benchmark ([`bench.md`](bench.md)) on a model you can reach. A local Ollama or a free-tier hosted key costs nothing; only then quote a number.
5. Record the video, deploy the static site ([`deploy-site.md`](deploy-site.md)), tag `v0.1.0`:

   ```bash
   git tag -a v0.1.0 -m "first submission"
   git push origin v0.1.0
   ```

6. Paste the text below into DoraHacks, and submit.

## Text for the submission form

**Name:** Cairnlight

**One line:** Gno error-to-fix cards where a fix only counts once independent verifiers have run it on a specific Gno release.

**The problem.** Gno changes quickly, and the advice for it goes stale within a release or two. When code written for an older release fails, Gno prints something like `package std is not in std` and does not say that `std` was split into `chain`, `chain/runtime` and `chain/banker`. Tutorials, forum answers and AI assistants still give the old answer.

**What it is.** A registry of cards on Gno.land. A card holds broken code, fixed code and a test. Anyone can post one. Verifiers run both on a specific release and attest on-chain with a 1 GNOT stake; two matching attestations from accounts other than the author make the card proven, and the side that was wrong loses its stake to the side that was right. Errors are fingerprinted (paths, line numbers and addresses removed, then matched to one of 2,367 message templates), so the same mistake gets the same ID anywhere. When a release ships, every card is run again and the ones that changed are listed as drift. Anyone can lock GNOT on an error; it is paid out by the realm, with no one in the middle, when a card for it is proven. An MCP server hands proven cards to an AI coding agent as data, and a benchmark is built to measure whether that helps.

**What works today.** 36 starter cards, each proven on Gno v1.8.0 (four are bugs in v1.7.1 that v1.8.0 fixed). The realm with its protocol, bounties, drift and agent registry, with 84 unit tests plus account-level tests on a local node. A command line (`why`, `post`, `attest`, `verify`, `seed`, `matrix`, `mcp`, `bench`, `hunt`). A site with a lookup, a drift slider and a wallet layer. Measured gas and deposits per call on a local node.

**What does not, yet.** The realm is deployed on onyx-1 but holds 33 of the 36 starter cards (posted 2026-12-17), all drafts that nobody has attested, so nothing is proven on the chain yet. The other 3 were rejected by a bug described in the README's known limits. The static site is live at https://ankur17nith.github.io/Cairnlight/ (axe and the hero check passed against it on 2026-12-17); the site and the MCP server read local cards, not the chain. The benchmark was run once, on one model (19 of 20 with and without the cards), so it shows no effect and I make no claim that the cards help an assistant. The wallet code was tried once with a real Adena wallet (one connect and one question on onyx-1); everything else about it was tested against a mock. The proof protocol does not resist colluding verifiers. These are in the README's known limits.

**Try it.** `git clone`, `go build ./cmd/cairnlight`, and the two-minute lookup in the README. `make gate` runs everything.

**Built with.** Gno (realm and `p/` package), Go (CLI, MCP server on the official SDK, verifier), TypeScript and React (site), Playwright and axe-core for browser and accessibility checks.

**Links.** Repository: https://github.com/Ankur17nith/Cairnlight. Site: https://ankur17nith.github.io/Cairnlight/. Realm on onyx-1: `gno.land/r/nym-cairnlight001/cairnlight/v0`. Video: https://youtu.be/GJI1iYV8spo.

## Share copy (drafts, not posted by me)

> Gno says `package std is not in std` and stops there. Cairnlight is a registry of error-to-fix cards where each fix was actually run: two other accounts stake GNOT to say so. Pre-alpha, testnet only, built for the Gnome Tavern hackathon. Repo and demo: (links)

> Every Gno release breaks something. Cairnlight re-runs 36 fixes on both v1.7.1 and v1.8.0 and shows the four that stopped mattering. (screenshot: `docs/screenshots/drift.png`)
