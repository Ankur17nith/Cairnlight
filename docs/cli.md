# The command line

`cmd/cairnlight` is a small Go program with three commands. It uses only the standard library plus `p/errfp`, so `go build ./cmd/cairnlight` is all it takes.

```
gno test . 2>&1 | cairnlight why
cairnlight post   -title "..." -broken a.gno -fixed b.gno -test t_test.gno -error err.txt -key mykey
cairnlight attest 3 -reproduces -passes -gas 364000 -key mykey
```

Common flags, each with an environment variable: `-remote` / `CAIRNLIGHT_REMOTE` (node RPC, default `127.0.0.1:26657`), `-realm` / `CAIRNLIGHT_REALM`, `-chain` / `CAIRNLIGHT_CHAIN` (default `dev`).

## Reading is direct, writing goes through gnokey

Reads are `abci_query` calls (`vm/qeval`) to the node. Writes are handed to `gnokey maketx call`, so this program never holds a key or a password. `-dry-run` prints the gnokey command instead of running it. For scripts, `-password-stdin` reads one line from stdin and gives it to each gnokey call; use that with throwaway local keys only.

## why

Reads an error (up to 64 KB, usually a whole `gno test` run) from stdin and fingerprints it with the same code the site and the realm use. It then looks cards up two ways and merges them:

1. the exact normalized error text, which finds cards whose author attached that error (`AttachError`);
2. the errfp key (class plus subject), which finds cards filed under that key.

Matches are ordered: proven on the release you named with `-gno`, then proven on another release, then drafts, then disputed. By default it prints the first one: title, status, explanation, the broken and fixed code and the content hash. `-all` lists every match and `-json` prints them as JSON.

Exit status: 0 a card was found, 1 no card (the error and its class are printed to stderr), 2 usage error or the node could not be reached. So `gno test . 2>&1 | cairnlight why || true` is safe in a script.

Class-level lookup (any `undefined: <name>`, not just `undefined: crossing`) is not done yet. The key includes the subject, so the CLI finds cards for the same mistake with the same subject. Falling back to the class needs a prefix query the realm already has (`CardIDsFor` accepts a class), but I have not wired it into `why`, because it returns cards for other subjects and I want to see how noisy that is on real data first.

## post

Takes the three files, an optional explanation, and either `-fp <errfp key>` or `-error <file>`, in which case the key is worked out locally and the error is attached to the card with a second call (`AttachError`). Sizes are checked against the realm's limits before anything is sent, so a card that would be refused costs no gas. It prints the new card id and the content hash.

Measured on a local node, one sample card with an attached error: `PostCard` used 16.9M gas and added 11,470 bytes of storage. The node charged 100 ugnot per byte, 1,147,000 ugnot. onyx-1's rate has not been measured.

## attest

Fetches the card, recomputes the content hash from the code it got back and refuses to sign if that is not the hash the realm reports. Then it calls `Attest` with the hash, your release, what you saw (`-reproduces`, `-passes`), the gas the test used and a stake (`-stake`, default and minimum 1,000,000 ugnot). `attest` records what you tell it and does not run the test; running it is `cairnlight verify`, which can then attest the result.

## verify

`cairnlight verify <id>` fetches the card, recomputes the content hash and refuses to run if the realm's hash does not match the text. Then it runs the card twice, each time in a fresh temporary module (`gnomod.toml`, `main.gno` from the card's code, `main_test.gno` from its test):

1. **broken** must fail, and the first error it prints must be one the card is filed under (same errfp key, or the card was filed under the bare class). If the card has an attached error, the normalized error must equal it too. If the broken code passes its test, that is reported as "does not show the error".
2. **fixed** must pass the test, and the gas `gno test` reports must be at or under `-gas-cap` (default 50M).

It prints both results and the gas, and exits 0 only if both hold. With `-attest` it then sends `Attest` with what it measured (so the flags `-reproduces` and `-passes` of the plain `attest` command are not needed). Use `-dry-run` to see the gnokey command first.

What the "sandbox" is, and is not: each run gets its own temp directory (removed afterwards), a scrubbed environment (only `PATH`, a temp `HOME`, `GNOROOT` and `GNOHOME`; keys and tokens from your shell are not passed on), its own process group that is killed on timeout (`-timeout`, default 60 s), and captured output capped at 256 KB. It is not a container. Gno code runs in the VM, which has no file or network access, but the `gno` binary itself runs with your user's rights, so only verify cards on a machine you are willing to run `gno test` on. `gno` may fetch missing dependency packages: point `-gnohome` at a cache filled from a test network (`scripts/gno-deps.sh` does this for this repo), because gno's default remote is mainnet. `verify` prints a warning when `GNOHOME` is unset.

