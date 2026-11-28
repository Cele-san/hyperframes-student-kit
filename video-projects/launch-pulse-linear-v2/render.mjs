// Launch Pulse (Linear V2) deterministic renderer.
// Architecture reused from video-projects/full-edit-pass-linear/render.mjs:
//   - 180° shutter temporal motion blur: each output frame averages MB_SAMPLES
//     sub-frame captures spread across SHUTTER of the frame interval.
//   - Ghost-free discrete text: window.__seek(t_sub, t_frame) pins typed text,
//     carets and counters to the frame's nominal time.
//   - Strict 1920x1080 capture validation + atomic temp-file write.
//
//   MB_SAMPLES=1            -> no motion blur (fast draft)
//   STILLS="7.6,16.4"       -> write single PNG stills to renders/stills/ and exit
//   OUT=name.mp4            -> override output file name
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');

const MB_SAMPLES = Math.max(1, parseInt(process.env.MB_SAMPLES || '16', 10));
const SHUTTER = parseFloat(process.env.SHUTTER || '0.5');
const FPS = 30;
const DURATION = 30.0;
const W = 1920, H = 1080;

async function main() {
  const projectDir = __dirname;
  const htmlPath = path.join(projectDir, 'index.html');
  const rendersDir = path.join(projectDir, 'renders');
  fs.mkdirSync(rendersDir, { recursive: true });
  const outMp4 = path.join(rendersDir, process.env.OUT || 'launch-pulse-linear-v2.mp4');
  const tmpMp4 = outMp4.replace(/\.mp4$/, '.tmp.mp4');
  const totalFrames = Math.round(FPS * DURATION);

  const browser = await chromium.launch({
    headless: true,
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1.5 // 1280x720 design stage -> native 1920x1080 capture
  });
  const page = await context.newPage();
  page.on('pageerror', e => { console.error('PAGE ERROR:', e.message); });
  await page.goto(`file://${htmlPath}?render=1`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const fontsOk = await page.evaluate(() => [
    "400 20px Geist", "500 20px Geist", "600 20px Geist", "400 20px 'Geist Mono'", "500 20px 'Geist Mono'"
  ].map(f => document.fonts.check(f)));
  if (fontsOk.includes(false)) throw new Error(`Geist fonts failed to load: ${JSON.stringify(fontsOk)}`);

  const grab = async () => {
    const buf = await page.screenshot({ type: 'png' });
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    if (w !== W || h !== H) throw new Error(`capture is ${w}x${h}, expected ${W}x${H}`);
    return buf;
  };
  const seek = (t, tq) => page.evaluate(([a, b]) => window.__seek(a, b), [t, tq]);

  if (process.env.STILLS) {
    const dir = path.join(rendersDir, 'stills');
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
    ? `tmix=frames=${N},select='eq(mod(n\\,${N})\\,${N - 1})',setpts=N/(${FPS}*TB)`
    : 'null';
  if (fs.existsSync(tmpMp4)) fs.unlinkSync(tmpMp4);
  const ffmpeg = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-vcodec', 'png',
    '-framerate', String(FPS * N),
    '-i', '-',
    '-vf', vf,
    '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    '-f', 'mp4', tmpMp4
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  const ffDone = new Promise((resolve, reject) => {
    ffmpeg.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)));
    ffmpeg.on('error', reject);
  });

  const t0 = Date.now();
  for (let f = 0; f < totalFrames; f++) {
    const tq = f / FPS;
    for (let j = 0; j < N; j++) {
      const off = N > 1 ? ((j + 0.5) / N - 0.5) * SHUTTER / FPS : 0;
      const t = Math.min(DURATION, Math.max(0, tq + off));
      await seek(t, tq);
      const buf = await grab();
      if (!ffmpeg.stdin.write(buf)) await new Promise(r => ffmpeg.stdin.once('drain', r));
    }
    if (f % 90 === 0 || f === totalFrames - 1) {
      const pct = (((f + 1) / totalFrames) * 100).toFixed(0);
      console.log(`Frame ${f + 1}/${totalFrames} (${pct}%) x${N} samples — ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
  }

  ffmpeg.stdin.end();
  await ffDone;
  await browser.close();
  fs.renameSync(tmpMp4, outMp4); // atomic replace: last good MP4 survives any failure above
  console.log(`Rendered: ${outMp4}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
