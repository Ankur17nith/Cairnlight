# Demo script (3 minutes)

Shot list with exact commands. Every shot is something I have run. Where a shot would show something that does not exist yet (the realm on onyx-1), it says what to show instead and what the caption must say. **Nothing on screen may claim a deployment, a model result or a proof by outside verifiers that does not exist.** Captions are in quotes.

Set up once, off camera:

```bash
make toolchain && go build -o bin/cairnlight ./cmd/cairnlight
cd web && npm ci && npm run build && npx vite preview --port 4173   # the site, second terminal
export CAIRNLIGHT_BIN=$PWD/bin/cairnlight
```

Use a terminal at 100 columns, a dark theme and a large font. Record at 1920x1080. Use the site's night theme.

## 0:00 to 0:20 The problem (terminal)

```bash
cd poc/broken && ../../.tools/bin/gno test .
```

Shows `package std is not in std`. Voice: "This is what Gno says when your code is a release old. It does not say what to do." Caption: "Gno v1.8.0, real output."

## 0:20 to 0:50 The agent loses and then looks it up (terminal)

```bash
cd ../.. && scripts/repair-loop.sh poc/broken
```

It copies the package to a work directory, runs the test, fails, calls the MCP server and prints the diagnosis: the fingerprint `gno:tool:a01b1091/std | <stdlibs>/std` and the `std-import` card. Voice: "The same error, fingerprinted, and the card whose fix was run." Caption: "Local cards. The MCP server does not read the chain yet."

## 0:50 to 1:20 Two rounds to a passing test (terminal)

Apply the first card's fix in the work directory (copy `poc/fixed/tipjar.gno` over `tipjar.gno`, shown on screen) and run the loop again:

```bash
scripts/repair-loop.sh poc/broken -work <the work directory it printed>
```

It now fails on a different error, in the test file (`cannot use a function as a realm value in cross`), and prints a second card, `cross-old-call-syntax`. Copy `poc/fixed/tipjar_test.gno` over `tipjar_test.gno` and run it once more: it exits 0 with the tests passing. Voice: "Two different errors, two cards, and the tests pass. Nothing was guessed." Caption: "I made the edits; the loop calls no model."

## 1:20 to 1:50 Why you can trust a card (terminal, then site)

```bash
./bin/cairnlight seed -dir cards -gno-bin .tools/bin/gno -gnoroot .tools/gno -gnohome .tools/gnohome | tail -n 4
```

Shows `36 cards prove on this gno`. Then the site's "How a fix gets proven" section in the browser. Voice: "Every card is run: the broken code must fail with its error, the fixed code must pass. On-chain, two other accounts stake GNOT to say they ran it." Caption: "On a local node. Not deployed on onyx-1."

## 1:50 to 2:20 Drift (site)

Scroll to the drift section and drag the slider from v1.7.1 to v1.8.0. Voice: "When a release ships, every card runs again. Between v1.7.1 and v1.8.0, four of 35 cards stopped being a problem, because the release fixed the bug." Caption: "Measured with make matrix. Not read from a chain."

## 2:20 to 2:40 Money (terminal, local node)

```bash
bash scripts/gno-integration.sh
```

Show only the `bounty_flow` result passing. Voice: "Put GNOT on an error. When a card for it is proven, half goes to the author, half to the verifiers, with no one in the middle." Caption: "Local node, test accounts."

## 2:40 to 3:00 What is not done (site)

The bench section's empty state, then the README's known limits. Voice: "The benchmark is built and checked. I have not run it on a model, so there is no number here, and I would rather say that than invent one." Caption: "Nothing is deployed yet. github.com/Ankur17nith/cairnlight".

## Rules for the edit

- No shot shows a result that was not produced in that take. No fake sped-up typing of output.
- Cut the boot screen: set `sessionStorage` key `cl-intro` to `1` before recording the site, or keep it for a three-second cold open only.
- If the realm has been deployed by the time this is recorded, replace the 1:20 to 1:50 caption with the real onyx-1 realm path and re-measure; do not reuse the local-node figures.
- The video style reference from the owner is not in hand. These are content notes, not a style.
