export interface SectionContent {
  id: string
  index: string
  code: string
  title: string
  accent: string
  body: string[]
}

export const REPO_URL = 'https://github.com/Ankur17nith/cairnlight'
export const VIDEO_URL = 'https://youtu.be/GJI1iYV8spo'

export const SECTIONS: SectionContent[] = [
  {
    id: 'errors',
    index: '01',
    code: 'ERR',
    title: 'Browse by',
    accent: 'error',
    body: ['Every kind of error the Gno toolchain prints, grouped by what went wrong, with the fixes that were run for each.'],
  },
  {
    id: 'proof',
    index: '02',
    code: 'PRF',
    title: 'How a fix gets',
    accent: 'proven',
    body: [
      'A card holds the broken code, the fixed code and a test. Independent verifiers run both against a specific Gno release. The broken code has to reproduce the error and the fixed code has to pass.',
    ],
  },
  {
    id: 'drift',
    index: '03',
    code: 'DFT',
    title: 'What broke between',
    accent: 'releases',
    body: ['When a new Gno release ships, every card is run again. The ones that stop working are listed here.'],
  },
  {
    id: 'fixes',
    index: '04',
    code: 'FIX',
    title: 'Fixes that were',
    accent: 'run',
    body: ['The cards, with who verified each one and on which release. This list is the starter set, run on a development machine; the same cards are posted on onyx-1 as drafts, and the site does not read them from the chain yet.'],
  },
  {
    id: 'verifiers',
    index: '05',
    code: 'VER',
    title: 'Who runs',
    accent: 'them',
    body: ['Verifiers lock a stake to vouch for a card. If most other verifiers disagree with them, the stake is lost.'],
  },
  {
    id: 'bench',
    index: '06',
    code: 'BCH',
    title: 'Do models write better Gno',
    accent: 'with it',
    body: ['The same coding tasks, scored by whether `gno test` passes, with and without proven fixes available to the model.'],
  },
  {
    id: 'toolkit',
    index: '07',
    code: 'KIT',
    title: 'Use it from your',
    accent: 'terminal',
    body: ['A command-line tool and an MCP server, so a failing test can look up its fix without leaving the editor.'],
  },
  {
    id: 'ask',
    index: '08',
    code: 'ASK',
    title: 'Ask about an',
    accent: 'error',
    body: ['Post an error nobody has covered yet. With Adena connected, the question goes to the realm on onyx-1; without a wallet, the form gives you the exact gnokey command.'],
  },
  {
    id: 'faq',
    index: '09',
    code: 'FAQ',
    title: 'Questions',
    accent: 'people ask',
    body: [],
  },
]

export const FAQ: { q: string; a: string }[] = [
  {
    q: 'Is anything live on the chain?',
    a: 'Yes, on the onyx-1 test network: the realm is at gno.land/r/nym-cairnlight001/cairnlight/v0, with 33 starter cards posted as drafts. None is proven on-chain yet, because that needs two other verifiers. The card list on this site still reads local files.',
  },
  {
    q: 'What does "proven" mean?',
    a: 'Two accounts other than the author each ran the card on a specific Gno release and attested that the broken code reproduces the error and the fixed code passes. It does not mean the fix is the best one, only that it was run.',
  },
  {
    q: 'Could two accounts of mine prove my own card?',
    a: 'Yes. The realm only requires that the verifiers differ from the author, and a stake of 1 GNOT is a small cost. That is a known limit, not a solved problem. Anyone can re-run a card, and a wrong attestation loses its stake to verifiers who ran it honestly.',
  },
  {
    q: 'Why does it need a stake?',
    a: 'Without one, attesting costs nothing and a false attestation costs nothing. With one, being wrong loses 1 GNOT to the people who were right.',
  },
  {
    q: 'What happens when a new Gno release comes out?',
    a: 'Every card is run again on the new release. The ones whose verdict changed are listed as drift. Between v1.7.1 and v1.8.0 four of the 35 cards compared flipped, all from proven to gone, because v1.8.0 fixed the bug.',
  },
  {
    q: 'Does it help an AI assistant write Gno?',
    a: 'The MCP server gives an agent proven cards as data. I built a benchmark to measure whether it helps, but I have not run it on any model, so I have no number to show. The site says so rather than inventing one.',
  },
  {
    q: 'What does it cost to use?',
    a: 'Reading and the command line are free. On a local node a card costs about 0.97 GNOT of storage deposit and 12.5 million gas to post, and the attestation that settles it about 2 GNOT. These are not measured on onyx-1.',
  },
]
