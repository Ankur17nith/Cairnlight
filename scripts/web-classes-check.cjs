// Browser checks for the error-categories grid: tiles, filter chips, the text
// filter, keyboard use, and reduced motion.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-classes-check.cjs [url]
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
  await p.goto(url + '#errors', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);

  const tiles = () => p.$$eval('.class-grid .tile', (els) => els.map((e) => e.querySelector('h3').textContent));
  check('one tile per category', (await tiles()).length === 9, (await tiles()).join(','));

  const withCards = await p.$$eval('.tile.has h3', (els) => els.map((e) => e.textContent));
  check('only categories with cards are highlighted', withCards.join(',') === 'Type check,Tool', withCards.join(','));
  const typeCount = await p.$eval('.tile.has .tile-count', (e) => e.textContent.trim());
  check('card count matches the sample data', typeCount === '2 cards' || typeCount === '1 card', typeCount);

  await p.click('.chip:has-text("panic")');
  check('a category chip narrows to one tile', (await tiles()).join() === 'Panic');
  check('the chip reports it is pressed', (await p.getAttribute('.chip:has-text("panic")', 'aria-pressed')) === 'true');
  await p.click('.chip:has-text("all")');

  await p.fill('.class-filter input', 'syntax');
  check('typing filters by words', (await tiles()).join() === 'Parse');
  await p.fill('.class-filter input', '1ba61c8e');
  check('a class key finds its category', (await tiles()).join() === 'Type check');
  await p.fill('.class-filter input', 'zzzzzz');
  check('nothing matching says so', (await tiles()).length === 0 && (await p.locator('text=No category matches').count()) === 1);
  await p.fill('.class-filter input', '');

  await p.focus('.chip:has-text("all")');
  await p.keyboard.press('Tab');
  await p.keyboard.press('Enter');
  check('chips work from the keyboard (Tab to the next chip, Enter)', (await p.getAttribute('.chip:has-text("typecheck")', 'aria-pressed')) === 'true' && (await tiles()).join() === 'Type check');

  const anim = await p.$eval('.cat-icon rect', (e) => getComputedStyle(e).animationName);
  check('icons animate', anim === 'dotpulse');

  const rm = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const q = await rm.newPage();
  await q.addInitScript(seed);
  await q.goto(url, { waitUntil: 'networkidle' });
  check('reduced motion: icons are still', (await q.$eval('.cat-icon rect', (e) => getComputedStyle(e).animationName)) === 'none');

  await b.close();
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
