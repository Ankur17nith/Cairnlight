import { CHAIN } from './config'
import type { ChainStatus, TypedValue } from './types'

/** Raised for HTTP failures, JSON-RPC errors and errors the VM returns for a query. */
export class RpcError extends Error {
  constructor(
    message: string,
    /** The node's error type when it gave one, e.g. /std.InternalError. */
    readonly kind?: string,
  ) {
    super(message)
    this.name = 'RpcError'
  }
}

export interface RpcOptions {
  url?: string
  signal?: AbortSignal
  /** For tests. */
  fetchImpl?: typeof fetch
}

interface JsonRpcReply<T> {
  result?: T
  error?: { message?: string; data?: string }
}

async function call<T>(method: string, params: unknown, opts: RpcOptions): Promise<T> {
  const doFetch = opts.fetchImpl ?? fetch
  const res = await doFetch(opts.url ?? CHAIN.rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: opts.signal,
  })
  if (!res.ok) throw new RpcError(`RPC answered HTTP ${res.status}`)
  const body = (await res.json()) as JsonRpcReply<T>
  if (body.error) {
    throw new RpcError([body.error.message, body.error.data].filter(Boolean).join(': ') || 'RPC error')
  }
  if (body.result === undefined) throw new RpcError('RPC reply had no result')
  return body.result
}

export function utf8ToBase64(s: string): string {
  let bin = ''
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b)
  return btoa(bin)
}

export function base64ToUtf8(b64: string): string {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

interface AbciReply {
  response: {
    ResponseBase?: ResponseBase
  } & ResponseBase
}
interface ResponseBase {
  Error?: { '@type'?: string } | null
  Data?: string | null
  Log?: string
}

/** Low-level query. Returns the decoded text of the answer. */
export async function abciQuery(path: string, data: string, opts: RpcOptions = {}): Promise<string> {
  const r = await call<AbciReply>('abci_query', { path, data: utf8ToBase64(data) }, opts)
  const base = r.response.ResponseBase ?? r.response
  if (base.Error) {
    const kind = base.Error['@type']
    throw new RpcError([kind, base.Log].filter(Boolean).join(': ') || 'query failed', kind)
  }
  return base.Data ? base64ToUtf8(base.Data) : ''
}

/** What a realm's Render(path) returns. */
export function qrender(pkgPath: string, renderPath = '', opts: RpcOptions = {}): Promise<string> {
  return abciQuery('vm/qrender', `${pkgPath}:${renderPath}`, opts)
}

/**
 * Evaluates an expression in a realm, e.g. IsNameTaken("test1"). The node wants
 * <pkgpath>.<expression>, joined by a dot (checked against gno v1.8.0 and live
 * on onyx-1).
 */
export function qeval(pkgPath: string, expr: string, opts: RpcOptions = {}): Promise<string> {
  return abciQuery('vm/qeval', `${pkgPath}.${expr}`, opts)
}

/**
 * Splits "(value type)" as printed by vm/qeval. The type is the last word:
 * `(true bool)`, `("abc" string)`, `(1 gno.land/r/x.ID)`.
 */
export function parseTyped(line: string): TypedValue {
  const m = /^\((.*) (\S+)\)$/s.exec(line.trim())
  if (!m) throw new RpcError(`not a typed value: ${line.slice(0, 80)}`)
  let value = m[1]
  if (m[2] === 'string' && value.startsWith('"')) {
    try {
      value = JSON.parse(value) as string
    } catch {
      /* keep the raw text */
    }
  }
  return { value, type: m[2] }
}

interface StatusReply {
  node_info: { network: string }
  sync_info: { latest_block_height: string; latest_block_time: string; catching_up: boolean }
}

export async function status(opts: RpcOptions = {}): Promise<ChainStatus> {
  const r = await call<StatusReply>('status', {}, opts)
  return {
    chainId: r.node_info.network,
    height: Number(r.sync_info.latest_block_height),
    catchingUp: r.sync_info.catching_up,
    blockTime: r.sync_info.latest_block_time,
  }
}
