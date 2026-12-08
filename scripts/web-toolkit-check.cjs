// Browser check for the toolkit section: the copy buttons put the right text on
// the clipboard, the download link serves CAIRNLIGHT.md, keyboard use, phone width.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-toolkit-check.cjs [url]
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
  await p.goto(url + '#toolkit', { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);

  check('the section says there is no release binary yet', /no release binary yet/.test(await p.locator('.kit .cards-note').innerText()));
  check('four install blocks', (await p.locator('.kit-block').count()) === 4);
  check('three tools listed', (await p.locator('.kit-tools li').count()) === 3);

  const copies = p.locator('.kit-block .copy');
  for (let i = 0; i < 4; i++) {
    const want = await p.locator('.kit-block pre code').nth(i).innerText();
    await copies.nth(i).click();
    const got = await p.evaluate(() => navigator.clipboard.readText());
    check(`copy button ${i + 1} copies its block exactly`, got.trim() === want.trim());
  }
  check('the button says copied', (await copies.nth(3).innerText()).includes('copied'));

  const json = await p.locator('.kit-block pre code').nth(3).innerText();
  let parsed = false;
  try { parsed = !!JSON.parse(json).mcpServers.cairnlight; } catch {}
  check('the .mcp.json block parses', parsed);

  const href = await p.getAttribute('.kit-download', 'href');
  const res = await p.request.get(new URL(href, url).toString());
  const text = await res.text();
  check('CAIRNLIGHT.md is served', res.ok() && /cairnlight_diagnose/.test(text) && !/<html/i.test(text), String(res.status()));
  check('the link downloads a file with that name', (await p.getAttribute('.kit-download', 'download')) === 'CAIRNLIGHT.md');

  await p.keyboard.press('Tab');
  await copies.first().focus();
  await p.keyboard.press('Enter');
  check('a copy button works from the keyboard', (await copies.first().innerText()).includes('copied'));
  check('code blocks can be scrolled by keyboard', (await p.locator('.kit-block pre').first().getAttribute('tabindex')) === '0');

  const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage();
  await m.addInitScript(seed);
  await m.goto(url + '#toolkit', { waitUntil: 'networkidle' });
  await m.waitForTimeout(700);
  check('on a phone the page does not scroll sideways', (await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
  if (process.env.SHOTS) {
    await p.locator('#toolkit').screenshot({ path: process.env.SHOTS + '/toolkit.png' });
    await m.locator('#toolkit').screenshot({ path: process.env.SHOTS + '/toolkit-phone.png' });
  }
  await b.close();
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
