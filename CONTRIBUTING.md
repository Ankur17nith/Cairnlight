# Contributing

The most useful contribution is a card: a Gno error you hit, the smallest code that shows it, the fix, and a test. [`docs/cards.md`](docs/cards.md) has the format and the four steps. A card is only accepted if `cairnlight seed <slug>` proves it on the pinned Gno release, so you will know before you open a pull request.

## Set up

You need Go 1.24 or later and Python 3. For anything that runs `gno` you also need the pinned toolchain:

```bash
make toolchain      # builds gno v1.8.0 into .tools/ (needs a few GB of memory and a few minutes)
make gate           # everything a commit has to pass
```

`make gate` runs, in order: `go vet`, the Go tests, the lint and tests of every Gno package, the local-node integration scripts, the gnodev CLI test, the proof of every card, the MCP smoke test, then the web typecheck, tests and build. Without the toolchain it skips the parts that need `gno` and says so. Run the toolchain-heavy steps one at a time; building and testing Gno is memory-hungry.

The browser checks in `scripts/web-*-check.cjs` are not in the gate. Each has its run instructions at the top; they need `cd web && npm run build && npx vite preview --port 4173`.

## Commits

Small, one idea each, a lowercase imperative subject: `add nil map card`, `fix drift slider on phones`. No prefixes. If a change needs a paragraph to explain, put it in the body.

## What I look for in a pull request

- A test that fails without the change.
- Docs that match: if you change a limit or a function, change [`docs/realm.md`](docs/realm.md) in the same commit.
- Honest wording. Say what was measured, on what, on what date, and what was not. Do not write "robust" or "seamless"; write the number.
- No keys, mnemonics or tokens, ever. The deploy script reads a key only from `CAIRNLIGHT_DEPLOY_MNEMONIC`.
- Testnet only. Nothing in this repository should touch mainnet.

## Reporting a bug

Open an issue with the command you ran, what you expected and the output. For a security problem, see [`SECURITY.md`](SECURITY.md) first.
