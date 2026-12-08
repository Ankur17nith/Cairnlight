/** The text of each install block. Kept here, not in the component, so tests can check it. */

export const BUILD = `git clone https://github.com/Ankur17nith/cairnlight
cd cairnlight
go build -o cairnlight ./cmd/cairnlight`

export const WHY = `gno test . 2>&1 | ./cairnlight why`

export const MCP_CLAUDE_CODE = `claude mcp add cairnlight -- /path/to/cairnlight mcp -cards /path/to/cairnlight/cards`

export const MCP_JSON = `{
  "mcpServers": {
    "cairnlight": {
      "command": "/path/to/cairnlight",
      "args": ["mcp", "-cards", "/path/to/cairnlight/cards"]
    }
  }
}`

export const TOOLS: { name: string; does: string }[] = [
  { name: 'cairnlight_diagnose', does: 'error text in, the error’s stable fingerprint and the proven cards for it out' },
  { name: 'cairnlight_search', does: 'find cards by words, an errfp key or an error text' },
  { name: 'cairnlight_verify', does: 'run one card again with your local gno (off with -no-verify)' },
]

export const CAIRNLIGHT_MD = 'CAIRNLIGHT.md'
