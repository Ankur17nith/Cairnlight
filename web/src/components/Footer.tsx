import { REPO_URL } from '../content'

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <span>Built for the Gnome Tavern hackathon on Gno.land. MIT licensed. Testnet only; nothing is deployed yet.</span>
        <nav aria-label="Project links" className="footer-links">
          <a href={REPO_URL}>Source</a>
          <a href={`${REPO_URL}/tree/main/docs`}>Docs</a>
          <a href={`${REPO_URL}/blob/main/SECURITY.md`}>Security</a>
          <a href="#faq">FAQ</a>
        </nav>
      </div>
    </footer>
  )
}
