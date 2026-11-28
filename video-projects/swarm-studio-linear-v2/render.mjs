// Swarm Studio (Linear V2) deterministic renderer.
// Architecture reused from video-projects/full-edit-pass-linear/render.mjs
// (and its launch-pulse-linear-v2 hardening):
//   - 180° shutter temporal motion blur: each output frame averages MB_SAMPLES
//     sub-frame captures spread across SHUTTER of the frame interval.
//   - Ghost-free discrete text: window.__seek(t_sub, t_frame) pins typed text,
//     carets, counters and timecode to the frame's nominal time.
//   - Strict 1920x1080 capture validation + atomic temp-file write.
//
//   MB_SAMPLES=1            -> no motion blur (fast draft)
//   STILLS="7.6,16.4"       -> write single PNG stills to renders/stills/ and exit
//   OUT=name.mp4            -> override output file name
//   WORKERS=4               -> parallel pages, each encodes a contiguous frame
//                              range; segments are stream-copied together.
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
const WORKERS = Math.max(1, parseInt(process.env.WORKERS || '4', 10));
const FPS = 30;
const DURATION = 26.0;
const W = 1920, H = 1080;

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('close', c => c === 0 ? resolve() : reject(new Error(`${cmd} exited ${c}`)));
    p.on('error', reject);
  });
}

async function openPage(browser, htmlPath) {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', e => { console.error('PAGE ERROR:', e.message); });
  await page.goto(`file://${htmlPath}?render=1`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const fontsOk = await page.evaluate(() => [
    '400 20px Geist', '500 20px Geist', '600 20px Geist', "400 20px 'Geist Mono'", "500 20px 'Geist Mono'"
  ].map(f => document.fonts.check(f)));
  if (fontsOk.includes(false)) throw new Error(`Geist fonts failed to load: ${JSON.stringify(fontsOk)}`);
  const grab = async () => {
    const buf = await page.screenshot({ type: 'png' });
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    if (w !== W || h !== H) throw new Error(`capture is ${w}x${h}, expected ${W}x${H}`);
    return buf;
  };
  const seek = (t, tq) => page.evaluate(([a, b]) => window.__seek(a, b), [t, tq]);
  return { page, grab, seek };
}

async function renderRange(browser, htmlPath, f0, f1, outFile, tag) {
  const { grab, seek } = await openPage(browser, htmlPath);
  const N = MB_SAMPLES;
  const vf = N > 1
    ? `tmix=frames=${N},select='eq(mod(n\\,${N})\\,${N - 1})',setpts=N/(${FPS}*TB)`
    : 'null';
  const ffmpeg = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-vcodec', 'png',
    '-framerate', String(FPS * N),
    '-i', '-',
    '-vf', vf,
    '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
    '-pix_fmt', 'yuv420p',
    '-f', 'mp4', outFile
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ffDone = new Promise((resolve, reject) => {
    ffmpeg.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)));
    ffmpeg.on('error', reject);
  });
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    const tq = f / FPS;
    for (let j = 0; j < N; j++) {
      const off = N > 1 ? ((j + 0.5) / N - 0.5) * SHUTTER / FPS : 0;
      const t = Math.min(DURATION, Math.max(0, tq + off));
      await seek(t, tq);
      const buf = await grab();
      if (!ffmpeg.stdin.write(buf)) await new Promise(r => ffmpeg.stdin.once('drain', r));
    }
    if ((f - f0) % 60 === 0 || f === f1 - 1) {
      console.log(`[${tag}] frame ${f + 1}/${f1} x${N} — ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
  }
  ffmpeg.stdin.end();
  await ffDone;
}

async function main() {
  const projectDir = __dirname;
  const htmlPath = path.join(projectDir, 'index.html');
  const rendersDir = path.join(projectDir, 'renders');
  fs.mkdirSync(rendersDir, { recursive: true });
  const outMp4 = path.join(rendersDir, process.env.OUT || 'swarm-studio-linear-v2.mp4');
  const tmpMp4 = outMp4.replace(/\.mp4$/, '.tmp.mp4');
  const totalFrames = Math.round(FPS * DURATION);

  const browser = await chromium.launch({
    headless: true,
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  });

  if (process.env.STILLS) {
    const { grab, seek } = await openPage(browser, htmlPath);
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

  const segDir = path.join(rendersDir, '.segments');
  fs.rmSync(segDir, { recursive: true, force: true });
  fs.mkdirSync(segDir, { recursive: true });
  const per = Math.ceil(totalFrames / WORKERS);
  const jobs = [];
  const segs = [];
  for (let k = 0; k < WORKERS; k++) {
    const f0 = k * per, f1 = Math.min(totalFrames, f0 + per);
    if (f0 >= f1) break;
    const seg = path.join(segDir, `seg${k}.mp4`);
    segs.push(seg);
    jobs.push(renderRange(browser, htmlPath, f0, f1, seg, `w${k}`));
  }
  const t0 = Date.now();
  await Promise.all(jobs);
  await browser.close();

  const list = path.join(segDir, 'list.txt');
  fs.writeFileSync(list, segs.map(s => `file '${s}'`).join('\n'));
  if (fs.existsSync(tmpMp4)) fs.unlinkSync(tmpMp4);
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
    '-c', 'copy', '-movflags', '+faststart', '-f', 'mp4', tmpMp4]);
  fs.renameSync(tmpMp4, outMp4); // atomic replace: last good MP4 survives any failure above
  fs.rmSync(segDir, { recursive: true, force: true });
  console.log(`Rendered: ${outMp4} (${totalFrames} frames, x${MB_SAMPLES} samples, ${WORKERS} workers, ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
