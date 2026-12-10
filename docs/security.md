# Security and threat model

What can go wrong, what stops it, and what does not. Written 2026-12-10, from the code as it is. None of it has had an outside review, and the realm has never run on a public chain.

## Who is who

- **Author**: posts a card. **Verifier**: stakes GNOT and attests that they ran it. **Funder**: locks GNOT on a fingerprint. **Admin**: the deployer address. **Agent**: an address that declared itself a program. **Reader**: anyone, including an AI assistant fed card text.

## Threats

| Threat | What stops it | What does not |
|---|---|---|
| A caller names someone else as author | Identity comes only from `cur.Previous().Address()`, read in the crossing functions. No argument names an author. | Nothing to add. |
| A contract calls `Attest` or `FundBounty` to hide behind another realm | `IsUserCall` guard on the money-handling calls; `unsafe.OriginSend()` is read only behind it. Local-node test: a script run by an account is refused, and removing the guard makes the test fail. | Another realm can still call the non-money functions. |
| A recipient that fails blocks a verdict | Pull payments: settle only credits; `Withdraw` zeroes the balance first, then sends. A test checks that stakes, claimable balances and open bounties always add up to `held`. | |
| A second proof pays a bounty twice | The bounty is marked paid before anyone is credited. | |
| Dust bounties that lock money forever | 1,000,000 ugnot minimum, 50 funders at most, expiry 200,000 blocks after the first contribution, top-ups do not extend it. | Expiry refunds are unit-tested only; a local node cannot skip that far. |
| Storage flooding | Size caps on every string, list caps, 10 posts per 100 blocks per address. Storage deposit costs about 0.97 GNOT per small card on a local node. | The rate limit is per address, so many addresses are not slowed. The deposit is the real brake, and it is not measured on onyx-1. |
| Markup or script injection through card text on a realm page | Pages that show user text go through the Gno markdown sanitizer; code is fenced with a fence longer than any backtick run in it. | gnoweb's own rendering is outside this repo. |
| Card text steers an AI assistant (prompt injection) | The MCP server returns card text only in data fields beside a fixed notice, strips control characters and cuts fields at 4,096 bytes; a proven-only filter is on by default; trust labels say `attested`, `verified-locally` or `unproven`. | A proven card can still contain text that tries to steer a model. The defence is framing and limits, not a guarantee. The bench has no injection test. |
| A malicious card runs hostile code on a verifier's machine | `verify` runs it in a throwaway module with a scrubbed environment (no keys, tokens or proxy variables are passed on), a timeout and a gas cap. A test checks that the child cannot see the caller's environment. | It is a process, not a container. Gno code cannot open files or sockets, which is what makes this tolerable, but a bug in the toolchain would not be contained. Run verifiers in a VM if that worries you. |
| The CLI leaks a key | It never holds one: writes go through `gnokey`. `-password-stdin` is for throwaway local keys only. | |
| Collusion: two addresses of one person prove a bad card | Nothing, apart from a 1 GNOT cost per address. A lone honest verifier who attests first and is outvoted is slashed. | This is the weakest point of the protocol. The rule favours speed over care: the first two matching attestations decide. |
| A verifier did not really run the code | Nothing on-chain. The protocol trusts two independent reports. | There is no proof of execution. |
| The admin posts false drift or bench results | Pages say the realm cannot check them and show the hash of the results file. | The admin is trusted for `PostRuns`, `PostBench` and `TargetVersion`. Nothing else is privileged. |
| An agent poses as a person, or the reverse | Nothing: `RegisterAgent` is self-declared and pages say "declared". | |
| Wallet phishing through the site | The site only builds the same `Vote` and `Ask` calls shown as a `gnokey` command beside it; the wallet shows the call before signing. | The wallet code has only been tested against a mock. |
| Dependencies | `npm audit --omit=dev`: 0 vulnerabilities on 2026-12-10. The Go side has one dependency, the MCP SDK v1.9.0 (1.1.0 had two published advisories, GO-2026-5771 and GO-2026-4773; fixed 2026-12-10). | `npm audit` shows 6 in dev tooling (vitest, esbuild, the dev server); not shipped. |

## Things I decided not to build

- No on-chain deletion. Nothing removes cards, so a deposit is a one-way cost and a bad card stays; its status can only be disputed.
- No registered-name check against `r/sys/users`. Identity is the address.
- No admin path to anyone's money.

## Secrets

The deploy script reads the key only from `CAIRNLIGHT_DEPLOY_MNEMONIC`. No key, mnemonic or token is in the repository or its history. The benchmark's and hunter's model key is read from the environment (`ANTHROPIC_API_KEY`, or `LLM_API_KEY` for other providers) and only used with `-run`. A key is never written to the transcripts or results.

Report problems as described in [`../SECURITY.md`](../SECURITY.md).
