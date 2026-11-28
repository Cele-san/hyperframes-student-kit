#!/usr/bin/env node
/**
 * Deterministic Playwright Renderer with True 16-Sample 180° Shutter Temporal Motion Blur
 *
 * Usage:
 *   node scripts/render.mjs --draft     (1 sample/frame, fast visual verification -> renders/swarm-studio-draft.mp4)
 *   node scripts/render.mjs             (16-sample 180° shutter temporal blur -> renders/swarm-studio-gemini-neon.mp4)
 *
 * Guarantees (Linear V2 §6 & §11):
 *   - 1920x1080 exact frame dimensions asserted on capture
 *   - Dual-clock seek window.__seek(t_sub, t_frame) so discrete text/carets/timecodes stay ghost-free
 *   - 16-sample temporal averaging via FFmpeg SIMD tmix filter across 180° shutter (SHUTTER = 0.5)
 *   - Atomic MP4 write via .tmp.mp4 -> rename on exit 0
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { spawn } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/andy/Projects/OperatorOS/agentic-editor/hyperframes-editor/node_modules/playwright');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_DIR = path.resolve(__dirname, '..');
const RENDERS_DIR = path.join(PROJECT_DIR, 'renders');
const AUDIO_WAV = path.join(RENDERS_DIR, 'audio-master.wav');
const CHROME_EXEC =
  '/Users/andy/Library/Caches/ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-mac-arm64/chrome-headless-shell';

const IS_DRAFT = process.argv.includes('--draft');
const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const DURATION = 26;
const TOTAL_FRAMES = DURATION * FPS; // 780
const MB_SAMPLES = IS_DRAFT ? 1 : 16;
const SHUTTER = 0.5; // 180° shutter
const WORKERS = 8;

const OUT_FINAL = path.join(
  RENDERS_DIR,
  IS_DRAFT ? 'swarm-studio-draft.mp4' : 'swarm-studio-gemini-neon.mp4'
);
const OUT_TMP = OUT_FINAL + '.tmp.mp4';

function assertPngDimensions(buf) {
  if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50) {
    throw new Error('Invalid PNG buffer captured');
  }
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  if (w !== WIDTH || h !== HEIGHT) {
    throw new Error(`Expected ${WIDTH}x${HEIGHT} PNG, got ${w}x${h}`);
  }
}

async function writeToStream(stream, buf) {
  if (!stream.write(buf)) {
    await new Promise((res) => stream.once('drain', res));
  }
}

async function main() {
  const tStart = Date.now();
  fs.mkdirSync(RENDERS_DIR, { recursive: true });
  const hasAudio = fs.existsSync(AUDIO_WAV);

  const url = pathToFileURL(path.join(PROJECT_DIR, 'index.html')).href;
  console.log(
    `Rendering Swarm Studio (${IS_DRAFT ? 'DRAFT 1x' : 'MASTER 16x 180° shutter'}) | ` +
    `${TOTAL_FRAMES} frames @ ${FPS}fps | ${WIDTH}x${HEIGHT} | audio=${hasAudio}`
  );

  // Build ffmpeg command
  const ffArgs = [
    '-y', '-v', 'error',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-r', String(FPS * MB_SAMPLES),
    '-i', 'pipe:0',
  ];
  if (hasAudio) {
    ffArgs.push('-i', AUDIO_WAV);
  }
  if (MB_SAMPLES > 1) {
    const weights = Array(MB_SAMPLES).fill('1').join(' ');
    ffArgs.push(
      '-vf',
      `tmix=frames=${MB_SAMPLES}:weights='${weights}',select='eq(mod(n\\,${MB_SAMPLES})\\,${MB_SAMPLES - 1})',setpts=N/(${FPS}*TB)`
    );
  }
  ffArgs.push(
    '-r', String(FPS),
    '-c:v', 'libx264',
    '-preset', IS_DRAFT ? 'veryfast' : 'slow',
    '-crf', IS_DRAFT ? '22' : '16',
    '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-colorspace', 'bt709',
    '-movflags', '+faststart'
  );
  if (hasAudio) {
    ffArgs.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  }
  ffArgs.push(OUT_TMP);

  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
  const ffDone = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}`));
    });
  });

  const browser = await chromium.launch({
    headless: true,
    executablePath: CHROME_EXEC,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  });

  try {
    // Spin up parallel pages
    const pages = [];
    for (let w = 0; w < WORKERS; w++) {
      const ctx = await browser.newContext({
        viewport: { width: WIDTH, height: HEIGHT },
        deviceScaleFactor: 1,
      });
      const page = await ctx.newPage();
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      pages.push(page);
    }

    // Query which frames need 16-sample temporal motion blur
    const blurMask = await pages[0].evaluate((total) => {
      const arr = [];
      for (let f = 0; f < total; f++) arr.push(Boolean(window.__needsBlur(f)));
      return arr;
    }, TOTAL_FRAMES);

    const blurFramesCount = blurMask.filter(Boolean).length;
    console.log(`Motion-blur active frames: ${blurFramesCount}/${TOTAL_FRAMES}`);

    let checkedDims = false;
    const dt = 1 / FPS;

    // Render frame-by-frame in parallel worker batches (strict ordered write to ffmpeg stdin)
    for (let base = 0; base < TOTAL_FRAMES; base += WORKERS) {
      const batchCount = Math.min(WORKERS, TOTAL_FRAMES - base);
      const batchPromises = [];

      for (let w = 0; w < batchCount; w++) {
        const frameIdx = base + w;
        const page = pages[w];
        const tFrame = frameIdx / FPS;
        const doBlur = MB_SAMPLES > 1 && blurMask[frameIdx];

        batchPromises.push(
          (async () => {
            if (!doBlur) {
              await page.evaluate(([ts, tf]) => window.__seek(ts, tf), [tFrame, tFrame]);
              const png = await page.screenshot({ type: 'png' });
              if (!checkedDims) {
                assertPngDimensions(png);
                checkedDims = true;
              }
              return { repeated: true, buf: png };
            } else {
              const bufs = [];
              for (let s = 0; s < MB_SAMPLES; s++) {
                // Centered 180° shutter window across [tFrame - 0.5*SHUTTER*dt, tFrame + 0.5*SHUTTER*dt]
                const frac = s / (MB_SAMPLES - 1) - 0.5;
                const tSub = Math.max(0, Math.min(DURATION, tFrame + frac * SHUTTER * dt));
                await page.evaluate(([ts, tf]) => window.__seek(ts, tf), [tSub, tFrame]);
                const png = await page.screenshot({ type: 'png' });
                if (!checkedDims) {
                  assertPngDimensions(png);
                  checkedDims = true;
                }
                bufs.push(png);
              }
              return { repeated: false, bufs };
            }
          })()
        );
      }

      const results = await Promise.all(batchPromises);
      for (const r of results) {
        if (r.repeated) {
          for (let s = 0; s < MB_SAMPLES; s++) {
            await writeToStream(ff.stdin, r.buf);
          }
        } else {
          for (const b of r.bufs) {
            await writeToStream(ff.stdin, b);
          }
        }
      }

      const doneFrames = base + batchCount;
      if (doneFrames % 90 === 0 || doneFrames === TOTAL_FRAMES) {
        const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
        console.log(`  [${doneFrames}/${TOTAL_FRAMES}] frames rendered (${elapsed}s)`);
      }
    }

    ff.stdin.end();
    await ffDone;
    fs.renameSync(OUT_TMP, OUT_FINAL);
    console.log(`Atomic render complete -> ${OUT_FINAL} (${((Date.now() - tStart) / 1000).toFixed(1)}s)`);
  } finally {
    await browser.close();
    if (fs.existsSync(OUT_TMP)) {
      try { fs.unlinkSync(OUT_TMP); } catch (_) {}
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
