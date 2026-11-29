import { REPO_URL } from '../content'

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <span>Built for the Gnome Tavern hackathon on Gno.land. MIT licensed.</span>
        <a href={REPO_URL}>github.com/Ankur17nith/cairnlight</a>
      </div>
    </footer>
  )
}
