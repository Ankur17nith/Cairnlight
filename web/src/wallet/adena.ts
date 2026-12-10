import type { AdenaReply, MCall } from './tx'

interface AdenaApi {
  AddEstablish(name: string): Promise<AdenaReply>
  GetAccount(): Promise<AdenaReply>
  DoContract(req: { messages: MCall[] }): Promise<AdenaReply>
}

declare global {
  interface Window {
    adena?: AdenaApi
  }
}

export const hasAdena = (): boolean => typeof window !== 'undefined' && !!window.adena

export type Outcome = { ok: true; address?: string; hash?: string } | { ok: false; reply: AdenaReply }

const ok = (r: AdenaReply) => r.status === 'success' || r.code === 0

/** Connects the site and reads the address. ALREADY_CONNECTED (4001) counts as connected. */
export async function connect(siteName = 'Cairnlight'): Promise<Outcome> {
  const w = window.adena
  if (!w) return { ok: false, reply: { type: 'NO_WALLET', message: 'Adena is not installed' } }
  const est = await w.AddEstablish(siteName)
  if (!ok(est) && est.type !== 'ALREADY_CONNECTED') return { ok: false, reply: est }
  const acc = await w.GetAccount()
  if (!ok(acc) || !acc.data?.address) return { ok: false, reply: acc }
  return { ok: true, address: acc.data.address }
}

export async function send(msg: MCall): Promise<Outcome> {
  const w = window.adena
  if (!w) return { ok: false, reply: { type: 'NO_WALLET', message: 'Adena is not installed' } }
  const r = await w.DoContract({ messages: [msg] })
  return ok(r) ? { ok: true, hash: r.data?.hash } : { ok: false, reply: r }
}
