// Browser checks for the proof timeline and the drift scrubber: keyboard use,
// the summary text, the example-data notice, reduced motion, phone width.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-drift-check.cjs [url]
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
  const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await p.addInitScript(seed);
  await p.goto(url + '#drift', { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);

  check('the scrubber says where its data came from', /make matrix.*Not read from a chain/.test(await p.locator('.drift .cards-note').innerText()));
  check('it starts on the older release', /v1\.7\.1/.test(await p.locator('.drift-summary').innerText()));

  await p.locator('.drift-bar input').focus();
  await p.keyboard.press('ArrowRight');
  check('ArrowRight moves to the newer release', (await p.locator('.drift-bar input').inputValue()) === '1');
  const sum = await p.locator('.drift-summary').innerText();
  check('the summary counts the real flips', /4 bugs gone, 0 fixes stopped working, 0 now fail differently, \d+ unchanged/.test(sum), sum);
  check('the gas shift is stated', /\+28 gas on v1\.8\.0/.test(sum), sum);
  check('four rows are marked gone', (await p.locator('.drift-row.c-gone').count()) === 4);
  check('the slider reads out the comparison', (await p.getAttribute('.drift-bar input', 'aria-valuetext')).includes('compared with v1.7.1'));
  await p.keyboard.press('Home');
  check('Home goes back', (await p.locator('.drift-bar input').inputValue()) === '0' && (await p.locator('.drift-row.c-gone').count()) === 0);

  await p.goto(url + '#proof', { waitUntil: 'networkidle' });
  await p.waitForTimeout(3200);
  check('the proof timeline has five steps, all lit after a while', (await p.locator('.timeline li.lit').count()) === 5);

  const rm = await (await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })).newPage();
  await rm.addInitScript(seed);
  await rm.goto(url, { waitUntil: 'networkidle' });
  check('reduced motion: every step is lit at once', (await rm.locator('.timeline li.lit').count()) === 5);

  const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage();
  await m.addInitScript(seed);
  await m.goto(url + '#drift', { waitUntil: 'networkidle' });
  await m.waitForTimeout(600);
  check('on a phone the page does not scroll sideways', (await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
  const cols = await m.$eval('.timeline', (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length);
  check('on a phone the timeline is one column', cols === 1, String(cols));

  await b.close();
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
