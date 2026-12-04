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

Fetches the card, recomputes the content hash from the code it got back and refuses to sign if that is not the hash the realm reports. Then it calls `Attest` with the hash, your release, what you saw (`-reproduces`, `-passes`), the gas the test used and a stake (`-stake`, default and minimum 1,000,000 ugnot). The CLI does not run the test for you; that is `cairnlight verify`, planned for Day 8. Until then `attest` records what you tell it.

## How it is tested

- `go test ./cmd/cairnlight`: a fake node answering `abci_query`, ranking, exit codes, dry-run and the size limits.
- `scripts/cli-integration.sh` (also `make cli-integration`, and part of the gate): starts `gnodev`, creates three keys in a temp keyring, posts three cards with `cairnlight post`, has two other keys attest one with `cairnlight attest`, then pipes errors with different paths and line numbers through `cairnlight why` and checks the right card comes back, that the attested one reads as proven, and that an unknown error exits 1. It runs chain id `dev` on a throwaway node; nothing leaves the machine.

## Known limits

- No `verify` yet, so `attest` trusts the flags you pass.
- `why` matches on the first error in the input. A run with three different errors gets the card for the first one only (`errfp.Analyze` can list them all; the CLI does not use it yet).
- The realm functions behind it (`CardJSON`, `LookupJSON`, `KeyJSON` in `api.gno`) build JSON by hand and cap lists at 20.
