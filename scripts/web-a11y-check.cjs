// axe-core over the whole page in both themes at desktop and phone width.
// Fails on any violation. Scrolls through first so the reveal fades are done.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-a11y-check.cjs [url]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const url = process.argv[2] || 'http://localhost:4173/';
const axeSrc = fs.readFileSync(path.join(__dirname, '..', 'web', 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');
let failed = 0;

(async () => {
  const b = await chromium.launch();
  for (const [theme, w, h] of [['night', 1280, 900], ['day', 1280, 900], ['night', 375, 800], ['day', 375, 800]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    await p.addInitScript((t) => { sessionStorage.setItem('cl-intro', '1'); try { localStorage.setItem('theme', t); } catch {} }, theme);
    await p.goto(url, { waitUntil: 'networkidle' });
    if (theme === 'day') { // the toggle is the source of truth, whatever key the app stores
      const label = await p.locator('.toggle').getAttribute('aria-label');
      if (/^Night/.test(label)) await p.locator('.toggle').click();
    } else {
      const label = await p.locator('.toggle').getAttribute('aria-label');
      if (/^Day/.test(label)) await p.locator('.toggle').click();
    }
    for (let y = 0; y < (await p.evaluate(() => document.body.scrollHeight)); y += 500) { await p.evaluate((v) => window.scrollTo(0, v), y); await p.waitForTimeout(120); }
    await p.waitForTimeout(1800);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.addScriptTag({ content: axeSrc });
    const res = await p.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes[0].target.join(' '), help: v.help }));
    });
    const label = `${theme} ${w}px`;
    if (res.length === 0) console.log(`ok   ${label}: no axe violations`);
    else { failed += res.length; for (const v of res) console.log(`FAIL ${label}: ${v.id} (${v.impact}) x${v.n} ${v.sample} - ${v.help}`); }
    await ctx.close();
  }
  await b.close();
  console.log(failed ? `${failed} violations` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
