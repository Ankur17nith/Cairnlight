/** A result that stays on screen until the next action, unlike a toast. */
export interface Sent {
  kind: 'ok' | 'error'
  text: string
}

export function SentNotice({ sent }: { sent: Sent | null }) {
  if (!sent) return null
  return (
    <p className={`sent ${sent.kind}`} role={sent.kind === 'error' ? 'alert' : 'status'}>
      {sent.text}
    </p>
  )
}
