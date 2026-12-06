export interface SectionContent {
  id: string
  index: string
  code: string
  title: string
  accent: string
  body: string[]
}

export const REPO_URL = 'https://github.com/Ankur17nith/cairnlight'

// Page order mirrors docs/frontend-reference.md.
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
    body: ['The cards, with who verified each one and on which release. Until the realm is deployed this is the starter set, run on a development machine.'],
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
    body: ['Post an error nobody has covered yet, and put GNOT on it if you want it fixed sooner.'],
  },
]
