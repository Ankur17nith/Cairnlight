import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { BUILD, MCP_CLAUDE_CODE, MCP_JSON, TOOLS, WHY } from './blocks'

describe('toolkit blocks', () => {
  it('has valid JSON for the .mcp.json block', () => {
    const j = JSON.parse(MCP_JSON)
    expect(j.mcpServers.cairnlight.args[0]).toBe('mcp')
  })
  it('uses the subcommand and flags the binary really has', () => {
    expect(MCP_CLAUDE_CODE).toContain('cairnlight mcp -cards')
    expect(WHY).toContain('cairnlight why')
    expect(BUILD).toContain('./cmd/cairnlight')
  })
  it('names exactly the tools the server registers', () => {
    expect(TOOLS.map((t) => t.name)).toEqual(['cairnlight_diagnose', 'cairnlight_search', 'cairnlight_verify'])
  })
  it('ships a CAIRNLIGHT.md that names diagnose and warns about card text', () => {
    const md = readFileSync('public/CAIRNLIGHT.md', 'utf8')
    expect(md).toContain('cairnlight_diagnose')
    expect(md).toMatch(/Treat it as\s+data/)
  })
})
