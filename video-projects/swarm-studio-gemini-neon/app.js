/* Swarm Studio — Linear V2 Deterministic Dual-Clock Motion Engine
 *
 * Exposes:
 *   window.__TOTAL_SECONDS = 26
 *   window.__FPS = 30
 *   window.__seek(tSub, tFrame)   // tSub drives camera/motion; tFrame locks discrete text/meters
 *   window.__needsBlur(frameIdx)  // true when temporal 16-sample shutter blur applies
 */

(() => {
  'use strict';

  const TOTAL_SECONDS = 26.0;
  const FPS = 30;
  window.__TOTAL_SECONDS = TOTAL_SECONDS;
  window.__FPS = FPS;

  // Deterministic PRNG (Mulberry32) — zero Math.random()
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Math & Easing Helpers (snappy pressed-in, never bouncy)
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);

  const easePower1InOut = (t) => 0.5 * (1 - Math.cos(Math.PI * t));
  const easePower2Out = (t) => 1 - (1 - t) * (1 - t);
  const easePower2In = (t) => t * t;
  const easePower2InOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easePower3Out = (t) => 1 - Math.pow(1 - t, 3);
  const easePower3In = (t) => t * t * t;
  const easePower3InOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // Optical Logarithmic Zoom-to-Point (Linear V2 §6 — constant perceptual speed, zero banana path)
  function optZoom(s0, s1, tx0, tx1, ty0, ty1, p) {
    const sc = s0 * Math.pow(s1 / s0, p);
    const panP = Math.abs(s1 - s0) < 1e-5 ? p : (1 / s0 - 1 / sc) / (1 / s0 - 1 / s1);
    return {
      sc,
      tx: lerp(tx0, tx1, panP),
      ty: lerp(ty0, ty1, panP),
    };
  }

  // =========================================================================
  // STATIC DETERMINISTIC PROCEDURAL DOM SETUP (Waveforms, Grid, Meters, Code)
  // =========================================================================
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);

  // 1. Source Blueprint schematic waveform (Act 1)
  (function buildBlueprintWaveform() {
    const svg = $('bp-wave-svg');
    const rand = mulberry32(14042);
    const bars = 92;
    for (let i = 0; i < bars; i++) {
      const env = Math.sin((i / bars) * Math.PI);
      const h = Math.max(3, Math.round((4 + rand() * 24) * (0.35 + 0.65 * env)));
      const rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', String(i * 4.25));
      rect.setAttribute('y', String(16 - h / 2));
      rect.setAttribute('width', '2.2');
      rect.setAttribute('height', String(h));
      rect.setAttribute('fill', i % 7 === 0 ? '#38bdf8' : '#36486f');
      rect.setAttribute('opacity', i % 7 === 0 ? '0.85' : '0.9');
      svg.appendChild(rect);
    }
  })();

  // 2. Oda Beat Grid + Bezier Tangent Handles & Keyframe Diamonds (Act 2)
  const odaKeyframes = [
    { x: 48, y: 286, label: 'B01', c1: null, c2: { x: 148, y: 286 }, tAt: 7.12 },
    { x: 336, y: 96, label: 'B05', c1: { x: 178, y: 96 }, c2: { x: 474, y: 96 }, tAt: 7.45 },
    { x: 624, y: 222, label: 'B09', c1: { x: 512, y: 222 }, c2: { x: 742, y: 222 }, tAt: 7.78 },
    { x: 912, y: 62, label: 'B13', c1: { x: 774, y: 62 }, c2: { x: 1030, y: 62 }, tAt: 8.08 },
    { x: 1152, y: 154, label: 'B16', c1: { x: 1066, y: 154 }, c2: null, tAt: 8.32 },
  ];

  const odaHandleNodes = [];
  (function buildOdaGraph() {
    const gridG = $('oda-grid-group');
    // Horizontal guide lines
    for (let row = 0; row <= 4; row++) {
      const y = 42 + row * 65;
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', '48');
      line.setAttribute('x2', '1152');
      line.setAttribute('y1', String(y));
      line.setAttribute('y2', String(y));
      line.setAttribute('stroke', row === 4 ? '#283755' : '#17223a');
      line.setAttribute('stroke-width', '1');
      gridG.appendChild(line);
    }
    // 16 vertical beat grid columns
    for (let b = 0; b < 16; b++) {
      const x = 48 + (b / 15) * 1104;
      const isMajor = b % 4 === 0;
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', String(x));
      line.setAttribute('x2', String(x));
      line.setAttribute('y1', '30');
      line.setAttribute('y2', '304');
      line.setAttribute('stroke', isMajor ? '#283755' : '#152035');
      line.setAttribute('stroke-width', isMajor ? '1.2' : '1');
      gridG.appendChild(line);

      const lbl = document.createElementNS(SVG_NS, 'text');
      lbl.setAttribute('x', String(x));
      lbl.setAttribute('y', '326');
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('fill', isMajor ? '#8995b0' : '#5b6580');
      lbl.setAttribute('font-family', 'Geist Mono, monospace');
      lbl.setAttribute('font-size', '10.5');
      lbl.textContent = 'B' + String(b + 1).padStart(2, '0');
      gridG.appendChild(lbl);
    }

    // Semantic Purple tangent handles & diamond keyframes
    const handlesG = $('oda-handles-group');
    odaKeyframes.forEach((kf, idx) => {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('opacity', '0');

      const drawHandle = (pt) => {
        if (!pt) return;
        const l = document.createElementNS(SVG_NS, 'line');
        l.setAttribute('x1', String(kf.x));
        l.setAttribute('y1', String(kf.y));
        l.setAttribute('x2', String(pt.x));
        l.setAttribute('y2', String(pt.y));
        l.setAttribute('stroke', '#a78bfa');
        l.setAttribute('stroke-width', '1.4');
        l.setAttribute('stroke-dasharray', '3 3');
        g.appendChild(l);

        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('cx', String(pt.x));
        c.setAttribute('cy', String(pt.y));
        c.setAttribute('r', '4');
        c.setAttribute('fill', '#0c111e');
        c.setAttribute('stroke', '#a78bfa');
        c.setAttribute('stroke-width', '1.8');
        g.appendChild(c);
      };

      drawHandle(kf.c1);
      drawHandle(kf.c2);

      // Keyframe diamond
      const d = document.createElementNS(SVG_NS, 'rect');
      d.setAttribute('x', String(kf.x - 5.5));
      d.setAttribute('y', String(kf.y - 5.5));
      d.setAttribute('width', '11');
      d.setAttribute('height', '11');
      d.setAttribute('transform', `rotate(45 ${kf.x} ${kf.y})`);
      d.setAttribute('fill', '#a78bfa');
      d.setAttribute('stroke', '#070b16');
      d.setAttribute('stroke-width', '1.5');
      g.appendChild(d);

      // Coordinate pill label on key beats
      if (idx === 1 || idx === 3) {
        const tag = document.createElementNS(SVG_NS, 'text');
        tag.setAttribute('x', String(kf.x));
        tag.setAttribute('y', String(kf.y - 16));
        tag.setAttribute('text-anchor', 'middle');
        tag.setAttribute('fill', '#c8d1e3');
        tag.setAttribute('font-family', 'Geist Mono, monospace');
        tag.setAttribute('font-size', '11');
        tag.textContent = idx === 1 ? 'KF_02 · EASE OUT' : 'KF_04 · PEAK VEL';
        g.appendChild(tag);
      }

      handlesG.appendChild(g);
      odaHandleNodes.push({ el: g, tAt: kf.tAt });
    });
  })();

  const odaCurvePath = $('oda-curve-path');
  const odaCurveLen = odaCurvePath.getTotalLength();
  odaCurvePath.style.strokeDasharray = `${odaCurveLen}`;
  odaCurvePath.style.strokeDashoffset = `${odaCurveLen}`;

  // 3. Master Review 140-peak audio waveform + 0.00 dB rubber-band + 18 overlay markers + L/R meters
  const overlayTickEls = [];
  const meterLEls = [];
  const meterREls = [];

  (function buildMasterReviewElements() {
    // 18 overlay markers on V3
    const v3Lane = $('rw-v3-lane');
    for (let i = 0; i < 18; i++) {
      const el = document.createElement('div');
      el.className = 'ov-tick';
      const baseLeft = 48 + i * 76;
      el.dataset.baseLeft = String(baseLeft);
      el.dataset.afterPin = baseLeft >= 680 ? '1' : '0';
      el.style.left = baseLeft + 'px';
      v3Lane.appendChild(el);
      overlayTickEls.push(el);
    }

    // 140-peak deterministic stereo waveform + 0.00 dB rubber-band
    const waveSvg = $('rw-mix-wave');
    const rand = mulberry32(9914);
    const peaks = 152;
    for (let i = 0; i < peaks; i++) {
      const mod = 0.45 + 0.55 * Math.abs(Math.sin(i * 0.24));
      const h = Math.max(4, Math.round((5 + rand() * 24) * mod));
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', String(6 + i * 9));
      r.setAttribute('y', String(19 - h / 2));
      r.setAttribute('width', '4.2');
      r.setAttribute('height', String(h));
      r.setAttribute('fill', '#34d399');
      r.setAttribute('opacity', '0.52');
      waveSvg.appendChild(r);
    }
    // 0.00 dB rubber-band line
    const rb = document.createElementNS(SVG_NS, 'line');
    rb.setAttribute('x1', '0');
    rb.setAttribute('x2', '1384');
    rb.setAttribute('y1', '14');
    rb.setAttribute('y2', '14');
    rb.setAttribute('stroke', '#e9edf6');
    rb.setAttribute('stroke-width', '1');
    rb.setAttribute('opacity', '0.55');
    waveSvg.appendChild(rb);

    // L/R vertical audio meter segments (16 segments each)
    const mL = $('meter-l');
    const mR = $('meter-r');
    for (let s = 0; s < 16; s++) {
      const segL = document.createElement('div');
      segL.className = 'meter-seg';
      mL.appendChild(segL);
      meterLEls.push(segL);

      const segR = document.createElement('div');
      segR.className = 'meter-seg';
      mR.appendChild(segR);
      meterREls.push(segR);
    }
  })();

  // 4. Pre-measured SVG rail path lengths (Act 1)
  const isoRails = ['tl', 'tr', 'bl', 'br'].map((dir, i) => {
    const pulse = $(`rail-${dir}-pulse`);
    const active = $(`rail-${dir}-active`);
    const len = pulse.getTotalLength();
    return { dir, pulse, active, len, delay: i * 0.015 };
  });
  const cmdPulse = $('rail-cmd-pulse');
  const cmdLen = cmdPulse.getTotalLength();

  // 5. Live-typing background orchestration code (deterministic char reveal with trailing blossom `_`)
  const codeLeftLines = [
    'const swarm = createSwarm("ep14");',
    'swarm.ingest("EP14_RAW_4K.mov");',
    'await dispatch([',
    '  agent("CALEB", "packaging"),',
    '  agent("ODA", "motion-30fps"),',
    '  agent("KAI", "resolve-mcp"),',
    '  agent("BRANDON", "qc-gate"),',
    ']);',
    'syncAnchors({ driftTolerance: 0 });',
    'lockLoudness({ targetLUFS: -14.0 });',
  ];
  const codeRightLines = [
    '// linear-v2 deterministic pipeline',
    'export async function ship(ep) {',
    '  const pack = await caleb.score(3);',
    '  const curve = oda.bezier(120);',
    '  const drt = kai.snapWords(ep);',
    '  const qc = brandon.audit(6);',
    '  return mergeMaster([',
    '    pack, curve, drt, qc',
    '  ]);',
    '}',
  ];
  const codeMidLines = [
    'track.v3.reanchor(18, { offset: -12 });',
    'assert(frameDrift === 0);',
    'assert(lufs === -14.0);',
    'commitArtifact("PACKAGING.LOCK");',
    'commitArtifact("MOTION.MP4");',
    'commitArtifact("MASTER.DRT");',
    'commitArtifact("QC.PASS");',
    'review.open("EP14_MASTER_V3");',
  ];

  function renderTypedCode(lines, tFrame, startT, charsPerSec) {
    const elapsed = Math.max(0, tFrame - startT);
    const totalChars = Math.floor(elapsed * charsPerSec);
    let rem = totalChars;
    let html = '';
    let cursorPlaced = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (rem >= line.length) {
        html += highlightCode(line) + '\n';
        rem -= line.length;
      } else {
        const slice = line.slice(0, rem);
        const blinkOn = Math.floor(tFrame * 2.5) % 2 === 0;
        html += highlightCode(slice) + (blinkOn ? '<span class="code-cursor">_</span>' : ' ') + '\n';
        cursorPlaced = true;
        break;
      }
    }
    if (!cursorPlaced) {
      const blinkOn = Math.floor(tFrame * 2.5) % 2 === 0;
      html += blinkOn ? '<span class="code-cursor">_</span>' : ' ';
    }
    return html;
  }

  function highlightCode(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/\b(const|await|export|async|function|return|true|false)\b/g, '<span class="code-kw">$1</span>');
  }

  // Kai clips initial offsets for snap-to-anchor animation
  const kaiClipSpecs = [
    { el: $('kclip-a1'), dx: -68, t0: 9.52, t1: 9.88 },
    { el: $('kclip-a2'), dx: 74, t0: 9.64, t1: 10.00 },
    { el: $('kclip-b1'), dx: 92, t0: 9.72, t1: 10.08 },
    { el: $('kclip-a3'), dx: -62, t0: 9.82, t1: 10.18 },
    { el: $('kclip-s1'), dx: -52, t0: 9.88, t1: 10.22 },
    { el: $('kclip-s2'), dx: 84, t0: 9.96, t1: 10.30 },
    { el: $('kclip-b2'), dx: -76, t0: 10.02, t1: 10.36 },
    { el: $('kclip-a4'), dx: 78, t0: 10.08, t1: 10.42 },
    { el: $('kclip-s3'), dx: 66, t0: 10.14, t1: 10.46 },
  ];

  // Cached DOM references
  const sceneIso = $('scene-iso');
  const isoWorld = $('iso-world');
  const sceneSwarm = $('scene-swarm');
  const swarmCamera = $('swarm-camera');
  const swarmRailProgress = $('swarm-rail-progress');
  const sceneConverge = $('scene-converge');
  const convCamera = $('conv-camera');
  const convQuads = $('conv-quads');
  const convCenterHub = $('conv-center-hub');
  const sceneReview = $('scene-review');
  const reviewCamera = $('review-camera');
  const sceneTitle = $('scene-title');
  const titleCardText = $('title-card-text');
  const sceneOutro = $('scene-outro');
  const outroLockup = $('outro-lockup');

  const rippleEls = Array.from(document.querySelectorAll('.rw-ripple'));

  // =========================================================================
  // MOTION BLUR CLASSIFIER (16-sample 180° shutter on high-velocity moves)
  // Law #10: Movers are blurred; rests (and title cards / logo) never blur.
  // =========================================================================
  window.__needsBlur = function (frameIdx) {
    const t = frameIdx / FPS;
    // Act 1: fast signal pulses along rails + optical log-dive into Caleb
    if (t >= 2.44 && t < 4.55) return true;
    // Act 2: lateral camera dolly hops + Kai magnetic clip snaps + Brandon blossom sweep
    if (
      (t >= 6.42 && t < 7.00) ||
      (t >= 8.82 && t < 9.40) ||
      (t >= 9.50 && t < 10.50) ||
      (t >= 11.22 && t < 11.80) ||
      (t >= 12.80 && t < 13.52)
    ) {
      return true;
    }
    // Act 3: 2x2 optical pull-back + 4 directional flying artifact pills + optical dive
    if (t >= 13.98 && t < 17.12) return true;
    // Act 4: playhead scrub + cursor glide + ripple & blossom progress sweep
    if (
      (t >= 17.04 && t < 17.98) ||
      (t >= 18.28 && t < 18.88) ||
      (t >= 19.08 && t < 20.02)
    ) {
      return true;
    }
    return false;
  };

  // =========================================================================
  // MASTER SEEK FUNCTION: window.__seek(tSub, tFrame)
  // =========================================================================
  window.__seek = function (tSub, tFrame) {
    if (typeof tFrame !== 'number') tFrame = tSub;

    // -----------------------------------------------------------------------
    // ACT 1 · ISOMETRIC BLUEPRINT DISPATCH (0.00s – 4.50s)
    // -----------------------------------------------------------------------
    const isoVisible = tSub >= 0.0 && tSub <= 4.58;
    if (isoVisible) {
      let isoOp = 1;
      let isoBlur = 0;

      // Subtle fade-in over first 0.25s from cobalt black
      if (tSub < 0.25) {
        isoOp = easePower2Out(invLerp(0, 0.25, tSub));
      }
      // Rack-focus dissolve handoff into Act 2 (4.12s -> 4.52s)
      if (tSub > 4.12) {
        const pOut = easePower2In(invLerp(4.12, 4.52, tSub));
        isoOp = 1 - pOut;
        isoBlur = pOut * 14;
      }

      sceneIso.style.opacity = isoOp.toFixed(4);
      sceneIso.style.filter = isoBlur > 0.05 ? `blur(${isoBlur.toFixed(2)}px)` : 'none';

      // Background live-typing code (locked to tFrame — ghost-free)
      $('iso-code-left').innerHTML = renderTypedCode(codeLeftLines, tFrame, 0.0, 26);
      $('iso-code-right').innerHTML = renderTypedCode(codeRightLines, tFrame, 0.2, 24);

      // Camera choreography:
      // Phase A (0.00s -> 3.55s): Cinematic isometric pull-back
      const pullP = easePower2Out(invLerp(0.0, 3.55, tSub));
      let rotX = lerp(31, 19, pullP);
      let rotY = lerp(-15, -6, pullP);
      let rotZ = lerp(2.8, 0.6, pullP);
      let cam = optZoom(1.26, 0.99, 0, 0, -28, 8, pullP);

      // Small subtle recoil on send beat (2.40s -> 2.75s)
      if (tSub >= 2.40 && tSub < 3.60) {
        const recP = easePower2Out(invLerp(2.40, 2.72, tSub));
        const recBack = easePower2InOut(invLerp(2.72, 3.55, tSub));
        const recoil = 1 - 0.025 * (recP * (1 - recBack));
        cam.sc *= recoil;
      }

      // Phase B (3.60s -> 4.52s): Optical logarithmic dive into CALEB (TL node)
      if (tSub >= 3.60) {
        const diveP = easePower3In(invLerp(3.60, 4.52, tSub));
        rotX = lerp(rotX, 0, diveP);
        rotY = lerp(rotY, 0, diveP);
        rotZ = lerp(rotZ, 0, diveP);
        const dCam = optZoom(cam.sc, 2.55, cam.tx, 540, cam.ty, 248, diveP);
        cam = dCam;
      }

      isoWorld.style.transform =
        `translate3d(${cam.tx.toFixed(2)}px, ${cam.ty.toFixed(2)}px, 0px) ` +
        `scale(${cam.sc.toFixed(5)}) ` +
        `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg)`;

      // Command Input: `/ship ep14` typing locked to tFrame
      const cmdText = '/ship ep14';
      const typeStart = 0.90;
      const typeEnd = 2.05;
      const sendTime = 2.40;
      const placeholderEl = $('dispatch-placeholder');
      const typedEl = $('dispatch-typed');
      const caretEl = $('dispatch-caret');
      const pillEl = $('dispatch-target-pill');
      const sendBtn = $('dispatch-send-btn');
      const inputEl = $('dispatch-input');

      if (tFrame < typeStart) {
        placeholderEl.style.display = 'inline';
        typedEl.textContent = '';
        caretEl.style.display = 'inline-block';
        caretEl.style.opacity = Math.floor(tFrame * 2.4) % 2 === 0 ? '1' : '0.2';
        pillEl.style.display = 'none';
        sendBtn.classList.remove('flash');
        inputEl.style.transform = 'scale(1)';
      } else if (tFrame < sendTime) {
        placeholderEl.style.display = 'none';
        const charP = invLerp(typeStart, typeEnd, tFrame);
        const nChars = Math.min(cmdText.length, Math.floor(charP * cmdText.length + 0.001));
        typedEl.textContent = cmdText.slice(0, nChars);
        caretEl.style.display = 'inline-block';
        caretEl.style.opacity = nChars < cmdText.length ? '1' : (Math.floor(tFrame * 3) % 2 === 0 ? '1' : '0.25');
        // Caret-hugging inline pill: display:none until typing finishes!
        pillEl.style.display = nChars === cmdText.length && tFrame >= 2.12 ? 'inline-block' : 'none';
        sendBtn.classList.remove('flash');
        inputEl.style.transform = 'scale(1)';
      } else {
        // Send beat: caret hides, send circle flashes blossom for ~3 frames (0.12s), input clears to placeholder
        const afterSend = tFrame - sendTime;
        caretEl.style.display = 'none';
        pillEl.style.display = 'none';
        placeholderEl.style.display = 'inline';
        placeholderEl.textContent = 'Dispatched /ship ep14 — 4 agents active';
        typedEl.textContent = '';

        if (afterSend < 0.13) {
          sendBtn.classList.add('flash');
        } else {
          sendBtn.classList.remove('flash');
        }
        const pressP = invLerp(2.40, 2.52, tSub);
        const relP = invLerp(2.52, 2.75, tSub);
        const btnSc = 1 - 0.024 * easePower2Out(pressP) * (1 - easePower2Out(relP));
        inputEl.style.transform = `scale(${btnSc.toFixed(4)})`;
      }

      // Signal Pulses along Command Bus -> Source Blueprint -> 4 Agent Rails
      const cmdP = invLerp(2.44, 2.74, tSub);
      if (cmdP > 0 && cmdP < 1) {
        const seg = 90;
        cmdPulse.style.opacity = '1';
        cmdPulse.style.strokeDasharray = `${seg} ${cmdLen}`;
        cmdPulse.style.strokeDashoffset = String(lerp(seg, -cmdLen, easePower2InOut(cmdP)));
      } else {
        cmdPulse.style.opacity = '0';
      }

      const wbState = $('wb-state-label');
      wbState.textContent = tFrame >= 2.44 ? 'STATE: DISPATCHING · 4 NODES' : 'STATE: STANDBY';

      const nodeIds = ['caleb', 'oda', 'kai', 'brandon'];
      isoRails.forEach((rail, idx) => {
        const p = invLerp(2.70 + rail.delay, 3.36 + rail.delay, tSub);
        if (p > 0 && p < 1) {
          const seg = 84;
          rail.pulse.style.opacity = '1';
          rail.pulse.style.strokeDasharray = `${seg} ${rail.len}`;
          rail.pulse.style.strokeDashoffset = String(lerp(seg, -rail.len, easePower2Out(p)));
          rail.active.style.opacity = String(clamp(p * 1.4, 0, 0.9));
        } else if (p >= 1) {
          rail.pulse.style.opacity = '0';
          rail.active.style.opacity = '0.9';
        } else {
          rail.pulse.style.opacity = '0';
          rail.active.style.opacity = '0';
        }

        const nodeEl = $(`iso-node-${nodeIds[idx]}`);
        const statusEl = $(`iso-status-${nodeIds[idx]}`);
        const woke = tFrame >= 3.16 + rail.delay;
        if (woke) {
          statusEl.textContent = 'ACTIVE';
          statusEl.classList.add('active');
          nodeEl.style.boxShadow =
            'inset 0 1px 0 rgba(210,226,255,0.18), 0 0 32px rgba(240,168,194,0.28), 0 20px 50px rgba(0,0,0,0.56)';
        } else {
          statusEl.textContent = 'IDLE';
          statusEl.classList.remove('active');
          nodeEl.style.boxShadow =
            'inset 0 1px 0 rgba(210,226,255,0.18), 0 20px 50px rgba(0,0,0,0.56)';
        }
      });
    } else {
      sceneIso.style.opacity = '0';
    }

    // -----------------------------------------------------------------------
    // ACT 2 · LATERAL 4-STATION SWARM JOURNEY (4.50s – 14.00s)
    // -----------------------------------------------------------------------
    const swarmVisible = tSub >= 4.18 && tSub <= 14.48;
    if (swarmVisible) {
      let swOp = 1;
      let swBlur = 0;
      let entryScale = 1;

      // Focus-pull emergence from Act 1 dive (4.18s -> 4.55s)
      if (tSub < 4.55) {
        const pIn = easePower3Out(invLerp(4.18, 4.55, tSub));
        swOp = pIn;
        swBlur = (1 - pIn) * 12;
        entryScale = lerp(1.10, 1.0, pIn);
      }
      // Rack-focus pull-out handoff into Act 3 2x2 Convergence (13.95s -> 14.45s)
      if (tSub > 13.95) {
        const pOut = easePower2InOut(invLerp(13.95, 14.45, tSub));
        swOp = 1 - pOut;
        swBlur = pOut * 10;
        entryScale = lerp(1.0, 0.84, pOut);
      }

      sceneSwarm.style.opacity = swOp.toFixed(4);
      sceneSwarm.style.filter = swBlur > 0.05 ? `blur(${swBlur.toFixed(2)}px)` : 'none';

      // Background live-typing code (ghost-free via tFrame)
      $('swarm-code-1').innerHTML = renderTypedCode(codeLeftLines, tFrame, 4.0, 22);
      $('swarm-code-2').innerHTML = renderTypedCode(codeMidLines, tFrame, 4.3, 20);
      $('swarm-code-3').innerHTML = renderTypedCode(codeRightLines, tFrame, 4.5, 22);

      // Lateral camera path across 4 stations: X = 0, -1780, -3560, -5340
      let camX = 0;
      let driftScale = 1.0;

      if (tSub < 6.45) {
        camX = 0;
        driftScale = lerp(1.0, 1.018, invLerp(4.50, 6.45, tSub));
      } else if (tSub < 6.95) {
        const p = easePower3InOut(invLerp(6.45, 6.95, tSub));
        camX = lerp(0, -1780, p);
        driftScale = lerp(1.018, 1.0, p);
      } else if (tSub < 8.85) {
        camX = -1780;
        driftScale = lerp(1.0, 1.018, invLerp(6.95, 8.85, tSub));
      } else if (tSub < 9.35) {
        const p = easePower3InOut(invLerp(8.85, 9.35, tSub));
        camX = lerp(-1780, -3560, p);
        driftScale = lerp(1.018, 1.0, p);
      } else if (tSub < 11.25) {
        camX = -3560;
        driftScale = lerp(1.0, 1.018, invLerp(9.35, 11.25, tSub));
      } else if (tSub < 11.75) {
        const p = easePower3InOut(invLerp(11.25, 11.75, tSub));
        camX = lerp(-3560, -5340, p);
        driftScale = lerp(1.018, 1.0, p);
      } else {
        camX = -5340;
        driftScale = lerp(1.0, 1.018, invLerp(11.75, 13.95, tSub));
      }

      const finalSc = driftScale * entryScale;
      swarmCamera.style.transform = `scale(${finalSc.toFixed(5)}) translate3d(${camX.toFixed(2)}px, 0px, 0px)`;
      swarmRailProgress.style.width = `${Math.round(1360 - camX)}px`;

      // Subtle parallax on background code layer
      $('swarm-bg-code').style.transform = `translate3d(${(camX * 0.14).toFixed(2)}px, 0px, 0px)`;

      // Top HUD Breadcrumb state (locked to tFrame)
      const activeIdx = tFrame < 6.70 ? 0 : tFrame < 9.10 ? 1 : tFrame < 11.50 ? 2 : 3;
      for (let i = 0; i < 4; i++) {
        const hEl = $(`hud-${i}`);
        hEl.classList.toggle('active', i === activeIdx);
        hEl.classList.toggle('done', i < activeIdx);
      }

      // --- STATION 01: CALEB · PACKAGING (4.50s – 6.80s) ---
      const b1 = easePower3Out(invLerp(4.65, 5.25, tSub));
      const b2 = easePower3Out(invLerp(4.90, 5.50, tSub));
      const b3 = easePower3Out(invLerp(5.15, 5.80, tSub));
      $('cand-bar-1').style.transform = `scaleX(${(b1 * 0.64).toFixed(4)})`;
      $('cand-bar-2').style.transform = `scaleX(${(b2 * 0.78).toFixed(4)})`;
      $('cand-bar-3').style.transform = `scaleX(${(b3 * 0.94).toFixed(4)})`;

      // Discrete score digits locked to tFrame
      const n1 = easePower3Out(invLerp(4.65, 5.25, tFrame)) * 6.4;
      const n2 = easePower3Out(invLerp(4.90, 5.50, tFrame)) * 7.8;
      const n3 = easePower3Out(invLerp(5.15, 5.80, tFrame)) * 9.4;
      $('cand-num-1').textContent = n1.toFixed(1);
      $('cand-num-2').textContent = n2.toFixed(1);
      $('cand-num-3').textContent = n3.toFixed(1);

      const calebLocked = tFrame >= 5.85;
      $('cand-row-3').classList.toggle('is-winner', calebLocked);
      const lockPill = $('cand-lock-pill');
      lockPill.textContent = calebLocked ? '9.4 LOCKED' : 'EVAL';
      lockPill.classList.toggle('locked', calebLocked);
      $('cand-num-3').style.display = calebLocked ? 'none' : 'inline-block';
      $('caleb-head-chip').textContent = calebLocked ? 'LOCKED' : 'SCORING';
      $('caleb-head-chip').classList.toggle('locked', calebLocked);
      $('caleb-art-badge').classList.toggle('blossom-fill', calebLocked);
      $('st-caleb').style.boxShadow = calebLocked
        ? 'inset 0 1px 0 rgba(210,226,255,0.18), 0 0 38px rgba(240,168,194,0.28), 0 34px 90px rgba(0,0,0,0.68)'
        : 'inset 0 1px 0 rgba(210,226,255,0.18), 0 34px 90px rgba(0,0,0,0.68)';

      // --- STATION 02: ODA · MOTION (6.95s – 9.20s) ---
      const curveP = easePower2InOut(invLerp(7.05, 8.35, tSub));
      odaCurvePath.style.strokeDashoffset = String(odaCurveLen * (1 - curveP));
      $('oda-wipe-rect').setAttribute('width', String(48 + curveP * 1104));

      odaHandleNodes.forEach((h) => {
        const hp = easePower3Out(invLerp(h.tAt, h.tAt + 0.16, tSub));
        h.el.setAttribute('opacity', hp.toFixed(3));
      });

      // Discrete counters locked to tFrame
      const beatNum = clamp(Math.floor(1 + invLerp(7.05, 8.35, tFrame) * 15.99), 1, 16);
      $('oda-beat-counter').textContent = `BEAT ${String(beatNum).padStart(2, '0')} / 16 · SNAP 1/30s`;
      const ovCount = clamp(Math.floor(invLerp(7.05, 8.35, tFrame) * 18.99), 0, 18);
      $('oda-stat-ov').textContent = `${String(ovCount).padStart(2, '0')} / 18`;

      const odaLocked = tFrame >= 8.38;
      $('oda-head-chip').textContent = odaLocked ? 'RENDERED' : 'DRAWING';
      $('oda-head-chip').classList.toggle('locked', odaLocked);
      $('oda-art-badge').classList.toggle('blossom-fill', odaLocked);
      $('st-oda').style.boxShadow = odaLocked
        ? 'inset 0 1px 0 rgba(210,226,255,0.18), 0 0 38px rgba(240,168,194,0.28), 0 34px 90px rgba(0,0,0,0.68)'
        : 'inset 0 1px 0 rgba(210,226,255,0.18), 0 34px 90px rgba(0,0,0,0.68)';

      // --- STATION 03: KAI · RESOLVE (9.35s – 11.60s) ---
      kaiClipSpecs.forEach((spec) => {
        const p = easePower3Out(invLerp(spec.t0, spec.t1, tSub));
        const tx = lerp(spec.dx, 0, p);
        spec.el.style.transform = `translate3d(${tx.toFixed(2)}px, 0px, 0px)`;
        spec.el.style.opacity = clamp(p * 1.6, 0.15, 1).toFixed(3);
      });

      // Red Review Pins drop sharply onto timeline
      [
        { id: 'kai-pin-1', t0: 10.42 },
        { id: 'kai-pin-2', t0: 10.56 },
        { id: 'kai-pin-3', t0: 10.70 },
      ].forEach((pin) => {
        const p = easePower3Out(invLerp(pin.t0, pin.t0 + 0.16, tSub));
        const el = $(pin.id);
        el.style.opacity = p.toFixed(3);
        el.style.transform = `translate3d(0px, ${lerp(-24, 0, p).toFixed(2)}px, 0px)`;
      });

      const kaiLocked = tFrame >= 10.82;
      $('kai-head-chip').textContent = kaiLocked ? 'SYNCED' : 'SNAPPING';
      $('kai-head-chip').classList.toggle('locked', kaiLocked);
      $('kai-art-badge').classList.toggle('blossom-fill', kaiLocked);
      $('st-kai').style.boxShadow = kaiLocked
        ? 'inset 0 1px 0 rgba(210,226,255,0.18), 0 0 38px rgba(240,168,194,0.28), 0 34px 90px rgba(0,0,0,0.68)'
        : 'inset 0 1px 0 rgba(210,226,255,0.18), 0 34px 90px rgba(0,0,0,0.68)';

      // --- STATION 04: BRANDON · QC GATE (11.75s – 14.00s) ---
      for (let i = 0; i < 6; i++) {
        const chip = $(`qc-chip-${i}`);
        const checked = tFrame >= 11.90 + i * 0.14;
        if (checked) {
          if (i === 5) {
            chip.textContent = '1 PIN';
            chip.className = 'qc-chip flag';
          } else {
            chip.textContent = 'PASS';
            chip.className = 'qc-chip pass';
          }
        } else {
          chip.textContent = 'PENDING';
          chip.className = 'qc-chip';
        }
      }

      // Twin-Label Blossom Progress Sweep (12.82s -> 13.48s)
      const qcSwP = easePower2InOut(invLerp(12.82, 13.48, tSub));
      $('qc-sweep-fill').style.width = `${(qcSwP * 100).toFixed(2)}%`;

      const qcSwPct = Math.round(easePower2InOut(invLerp(12.82, 13.48, tFrame)) * 100);
      const qcDone = tFrame >= 13.46;
      const qcTxt = qcDone ? '6/6 PRINCIPLES VERIFIED · PASSED' : 'AUDITING 6 PRINCIPLES...';
      const qcRight = qcDone ? 'PASSED ✓' : `${qcSwPct}%`;
      $('qc-sweep-text-light').textContent = qcTxt;
      $('qc-sweep-text-dark').textContent = qcTxt;
      $('qc-sweep-pct-light').textContent = qcRight;
      $('qc-sweep-pct-dark').textContent = qcRight;

      $('brandon-head-chip').textContent = qcDone ? 'PASSED' : 'AUDITING';
      $('brandon-head-chip').classList.toggle('locked', qcDone);
      $('brandon-art-badge').classList.toggle('blossom-fill', qcDone);
      $('st-brandon').style.boxShadow = qcDone
        ? 'inset 0 1px 0 rgba(210,226,255,0.18), 0 0 38px rgba(240,168,194,0.28), 0 34px 90px rgba(0,0,0,0.68)'
        : 'inset 0 1px 0 rgba(210,226,255,0.18), 0 34px 90px rgba(0,0,0,0.68)';
    } else {
      sceneSwarm.style.opacity = '0';
    }

    // -----------------------------------------------------------------------
    // ACT 3 · 2x2 CONVERGENCE (14.00s – 17.00s)
    // -----------------------------------------------------------------------
    const convVisible = tSub >= 13.98 && tSub <= 17.15;
    if (convVisible) {
      let cOp = 1;
      let cBlur = 0;

      // Focus-pull emergence from Station 04 (13.98s -> 14.50s)
      if (tSub < 14.50) {
        const pIn = easePower3Out(invLerp(13.98, 14.50, tSub));
        cOp = pIn;
        cBlur = (1 - pIn) * 10;
      }
      // Optical dive handoff into Act 4 Master Review (16.50s -> 17.08s)
      if (tSub > 16.50) {
        const pOut = easePower2In(invLerp(16.50, 17.08, tSub));
        cOp = 1 - pOut;
        cBlur = pOut * 12;
      }

      sceneConverge.style.opacity = cOp.toFixed(4);
      sceneConverge.style.filter = cBlur > 0.05 ? `blur(${cBlur.toFixed(2)}px)` : 'none';

      // Camera: pull-back from bottom-right (Brandon) -> balanced 2x2 -> optical zoom into center hub
      let camSc = 1;
      let camTx = 0;
      let camTy = 0;
      if (tSub < 14.75) {
        const p = easePower3Out(invLerp(13.98, 14.75, tSub));
        const z = optZoom(1.42, 1.0, -340, 0, -180, 0, p);
        camSc = z.sc;
        camTx = z.tx;
        camTy = z.ty;
      } else if (tSub < 16.25) {
        camSc = lerp(1.0, 1.02, invLerp(14.75, 16.25, tSub));
      } else {
        const p = easePower3In(invLerp(16.25, 17.08, tSub));
        const z = optZoom(1.02, 1.72, 0, 0, 0, 0, p);
        camSc = z.sc;
        camTx = z.tx;
        camTy = z.ty;
      }
      convCamera.style.transform = `translate3d(${camTx.toFixed(2)}px, ${camTy.toFixed(2)}px, 0px) scale(${camSc.toFixed(5)})`;

      // Converging Vector Lines fade in 14.70s -> 15.10s
      const vecOp = easePower2Out(invLerp(14.70, 15.05, tSub)) * (1 - easePower2In(invLerp(15.80, 16.20, tSub)));
      for (let i = 0; i < 4; i++) {
        $(`cvec-${i}`).setAttribute('opacity', (vecOp * 0.75).toFixed(3));
      }

      // 4 Artifact Pills fly from their 4 quadrants into center (directional fall-on!)
      const pillOrigins = [
        { x: -470, y: -250 }, // PACKAGING.LOCK (TL)
        { x: 470, y: -250 },  // MOTION.MP4 (TR)
        { x: -470, y: 250 },  // MASTER.DRT (BL)
        { x: 470, y: 250 },   // QC.PASS (BR)
      ];
      const pillTargets = [
        { x: -165, y: -42 },
        { x: 165, y: -42 },
        { x: -165, y: 42 },
        { x: 165, y: 42 },
      ];
      pillOrigins.forEach((orig, idx) => {
        const el = $(`cpill-${idx}`);
        const appearP = easePower2Out(invLerp(14.68 + idx * 0.05, 14.88 + idx * 0.05, tSub));
        const flyP = easePower3InOut(invLerp(14.85 + idx * 0.05, 15.62 + idx * 0.05, tSub));
        const fadeIntoHub = 1 - easePower2In(invLerp(15.72, 16.00, tSub));

        const px = lerp(orig.x, pillTargets[idx].x, flyP);
        const py = lerp(orig.y, pillTargets[idx].y, flyP);
        const pSc = lerp(1.06, 0.96, flyP);
        el.style.opacity = (appearP * fadeIntoHub).toFixed(3);
        el.style.transform = `translate(-50%, -50%) translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0px) scale(${pSc.toFixed(4)})`;
      });

      // Background 2x2 quads softly defocus and dim as Unified Master Review Hub crystallizes (15.55s -> 16.15s)
      const hubP = easePower3Out(invLerp(15.55, 16.15, tSub));
      convQuads.style.filter = hubP > 0.01 ? `blur(${(hubP * 8).toFixed(2)}px)` : 'none';
      convQuads.style.opacity = lerp(1, 0.24, hubP).toFixed(3);

      convCenterHub.style.opacity = hubP.toFixed(3);
      convCenterHub.style.transform = `scale(${lerp(0.92, 1.0, hubP).toFixed(4)})`;
    } else {
      sceneConverge.style.opacity = '0';
    }

    // -----------------------------------------------------------------------
    // ACT 4 · MASTER REVIEW & RE-ANCHOR WORKSTATION (17.00s – 21.20s)
    // -----------------------------------------------------------------------
    const revVisible = tSub >= 16.65 && tSub <= 21.25;
    if (revVisible) {
      let rOp = 1;
      let rBlur = 0;
      let rSc = 1.0;

      // Focus-pull emergence from Act 3 dive (16.65s -> 17.12s)
      if (tSub < 17.12) {
        const pIn = easePower3Out(invLerp(16.65, 17.12, tSub));
        rOp = pIn;
        rBlur = (1 - pIn) * 11;
        rSc = lerp(1.08, 1.0, pIn);
      } else if (tSub <= 20.62) {
        // Subtle living drift across workstation hold
        rSc = lerp(1.0, 1.016, invLerp(17.12, 20.62, tSub));
      } else {
        // Rack-focus dissolve out into Title Card (20.62s -> 21.20s)
        const pOut = easePower2InOut(invLerp(20.62, 21.20, tSub));
        rOp = 1 - pOut;
        rBlur = pOut * 11;
        rSc = lerp(1.016, 0.985, pOut);
      }

      sceneReview.style.opacity = rOp.toFixed(4);
      sceneReview.style.filter = rBlur > 0.05 ? `blur(${rBlur.toFixed(2)}px)` : 'none';
      reviewCamera.style.transform = `scale(${rSc.toFixed(5)})`;

      // Playhead scrubs smoothly from 00:08:11:10 (x=480) to red hook pin 00:08:14:22 (x=836)
      const scrubP = easePower2InOut(invLerp(17.05, 17.95, tSub));
      const playheadX = lerp(480, 836, scrubP);
      $('rw-playhead').style.left = `${playheadX.toFixed(2)}px`;

      // Live discrete timecode locked to tFrame (zero ghosting!)
      const tcP = easePower2InOut(invLerp(17.05, 17.95, tFrame));
      const totalFr = Math.round(lerp(11 * 30 + 10, 14 * 30 + 22, tcP));
      const sec = Math.floor(totalFr / 30);
      const fr = totalFr % 30;
      $('rw-timecode').textContent = `00:08:${String(sec).padStart(2, '0')}:${String(fr).padStart(2, '0')}`;

      // Live Stereo Audio Meters locked to tFrame (zero ghosting)
      const meterSeed = Math.floor(tFrame * 15);
      const levelL = tFrame < 20.55 ? 9 + Math.round(3.5 * Math.abs(Math.sin(meterSeed * 0.71))) : 2;
      const levelR = tFrame < 20.55 ? 9 + Math.round(3.5 * Math.abs(Math.cos(meterSeed * 0.63 + 0.5))) : 2;
      for (let s = 0; s < 16; s++) {
        const idxFromBot = 15 - s;
        meterLEls[s].className =
          idxFromBot < levelL ? (idxFromBot >= 12 ? 'meter-seg on-amber' : 'meter-seg on-green') : 'meter-seg';
        meterREls[s].className =
          idxFromBot < levelR ? (idxFromBot >= 12 ? 'meter-seg on-amber' : 'meter-seg on-green') : 'meter-seg';
      }

      // Pin popover opens cleanly at 17.95s -> 18.28s, closes after click 19.35s -> 19.65s
      const popIn = easePower3Out(invLerp(17.95, 18.28, tSub));
      const popOut = 1 - easePower2In(invLerp(19.38, 19.68, tSub));
      const popEl = $('rw-pin-popover');
      popEl.style.opacity = (popIn * popOut).toFixed(3);
      popEl.style.transform = `translate3d(0px, ${lerp(14, 0, popIn).toFixed(2)}px, 0px)`;

      // Cursor Protagonist glides smoothly to `Apply & Re-anchor` button (x=954, y=496 inside 1640x924 window)
      const curIn = easePower2Out(invLerp(18.28, 18.42, tSub));
      const curMove = easePower3Out(invLerp(18.30, 18.82, tSub));
      const curOut = 1 - easePower2In(invLerp(19.38, 19.65, tSub));
      const curX = lerp(1260, 956, curMove);
      const curY = lerp(630, 496, curMove);
      const clickDip = tSub >= 18.98 && tSub <= 19.16 ? 0.90 : 1.0;

      const cursorEl = $('review-cursor');
      cursorEl.style.opacity = (curIn * curOut).toFixed(3);
      cursorEl.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0px) scale(${clickDip})`;

      // Button press at 19.00s -> blossom fill (`#F0A8C2` bg, `#152848` cobalt text)
      const applyBtn = $('apply-reanchor-btn');
      const clicked = tFrame >= 19.00;
      applyBtn.classList.toggle('pressed', clicked);
      applyBtn.textContent = clicked ? 'Re-anchoring...' : 'Apply & Re-anchor';
      const btnPulse =
        tSub >= 19.00 && tSub < 19.18
          ? lerp(0.95, 1.0, easePower2Out(invLerp(19.00, 19.18, tSub)))
          : 1.0;
      applyBtn.style.transform = `scale(${btnPulse.toFixed(4)})`;

      // Ripple trim -12f (-32px visual shift): trim hook clip width AND shift right clips magnetically
      const rippleP = easePower3Out(invLerp(19.10, 19.65, tSub));
      const rippleDx = lerp(0, -32, rippleP);
      $('rw-aroll-hook').style.width = `${(648 + rippleDx).toFixed(2)}px`;
      rippleEls.forEach((el) => {
        el.style.transform = `translate3d(${rippleDx.toFixed(2)}px, 0px, 0px)`;
      });

      // 18 Overlay Markers sequentially re-anchor across 19.12s -> 19.95s
      overlayTickEls.forEach((el, idx) => {
        const baseLeft = Number(el.dataset.baseLeft);
        const afterPin = el.dataset.afterPin === '1';
        const dx = afterPin ? rippleDx : 0;
        el.style.left = `${(baseLeft + dx).toFixed(2)}px`;
        const done = tFrame >= 19.12 + (idx / 17) * 0.82;
        el.classList.toggle('reanchored', done);
      });

      // Pin & Monitor status flip red -> semantic green at 19.98s
      const resolved = tFrame >= 19.98;
      $('rw-hook-pin').classList.toggle('resolved', resolved);
      $('pop-dot').classList.toggle('resolved', resolved);
      const monStatus = $('mon-pin-status');
      monStatus.textContent = resolved ? 'PIN 00:08:14:22 · RESOLVED' : 'PIN 00:08:14:22 · OPEN';
      monStatus.classList.toggle('resolved', resolved);
      $('mon-overlay-sub').textContent = resolved
        ? '18 OVERLAYS RE-ANCHORED · 0 FRAME DRIFT'
        : tFrame >= 19.10
          ? 'RIPPLING -12f · RE-ANCHORING OVERLAYS...'
          : 'ANCHOR OFFSET: -12f PENDING';
      $('rw-spec-delta').textContent = resolved ? '-12f APPLIED' : '-12f PIN';
      const driftEl = $('rw-spec-drift');
      driftEl.textContent = resolved ? '0f DRIFT ✓' : tFrame >= 19.10 ? 'SYNCING...' : 'PENDING';
      driftEl.style.color = resolved ? '#34d399' : '#fbbf24';

      // Hero Bottom Twin-Label Blossom Progress Sweep (19.12s -> 19.98s)
      const raSweepP = easePower2InOut(invLerp(19.12, 19.98, tSub));
      $('ra-sweep-fill').style.width = `${(raSweepP * 100).toFixed(2)}%`;

      const raPct = Math.round(easePower2InOut(invLerp(19.12, 19.98, tFrame)) * 100);
      const raStarted = tFrame >= 19.10;
      const raDone = tFrame >= 19.98;

      const raLeft = raDone
        ? '0 FRAME DRIFT ✓'
        : raStarted
          ? 'RE-ANCHORING 18 OVERLAYS'
          : 'READY · 1 HOOK REVIEW PIN AT 00:08:14:22';
      const raRight = raDone
        ? '18 / 18 LOCKED · MASTER READY'
        : raStarted
          ? `${raPct}%`
          : '18 OVERLAYS';

      $('ra-text-light').textContent = raLeft;
      $('ra-text-dark').textContent = raLeft;
      $('ra-right-light').textContent = raRight;
      $('ra-right-dark').textContent = raRight;
    } else {
      sceneReview.style.opacity = '0';
    }

    // -----------------------------------------------------------------------
    // ACT 5 · QUIET TITLE CARD (21.20s – 23.40s)
    // Pure slow luminance fade (no scale-from, no slide, subtle micro-breath)
    // -----------------------------------------------------------------------
    const titleVisible = tSub >= 21.15 && tSub <= 23.45;
    if (titleVisible) {
      sceneTitle.style.opacity = '1';
      let tOp = 0;
      if (tSub < 22.20) {
        tOp = easePower1InOut(invLerp(21.20, 22.20, tSub));
      } else if (tSub <= 23.00) {
        tOp = 1;
      } else {
        tOp = 1 - easePower1InOut(invLerp(23.00, 23.40, tSub));
      }
      const microBreath = lerp(1.0, 1.006, invLerp(21.20, 23.40, tSub));
      titleCardText.style.opacity = tOp.toFixed(4);
      titleCardText.style.transform = `scale(${microBreath.toFixed(5)})`;
    } else {
      sceneTitle.style.opacity = '0';
    }

    // -----------------------------------------------------------------------
    // ACT 6 · OPERATOROS EMBLEM + /ship_ LOCKUP (23.40s – 26.00s)
    // Pure opacity fade-in (1.0s, zero scale) -> dead-still hold, NO fade-out
    // -----------------------------------------------------------------------
    const outroVisible = tSub >= 23.38;
    if (outroVisible) {
      sceneOutro.style.opacity = '1';
      const oOp = tSub < 24.40 ? easePower2Out(invLerp(23.40, 24.40, tSub)) : 1.0;
      outroLockup.style.opacity = oOp.toFixed(4);
      outroLockup.style.transform = 'none';
    } else {
      sceneOutro.style.opacity = '0';
    }
  };

  // Initialize cleanly at frame 0 for instant browser preview
  window.__seek(0, 0);
})();
