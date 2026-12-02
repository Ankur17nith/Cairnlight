// Checks the hero in a real browser: the sphere draws, it stops drawing when
// paused or scrolled away, drag turns it, and the error input finds a sample.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-hero-check.cjs [url]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ' (' + detail + ')' : ''}`);
  if (!ok) failed++;
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.addInitScript(() => sessionStorage.setItem('cl-intro', '1'));
  // Count animation frames the page requests, to see when the sphere is idle.
  await p.addInitScript(() => {
    window.__raf = 0;
    const orig = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => { window.__raf++; return orig(cb); };
  });
  await p.goto(url, { waitUntil: 'networkidle' });
  const frames = async (ms) => { const a = await p.evaluate(() => window.__raf); await p.waitForTimeout(ms); return (await p.evaluate(() => window.__raf)) - a; };
  const lit = () => p.evaluate(() => {
    const c = document.querySelector('.sphere canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n;
  });

  check('sphere has drawn pixels', (await lit()) > 500, `${await lit()} px`);
  const running = await frames(1000);
  check('sphere animates while visible', running > 30, `${running} frames in 1s`);

  await p.click('.sphere-pause');
  await p.waitForTimeout(100);
  check('pause stops the loop', (await frames(800)) <= 2);
  await p.click('.sphere-pause');
  check('play resumes it', (await frames(800)) > 20);

  const before = await p.evaluate(() => document.querySelector('.sphere canvas').toDataURL());
  const box = await (await p.$('.sphere canvas')).boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down(); await p.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 40, { steps: 6 }); await p.mouse.up();
  const after = await p.evaluate(() => document.querySelector('.sphere canvas').toDataURL());
  check('dragging changes the picture', before !== after);

  await p.evaluate(() => document.querySelector('#fixes').scrollIntoView({ behavior: 'instant' }));
  await p.waitForTimeout(1200); // lets the counters' count-up, which also uses frames, finish
  check('scrolled away: no frames', (await frames(800)) <= 2);
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await p.waitForTimeout(300);
  check('scrolled back: running again', (await frames(800)) > 20);

  await p.fill('.prompt textarea', 'tipjar.gno:3:8: package std is not in std (/gnoroot/gnovm/stdlibs/std)');
  await p.press('.prompt textarea', 'Enter');
  const text = await p.textContent('.prompt-result');
  check('input finds the std sample', /share/.test(text) && /std/.test(text), text.slice(0, 80));
  await p.fill('.prompt textarea', 'zzzzzz qqqqqq');
  await p.click('.prompt .btn');
  check('input says so when nothing matches', /Nothing/.test(await p.textContent('.prompt-result')));

  // Reduced motion: one still frame, no loop, no Pause button.
  const rm = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const q = await rm.newPage();
  await q.addInitScript(() => sessionStorage.setItem('cl-intro', '1'));
  await q.addInitScript(() => { window.__raf = 0; const o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => { window.__raf++; return o(cb); }; });
  await q.goto(url, { waitUntil: 'networkidle' });
  const r0 = await q.evaluate(() => window.__raf); await q.waitForTimeout(800);
  check('reduced motion: no loop', (await q.evaluate(() => window.__raf)) - r0 <= 1);
  check('reduced motion: still frame drawn', (await q.evaluate(() => { const c = document.querySelector('.sphere canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true; return false; })));
  check('reduced motion: no pause button', (await q.$('.sphere-pause')) === null);

  await b.close();
  console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})();
