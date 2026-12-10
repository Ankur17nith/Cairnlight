import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { connect, hasAdena, send } from './adena'
import { explainError, shortAddr, type MCall } from './tx'

export interface Toast {
  id: number
  kind: 'ok' | 'error' | 'info'
  text: string
}

interface WalletCtx {
  address: string | null
  busy: boolean
  toasts: Toast[]
  dismiss: (id: number) => void
  notify: (kind: Toast['kind'], text: string) => void
  connectWallet: () => Promise<string | null>
  /** Sends one call. Returns the transaction hash, or null after telling the user why not. */
  sendCall: (build: (caller: string) => MCall) => Promise<string | null>
}

const Ctx = createContext<WalletCtx | null>(null)

export function useWallet(): WalletCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useWallet outside WalletProvider')
  return c
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const next = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const notify = useCallback(
    (kind: Toast['kind'], text: string) => {
      const id = next.current++
      setToasts((t) => [...t.slice(-3), { id, kind, text }])
      window.setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 5000)
    },
    [dismiss],
  )

  const connectWallet = useCallback(async () => {
    if (!hasAdena()) {
      notify('error', 'No wallet found. Install Adena, or copy the gnokey command instead.')
      return null
    }
    setBusy(true)
    try {
      const r = await connect()
      if (!r.ok) {
        notify('error', explainError(r.reply))
        return null
      }
      setAddress(r.address ?? null)
      notify('ok', `Connected ${shortAddr(r.address ?? '')}`)
      return r.address ?? null
    } catch (e) {
      notify('error', explainError(e))
      return null
    } finally {
      setBusy(false)
    }
  }, [notify])

  const sendCall = useCallback(
    async (build: (caller: string) => MCall) => {
      const who = address ?? (await connectWallet())
      if (!who) return null
      setBusy(true)
      try {
        const r = await send(build(who))
        if (!r.ok) {
          notify('error', explainError(r.reply))
          return null
        }
        notify('ok', `Sent. Transaction ${r.hash ? shortAddr(r.hash) : 'accepted'}.`)
        return r.hash ?? ''
      } catch (e) {
        notify('error', explainError(e))
        return null
      } finally {
        setBusy(false)
      }
    },
    [address, connectWallet, notify],
  )

  const value = useMemo(
    () => ({ address, busy, toasts, dismiss, notify, connectWallet, sendCall }),
    [address, busy, toasts, dismiss, notify, connectWallet, sendCall],
  )
  return (
    <Ctx.Provider value={value}>
      {children}
      <Toasts />
    </Ctx.Provider>
  )
}

function Toasts() {
  const { toasts, dismiss } = useWallet()
  return (
    <div className="toasts" role="region" aria-label="Notifications">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
          <span>{t.text}</span>
          <button type="button" className="toast-x" onClick={() => dismiss(t.id)} aria-label="Dismiss">
            ×
          </button>
        </div>
      ))}
    </div>
  )
}

export function WalletButton() {
  const { address, busy, connectWallet } = useWallet()
  return (
    <button type="button" className="btn wallet" onClick={() => void connectWallet()} disabled={busy || !!address}>
      {address ? `[ ${shortAddr(address)} ]` : busy ? '[ … ]' : '[ CONNECT ]'}
    </button>
  )
}
