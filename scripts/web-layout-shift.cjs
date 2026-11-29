// Record the browser's own layout-shift entries on a throttled mobile load, and
// say which elements moved. Lighthouse reports a score; this shows the cause.
//
//   cd web && npm run build && npx vite preview --port 4173 &
//   node scripts/web-layout-shift.cjs [url]
//
// Needs playwright (npm i -g playwright, or any project that has it).
const { chromium } = require('playwright');

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1, isMobile: true });
  const p = await ctx.newPage();
  await p.addInitScript(() => {
    window.__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        window.__shifts.push({
          t: Math.round(e.startTime),
          value: +e.value.toFixed(4),
          sources: (e.sources || []).map((s) => ({
            node: s.node ? (s.node.nodeName + '.' + (s.node.className || '')).slice(0, 40) : '?',
            from: [Math.round(s.previousRect.y), Math.round(s.previousRect.height)],
            to: [Math.round(s.currentRect.y), Math.round(s.currentRect.height)],
          })),
        });
      }
    }).observe({ type: 'layout-shift', buffered: true });
    window.__fontEvents = [];
    document.fonts.addEventListener('loadingdone', (e) => window.__fontEvents.push(Math.round(performance.now()) + 'ms: ' + e.fontfaces.map((f) => f.family + ' ' + f.weight).join(', ')));
  });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  // roughly Lighthouse's simulated slow 4G
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.goto(process.argv[2] || 'http://localhost:4173/', { waitUntil: 'load' });
  await p.waitForTimeout(4000);
  const shifts = await p.evaluate(() => window.__shifts);
  const fonts = await p.evaluate(() => window.__fontEvents);
  console.log('fonts loaded at:', fonts);
  console.log('total CLS:', shifts.reduce((a, s) => a + s.value, 0).toFixed(4));
  for (const s of shifts) console.log(JSON.stringify(s));
  await b.close();
})();
