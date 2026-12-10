// Takes the README screenshots from the production build (vite preview on 4173).
//   node scripts/web-screenshots.cjs [url]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const out = require('path').join(__dirname, '..', 'docs', 'screenshots');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.addInitScript(() => sessionStorage.setItem('cl-intro', '1'));
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/hero.png` });
  await p.addStyleTag({ content: '.header{visibility:hidden}' }); // a sticky header would land in the middle of element shots
  for (const id of ['proof', 'drift', 'fixes', 'bench', 'toolkit']) {
    const el = p.locator(`#${id}`);
    await el.scrollIntoViewIfNeeded();
    await p.waitForTimeout(1700);
    await el.screenshot({ path: `${out}/${id}.png` });
  }
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const q = await m.newPage();
  await q.addInitScript(() => sessionStorage.setItem('cl-intro', '1'));
  await q.goto(url, { waitUntil: 'networkidle' });
  await q.waitForTimeout(1500);
  await q.screenshot({ path: `${out}/phone.png` });
  await b.close();
})();
