#!/usr/bin/env node
/**
 * Deterministic 120 BPM Linear V2 Audio Builder for Swarm Studio (26.00s, 48kHz Stereo)
 *
 * Layers:
 *  1. Minimalist dark cobalt electronic pulse underscore (D minor, 120 BPM):
 *     - Deep filtered sub-bass pulse on 8th-note groove
 *     - Restrained muted pluck arpeggio during demo sprints (Acts 1–4)
 *     - Atmospheric pad swell opening into Act 1, lifting into Act 5 title card
 *     - Spacious resonant closing chord on Act 6 emblem lockup (rings out gently)
 *  2. Beat-synced real studio SFX from assets/sfx/ (keystroke ticks, send chime,
 *     station arrival thuds, lock confirmations, convergence whooshes, riser)
 *  3. Loudness-normalized to -14.0 LUFS (-1.0 dBTP) via ffmpeg loudnorm
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_DIR = path.resolve(__dirname, '..');
const SFX_DIR = path.join(PROJECT_DIR, 'assets', 'sfx');
const OUT_RAW = path.join(PROJECT_DIR, 'renders', 'audio-raw.wav');
const OUT_WAV = path.join(PROJECT_DIR, 'renders', 'audio-master.wav');

const SR = 48000;
const DURATION = 26.0;
const TOTAL_SAMPLES = Math.round(SR * DURATION);
const L = new Float32Array(TOTAL_SAMPLES);
const R = new Float32Array(TOTAL_SAMPLES);

// Deterministic helpers
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Soft saturation for warm hardware feel
function softClip(x) {
  return Math.tanh(x * 1.15) * 0.92;
}

// Mix a mono/stereo buffer at time tSec with gain and pan (-1..+1)
function addSample(idx, leftVal, rightVal) {
  if (idx >= 0 && idx < TOTAL_SAMPLES) {
    L[idx] += leftVal;
    R[idx] += rightVal;
  }
}

// ---------------------------------------------------------------------------
// 1. SYNTH UNDERSCORE (120 BPM -> 1 beat = 0.50s, 1 8th note = 0.25s)
// ---------------------------------------------------------------------------

// Deep warm pad chord generator
function addPad(tStart, dur, midiNotes, gain, attack = 0.8, release = 1.4) {
  const s0 = Math.floor(tStart * SR);
  const len = Math.floor(dur * SR);
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SR;
    let env = 1.0;
    if (t < attack) env = Math.sin((t / attack) * Math.PI * 0.5);
    else if (t > dur - release) env = Math.max(0, Math.cos(((t - (dur - release)) / release) * Math.PI * 0.5));

    let vL = 0;
    let vR = 0;
    for (let n = 0; n < midiNotes.length; n++) {
      const hz = midiToHz(midiNotes[n]);
      // Subtle stereo detune for width
      const a = Math.sin(2 * Math.PI * (hz * 0.9985) * t + n * 0.7);
      const b = Math.sin(2 * Math.PI * (hz * 1.0015) * t + n * 1.3);
      const h2 = 0.22 * Math.sin(2 * Math.PI * hz * 2 * t + n);
      vL += (a + h2) * 0.26;
      vR += (b + h2) * 0.26;
    }
    addSample(idx, vL * env * gain, vR * env * gain);
  }
}

// Warm filtered analog bass pulse (8th notes)
function addBassPulse(tStart, midiNote, dur, gain) {
  const s0 = Math.floor(tStart * SR);
  const len = Math.floor(dur * SR);
  const hz = midiToHz(midiNote);
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx >= TOTAL_SAMPLES) break;
    const t = i / SR;
    const atk = Math.min(1, t / 0.008);
    const dec = Math.exp(-t * 9.5);
    const env = atk * dec;
    // Fundamental + warm 2nd harmonic + gentle 3rd harmonic decaying faster
    const sig =
      Math.sin(2 * Math.PI * hz * t) * 0.75 +
      Math.sin(2 * Math.PI * hz * 2 * t) * 0.25 * Math.exp(-t * 14) +
      Math.sin(2 * Math.PI * hz * 3 * t) * 0.10 * Math.exp(-t * 22);
    addSample(idx, sig * env * gain, sig * env * gain);
  }
}

// Muted Linear-style precision pluck (clean glassy sine/triangle hybrid)
function addPluck(tStart, midiNote, gain, pan = 0) {
  const s0 = Math.floor(tStart * SR);
  const len = Math.floor(0.32 * SR);
  const hz = midiToHz(midiNote);
  const gL = gain * (0.5 - pan * 0.35);
  const gR = gain * (0.5 + pan * 0.35);
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx >= TOTAL_SAMPLES) break;
    const t = i / SR;
    const atk = Math.min(1, t / 0.004);
    const dec = Math.exp(-t * 14.0);
    const sig =
      Math.sin(2 * Math.PI * hz * t) * 0.78 +
      Math.sin(2 * Math.PI * hz * 2 * t) * 0.22 * Math.exp(-t * 28);
    addSample(idx, sig * atk * dec * gL, sig * atk * dec * gR);
  }
}

// Soft minimal kick/pulse tick on quarter beats
function addSubKick(tStart, gain) {
  const s0 = Math.floor(tStart * SR);
  const len = Math.floor(0.18 * SR);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const idx = s0 + i;
    if (idx >= TOTAL_SAMPLES) break;
    const t = i / SR;
    const freq = 48 + 72 * Math.exp(-t * 36);
    phase += (2 * Math.PI * freq) / SR;
    const env = Math.min(1, t / 0.003) * Math.exp(-t * 18);
    const v = Math.sin(phase) * env * gain;
    addSample(idx, v, v);
  }
}

// Build chord & rhythmic arrangement across 26.00s
// D minor / F major9 / Bb major7 / A minor9 (modern minimalist cinema)
addPad(0.0, 4.8, [38, 50, 57, 60, 64], 0.24, 0.7, 0.9);   // Dm9 open
addPad(4.4, 9.8, [38, 50, 57, 62, 65], 0.18, 0.6, 1.0);   // Dm7 swarm sprint
addPad(14.0, 7.2, [41, 53, 60, 64, 67], 0.20, 0.5, 1.2);  // Fmaj9 convergence + review
addPad(21.0, 2.8, [34, 46, 53, 57, 62], 0.16, 0.6, 1.1);  // Bbmaj7 quiet title card
addPad(23.3, 2.7, [38, 50, 57, 62, 69], 0.26, 0.45, 1.6); // D5/9 spacious outro ring-out

// Rhythmic 8th-note bass & precision plucks during active product sprints (0.50s -> 20.50s)
const arpPattern = [62, 65, 69, 64, 62, 69, 67, 65]; // D4 F4 A4 E4 ...
const bassRoots = [
  { t: 0.0, note: 38 },  // D2
  { t: 4.5, note: 38 },  // D2
  { t: 9.0, note: 34 },  // Bb1
  { t: 11.5, note: 36 }, // C2
  { t: 14.0, note: 41 }, // F2
  { t: 17.0, note: 38 }, // D2
];

function getBassRoot(t) {
  let root = 38;
  for (const r of bassRoots) {
    if (t >= r.t) root = r.note;
  }
  return root;
}

for (let step = 2; step < 82; step++) {
  const t = step * 0.25; // 8th-note grid (120 BPM)
  const isQuarter = step % 2 === 0;
  const energy =
    t < 2.4 ? 0.48 :
    t < 4.4 ? 0.72 :
    t < 20.2 ? 0.92 :
    Math.max(0, 1 - (t - 20.2) / 0.6);

  if (energy <= 0.01) continue;

  const root = getBassRoot(t);
  addBassPulse(t, root, 0.22, (isQuarter ? 0.22 : 0.14) * energy);
  if (isQuarter && t >= 2.5 && t <= 20.0) {
    addSubKick(t, 0.26 * energy);
  }
  if (t >= 2.5 && t <= 20.0) {
    const arpNote = arpPattern[step % arpPattern.length];
    const pan = ((step % 4) - 1.5) * 0.35;
    addPluck(t, arpNote, (step % 4 === 0 ? 0.13 : 0.08) * energy, pan);
  }
}

// ---------------------------------------------------------------------------
// 2. DECODE & MIX REAL STUDIO SFX FROM assets/sfx/
// ---------------------------------------------------------------------------
const sfxCache = new Map();
function loadSfx(name) {
  if (sfxCache.has(name)) return sfxCache.get(name);
  const fp = path.join(SFX_DIR, name);
  const raw = execFileSync('ffmpeg', [
    '-v', 'error',
    '-i', fp,
    '-f', 'f32le',
    '-ac', '2',
    '-ar', String(SR),
    'pipe:1',
  ], { maxBuffer: 64 * 1024 * 1024 });
  const floats = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  sfxCache.set(name, floats);
  return floats;
}

function placeSfx(name, tSec, gain = 0.28, maxDurSec = 2.0) {
  const data = loadSfx(name);
  const s0 = Math.floor(tSec * SR);
  const frames = Math.min(data.length / 2, Math.floor(maxDurSec * SR));
  for (let i = 0; i < frames; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    // Short tail fade if truncated
    const fade = i > frames - 800 ? (frames - i) / 800 : 1.0;
    addSample(idx, data[i * 2] * gain * fade, data[i * 2 + 1] * gain * fade);
  }
}

// Act 1: Keystroke ticks for `/ship ep14` (10 chars across 0.90s -> 2.05s)
for (let c = 0; c < 10; c++) {
  const tc = 0.90 + (c / 10) * 1.15;
  placeSfx('tick.wav', tc, 0.22, 0.12);
}
// Send flash + dispatch whoosh + dive into Caleb
placeSfx('click-pop.wav', 2.40, 0.34, 0.45);
placeSfx('whoosh-med.wav', 2.68, 0.24, 0.90);
placeSfx('resolve-soft.wav', 3.24, 0.26, 0.70);
placeSfx('whoosh-exit.wav', 3.72, 0.30, 0.85);

// Act 2: Station arrivals (clack/thud) + lock confirmations + lateral hops
placeSfx('thud-low.wav', 4.50, 0.30, 0.45);      // Station 01 Caleb arrival
placeSfx('stamp.wav', 5.85, 0.26, 0.55);         // 9.4 LOCKED
placeSfx('whoosh-med.wav', 6.45, 0.24, 0.55);    // Hop 1->2
placeSfx('thud-low.wav', 6.95, 0.30, 0.45);      // Station 02 Oda arrival
placeSfx('resolve-soft.wav', 8.38, 0.26, 0.65);  // MOTION.MP4 ready
placeSfx('whoosh-med.wav', 8.85, 0.24, 0.55);    // Hop 2->3
placeSfx('thud-low.wav', 9.35, 0.30, 0.45);      // Station 03 Kai arrival
placeSfx('tick.wav', 9.65, 0.20, 0.14);          // Clip snap tick
placeSfx('tick.wav', 9.95, 0.20, 0.14);          // Clip snap tick
placeSfx('click-pop.wav', 10.56, 0.26, 0.35);    // Red review pin drop
placeSfx('whoosh-med.wav', 11.25, 0.24, 0.55);   // Hop 3->4
placeSfx('thud-low.wav', 11.75, 0.30, 0.45);     // Station 04 Brandon arrival
for (let q = 0; q < 6; q++) {
  placeSfx('tick.wav', 11.90 + q * 0.14, 0.18, 0.12);
}
placeSfx('resolve-soft.wav', 13.46, 0.32, 0.75); // PASSED sweep complete

// Act 3: 2x2 pull-back + artifact convergence + dive to Master Review
placeSfx('whoosh-med.wav', 14.02, 0.24, 0.65);
placeSfx('slam-air.wav', 15.62, 0.24, 0.65);     // 4 artifacts converge
placeSfx('whoosh-exit.wav', 16.30, 0.26, 0.75);  // Dive into Master Review

// Act 4: Review scrub + click Apply & Re-anchor + 0 FRAME DRIFT chime + riser into Title Card
placeSfx('click-pop.wav', 17.95, 0.22, 0.35);    // Pin popover open
placeSfx('click-pop.wav', 19.00, 0.36, 0.40);    // Click Apply & Re-anchor
placeSfx('resolve-soft.wav', 19.98, 0.36, 0.90); // 0 FRAME DRIFT ✓
placeSfx('riser.wav', 20.65, 0.22, 1.40);        // Subtle riser into quiet Title Card

// Act 6: Subtle resonant harmonic ping on Emblem Lockup fade-in
addPluck(23.45, 74, 0.16, 0.0); // D5 subtle glass harmonic
addPluck(23.48, 69, 0.12, 0.2); // A4

// ---------------------------------------------------------------------------
// 3. WRITE 16-BIT STEREO WAV + LOUDNORM TO -14 LUFS
// ---------------------------------------------------------------------------
function writeWav(filePath, left, right) {
  const numSamples = left.length;
  const dataBytes = numSamples * 4; // 2 ch * 2 bytes
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    // Gentle 20ms fade-in/out safety against clicks (outro music rings softly to silence at 26.0s)
    let env = 1.0;
    if (i < 960) env = i / 960;
    if (i > numSamples - 12000) env = Math.max(0, (numSamples - i) / 12000);
    const sL = Math.round(clamp(softClip(left[i] * env), -0.98, 0.98) * 32767);
    const sR = Math.round(clamp(softClip(right[i] * env), -0.98, 0.98) * 32767);
    buf.writeInt16LE(sL, off);
    buf.writeInt16LE(sR, off + 2);
    off += 4;
  }
  fs.writeFileSync(filePath, buf);
}

writeWav(OUT_RAW, L, R);

// Normalize to broadcast YouTube spec (-14.0 LUFS, -1.0 dBTP)
execFileSync('ffmpeg', [
  '-y', '-v', 'error',
  '-i', OUT_RAW,
  '-af', 'loudnorm=I=-14:TP=-1.0:LRA=9',
  '-ar', String(SR),
  '-ac', '2',
  '-c:a', 'pcm_s16le',
  OUT_WAV,
]);

fs.unlinkSync(OUT_RAW);
console.log(`Audio master built -> ${OUT_WAV}`);
