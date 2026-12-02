// Browser checks for the tape, the counters, the reveal-on-scroll and the
// section anchors.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-reveal-check.cjs [url]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ' (' + detail + ')' : ''}`);
  if (!ok) failed++;
};
const seed = () => sessionStorage.setItem('cl-intro', '1');

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  await p.addInitScript(seed);
  await p.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await p.goto(url, { waitUntil: 'networkidle' });

  const clsAtLoad = await p.evaluate(() => window.__cls);
  const secs = await p.$$eval('.section .wrap', (els) => els.map((e) => e.dataset.reveal || 'none'));
  check('sections below the fold start hidden', secs.filter((s) => s === 'pending').length >= 5, secs.join(','));

  const rects = () => p.$$eval('.dotnum', (els) => els.map((e) => e.querySelectorAll('rect').length));

  // Scroll down in steps, like a reader.
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= h; y += 300) {
    await p.evaluate((v) => window.scrollTo(0, v), y);
    await p.waitForTimeout(120);
  }
  await p.waitForTimeout(1200);
  const after = await p.$$eval('.section .wrap', (els) => els.map((e) => e.dataset.reveal || 'none'));
  check('every section revealed', !after.includes('pending'), after.join(','));
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const again = await p.$$eval('.section .wrap', (els) => els.map((e) => e.dataset.reveal || 'none'));
  check('reveals once: still shown after scrolling back up', !again.includes('pending'));

  const labels = await p.$$eval('.dotnum', (els) => els.map((e) => e.getAttribute('aria-label')));
  const finalRects = await rects();
  check('counters reach their values', labels[0].endsWith('2,367') && finalRects[0] > 30, `${labels[0]}, ${finalRects[0]} dots`);

  const cls = (await p.evaluate(() => window.__cls)) - clsAtLoad;
  check('no layout shift while scrolling the page', cls < 0.001, `added ${cls.toFixed(4)} after load (${clsAtLoad.toFixed(4)} at load, from the web font)`);

  const anim = await p.$eval('.tape-track', (e) => getComputedStyle(e).animationName);
  check('the tape moves', anim === 'tape');

  await p.click('#proof-title .anchor', { force: true });
  await p.waitForTimeout(900);
  const top = await p.$eval('#proof', (e) => Math.round(e.getBoundingClientRect().top));
  check('anchor link scrolls to its section', (await p.evaluate(() => location.hash)) === '#proof' && top >= 40 && top <= 80, `top ${top}px, header is 56px`);

  // Counters count: on a fresh page, watch the dot count of the first one rise after it is scrolled to.
  const c = await ctx.newPage();
  await c.addInitScript(seed);
  await c.goto(url, { waitUntil: 'networkidle' });
  const start = (await c.$$eval('.dotnum', (els) => els[0].querySelectorAll('rect').length));
  await c.evaluate(() => document.querySelector('.counters').scrollIntoView());
  const samples = [];
  for (let i = 0; i < 8; i++) {
    await c.waitForTimeout(150);
    samples.push(await c.$$eval('.dotnum', (els) => els[0].querySelectorAll('rect').length));
  }
  check('counter starts low and rises', start < samples[samples.length - 1] && new Set(samples).size > 2, `${start} -> ${samples.join(',')}`);

  // Reduced motion: no hiding, no marquee.
  const rm = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const q = await rm.newPage();
  await q.addInitScript(seed);
  await q.goto(url, { waitUntil: 'networkidle' });
  check('reduced motion: nothing hidden', (await q.$$('[data-reveal]')).length === 0);
  check('reduced motion: tape is still', (await q.$eval('.tape-track', (e) => getComputedStyle(e).animationName)) === 'none');
  check('reduced motion: counters show the final value at once', (await q.$$eval('.dotnum', (els) => els[0].querySelectorAll('rect').length)) > 30);

  // Without script nothing is hidden, because hiding is done by script.
  const nj = await b.newContext({ javaScriptEnabled: false });
  const r = await nj.newPage();
  await r.goto(url);
  check('no script: nothing is marked hidden', (await r.$$('[data-reveal]')).length === 0);

  await b.close();
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
