import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Link-preview tags need an absolute image URL, so they are added only when the
// build knows where the site will live (VITE_SITE_URL). Without it they are left
// out rather than pointing at a relative path that previews cannot load.
function socialTags(): Plugin {
  return {
    name: 'cairnlight-social-tags',
    transformIndexHtml(html) {
      const site = process.env.VITE_SITE_URL?.replace(/\/$/, '')
      if (!site) return html
      const title = 'Cairnlight: Gno fixes that were actually run'
      const desc = 'A registry of Gno error-to-fix cards on Gno.land. Every fix is run against a specific Gno release by independent verifiers before it counts as proven.'
      const tags = [
        ['property', 'og:type', 'website'],
        ['property', 'og:title', title],
        ['property', 'og:description', desc],
        ['property', 'og:url', site + '/'],
        ['property', 'og:image', site + '/brand/og.png'],
        ['property', 'og:image:width', '1200'],
        ['property', 'og:image:height', '630'],
        ['name', 'twitter:card', 'summary_large_image'],
        ['name', 'twitter:title', title],
        ['name', 'twitter:description', desc],
        ['name', 'twitter:image', site + '/brand/og.png'],
      ]
        .map(([k, n, v]) => `    <meta ${k}="${n}" content="${v}" />`)
        .join('\n')
      return html.replace('</head>', `${tags}\n  </head>`)
    },
  }
}

// VITE_BASE lets the site be served from a sub-path (e.g. GitHub Pages).
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), socialTags()],
  build: { sourcemap: false },
})
