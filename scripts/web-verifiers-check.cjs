// Browser check for the verifier avatars and the leaderboard: one avatar per row,
// each different, the same on reload, blinking unless motion is reduced, ordered
// by reputation, no sideways scroll on a phone.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-verifiers-check.cjs [url]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ' (' + detail + ')' : ''}`);
  if (!ok) failed++;
};
const seed = () => sessionStorage.setItem('cl-intro', '1');
const sigs = (p) => p.$$eval('.board-row .avatar', (els) => els.map((e) => e.innerHTML));

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await p.addInitScript(seed);
  await p.goto(url + '#verifiers', { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);

  check('the board says its rows are sample data', /Sample addresses/.test(await p.locator('.board .cards-note').innerText()));
  const n = await p.locator('.board-row').count();
  check('one avatar per row', n === 6 && (await p.locator('.board-row .avatar').count()) === n, String(n));
  const a = await sigs(p);
  check('every avatar is different', new Set(a).size === a.length);
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForTimeout(500);
  check('the same address gives the same avatar after a reload', JSON.stringify(a) === JSON.stringify(await sigs(p)));
  const reps = await p.$$eval('.board-rep', (els) => els.map((e) => parseInt(e.textContent, 10)));
  check('rows run from highest reputation to lowest', reps.every((r, i) => i === 0 || reps[i - 1] >= r), reps.join(','));
  check('avatars are hidden from screen readers', (await p.$$eval('.board-row .avatar', (els) => els.every((e) => e.getAttribute('aria-hidden') === 'true'))));
  check('the list has an accessible name', /by reputation/.test(await p.getAttribute('.board-list', 'aria-label')));
  const anim = await p.$eval('.avatar .eye', (e) => getComputedStyle(e).animationName);
  check('the eyes blink', anim === 'blink', anim);
  const delays = await p.$$eval('.board-row .avatar', (els) => els.map((e) => e.style.getPropertyValue('--blink-delay')));
  check('blink timing differs between avatars', new Set(delays).size > 1, delays.join(' '));

  const rm = await (await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })).newPage();
  await rm.addInitScript(seed);
  await rm.goto(url + '#verifiers', { waitUntil: 'networkidle' });
  check('reduced motion: no blinking', (await rm.$eval('.avatar .eye', (e) => getComputedStyle(e).animationName)) === 'none');

  const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage();
  await m.addInitScript(seed);
  await m.goto(url + '#verifiers', { waitUntil: 'networkidle' });
  await m.waitForTimeout(700);
  check('on a phone the page does not scroll sideways', (await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
  const box = await m.locator('.board-list').boundingBox();
  check('on a phone the board fits the screen', box && box.x >= 0 && box.x + box.width <= 390, JSON.stringify(box));

  if (process.env.SHOTS) {
    await p.locator('#verifiers').screenshot({ path: process.env.SHOTS + '/verifiers.png' });
    await m.locator('#verifiers').screenshot({ path: process.env.SHOTS + '/verifiers-phone.png' });
    const d = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    await d.addInitScript(seed);
    await d.goto(url + '#drift', { waitUntil: 'networkidle' });
    await d.waitForTimeout(700);
    await d.locator('.drift-bar input').focus();
    await d.keyboard.press('ArrowRight');
    await d.waitForTimeout(500);
    await d.locator('#drift').screenshot({ path: process.env.SHOTS + '/drift.png' });
  }
  await b.close();
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
