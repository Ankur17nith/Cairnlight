# Gnome Tavern Hackathon: unique idea shortlist

Method: Idea Darwin scoring and cross-breeding, Open Collider distant-domain collisions, the ResearchStudio/RE-idea-generation novelty gate (checked against the 22 existing builds in your CSV and awesome-gno), and ScholarScout's hackathon constraints (demo-able, specific user, measurable claim).

Caveat: I applied these methods by hand. I did NOT run their pipelines (they need API keys and live data). No Pain Miner community data was mined, so "user need" below is reasoned, not measured.

## 1. What the crowd already built (22 builds)

| Cluster | Count | Entries |
|---|---|---|
| Escrow / bounty boards | 6 | Barkeep, OathLedger, HearthBounty, Open Bounty Board, BountyForge, VeriPulse |
| "Tavern" theme / games | 5 | Tavern Trader, Gnome Tavern, The Gnome Tavern, Tavern2048, Taletree |
| AI / MCP / security tooling | 6 | Ironclad, OnyxSage, Tollgate, WaveWeaver, Arobi Whisper, Immaculate SDK |
| One-offs | 5 | Mandate (subscriptions), Gün (savings circle), FairDrop (commit-reveal raffle), ShipLog (SemVer ledger), Erratabank |

**AVOID:** escrow/bounty, tavern/game, "AI agent + MCP" wrappers, subscriptions, savings circles, raffles. Also awesome-gno already lists daokit (DAOs), gno-mcp, Kourt (fact-staking courts), Gnoswap, Zenao.

Note: "Gnome Tavern" and "The Gnome Tavern" start with "Gno", which the rules say may be disqualified. Pick a name without that prefix.

## 2. What the judges reward

- Technical quality 40%. Real Gno logic with tests, not a thin wrapper.
- Docs + demo 20%, user appeal 20%, creativity 20%.
- Retention prize: another project imports it, unique users, transactions, community. So a reusable `p/` package or a realm that other realms plug into scores twice.
- Gno-only strengths that EVM can't copy: `Render()` as a first-class function, realms importing realms, Go interfaces across realms, readable on-chain source, gnoweb.

## 3. Ranked ideas

Scores 1-10 (Idea Darwin dimensions). Novelty is vs. the 22 builds.

| # | Idea | Distant-domain collision | Novelty | Feasib. | Value | Gno-native | Demo |
|---|---|---|---|---|---|---|---|
| 1 | **Loom**: composable-frontend realm | Web portals / Unix pipes x Gno `Render()` | 9 | 8 | 8 | 10 | 9 |
| 2 | **Tally**: IOU netting house | Bank clearing houses / graph cycle cancellation | 9 | 7 | 8 | 7 | 8 |
| 3 | **Cairn**: quadratic funding rounds for Gno builders | Public-goods economics (Buterin-Hitzig-Weyl) | 7 | 8 | 9 | 6 | 8 |
| 4 | **Fathom**: calibration league | Meteorology / Brier scoring | 8 | 9 | 7 | 6 | 9 |
| 5 | **Heirloom**: dead-man's-switch inheritance | Estate law / probate | 7 | 8 | 8 | 5 | 7 |

### 1. Loom (top pick)
**One line:** a registry realm where any realm registers a widget (a Go interface with `Render(path) string`). Anyone can compose their own page from widgets, and a "front page" renders a live dashboard of other realms.
- **Why unique:** EVM contracts can't compose UIs. In Gno, `Render()` is a native, on-chain function, so this is a showcase of the platform. None of the 22 builds does it.
- **Adoption (retention criterion):** the other hackathon projects can register their own Render output as widgets. Post an invitation to them in Discord; a front page that features the other entries is something they will want.
- **Technical depth:** interface registration across realms, safe calling of untrusted widgets (cap output size, isolate failures), and per-user layouts in `avl.Tree`.
- **Demo:** a single URL showing live widgets from several realms, with a layout you edit via a transaction.
- **Risk:** it depends on the current interrealm (`cross`) rules, which changed between v1 and v2. Verify against docs.gno.land/resources/gno-interrealm-v2 before building.

### 2. Tally
**One line:** members record IOUs (A owes B 50). The realm finds cycles (A→B→C→A) and cancels them, shrinking total debt without any money moving. Optional mutual-credit limits come from a trust graph.
- **Why unique:** not a savings circle (Gün) or escrow. It is a multilateral netting algorithm, which suits Go's strengths.
- **Technical quality:** graph storage in AVL trees, cycle detection with bounded gas, integer-only math, and property tests ("total net position is conserved").
- **Demo:** a before/after debt graph drawn as SVG in `Render()`, with "debt cancelled: X".
- **Risk:** gas limits on big graphs, so cap the cycle search depth and say so honestly.

### 3. Cairn
**One line:** donors give small amounts to Gno projects, and a matching pool is split by the quadratic formula so many small donors beat one whale.
- **Why unique among entrants:** none of the 22 does public-goods funding. It also helps the ecosystem (fund tooling) and fits the "builders who keep shipping" theme.
- **Technical:** integer square root, round lifecycle, matching math with tests.
- **Risk:** sybil-resistance is weak, so state it plainly in the README. Do not claim otherwise.

### 4. Fathom
**One line:** commit a probability forecast (hashed, then revealed), get scored with Brier score, and climb a calibration leaderboard. No tokens at stake, so it is low-risk and repeatable.
- **Why unique:** it is about measuring judgment, not money. It reuses commit-reveal (as FairDrop does) but for a different purpose.
- **Retention fit:** weekly questions bring users back, which helps the unique-users and monthly-active-users criteria.
- **Risk:** who resolves questions. Use a named resolver set and show it openly.

### 5. Heirloom
**One line:** hold GNOT with a heartbeat check-in; if you stop checking in, funds release to named heirs after a time lock, with guardians able to pause.
- **Why unique:** nothing like it among the 22. It has an easy-to-explain real-world user.
- **Risk:** it is the least Gno-specific. Time on-chain is block time, so test the timing carefully.

## 4. Cross-breeds (Idea Darwin crossbreeding)
- **Loom x Cairn:** a funding widget that any project embeds on its own page.
- **Loom x Fathom:** a forecast widget embeddable anywhere.
- **Tally x Fathom:** reputation-weighted credit limits.

## 5. Recommendation

Build **Loom** as the main entry, since it is the most Gno-native and the least contested. Ship **Cairn** or **Fathom** only if there is a second builder. Splitting one person across several shallow entries loses to one deep, well-tested entry, because technical quality is 40%.

## 6. Submission checklist (from the rules)
- Deployed on **onyx-1** (the current testnet), with the link.
- Public repo, a real Gno realm/package, and tests (`gno test`).
- README plus a demo video. The deadline is 2026-12-18 01:00 UTC (06:30 IST).
- No "Gno" in the project name.
- Don't fake usage. Team-funded wallets don't count and manipulating numbers is disqualifying.

## 7. What I did not verify
- No guarantee of winning. Judges are the Gno team, and 142 hackers are registered against 22 builds so far, so more entries will arrive.
- Novelty is checked only against your CSV and awesome-gno. Search the gnolang/gno `examples/` folder and Discord before committing.
- I did not check exact Gno APIs (banker, `cross`, `runtime`), which have been changing.
