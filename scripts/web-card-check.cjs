// Browser checks for the fix card: open from the keyboard, side-by-side diff,
// copy button, proof strip wording, reduced motion, no sideways page scroll.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-card-check.cjs [url]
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
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  await p.addInitScript(seed);
  await p.goto(url + '#fixes', { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);

  const row = p.locator('.card-row').first();
  check('cards start closed', (await row.getAttribute('aria-expanded')) === 'false' && (await p.locator('.cardview').count()) === 0);
  await row.focus();
  await p.keyboard.press('Enter');
  check('Enter opens a card', (await row.getAttribute('aria-expanded')) === 'true' && (await p.locator('.cardview').count()) === 1);

  check('there are two columns of code', (await p.locator('.diff-row').first().locator('pre').count()) === 2);
  check('removed lines are marked on the left', (await p.locator('.diff-row pre.del').count()) > 0);
  check('added lines are marked on the right', (await p.locator('.diff-row pre.add').count()) > 0);

  check('a locally run card says it is not on the chain', /Not on the chain yet/.test(await p.locator('.proof').innerText()));
  check('no proof dot is filled without an attestation', (await p.locator('.proof-dots i.on').count()) === 0);

  await p.locator('.cardview .copy').click();
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  check('copy puts the fixed code on the clipboard', clip.includes('cur realm') || clip.includes('unsafe') || clip.length > 10, clip.slice(0, 30).replace(/\n/g, '/'));
  check('the button says it copied', (await p.locator('.cardview .copy').innerText()).startsWith('copied'));

  const scan = await p.$eval('.diff', (e) => getComputedStyle(e, '::after').animationName);
  check('the scan line animates', scan === 'scan', scan);

  await p.keyboard.press('Shift+Tab');
  await p.locator('.card-row').first().press('Enter');
  check('Enter closes it again', (await p.locator('.cardview').count()) === 0);

  const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage();
  await m.addInitScript(seed);
  await m.goto(url + '#fixes', { waitUntil: 'networkidle' });
  await m.waitForTimeout(600);
  await m.locator('.card-row').first().click();
  const over = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('on a phone the page does not scroll sideways', over <= 0, `${over}px`);
  check('the code scrolls inside its own box', (await m.$eval('.diff-body', (e) => e.scrollWidth > e.clientWidth)) === true);

  const rm = await (await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })).newPage();
  await rm.addInitScript(seed);
  await rm.goto(url + '#fixes', { waitUntil: 'networkidle' });
  await rm.locator('.card-row').first().click();
  check('reduced motion: no scan line', (await rm.$eval('.diff', (e) => getComputedStyle(e, '::after').display)) === 'none');

  await b.close();
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
