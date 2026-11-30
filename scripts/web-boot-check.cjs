// Checks the boot screen in a real browser: frames through the intro (saved as
// PNGs), and every way it can be skipped, suppressed or stuck, including the
// CSS failsafe with the script frozen.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-boot-check.cjs [url] [output-dir]
//
// Needs playwright. It takes about 40 seconds because of the 8 s failsafe check.
const { chromium } = require('playwright');
const OUT = process.argv[3] || require('path').join(require('os').tmpdir(), 'cairnlight-boot');
require('fs').mkdirSync(OUT, { recursive: true });
const URL = process.argv[2] || 'http://localhost:4173/';
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };

(async () => {
  const b = await chromium.launch();

  // 1. a first visit: frames through the intro
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.boot', { timeout: 5000 });
    check('overlay is there on a first visit', true);
    const t0 = Date.now();
    for (const [label, ms] of [['a-fill-early', 450], ['b-fill-late', 1250], ['c-resolve', 2000], ['d-hold', 2450]]) {
      await p.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
      await p.screenshot({ path: `${OUT}/${label}.png` });
    }
    const lock = await p.evaluate(() => document.documentElement.style.overflow);
    const inert = await p.evaluate(() => document.getElementById('top').hasAttribute('inert'));
    check('page behind is scroll-locked and inert while the overlay is up', lock === 'hidden' && inert, `overflow=${lock} inert=${inert}`);
    await p.waitForSelector('.boot', { state: 'detached', timeout: 6000 });
    const took = Date.now() - t0;
    check('overlay removes itself, and fast enough', took < 4000, `after ${took} ms`);
    const after = await p.evaluate(() => ({ overflow: document.documentElement.style.overflow, inert: document.getElementById('top').hasAttribute('inert') }));
    check('scroll lock and inert are released afterwards', after.overflow !== 'hidden' && !after.inert, JSON.stringify(after));
    check('no errors during the intro', errors.length === 0, errors.join(' | '));
    // once per session: reload in the same context
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(400);
    check('reload in the same session does not replay it', (await p.$('.boot')) === null);
    await ctx.close();
  }

  // 2. Skip button
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.boot');
    const focused = await p.evaluate(() => document.activeElement && document.activeElement.className);
    check('the Skip button has focus for keyboard users', /boot-skip/.test(focused || ''), focused);
    const t0 = Date.now();
    await p.click('.boot-skip');
    await p.waitForSelector('.boot', { state: 'detached', timeout: 2000 });
    check('Skip removes the overlay quickly', Date.now() - t0 < 1000, `${Date.now() - t0} ms`);
    check('and the page is usable', (await p.evaluate(() => getComputedStyle(document.documentElement).overflow)) !== 'hidden');
    await ctx.close();
  }

  // 3. Escape
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.boot');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.boot', { state: 'detached', timeout: 2000 });
    check('Escape skips it', true);
    await ctx.close();
  }

  // 4. reduced motion: no overlay at all, from the very first paint
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.addInitScript(() => {
      window.__sawBoot = false;
      new MutationObserver(() => { if (document.querySelector('.boot')) window.__sawBoot = true; }).observe(document, { childList: true, subtree: true });
    });
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('h1');
    await p.waitForTimeout(600);
    check('reduced motion: the overlay never appears', !(await p.evaluate(() => window.__sawBoot)));
    await ctx.close();
  }

  // 5. the CSS failsafe: script that never finishes must not trap anyone
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); // the intro can never advance or end
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.boot');
    await p.waitForTimeout(3500);
    const at35 = await p.evaluate(() => getComputedStyle(document.querySelector('.boot')).visibility);
    check('stuck script: still showing at 3.5 s (so the test is real)', at35 === 'visible', at35);
    await p.waitForTimeout(5300);
    const at88 = await p.evaluate(() => { const e = document.querySelector('.boot'); const s = getComputedStyle(e); return s.visibility + '/' + s.pointerEvents; });
    check('stuck script: CSS failsafe hides it by 8.8 s', at88.startsWith('hidden'), at88);
    await ctx.close();
  }

  // 6. phone width
  {
    const ctx = await b.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 2, isMobile: true });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.boot');
    await p.waitForTimeout(2000);
    await p.screenshot({ path: `${OUT}/e-phone-resolve.png` });
    await p.waitForSelector('.boot', { state: 'detached', timeout: 6000 });
    check('phone: runs and finishes', true);
    await ctx.close();
  }

  // 7. day theme
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
    const p = await ctx.newPage();
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.boot');
    await p.waitForTimeout(2000);
    await p.screenshot({ path: `${OUT}/f-day-resolve.png` });
    await ctx.close();
  }

  await b.close();
  console.log(`\n${results.filter(Boolean).length} of ${results.length} checks passed`);
})();
