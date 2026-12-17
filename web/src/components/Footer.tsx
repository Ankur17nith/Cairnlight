import { REPO_URL, VIDEO_URL } from '../content'

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <span>Built for the Gnome Tavern hackathon on Gno.land. MIT licensed. Testnet only. The realm is on onyx-1; this page's card list still reads local files.</span>
        <nav aria-label="Project links" className="footer-links">
          <a href={REPO_URL}>Source</a>
          <a href={`${REPO_URL}/tree/main/docs`}>Docs</a>
          <a href={VIDEO_URL}>Demo video</a>
          <a href={`${REPO_URL}/blob/main/SECURITY.md`}>Security</a>
          <a href="#faq">FAQ</a>
        </nav>
      </div>
    </footer>
  )
}
