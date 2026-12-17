// node render.cjs <scene> <seconds> <out.mp4|snap:t1,t2,...>
const { chromium } = require('playwright'); const { spawn } = require('child_process')
const [scene, secs, out] = [process.argv[2], parseFloat(process.argv[3]), process.argv[4]]
;(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
  await p.goto('http://127.0.0.1:8877/scenes.html'); await p.evaluate(() => window.ready)
  await p.evaluate((s) => window.setScene(s), scene)
  if (out.startsWith('snap:')) {
    for (const t of out.slice(5).split(',')) { await p.evaluate((t) => window.render(t), +t); await p.screenshot({ path: `${__dirname}/renders/${scene}_${t}.png` }) }
    await b.close(); return
  }
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', '30', out], { stdio: ['pipe', 'inherit', 'inherit'] })
  const n = Math.round(secs * 30)
  for (let i = 0; i < n; i++) { await p.evaluate((t) => window.render(t), i / 30); const buf = await p.screenshot({ type: 'jpeg', quality: 95 }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)) }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close(); console.log(out, n)
})()
