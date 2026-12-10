/**
 * Pure helpers for the browser write path: the message Adena signs, the gnokey
 * command that does the same from a terminal, and plain-language errors.
 * Adena's reply shape is from docs.adena.app (checked 2026-12-10).
 */

export interface MCall {
  type: '/vm.m_call'
  value: { caller: string; send: string; pkg_path: string; func: string; args: string[] }
}

export function validCardId(s: string): boolean {
  return /^[1-9][0-9]{0,15}$/.test(s.trim())
}

export function voteMessage(caller: string, realm: string, cardId: string, up: boolean): MCall {
  return {
    type: '/vm.m_call',
    value: { caller, send: '', pkg_path: realm, func: 'Vote', args: [cardId.trim(), up ? 'true' : 'false'] },
  }
}

/** The same call for a terminal. Arguments are single-quoted for a POSIX shell. */
export function gnokeyVote(realm: string, cardId: string, up: boolean, rpcUrl: string, chainId = 'onyx-1'): string {
  const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`
  return [
    'gnokey maketx call',
    `-pkgpath ${q(realm)}`,
    '-func Vote',
    `-args ${q(cardId.trim())}`,
    `-args ${up ? 'true' : 'false'}`,
    '-gas-fee 1000000ugnot -gas-wanted 50000000',
    `-chainid ${q(chainId)}`,
    `-remote ${q(rpcUrl)}`,
    '-broadcast',
    'YOUR_KEY_NAME',
  ].join(' ')
}

export function validAskError(s: string): boolean {
  // The realm needs an error line and caps the text at 512 bytes.
  const t = s.trim()
  return t.length > 0 && new TextEncoder().encode(t).length <= 512
}

export function askMessage(caller: string, realm: string, title: string, errText: string, body: string): MCall {
  return {
    type: '/vm.m_call',
    value: { caller, send: '', pkg_path: realm, func: 'Ask', args: [title.trim(), body.trim(), errText.trim(), '', ''] },
  }
}

export function gnokeyAsk(realm: string, title: string, errText: string, body: string, rpcUrl: string, chainId = 'onyx-1'): string {
  const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`
  return [
    'gnokey maketx call',
    `-pkgpath ${q(realm)}`,
    '-func Ask',
    `-args ${q(title.trim())} -args ${q(body.trim())} -args ${q(errText.trim())} -args '' -args ''`,
    '-gas-fee 1000000ugnot -gas-wanted 50000000',
    `-chainid ${q(chainId)}`,
    `-remote ${q(rpcUrl)}`,
    '-broadcast',
    'YOUR_KEY_NAME',
  ].join(' ')
}

export function shortAddr(a: string): string {
  return a.length > 14 ? `${a.slice(0, 7)}…${a.slice(-4)}` : a
}

export interface AdenaReply {
  code?: number
  status?: string
  type?: string
  message?: string
  data?: { address?: string; hash?: string } & Record<string, unknown>
}

/** Turns an Adena reply or a thrown error into one sentence for the user. */
export function explainError(r: AdenaReply | Error | unknown): string {
  if (r instanceof Error) return `The wallet call failed: ${r.message}`
  const x = (r ?? {}) as AdenaReply
  switch (x.type) {
    case 'TRANSACTION_REJECTED':
      return 'You closed the wallet popup, so nothing was sent.'
    case 'NOT_CONNECTED':
      return 'The wallet is not connected to this site. Connect it first.'
    case 'WALLET_LOCKED':
      return 'The wallet is locked. Unlock it and try again.'
    case 'UNRESOLVED_TRANSACTION_EXISTS':
      return 'A wallet popup is already open. Finish or close it first.'
    case 'ACCOUNT_MISMATCH':
      return 'The account selected in the wallet changed. Reconnect.'
    case 'TRANSACTION_FAILED':
      return `The chain refused the call${x.message ? `: ${x.message}` : ''}. Voting on your own card, or too fast, is refused.`
  }
  return `The wallet reported ${x.type ?? 'an error'}${x.message ? `: ${x.message}` : ''}.`
}
