# Status

As of 2026-12-17. The realm is deployed on onyx-1 and renders; 33 of the 36 starter cards are posted as drafts (the other 3 hit the comma bug in the Known limits). The rest was tested on a local node.

## Done

- The realm and its normalizer package are deployed on onyx-1: `gno.land/r/nym-cairnlight001/cairnlight/v0`.
- The site is live on GitHub Pages: https://ankur17nith.github.io/Cairnlight/ (static; checked 2026-12-17).
- The demo video, 2:37: https://youtu.be/GJI1iYV8spo, built from [`video/`](../video/).
- Submitted to the Gnome Tavern hackathon on DoraHacks on 2026-12-17.
- Error fingerprinting in Go and inside the Gno VM, with a measured coverage report.
- The realm: cards, questions, the proof protocol with stakes and slashing, bounties, drift runs, benchmark results, declared agents, gnoweb pages. 84 unit tests, filetests and two scripts with real accounts on a local node.
- The CLI: `why`, `post`, `attest`, `verify`, `seed`, `matrix`, `mcp`, `bench`, `hunt`.
- 36 cards, each proven on Gno v1.8.0; a v1.7.1 against v1.8.0 comparison.
- The MCP server with a proven-only filter and card text kept as data.
- The benchmark harness, with scoring checked without a model (0 of 20 unchanged, 20 of 20 with each card's fix). It talks to Anthropic or to any OpenAI-compatible server, including a local one.
- The site, with a wallet layer tested against a mock wallet and once with a real Adena wallet (connect, then one `Ask` that landed on onyx-1 on 2026-12-17). Lighthouse 94 to 96 on mobile, 100 on desktop; axe reports no violations.
- Measured gas and storage deposit per call on a local node.

## Blocked, and on what

| Item | Needs |
|---|---|
| Gas and deposits for proof and bounty calls on onyx-1 | Two funded verifier keys that are not the author's |
| A mainnet deployment | Mainnet GNOT (the deploy address has none), and the comma bug fixed first, since mainnet paths are permanent |
| A benchmark that can tell the arms apart | A weaker model or harder tasks, and several samples per task. One model has been run: no difference ([`bench.md`](bench.md)). |
| More real-wallet coverage (vote, a rejected transaction, another wallet) | An Adena wallet and testnet funds |

## Next

1. Fix the comma bug in `PostCard` and post the last 3 cards.
2. Make the site and the MCP server read the realm, not local files.
3. Run the benchmark on at least two models, with several samples per task.
4. An outside review of the realm.
5. Mainnet, once there is GNOT for it.

The build history is in [`../CHANGELOG.md`](../CHANGELOG.md).
