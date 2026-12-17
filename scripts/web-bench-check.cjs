// Browser check for the bench section: the honest empty state the repository
// ships, the bars when a results file has runs (a synthetic file is served by
// the test itself and never shipped), a broken file, reduced motion, phone width.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-bench-check.cjs [url]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ' (' + detail + ')' : ''}`);
  if (!ok) failed++;
};
const seed = () => sessionStorage.setItem('cl-intro', '1');
const synthetic = {
  schema: 1, taskCount: 20, gno: 'v1.8.0',
  baseline: { date: '2026-12-09', gno: 'v1.8.0', tasks: 20, unchangedPass: 0, oraclePass: 20 },
  runs: [
    { model: 'test-model-a', arm: 'without', tasks: 20, passed: 7, date: 'x', gno: 'v1.8.0' },
    { model: 'test-model-a', arm: 'cards', tasks: 20, passed: 18, date: 'x', gno: 'v1.8.0' },
    { model: 'test-model-a', arm: 'cards-heldout', tasks: 20, passed: 11, date: 'x', gno: 'v1.8.0', stopped: 'budget' },
    { model: 'test-model-b', arm: 'without', tasks: 20, passed: 0, date: 'x', gno: 'v1.8.0' },
  ],
};

(async () => {
  const b = await chromium.launch();
  const open = async (opts, route) => {
    const p = await (await b.newContext(opts)).newPage();
    await p.addInitScript(seed);
    if (route) await p.route('**/bench/results.json', route);
    await p.goto(url + '#bench', { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    return p;
  };
  const desk = { viewport: { width: 1280, height: 900 } };

  // 1. the file the repository ships: one real run, two arms, no difference
  const p = await open(desk);
  const shipped = await p.locator('#bench').innerText();
  check('the shipped file shows the real model', /openai\/gpt-oss-120b/.test(shipped));
  check('a smoke-test caveat is shown', /smoke test/.test(shipped));
  check('both arms read 19 of 20', (shipped.match(/19 of 20/g) || []).length === 2);
  check('two bars are drawn', (await p.locator('.bench-bar').count()) === 2);
  check('the empty state is not shown', (await p.locator('.bench-empty').count()) === 0);
  check('the scoring check is stated with its numbers', /passes 0 of 20 tasks and the cards’ own fixes pass 20 of 20/.test(await p.locator('.bench-baseline').innerText()));

  // 1b. the empty state, with a synthetic file that has no runs (never shipped)
  const e = await open(desk, (r) => r.fulfill({ json: { ...synthetic, runs: [] } }));
  const empty = await e.locator('.bench-empty').innerText();
  check('a file with no runs shows the empty state', /No model has been run yet/.test(empty));
  check('it says why and shows how to run one', /no key has been supplied/.test(empty) && /bench run -run/.test(empty));
  check('no bars are drawn without runs', (await e.locator('.bench-bar').count()) === 0);

  // 2. a results file with runs
  const q = await open(desk, (r) => r.fulfill({ json: synthetic }));
  check('two models are shown', (await q.locator('.bench-model').count()) === 2);
  check('rows only for the arms that ran', (await q.locator('.bench-model').nth(1).locator('.bench-row').count()) === 1);
  check('numbers are the file’s numbers', /18 of 20/.test(await q.locator('.bench-model').first().innerText()));
  check('a stopped run says so', /stopped early/.test(await q.locator('.bench-model').first().innerText()));
  const widths = await q.$$eval('.bench-model:first-child .bench-bar i', (els) => els.map((e) => e.style.width));
  check('bar widths are the pass rates', JSON.stringify(widths) === JSON.stringify(['35%', '90%', '55%']), widths.join(','));
  check('bars carry a text alternative', /18 of 20 tasks passed, 90 percent/.test(await q.locator('.bench-bar').nth(1).getAttribute('aria-label')));
  check('a 0 percent bar is empty, not hidden', (await q.locator('.bench-model').nth(1).locator('.bench-bar i').getAttribute('style')).includes('0%'));
  check('no empty-state text when there are runs', (await q.locator('.bench-empty').count()) === 0);

  // 3. a bad file
  const bad = await open(desk, (r) => r.fulfill({ body: '{"schema":9}', contentType: 'application/json' }));
  check('an unreadable file says so and shows no numbers', /could not be read/.test(await bad.locator('#bench').innerText()) && (await bad.locator('.bench-bar').count()) === 0);
  const gone = await open(desk, (r) => r.fulfill({ status: 404, body: 'no' }));
  check('a missing file says so', /could not be read/.test(await gone.locator('#bench').innerText()));

  // 4. reduced motion and phone
  const rm = await open({ ...desk, reducedMotion: 'reduce' }, (r) => r.fulfill({ json: synthetic }));
  check('reduced motion: the bars do not animate', (await rm.$eval('.bench-bar i', (e) => getComputedStyle(e).animationName)) === 'none');
  check('with motion allowed they grow in', (await q.$eval('.bench-bar i', (e) => getComputedStyle(e).animationName)) === 'bar-grow');
  const m = await open({ viewport: { width: 390, height: 844 }, isMobile: true }, (r) => r.fulfill({ json: synthetic }));
  check('on a phone the page does not scroll sideways', (await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);

  if (process.env.SHOTS) {
    for (const pg of [p, q, m]) { await pg.locator('#bench').scrollIntoViewIfNeeded(); await pg.waitForTimeout(1600); }
    await p.locator('#bench').screenshot({ path: process.env.SHOTS + '/bench-empty.png' });
    await q.locator('#bench').screenshot({ path: process.env.SHOTS + '/bench-runs.png' });
    await m.locator('#bench').screenshot({ path: process.env.SHOTS + '/bench-phone.png' });
  }
  await b.close();
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
