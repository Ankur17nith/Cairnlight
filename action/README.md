# Verify cards in CI

A composite action that builds `cairnlight` and a given Gno release, then runs `cairnlight verify` on the card ids you list. It exits non-zero if any card stops reproducing or stops passing, which is what a nightly job on a new Gno release needs.

```yaml
name: cards
on:
  schedule: [{ cron: '17 3 * * *' }]
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: Ankur17nith/cairnlight/action@main
        with:
          cards: '1 2 3'
          remote: <node rpc, host:port>
          realm: gno.land/r/<namespace>/cairnlight/v0
          gno-ref: v1.8.0
```

What it does not do:

- It never attests. Sending a result needs a funded key and a stake; run `cairnlight verify <id> -attest -key <name>` yourself, with a key you control.
- It has not been run on GitHub's runners yet. The commands in it are the ones I ran locally, and the YAML parses, but the first real run is still to come. Treat the first run as a test of the action, not of your cards.
- Cards are fetched from the node you name and checked against their content hash before anything runs.
- Dependencies are read from an empty `GNOHOME`, so a card that imports a package outside the standard library cannot resolve it there yet (and must not fall back to the mainnet default, which is why the cache is set explicitly).