Measured locally on 2026-12-05 with the three proof-of-concept cards in `poc/cards/` (v1.8.0): all three reproduce their error and pass; the fixed versions used 364,134, 356,042 and 355,905 gas; `gno test` reported 1 to 2 seconds per run.

## matrix

`cairnlight matrix -release TAG=gnobin:gnoroot:gnohome ...` (repeat the flag, at least two) runs every card under `-dir` (default `cards/`) on each release and prints the verdicts, then the cards whose verdict differs. `-out file.json` writes the data the site's scrubber reads. `-timeout` and `-gas-cap` apply to each run. `make toolchain-old` builds v1.7.1 and `make matrix` does the rest. Runs go one after another: building and testing gno uses a lot of memory.

## mcp

`cairnlight mcp -cards DIR` serves diagnose, search and verify to an AI agent over stdio; see [`mcp.md`](mcp.md).

## hunt

`cairnlight hunt` is the bounty-hunter agent. It reads open bounties from the realm (`BountiesJSON`), keeps the ones of at least `-min-ugnot` (default 1,000,000), and stops there unless you pass `-run`. With `-run` it drafts a card for each, one at a time, and **only then** checks the draft: the error line must file under the bounty's exact fingerprint, the broken code must fail with that error, and the fixed code must pass the test, all run locally by the same verifier as `cairnlight verify`. A draft that passes is submitted with `PostCard` through gnokey; one that fails is fed back to the next attempt (`-attempts`, default 2), then dropped. Cards are tagged `agent`.

Drafting is either `-draft-cmd PROGRAM` (reads the prompt on stdin, prints the card as JSON: `title`, `explanation`, `broken`, `fixed`, `test`, `error`) or a model call with `-model`. The model can be Anthropic's, or any OpenAI-compatible server with `-api openai -api-base URL` (a local Ollama at `http://localhost:11434/v1` needs no key; a hosted provider's key goes in `LLM_API_KEY`, or the variable named by `-key-env`). Model calls only happen with `-run` and stop at `-max-tokens` (default 200,000); hosted models can cost money, a local one does not. The agent's address should call `RegisterAgent` once so its record shows on the bench page. Posting earns nothing by itself: the bounty is paid when two other verifiers prove the card. The tests cover the plan, the refusals and a verified submit with a stand-in gno and a stand-in drafter; no real model call has been made.

## How it is tested

- `go test ./cmd/cairnlight`: a fake node answering `abci_query`, ranking, exit codes, dry-run and the size limits.
- `verify_test.go` runs `verify` against a stand-in `gno` script: a good card, a wrong fingerprint, a broken version that passes, a failing fix, the gas cap, a hung process (killed, with its child; the first version of this test caught that killing only the parent left the output pipe open for 30 s), no secrets in the child's environment, no leftover temp files, and refusal on a hash mismatch.
- `scripts/cli-integration.sh` (also `make cli-integration`, and part of the gate): starts `gnodev`, creates three keys in a temp keyring, posts three cards with `cairnlight post`, has two other keys attest one with `cairnlight attest`, then posts the three real `poc/cards`, has two keys each run `cairnlight verify -attest` with the real `gno`, and checks that all three read as proven (and that a card whose fix does not compile reports `false` and exits 1). It also pipes errors with different paths and line numbers through `cairnlight why` and checks the right card comes back, that the attested one reads as proven, and that an unknown error exits 1. It runs chain id `dev` on a throwaway node; nothing leaves the machine.

## Known limits

- `attest` trusts the flags you pass; only `verify -attest` measures them. Nothing stops a verifier from calling `attest` with made-up flags, which is what the stake and the second verifier are for.
- `verify` uses a single `main.gno`, so a card is one package file plus one test file. Multi-file cards are not supported.
- `why` matches on the first error in the input. A run with three different errors gets the card for the first one only (`errfp.Analyze` can list them all; the CLI does not use it yet).
- The realm functions behind it (`CardJSON`, `LookupJSON`, `KeyJSON` in `api.gno`) build JSON by hand and cap lists at 20.
