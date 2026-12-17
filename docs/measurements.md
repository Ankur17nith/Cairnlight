# Measured gas and storage deposit

Measured on 2026-12-10 against a local in-memory node (the integration harness in the pinned Gno v1.8.0 checkout, `scripts/gno-integration.sh`). **These are local-node numbers, not onyx-1.** The realm is not deployed on onyx-1 yet, so nothing here has been measured there. Storage price and gas price are chain parameters, so I expect the gas to carry over and the deposit to be worth re-measuring after deploy.

Each row is one call in `gno/integration/proof_flow.txtar.head` or `bounty_flow.txtar.head`. The node prints `GAS USED` and `STORAGE FEE` for every transaction.

| Call | Gas used | Storage deposit | Notes |
|---|---|---|---|
| `PostCard` (tiny card) | 12,537,585 | 968,600 ugnot | grows with the size of the three code files |
| `Attest` (first, no verdict yet) | 11,819,452 | 738,900 ugnot | the stake of 1,000,000 ugnot is sent on top |
| `Attest` (second, settles the card) | 17,685,034 | 2,069,200 ugnot | runs `settle`, which credits winners and releases a bounty |
| `FundBounty` (second funder, top-up) | 10,704,981 | 496,800 ugnot | the 1,000,000 ugnot minimum is sent on top |
| `RegisterAgent` | 5,924,420 | 211,900 ugnot | one record per agent |
| `Withdraw` | 7,550,567 | 1,200 ugnot | pays out through the banker |
| a refused call (any `fail`) | 4.2 to 7.3 million | none | e.g. `RegisterAgent` twice: 4,248,745 |

## What this tells me

- The most expensive step is the second attestation, about 17.7 million gas and just over 2 GNOT of storage deposit. It is the one that writes the verdict, the payouts and the bounty release in one transaction. The deposit is returned if the stored data is later removed; nothing in the realm removes cards, so for now it is a cost the poster or verifier carries.
- The deposit is larger than the 1 GNOT stake. A verifier should budget for stake plus deposit, around 3 GNOT, on the call that settles a card. The CLI's default `-gas-wanted 50000000` covers every call above with room to spare (highest seen: 17.7 million).
- A refused call still costs 4 to 7 million gas, because the realm loads before it can refuse. That is the price of being wrong, and it is paid in gas, not in stake.

## Limits after this pass

I looked at each limit against the numbers above and the stress test (`stress_test.gno`: 60 cards, 30 bounties, 12 agents, then every page and list).

| Limit | Value | Decision |
|---|---|---|
| Cards per author | 10 per 100 blocks | kept; a 100-card flood costs about 97 GNOT of deposit, which is the real brake |
| List page size | 100 | kept; every list is clamped to it, the stress test checks this |
| Agents | 100, name 1 to 40 bytes | new this pass |
| Bounty funders per fingerprint | 50 | kept |
| Bench runs | 200 | kept |

I did not find a limit that needed loosening or tightening beyond adding caps for the new agent list. If onyx-1 prices storage differently the deposit column changes and the rate limit is worth another look.

## On onyx-1 (2026-12-17)

The deploy was simulated on onyx-1 before it was sent (`scripts/deploy-onyx.sh --simulate`, gas price 1 ugnot per 1,000 gas):

| Step | Gas used |
|---|---|
| Deploy `p/nym-cairnlight001/errfp/v0` | 17,049,711 |
| Deploy the realm `r/nym-cairnlight001/cairnlight/v0` | 101,180,937 |
| Register the name `nym-cairnlight001` | more than 20,000,000 (a 20M limit failed at 32,255,225) |

These are the chain's estimates before sending. I did not record the storage deposit the deploy was charged, and 33 `PostCard` calls have been sent on onyx-1 (gas and deposit were not recorded; the failed ones used 8.6M to 9.9M gas) and no attestation or bounty call has, so those rows above are still the local-node numbers.

## Not measured

- Gas of `Render` on a large corpus: the unit-test VM reports no gas, and the local node's `qrender` does not print it. The stress test only shows that pages stay bounded.
- The card, attestation, bounty and withdraw calls on onyx-1. Re-run `scripts/gno-integration.sh` for the local figures, and repeat the calls on onyx-1 once cards are posted.
