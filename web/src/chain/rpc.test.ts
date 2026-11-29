import { describe, expect, it } from 'vitest'
import { RpcError, abciQuery, base64ToUtf8, parseTyped, qeval, qrender, status, utf8ToBase64 } from './rpc'

/** A fetch that answers with a canned JSON-RPC body and records the request. */
function fakeFetch(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  const calls: { url: string; body: { method: string; params: Record<string, string> } }[] = []
  const impl = (async (url: string, req: RequestInit) => {
    calls.push({ url, body: JSON.parse(req.body as string) })
    return { ok: init.ok ?? true, status: init.status ?? 200, json: async () => body } as Response
  }) as unknown as typeof fetch
  return { impl, calls }
}

const abciOk = (text: string) => ({ result: { response: { ResponseBase: { Error: null, Data: utf8ToBase64(text), Log: '' } } } })

describe('base64', () => {
  it('round-trips ascii and non-ascii text', () => {
    for (const s of ['', 'gno.land/r/x:', 'naïve ✓ 日本語', '--- FAIL: TestTip']) {
      expect(base64ToUtf8(utf8ToBase64(s))).toBe(s)
    }
  })
})

describe('abciQuery', () => {
  it('sends the path and base64 data, and decodes the answer', async () => {
    const f = fakeFetch(abciOk('# Coins'))
    const out = await abciQuery('vm/qrender', 'gno.land/r/gnoland/coins:', { fetchImpl: f.impl, url: 'http://rpc.test' })
    expect(out).toBe('# Coins')
    expect(f.calls[0].url).toBe('http://rpc.test')
    expect(f.calls[0].body.method).toBe('abci_query')
    expect(f.calls[0].body.params.path).toBe('vm/qrender')
    expect(base64ToUtf8(f.calls[0].body.params.data)).toBe('gno.land/r/gnoland/coins:')
  })

  it('returns an empty string when the answer has no data', async () => {
    const f = fakeFetch({ result: { response: { ResponseBase: { Error: null, Data: null } } } })
    expect(await abciQuery('vm/qrender', 'x:', { fetchImpl: f.impl })).toBe('')
  })

  it('raises the node error, with its type and log', async () => {
    const f = fakeFetch({ result: { response: { ResponseBase: { Error: { '@type': '/std.InternalError' }, Data: null, Log: 'boom' } } } })
    const err = await abciQuery('vm/qeval', 'x', { fetchImpl: f.impl }).catch((e) => e)
    expect(err).toBeInstanceOf(RpcError)
    expect(err.kind).toBe('/std.InternalError')
    expect(err.message).toContain('boom')
  })

  it('raises JSON-RPC errors', async () => {
    const f = fakeFetch({ error: { message: 'Internal error', data: 'bad params' } })
    await expect(abciQuery('vm/qeval', 'x', { fetchImpl: f.impl })).rejects.toThrow('Internal error: bad params')
  })

  it('raises on a non-200 HTTP answer', async () => {
    const f = fakeFetch({}, { ok: false, status: 502 })
    await expect(abciQuery('vm/qeval', 'x', { fetchImpl: f.impl })).rejects.toThrow('HTTP 502')
  })

  it('raises when the reply has no result', async () => {
    const f = fakeFetch({})
    await expect(abciQuery('vm/qeval', 'x', { fetchImpl: f.impl })).rejects.toThrow('no result')
  })

  it('passes the abort signal through', async () => {
    let seen: AbortSignal | null | undefined
    const impl = (async (_u: string, req: RequestInit) => {
      seen = req.signal
      return { ok: true, status: 200, json: async () => abciOk('x') } as Response
    }) as unknown as typeof fetch
    const ctl = new AbortController()
    await abciQuery('vm/qrender', 'x:', { fetchImpl: impl, signal: ctl.signal })
    expect(seen).toBe(ctl.signal)
  })
})

describe('qrender and qeval', () => {
  it('qrender joins realm and path with a colon', async () => {
    const f = fakeFetch(abciOk('ok'))
    await qrender('gno.land/r/x', 'err/abc', { fetchImpl: f.impl })
    expect(base64ToUtf8(f.calls[0].body.params.data)).toBe('gno.land/r/x:err/abc')
  })

  it('qrender with no path ends in a colon', async () => {
    const f = fakeFetch(abciOk('ok'))
    await qrender('gno.land/r/x', '', { fetchImpl: f.impl })
    expect(base64ToUtf8(f.calls[0].body.params.data)).toBe('gno.land/r/x:')
  })

  it('qeval joins realm and expression with a dot, the format gno v1.8.0 parses', async () => {
    const f = fakeFetch(abciOk('(true bool)'))
    const out = await qeval('gno.land/r/sys/users', 'IsNameTaken("test1")', { fetchImpl: f.impl })
    expect(out).toBe('(true bool)')
    expect(f.calls[0].body.params.path).toBe('vm/qeval')
    expect(base64ToUtf8(f.calls[0].body.params.data)).toBe('gno.land/r/sys/users.IsNameTaken("test1")')
  })
})

describe('parseTyped', () => {
  it('reads values the node printed in answers we have seen', () => {
    expect(parseTyped('(true bool)')).toEqual({ value: 'true', type: 'bool' })
    expect(parseTyped('(false bool)')).toEqual({ value: 'false', type: 'bool' })
    expect(parseTyped('(1 gno.land/r/archive/boards.BoardID)')).toEqual({ value: '1', type: 'gno.land/r/archive/boards.BoardID' })
  })
  it('decodes a string value', () => {
    expect(parseTyped('("hello world" string)')).toEqual({ value: 'hello world', type: 'string' })
    expect(parseTyped('("quote \\" inside" string)').value).toBe('quote " inside')
  })
  it('keeps a multi-line value', () => {
    expect(parseTyped('("a\\nb" string)').value).toBe('a\nb')
  })
  it('rejects text that is not a typed value', () => {
    expect(() => parseTyped('nothing typed here')).toThrow(RpcError)
  })
})

describe('status', () => {
  it('reads the fields the node reports (shape taken from live onyx-1)', async () => {
    const f = fakeFetch({
      result: {
        node_info: { network: 'onyx-1' },
        sync_info: { latest_block_height: '1507481', latest_block_time: '2026-11-29T19:59:49Z', catching_up: false },
      },
    })
    expect(await status({ fetchImpl: f.impl })).toEqual({
      chainId: 'onyx-1',
      height: 1507481,
      catchingUp: false,
      blockTime: '2026-11-29T19:59:49Z',
    })
  })
})
