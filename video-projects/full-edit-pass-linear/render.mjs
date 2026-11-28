import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');

// Shutter motion blur (After Effects style): each output frame is the average of
// MB_SAMPLES sub-frame captures spread across a SHUTTER fraction of the frame
// interval (0.5 = 180° shutter). Discrete content (typed text, counters, timecode)
// is pinned to the frame's nominal time via __seek(t, tq) so it never ghosts.
//   MB_SAMPLES=1           -> no motion blur (fast draft)
//   STILLS="7.6,16.4"      -> write single PNG stills to renders/stills/ and exit
const MB_SAMPLES = Math.max(1, parseInt(process.env.MB_SAMPLES || '16', 10));
const SHUTTER = parseFloat(process.env.SHUTTER || '0.5');

async function main() {
  const projectDir = __dirname;
  const htmlPath = path.join(projectDir, 'index.html');
  const outMp4 = path.join(projectDir, 'renders', process.env.OUT || 'full-edit-pass-linear.mp4');
  const fps = 30;
  const duration = 29.0;
  const totalFrames = Math.round(fps * duration);

  const browser = await chromium.launch({
    headless: true,
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1.5 // Native 1920x1080 crisp output
  });
  const page = await context.newPage();
  await page.goto(`file://${htmlPath}?render=1`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const grab = async () => {
    const buf = await page.screenshot({ type: 'png' });
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    if (w !== 1920 || h !== 1080) throw new Error(`capture is ${w}x${h}, expected 1920x1080`);
    return buf;
  };
  const seek = (t, tq) => page.evaluate(([a, b]) => window.__seek(a, b), [t, tq]);

  if (process.env.STILLS) {
    const dir = path.join(projectDir, 'renders', 'stills');
    fs.mkdirSync(dir, { recursive: true });
    for (const s of process.env.STILLS.split(',')) {
      const t = parseFloat(s);
      await seek(t, t);
      fs.writeFileSync(path.join(dir, `t${t.toFixed(2)}.png`), await grab());
    }
    await browser.close();
    console.log(`Stills written to ${dir}`);
    return;
  }

  const N = MB_SAMPLES;
  const vf = N > 1
    ? `tmix=frames=${N},select='eq(mod(n\\,${N})\\,${N - 1})',setpts=N/(${fps}*TB)`
    : 'null';
  const ffmpeg = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-framerate', String(fps * N),
    '-i', '-',
    '-vf', vf,
    '-r', String(fps),
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '16',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    outMp4
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  const ffDone = new Promise((resolve, reject) => {
    ffmpeg.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)));
    ffmpeg.on('error', reject);
  });

  const t0 = Date.now();
  for (let f = 0; f < totalFrames; f++) {
    const tq = f / fps;
    for (let j = 0; j < N; j++) {
      const off = N > 1 ? ((j + 0.5) / N - 0.5) * SHUTTER / fps : 0;
      const t = Math.min(duration, Math.max(0, tq + off));
      await seek(t, tq);
      const buf = await grab();
      if (!ffmpeg.stdin.write(buf)) {
        await new Promise(r => ffmpeg.stdin.once('drain', r));
      }
    }
    if (f % 90 === 0 || f === totalFrames - 1) {
      const pct = (((f + 1) / totalFrames) * 100).toFixed(0);
      console.log(`Frame ${f + 1}/${totalFrames} (${pct}%) x${N} samples — ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
  }

  ffmpeg.stdin.end();
  await ffDone;
  await browser.close();
  console.log(`Rendered: ${outMp4}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
