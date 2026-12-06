// Browser checks for the cards feed: loading state, staggered arrival, search,
// paging, keyboard, reduced motion, phone width.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-feed-check.cjs [url]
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
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.addInitScript(seed);
  // Hold the card data back so the loading state can be seen.
  let release;
  const gate = new Promise((r) => (release = r));
  await p.route('**/seedCards*.js', async (route) => { await gate; route.continue(); });
  await p.goto(url + '#fixes', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.cards[aria-busy="true"]');
  check('a skeleton shows while the data loads', (await p.locator('.skel').count()) === 6);
  check('the loading state is marked busy for screen readers', (await p.getAttribute('.cards', 'aria-busy')) === 'true');
  release();
  await p.waitForSelector('.card-row');
  check('after loading the skeleton is gone', (await p.locator('.skel').count()) === 0);
  check('the list says its cards are not on the chain', /not on the chain yet/.test(await p.locator('.cards > .cards-note').innerText()));

  check('20 cards are counted', /20 of 20 cards/.test(await p.locator('.feed-count').innerText()));
  check('six cards on the first page', (await p.locator('.card-row').count()) === 6);
  const delays = await p.$$eval('.card-item.arrive', (els) => els.map((e) => getComputedStyle(e).animationDelay));
  check('rows arrive one after another', delays.length === 6 && delays[0] === '0s' && delays[5] !== '0s', delays.join(','));

  await p.click('.pager button:has-text("next")');
  check('next goes to page 2', /page 2 of 4/.test(await p.locator('.pager').innerText()));
  await p.click('.pager button:has-text("next")');
  await p.click('.pager button:has-text("next")');
  check('the last page has what is left', (await p.locator('.card-row').count()) === 2 && (await p.locator('.pager button:has-text("next")').isDisabled()));
  await p.click('.pager button:has-text("previous")');
  await p.click('.pager button:has-text("previous")');
  await p.click('.pager button:has-text("previous")');
  check('previous is disabled on page 1', await p.locator('.pager button:has-text("previous")').isDisabled());

  await p.fill('.feed-search input', 'panic');
  check('search narrows by tag', /3 of 20 cards/.test(await p.locator('.feed-count').innerText()), await p.locator('.feed-count').innerText());
  check('and drops the pager when one page is enough', (await p.locator('.pager').count()) === 0);
  await p.fill('.feed-search input', 'crossing realm');
  check('every word has to match', (await p.locator('.card-row').count()) >= 1);
  await p.fill('.feed-search input', 'zzzzqq');
  check('no match says so', (await p.locator('text=No card matches').count()) === 1);
  await p.fill('.feed-search input', '');
  check('clearing the search brings everything back', /20 of 20/.test(await p.locator('.feed-count').innerText()));

  await p.locator('.card-row').first().focus();
  await p.keyboard.press('Enter');
  check('a card still opens from the keyboard', (await p.locator('.cardview').count()) === 1);
  check('the card shows its gas', /gas\)/.test(await p.locator('.proof').innerText()));

  const rm = await (await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })).newPage();
  await rm.addInitScript(seed);
  await rm.goto(url + '#fixes', { waitUntil: 'networkidle' });
  await rm.waitForSelector('.card-row');
  check('reduced motion: rows do not animate', (await rm.$eval('.card-item', (e) => getComputedStyle(e).animationName)) === 'none');

  const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage();
  await m.addInitScript(seed);
  await m.goto(url + '#fixes', { waitUntil: 'networkidle' });
  await m.waitForSelector('.card-row');
  check('on a phone the page does not scroll sideways', (await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);

  await b.close();
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
