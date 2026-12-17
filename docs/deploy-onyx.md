# Deploying to onyx-1

Testnet only. `scripts/deploy-onyx.sh` fixes the chain id to `onyx-1` and refuses anything else.

## What you need

1. **A funded throwaway key.** Create one, fund its address from the faucet at https://faucet.gno.land, and put its seed phrase in the environment variable `CAIRNLIGHT_DEPLOY_MNEMONIC` through the environment's settings. Not in chat, and not in the repository. Anyone who can run commands in that environment can read the variable, so the key should hold nothing you care about.
2. **A namespace that belongs to that address.** On onyx-1 (checked 2026-12-17) names are registered for free through `r/sys/namereg/v0`: `gnokey maketx call -pkgpath gno.land/r/sys/namereg/v0 -func Register -args nym-<letters><3 digits> ...`, where the stem is 5 to 13 lowercase letters (for example `nym-cairnlight001`). Registration price is 0 ugnot.
   The rule: A package at `gno.land/p/<ns>/errfp/v0` can only be deployed by the address that owns the name `<ns>` on the chain.

```bash
make toolchain gnokey          # once
NS=<ns> scripts/deploy-onyx.sh --check      # key, address, balance, namespace; no transaction
NS=<ns> scripts/deploy-onyx.sh --simulate   # dry run of the deploy; nothing is sent
NS=<ns> scripts/deploy-onyx.sh --yes        # deploy
```

## What the script does

It imports the key into a temporary keyring (the seed phrase goes in over stdin, never as an argument, and is never printed), derives the address, reads the balance from the live chain, checks the namespace belongs to that address, builds the package with `<ns>` in its module path, uploads only the production files (the tests stay local), and removes the keyring on exit. A broadcast needs an explicit `--yes`.

## What has and hasn't been tested

Tested, on 2026-11-30:

- every refusal: no mode, no key, no namespace, a bad namespace, an invalid seed phrase;
- importing a freshly generated key and deriving its address, with a check that no word of the seed phrase reached the output;
- the unfunded case against the live chain: it reports that the address has no funds and stops;
- the balance and namespace-owner parsing, against a real funded account (`451061227ugnot`) and a registered name (`test1`) on onyx-1.

**Not** tested, because it needs a funded key: the namespace check against the deployer's own address, `--simulate`, and the broadcast itself. I don't know the storage deposit; `--simulate` will show it, and the script doesn't cap it with `-max-deposit`.

## One finding while building this

`gnokey add -recover` reads the seed phrase first and the password twice after it. My first version had them the other way round and every valid key was rejected with a message I had thrown away. The script now shows the first line `gnokey` gives for a failure.

## What the real deploy needed (2026-12-17)

- Registering the name through `r/sys/namereg/v0` took more than 20 million gas (it failed at 32.3 million), so use `-gas-wanted 60000000`.
- The realm used 101,180,937 gas, over the script's old 100 million default. The default is now 200 million; it is only a ceiling, you pay for what is used.
- Deploy `errfp` first (`--yes`), then the realm (`WHAT=realm --yes`). The realm cannot be simulated before its package exists.
- A name with a hyphen, such as `nym-cairnlight001`, is valid on this chain, and the script now accepts it.
