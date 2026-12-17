# Deploying the site

The site is a static build of `web/`. **I have not deployed it**: that needs an account on a host and a decision about where it lives, and it is outward-facing. Everything below is ready for whoever does.

```bash
cd web && npm ci
VITE_RPC_URL=https://rpc.onyx.testnets.gno.land \
VITE_REALM=gno.land/r/<namespace>/cairnlight/v0 \
VITE_SITE_URL=https://<where it will live> \
npm run build            # output in web/dist
```

- `VITE_BASE` sets a sub-path (for GitHub Pages at `/<repo>/`), default `/`.
- `VITE_SITE_URL` makes the build add Open Graph and Twitter tags with an absolute image URL (`/brand/og.png`); without it the tags are left out, because a relative image URL does not work for link previews.
- `VITE_REALM` turns on the write buttons (vote, ask). Leave it unset when there is no realm; the buttons stay off and say why. The site does not read cards from the chain yet whatever this is set to.
- Any static host works: copy `web/dist`. There is no server code, no cookie and no analytics.

Check a deploy with `node scripts/web-a11y-check.cjs <url>` and `node scripts/web-hero-check.cjs <url>`, and run Lighthouse as in [`perf-baseline.md`](perf-baseline.md).

## GitHub Pages

`.github/workflows/pages.yml` builds the site with `VITE_BASE=/Cairnlight/` and publishes it. It only runs when started by hand. One-time setup by the repository owner: Settings, Pages, Source: GitHub Actions. Then Actions, pages, Run workflow. The site would live at `https://ankur17nith.github.io/Cairnlight/`. I have not run it: it needs that setting and publishes the site.
