// Frame-by-frame capture of the real site (served locally from the Pages build).
// node capture.cjs [snap]   -> renders/site_<seg>.mp4 (1720x968)
const { chromium } = require('playwright'); const { spawn } = require('child_process')
const SNAP = process.argv[2] === 'snap'
const ONLY = process.argv[3] ? process.argv[3].split(',') : null
const FPS = 30
;(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined
  const b = await chromium.launch({ proxy })
  const ctx = await b.newContext({ viewport: { width: 1290, height: 726 }, deviceScaleFactor: 1720 / 1290, ignoreHTTPSErrors: true })
  const p = await ctx.newPage()
  await p.addInitScript(() => { try { sessionStorage.setItem('cl-intro', '1') } catch {} })
  await p.goto('http://127.0.0.1:8811/Cairnlight/', { waitUntil: 'networkidle' })
  await p.waitForTimeout(1500)
  // trigger every reveal once, then go back to the top
  const H = await p.evaluate(() => document.body.scrollHeight)
  for (let y = 0; y < H; y += 400) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(120) }
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(800)
  const top = (id) => p.evaluate((id) => Math.round(document.getElementById(id).getBoundingClientRect().top + scrollY - 70), id)
  const sy = () => p.evaluate(() => scrollY)
  const ease = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
  const segs = [
    { name: 'hero', dur: 6.0, steps: async () => [
      { at: 0.7, scrollTo: 250, dur: 1.0 },
      { at: 1.8, run: async () => p.click('.prompt textarea') },
      { at: 1.9, type: 'tipjar.gno:3:8: package std is not in std', cps: 40 },
      { at: 3.4, run: async () => p.keyboard.press('Enter') },
      { at: 4.0, scrollBy: 90, dur: 0.8 } ] },
    { name: 'errors', dur: 9.0, steps: async () => [
      { at: 0.0, scrollTo: await top('errors'), dur: 1.2 },
      { at: 4.0, scrollBy: 330, dur: 4.5 } ] },
    { name: 'proof', dur: 9.2, steps: async () => [
      { at: 0.0, scrollTo: await top('proof'), dur: 1.2 } ] },
    { name: 'drift', dur: 15.4, steps: async () => [
      { at: 0.0, scrollTo: await top('drift'), dur: 1.2 },
      { at: 3.6, scrollBy: 120, dur: 1.0 },
      { at: 7.3, run: async () => p.evaluate(() => { const r = document.querySelector('#drift input[type=range]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(r, '1'); r.dispatchEvent(new Event('input', { bubbles: true })) }) },
      { at: 9.6, scrollBy: 380, dur: 4.0 } ] },
    { name: 'bench', dur: 13.7, steps: async () => [
      { at: 0.0, scrollTo: await top('bench'), dur: 1.2 },
      { at: 6.0, scrollBy: 260, dur: 5.0 } ] },
  ]
  for (const seg of segs) {
    if (ONLY && !ONLY.includes(seg.name)) continue
    const steps = await seg.steps(); const n = Math.round(seg.dur * FPS)
    let ff = null
    if (!SNAP) ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', '30', `${__dirname}/renders/site_${seg.name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] })
    const active = []
    for (let i = 0; i < n; i++) {
      const t = i / FPS
      for (const s of steps) if (!s.done && t >= s.at) {
        s.done = true
        if (s.run) await s.run()
        if (s.scrollTo !== undefined || s.scrollBy !== undefined) { const from = await sy(); active.push({ from, to: s.scrollTo ?? from + s.scrollBy, at: s.at, dur: s.dur }) }
        if (s.type) active.push({ type: s.type, at: s.at, cps: s.cps, n: 0 })
      }
      for (const a of active) {
        if (a.type) { const k = Math.min(a.type.length, Math.floor((t - a.at) * a.cps)); if (k > a.n) { await p.keyboard.type(a.type.slice(a.n, k)); a.n = k } continue }
        const y = a.from + (a.to - a.from) * ease((t - a.at) / a.dur); await p.evaluate((y) => scrollTo(0, y), y)
      }
      await p.waitForTimeout(16)
      if (SNAP) { if (i === n - 1 || i === Math.floor(n / 2)) await p.screenshot({ path: `${__dirname}/renders/site_${seg.name}_${i}.png` }) }
      else { const buf = await p.screenshot({ type: 'jpeg', quality: 93 }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)) }
    }
    if (ff) { ff.stdin.end(); await new Promise(r => ff.on('close', r)) }
    console.log('seg', seg.name, n)
  }
  await b.close()
})()
