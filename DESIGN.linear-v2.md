# LINEAR V2 — Complete Motion Design Register (Cobalt + Blossom)

> **Self-contained Linear motion design spec** — unified on Andy's Tier 3 brand (**cobalt `#070b16` / `#152848` + blossom `#F0A8C2`**) with all laws, motion grammars, surface kits, camera math, pacing, audio, anti-patterns, and checklists consolidated from the archived canonical grayscale V1 (`docs/archive/DESIGN.linear-v1.md`).
>
> **Trigger:** the single workspace spec for every Linear ask — *"turn this into a Linear design"*, *"Linear V2"*, *"Linear in my brand / my Tier 3"*. Read fully — don't quote from memory. (If Andy explicitly asks for canonical grayscale V1, convert V2 tokens back using the Canonical column in §4 or consult `docs/archive/DESIGN.linear-v1.md`.)
>
> **Reference builds:**
> - `video-projects/2026-06-11-ai-thumbnails-intro-linear/` — **V2 Ground-Truth** (2-min VO-pinned intro, cobalt + blossom)
> - `video-projects/linear-code-intelligence/` — **Code Intelligence** (33s, 30fps; original Linear spot deconstruction)
> - `video-projects/linear-dashboards/` — **Dashboards build** (data-viz + raked depth + semantic data hues)
> - `video-projects/full-edit-pass-linear/` — **Agent Launch build** (29s, 30fps; john.schnei Linear launch recreation — optical log-zooms, photo-faithful workstation UI, 16-sample 180° shutter motion blur)
> - `video-projects/launch-pulse-linear-v2/` — **Launch Pulse V2** (30s, 30fps; full V2 synthesis combining cobalt/blossom, Dashboards semantic curves, and Agent Launch optical camera + motion blur)
>
> This is a design doc, not a skill. It steers taste; the render contract and authoring mechanics still live in `CLAUDE.md`, `MOTION_PHILOSOPHY.md` (discipline layer), and the `/hyperframes` skill.

---

## 1 · Style Prompt (The Master Prompt)

Use this paragraph verbatim as the north star when briefing any composition in this register:

> Linear V2 is matte, cobalt-void, camera-led product cinema. The UI is the hero: real input fields, modals, flow stations, workstations, and answer panels floating in a deep cobalt-black void (`#070b16`), shot like hardware — one continuous 3D world the camera dives through, with real depth-of-field (sharp focal plane, lens-blurred far layers), shallow vignette, and no grain. Every surface, border, and cool gray-white typeface lives strictly on the cobalt luminance ramp; **blossom (`#F0A8C2`)** enters *only* as the interaction accent (fill state changes with cobalt text, emphasis edge glows, live cursors, and send flashes); **semantic hues** enter *only* on data marks and status chips. Typography is quiet Geist 400–600; code and station labels are Geist Mono. Motion has two speeds: snappy beat-synced hits (station arrivals, chat-bubble pushes, typewriting with a thin blossom beam caret in inputs and a trailing underscore on mono surfaces) and slow luminance fades (title cards and the logo breathe in over a full second, pure opacity, no scale). Product beats connect through camera moves — optical logarithmic zooms, fast blurred dives, and rack-focus pulls, never room-to-room cuts; fades bracket the rests. Anything moving fast carries real motion blur and resolves razor-sharp at rest, while passed surfaces park overhead as blurred foreground depth. Structure: demo sprint → declarative title card → demo sprint → title card → logo, ending dead-still on the lockup with no fade-out. Restraint is the brand: if blossom leaks onto headlines or chrome, or if motion bounces, it isn't Linear V2.

---

## 2 · Reference Timeline (Code Intelligence Recreation Spec)

| Time | Beat | What's on screen | Motion engine | Audio | Transition out |
|---|---|---|---|---|---|
| 0–4.4 | **Iso open** | Deep cobalt-black; a dark panel at a steep cinematic tilt with heavy edge DoF. A bright `*_` seed sits at the bottom of an **inverted-triangle** asterisk field; headline lives **on the panel, in perspective**; input fades in at the panel's bottom. | Slow continuous camera pull-back (3.5–4s, `power2.out`); headline = plain opacity fade; glyphs bloom **radially outward from the seed** with distance-based delays and brightness falloff. | Deep ambient synth swells into a rhythmic pulse | **Fast dive into the input** (≤0.3s, blur + scale toward it) |
| 4.4–7.3 | **The question** | Close-up of the same input, low in frame, mild perspective, panel surface above. Field starts **empty with a thin blossom beam caret**; types ~16–20 chars/s. Cobalt-gray send circle (`#2a3a5e`) at rest. | Emerge from the dive's blur; slow settle drift; `steps()` typewriter, beam caret riding the clip edge. | Tick SFX per character over the pulse | **Send beat → blurred dive**: caret vanishes, send circle flashes blossom (~3 frames), input clears back to placeholder, small pull-back, heavy motion-blur dive |
| 7.3–16.2 | **Flow stations** | Vertical circuit of 5 sharp-cornered terminal stations over live-typing code at multiple depths: alert → validate (blossom edge-glow) → decision (**YES fills blossom / cobalt text**) → issue → complete (**blossom width-clipped sweep → DONE**). Floating mono tags near their stations. | **Camera dollies forward past each station** (~1.5s hold + ~0.5s hop): whole frame motion-blurs mid-hop (≈11px peak + slight vertical stretch) and resolves on arrival; outgoing card grows, defocuses, and **parks overhead** until the next hop; incoming sharpens from 0.92. Background code types char-by-char with trailing `_`; far columns pre-blurred. | Beat hit ("thud"/"clack") per station arrival | **Focus-pull out** — world defocuses and drifts up |
| 16.2–21.4 | **The answer** | (a) Deepest canvas: typewritten headline with trailing `_` while code-path pills stack beneath. (b) Full conversation panel in **heavy perspective** (~25° composite tilt, slow drift): dim header, right-aligned question bubble, 3-line answer, pills. | Pills **fall onto the list from four different directions** — overlapping motion-blurred flights settling `power3.out`; blur-through focus-pull into the perspective panel; slow `ease: 'none'` camera drift. | Track settles into a steady loop | **Soft dissolve** to black title card |
| 21.4–23.2 | **Title card 1** | Declarative claim (≤5 words) — centered on `#04070e`, cool gray-white (~80% luminance). | **Slow luminance fade** — pure opacity over ~1.1s, micro scale-drift only, no scale-from, no slide. | Ambient riser sweep | **Cut** into the modal's slide-up |
| 23.2–28.3 | **Prompt cycle** | Large bottom-anchored modal **extending past frame bottom**; sentence-case header + hairline divider + close ×. Three queries as **right-aligned chat bubbles**. | Modal **slides up** (`power3.out`, no overshoot). **Chat push**: new bubble rises from below while old slides up and clips under the header divider. | Deep bass tone; low swoosh per push | **Cut** into title 2's fade |
| 28.3–30.8 | **Title card 2** | Second declarative claim — same treatment as title 1. | Same slow luminance fade; 0.4s dissolve out. | Synth pad fades; ring-out tail | **Cross-dissolve** into logo |
| 30.8–33.9 | **Logo outro** | Emblem + wordmark, centered on `#04070e`. | **Fade-in only** (~1s, no scale), then dead-still hold. **Ends on the logo — no fade-out.** | Final chord echoes into silence | None — ends still |

**Sprint/rest structure.** Two demo sprints, each resolved by a title-card rest, then the logo: `sprint → rest → sprint → rest → outro`. The sprint earns the rest; the rest names what the sprint just proved.

**Transition grammar.** Product beats live in **one continuous world** and connect through camera moves — optical zooms, fast blurred dives, and rack-focus pulls. True hard cuts are rare and bracket modal sprints. Fades are reserved for rests. Never cut room-to-room between unrelated product surfaces — the camera always travels.

---

## 3 · The Ten Laws

1. **UI is the hero.** Every scene is a believable product surface (input, modal, flow stations, workstation, dashboard, answer panel) or a declarative title card about it. No abstract object metaphors, no mascots.
2. **Three-layer color discipline (Cobalt + Blossom + Semantic Data).** The Linear look lives in its luminance relationships — rotated cleanly onto the **cobalt ramp** (`#070b16` canvas, cool-cast surfaces/borders/type). **Blossom (`#F0A8C2`)** owns *actions* only (fill state changes, emphasis edge glows, live cursors, send flashes). **Semantic hues** (red, cyan, purple, yellow, green) own *data marks and status chips* only — never re-keyed to cobalt or blossom. If a color isn't cobalt chrome, a blossom action, or a semantic data value, it doesn't belong on the frame.
3. **Two speeds only.** Snappy beat-synced hits (0.3–0.6s arrivals, `power2/power3.out` — pressed-in, not bouncy) or slow luminance fades (≥1s, pure opacity). Camera moves (pull-backs, dives, optical zooms, dolly hops, focus-pulls) are exempt: dives 0.25–0.45s `power3.in`, drifts 1.2–4s `power2`/`none`, never overshoot.
4. **The camera connects, the beat times.** Product beats live in one continuous world joined by optical zooms, dives, and focus-pulls; every hit, hop, and swap still lands on the beat grid. Build the beat map before authoring.
5. **Title cards are chapter breaks.** One declarative claim, ≤5 words, 2–3s, cool gray-white centered on `#04070e`, fading in over a full second. They name what the previous sprint proved.
6. **Type is quiet, cursors are alive.** Geist 400–600, cool gray-white, no kinetic scaling stunts, no tracking stunts. The typewriter is the only type animation — **thin 2px blossom beam caret in inputs, trailing blossom `_` on mono/code surfaces**, never a block.
7. **Sound drives the cut.** Tick per keystroke, clack per station, swoosh per push, riser into rests, ring-out at the end. Every visual hit has an audio twin.
8. **Real UI fidelity, two genres.** Product chrome (inputs, modals, panels, workstations): 1px hairlines, 12–24px radii, sentence-case Geist. Flow stations: **sharp corners (radius 0)**, mono uppercase, hazard blocks, blossom-fill state changes — terminal blueprints, not app cards. If it couldn't ship (or print on a schematic), rebuild it.
9. **Breathe at the end.** Logo fades in over ~1s — opacity only, no scale — then holds dead-still. **The piece ends on the logo; never fade out.** The outro is the longest still moment in the piece.
10. **Movers are blurred; rests are sharp.** Every fast move carries velocity-matched motion blur — either true 16-sample 180° temporal shutter blur in the renderer (Agent Launch build) or full-frame/per-element blur ramps (~11px peak, clearing `power3.out` on arrival). Passed surfaces park as blurred foreground depth instead of exiting. A fast sharp mover reads as cheap web animation, not cinema. (Title cards and the logo are exempt: rests never blur.)

---

## 4 · Color System (Hue Rotation + 4 Blossom Slots + Semantic Data)

**The core move: hue rotation, not redesign.** No token gets brighter or darker than its canonical grayscale counterpart; it only rotates onto cobalt. If a V2 frame converted to grayscale doesn't match the canonical luminance hierarchy, the swap was done wrong.

### Blossom owns 4 slots and nothing else
1. **Fill state changes** — stamps, verdict bars, YES cells, pressed rows, STEP fills, progress sweeps, Approve/Lock buttons: `#F0A8C2` background, `#152848` cobalt text (**7.7:1 contrast** ✓).
2. **Edge glows** — sanctioned emphasis glow on stations/columns (`rgba(240,168,194,0.26–0.35)`, ~1.6× canonical white alpha to match perceived luminance). Station top-edge glints stay **cool white** (`rgba(210,226,255,0.18)`), NEVER blossom.
3. **Live cursors** — thin 2px beam caret in inputs and trailing `_` on mono surfaces (no halo, no glow).
4. **The send flash** — cobalt-gray send circle (`#2a3a5e`) at rest, flashing `#F0A8C2` for ~3 frames on send.

**Never blossom:** headlines, title-card type, body text, pill chrome, borders, station top-edge glints, backgrounds.

### Full Token Map (V2 Primary · Canonical Grayscale Reference)

| Role | V2 (Default) | Canonical V1 |
|---|---|---|
| `--lin-bg` canvas | `#070b16` | `#08090a` |
| Code-world / circuit canvas | `#050811` | `#060708` |
| Deepest canvas (title cards, outro, collapses) | `#04070e` | `#050607` |
| Vignette inner stop (never `transparent`) | `rgba(7,11,22,0)` / `rgba(5,8,17,0)` / `rgba(4,7,14,0)` | `rgba(8,9,10,0)` |
| Panel top (lit edge) | `#141e33` | `#15171a` |
| Station / pill-card top | `#131c30` | `#131517` |
| Modal / ghost-panel top | `#121b2e` | `#131417` |
| Card top (input close-up) | `#16213a` | `#17191c` |
| Card / surface bottom | `#111a2d` | `#121417` |
| Panel / ghost bottom | `#0b101c` | `#0c0d0f` |
| Wells (search bg, modal bottom) | `#0c111e` | `#0d0e10` |
| Station bottom / flat raised card | `#0f1726` / `#0f1626` | `#101214` / `#101113` |
| `--lin-surface-2` (tag pills) | `#141f37` | `#16171a` |
| Chat bubble | `#1b2742` | `#1c1e21` |
| Circle (send at rest, avatars, dots) | `#2a3a5e` | `#2c2f33` |
| Station border (strong) | `#36486f` | `#3a3e44` |
| Inner hairlines / pill border | `#283755` / `#2c3c5e` | `#2a2d31` / `#2e3136` |
| `--lin-border` (panels, inputs, cards) | `#222f4c` / `#25334f` | `#23252a` / `#26282c` |
| Faint chrome dividers | `#1c2740` | `#1d1f23` |
| `--lin-text` primary (cool gray-white) | `#e9edf6` | `#e8eaec` |
| Chat text / Pill text / Bright secondary | `#edf0f7` / `#d3dae8` / `#c8d1e3` | `#ecedef` / `#d4d7da` / `#c9ccd1` |
| `--lin-title` (title cards, ~80% lum) | `#b8c2d6` | `#c7cacd` |
| `--lin-code-hi` / `--lin-text-dim` | `#99a5bd` / `#8995b0` | `#9aa0a7` / `#8a8f98` |
| Placeholder / `--lin-code` / ghost rules | `#6a748e` / `#6d7894` / `#5b6580` | `#6b7076` / `#6e747c` / `#5c6168` |
| `--lin-fill` state-change bg + dark text | `#f0a8c2` bg / `#152848` text | `#d9dbdd` bg / `#17191c` text |
| Station top-edge glint | `rgba(210,226,255,0.18)` (cool white) | `rgba(255,255,255,0.18)` |

### Data-Color Reconciliation & Foreign Content Rule

| Layer | Color language | Re-keyed by brand? |
|---|---|---|
| Chrome + type (surfaces, borders, all text) | Cobalt axis (full §4 table) | **Yes** |
| Interaction accent (fills, edge glows, live cursors, send flash) | Blossom `#f0a8c2` (4 slots only) | **Yes** |
| Data marks + functional status/priority/icon chips | **Canonical semantic hue** — red=bugs/breached/stall, cyan=cycle/effort, purple=IT, yellow=high, green=healthy/shipped | **No — never re-keyed.** |
| Foreign content (e.g. photographic thumbnails, embedded third-party UI) | Native full color | **No** — reads as the alien object in the cobalt world. |

**Disambiguating test:** **blossom** answers *"did the user/system just **act**?"* · **semantic hue** answers *"what **is** this value?"* · **cobalt** is everything else.

---

## 5 · Typography & Surface Kits

Self-host **Geist 400/500/600** and **Geist Mono 400/500** from `_shared/motion/tokens/fonts/` into each project's `assets/fonts/` (no Google Fonts CDN links in deterministic offline renders). **No Inter.** No italics, no black weights, no per-beat font swaps.

- **Title cards:** 64–80px, Geist 500, letter-spacing `-0.01em`, `#b8c2d6` on `#04070e`.
- **UI copy:** 15–18px at 1080p-design scale, Geist 400; labels 12–13px Geist Mono 500 uppercase `+0.06em`.

### Product Chrome & Flow Station Kit (Two Genres, Never Mixed)

| Surface | Spec |
|---|---|
| Input field | `#16213a → #111a2d` gradient, 1px `#222f4c`, radius 14–18px, placeholder `#6a748e`, **thin 2px blossom beam caret**, send circle `#2a3a5e` flashing `#f0a8c2` on send; clears back to placeholder on send |
| Flow station | **Sharp corners (radius 0)**, `#131c30 → #0f1726` gradient, 1px `#36486f` border + 1px cool-white top glint (`inset 0 1px 0 rgba(210,226,255,0.18)`), Geist Mono 500 uppercase `+0.14em`, hairline-split rows; state changes fill **blossom `#f0a8c2`** with `#152848` text; emphasis stations take a blossom edge glow |
| Modal | Bottom-anchored (extends past frame bottom), `#121b2e → #0c111e`, radius 24px, sentence-case Geist header + hairline divider + close ×, shadow `0 30px 90px rgba(0,0,0,0.6)` |
| Chat bubble | Right-aligned, `#1b2742`, radius 16px, Geist 400 `#edf0f7`, max-width ~⅔ body |
| Tag pill | Radius 4–6px, 1px `#2c3c5e`, Geist Mono `#d3dae8` on `#141f37`; floats in 3D world, stacks flat on resolution |
| Answer panel | Cobalt surface, dim sentence-case header, question bubble + answer + pills; shot in **heavy perspective** (~25° composite tilt) with slow drift |
| Live code texture | Geist Mono 17–18px, two-tone (`#6d7894` plain / `#99a5bd` keywords), **types char-by-char with trailing blossom `_`**; far columns pre-blurred (`blur(5px)`, ~50% opacity) |

### Dashboard Surface Kit *(Dashboards build — saturated semantic hue lives here)*

| Surface | Spec |
|---|---|
| Neon data mark | Hot saturated core + layered `box-shadow` bloom (`0 0 10px / 0 0 34px / 0 0 90px`) — reads emissive, not flat-filled |
| Rod bar | Thin (8–13px) rounded rod over axis with neon shadow stack + faint reflection pool beneath |
| Layered area chart | Translucent bezier mounds with bright ~2.5px top stroke + `drop-shadow`; **sunrise-wipes** left→right (`clip-path`), never pre-drawn |
| Tooltip pill | Swatch + label + value popping on a beat; small hairline-bordered hit |
| Icon chip | 40px rounded-square tinted chip + 1px tinted border + 1.4px functional glyph |
| Big stat | Geist 500/600, `#e9edf6`, `font-variant-numeric: tabular-nums`, fixed-width container (`flex-shrink: 0`) |

---

## 6 · Motion Vocabulary & Technical Craft

### Core Linear Moves

| Move | What it does | Recipe |
|---|---|---|
| **Typewriter + beam caret** | Signature "ask" moment (inputs) | Masked wrap (`overflow:hidden; white-space:nowrap; max-width:0`, `ease: 'steps(chars)'`) + sibling 2px blossom beam caret; blink with finite `repeat: N`, never `-1`. |
| **Underscore typewriter** | Headlines / code surfaces | ~14 chars/s with trailing blossom `_` (Geist Mono). Background code ~25 chars/s with 0.16s line stagger. |
| **Send beat** | Question resolves | Caret hides → send circle flashes `#f0a8c2` for ~3 frames → input clears to placeholder → small pull-back (`scale 0.965, 0.2s`) → blurred dive. |
| **Progress sweep (V2 twin-label clip)** | SENDING → SENT / SWAPPING → LIVE | `mix-blend-mode: difference` is dead over blossom (produces muddy green). Place a cobalt `#152848` fixed-width copy of the label *inside* the `.fill` (`background: #f0a8c2; overflow: hidden`) so animating `.fill` width `0 → 100%` wipes light `#e9edf6` → cobalt `#152848` character-by-character cleanly. |
| **Velocity-matched motion blur** | Global grammar (Law #10) | CSS fallback: blur whole frame container (`blur(11px)` peaking mid-hop, `power3.out` back to `0`) + `scaleY 1 → 1.045 → 1`. Prefer true 16-sample 180° shutter temporal blur (below) on Playwright renders. |
| **Dolly-past station hop** | Flow-circuit journey | Stations stacked ~620px apart; hop `0.5s power3.inOut` + blur ramp. **Outgoing parks overhead** (`y += 160, scale 1.4, opacity 0.55, blur(13px)`); incoming sharpens from `scale 0.92, blur(8px)`. |
| **Blurred dive** | Entering a deeper environment | Outgoing: `scale 2.3–2.6, opacity 0, blur(20px), 0.27–0.3s power3.in` aimed at target; incoming emerges from `blur(14–20px), scale 1.12–1.15, 0.3–0.4s power3.out`. |
| **Focus-pull** | Soft hand-off within a sprint | Exit: `blur(18px), opacity 0, y -= 120, 0.5s power3.in`; entry settles from `blur(10–12px)` over ~0.4s. |
| **Directional fall-on** | Multi-element pill/row arrivals | Arrive from **different directions** with overlapping motion-blurred flights (`x: ±70–340, y: ±30–210, scale 1.1–1.3, blur(6–14px), 0.45–0.6s power3.out`, staggered ~0.15s) — never uniform stagger-fades. |
| **Chat push** | Queries cycling in modal | Body `overflow: hidden` clipping under header divider; outgoing `y: -160, opacity 0, blur(10px), 0.45s power3.inOut`; incoming ~0.15s later `y: 70 → 0, blur(8px) → 0, 0.5s power3.out`. |
| **Title-card luminance fade** | Chapter-break rest | `opacity: 0 → 1` over `1.1s power1.inOut` — **no scale-from, no slide** — micro scale-drift (`1.006`) through hold. |
| **Cinematic pull-back open** | Establishing shot | `perspective: 1400px`; `fromTo` steeper/closer (`rotX 30, rotY -24, scale 1.45`) → (`rotX 23, rotY -14, scale 1.18`) over `3.8s power2.out`. |
| **Logo outro** | The close | `opacity: 0 → 1` over `1.0s power2.out` — **no scale** — then dead-still hold to final frame. **No fade-out.** |

**Scene anatomy (bottom → top):** cobalt canvas (`#070b16`) → pre-blurred far code (`blur(5px)`) → live-typing near code → product surfaces → faint vignette (`rgba(7,11,22,0) 45–55% → rgba(0,0,0,0.65) 100%`). No grain.

### Camera & Data-Viz Grammar *(Dashboards build)*

| Move | What it does | Recipe |
|---|---|---|
| **Dolly-rotate open** | Raked establishing shot | Single front-loaded `fromTo`: `scale 1.0 → 1.45` + `rotation 0 → +19°` (`power2.out` + `sine.inOut` tail). |
| **Depth-staggered card cascade** | Iso cards receding in Z | `z: +80 / -70 / -210` on `preserve-3d` world; directional slides with decaying `blur(9px)` (~0.18s stagger). |
| **Per-element Gaussian DoF** | Honest depth on dense fields | Assign `blur()` by depth proxy — near/bottom `2.5–3.5px`, focal mid-band sharp, far `~1px`. |
| **Light-falloff surface** | Lit 3D card | `linear-gradient(163deg, top, mid, near-black)` + top cool-white glint + bottom inset crush + deep cast shadow. |
| **Data populates on the beat** | "Data is alive" | Rod bars grow `scaleY 0 → 1`, scatter dots accumulate (seeded PRNG), area charts **sunrise-wipe** (`clip-path`) *with* camera arrival. |
| **Drift cam + overlapped seams** | Continuous world | Every beat drifts (`2–3s`); extend outgoing `data-duration` ~0.4s so fades overlap incoming first frames. |
| **Cursor as protagonist** | Teaching software | Arrow cursor hovers (0.4s) → travels → click pulse → drill panel slides in while dashboard dims (`0.26, blur(4px)`) beneath. |

### Agent Launch & Optical Camera Grammar *(Agent Launch build — derived from john.schnei + `full-edit-pass-linear`)*

| Move / Rule | What it solves | Recipe |
|---|---|---|
| **Optical logarithmic zoom-to-point** | Eliminates curved "banana" trajectories and choppy acceleration when zooming into UI targets | Never linearly `lerp(scale)` + `lerp(translate)`. Compute `sc = s0 * Math.pow(s1 / s0, p)` (constant perceptual zoom speed) and perspective-correct pan `panP = (1/s0 - 1/sc) / (1/s0 - 1/s1)`, `tx = lerp(tx0, tx1, panP)`. Remove `will-change: transform` on containers zoomed >2× so Chromium re-rasterizes crisp vectors instead of stretching a 1× bitmap. |
| **180° shutter temporal motion blur** | Closes the "HTML animation vs. After Effects" gap on fast camera moves | In deterministic Playwright renderers (`render.mjs`), average **16 sub-frame captures** across half a frame interval (`SHUTTER = 0.5`, `MB_SAMPLES = 16`; `MB_SAMPLES = 1` for fast drafts). 4 samples leave stepped ghosts; 16 produces true optical blur. Lower `SHUTTER` (e.g. `0.3`) only if mid-zoom text must stay readable. |
| **Ghost-free discrete text** | Prevents double-ghosted letters/numbers under temporal blur | Pass both `t_sub` (camera/motion) and `t_frame` (discrete UI) to `window.__seek(t_sub, t_frame)`: lock typed characters, carets, live timecodes, audio meters, and numeric counters to `t_frame` (AE parity). |
| **Caret-hugging inline pills** | Stops the caret from floating a pill-width away from typed text | Any inline pill appearing after typing (`@Cursor`, `✦ Resolve MCP`) must be `display: none` (out of layout flow) until typing finishes — never `opacity: 0` in-flow. |
| **Rack-focus dissolves + focus-pull entries** | Replaces flat crossfades with lens continuity | Defocus scenes (`blur(8–11px)`) across crossfades; pull hero headlines and cascade cards from out-of-focus into crisp focus on entry. |
| **Zero-jump metric + visible staggered bar rise** | Prevents horizontal flex jumps as digits change (`14.5h → 42m`) and guarantees both bars visibly rise | Lock numeric columns to a fixed pixel width (`flex-shrink: 0`). Keep *both* bars at `scaleY(0)` until *after* the scene fades in, then stagger `easeInOutCubic` rises with each bar's value label riding attached to its rising top edge (`translateY`). Give countdowns ~2.0s eased sweep + ≥1.0s readable hold. |
| **Subtle drift on holds + two-step outro** | Eliminates dead holds and sharpens the closing beat | Give thread, Approve/Lock, and emblem holds a gentle push-in (`1.00 → 1.03`). Land phrase 1 centered (`"One swap."`), then slide it left as phrase 2 (`"Saved."`) focuses in letter-by-letter before defocusing into the emblem. |
| **Photo-faithful workstation chrome** | Keeps embedded third-party UI (Resolve, YouTube Studio, IDEs) from reading as generic mockups | Build from real app anatomy (tab bar, active tool strip, live timecode, ruler ticks + playhead cap, patch badges, filmstrip thumbnails, 160-peak waveforms with `0.00 dB` rubber-bands, live L/R meters, bottom page dock) and frame close-ups tightly so no dead bands or clipped adjacent panes leak into frame. |
| **Atomic render output** | Prevents failed renders from corrupting the last good MP4 | Always encode to `.tmp.mp4` and atomically rename on exit 0, asserting exact `1920×1080` frame dimensions on capture. |

---

## 7 · Pacing & Beat Grid

- **Build the beat map first** (`const B = 60 / BPM;`), snap all keyframe/tween end-times to frame boundaries (`1/30` at 30fps).
- **Demo beats:** 2–4s each, with a microbeat hit every 0.8–1.2s inside sprints.
- **Station cadence:** ~1.5s hold + ~0.4–0.5s hop; live code keeps typing through holds.
- **Title cards:** 2–3s total (~1.1s luminance fade in, ≥1.2s legible hold).
- **Outro:** 3s+ (~1s fade-in, then dead-still hold to final frame, no fade-out).
- **No dead air >1s** inside sprints; rests are the only sanctioned stillness.

---

## 8 · Audio

Music-forward (inverse of MOTION_PHILOSOPHY's whisper-pad default):

| Layer | `data-volume` | Role |
|---|---|---|
| Music (rhythmic synth/electronic, steady BPM) | `0.7–0.8` | **The timing grid.** Drives every cut. |
| SFX (ticks, clacks, swooshes, risers) | `0.25–0.35` | Visual hits' audio twins |
| Voiceover | — (or VO-pinned per `2026-06-11-ai-thumbnails-intro-linear`) | Optional when adapting for YouTube intros |

Wire all audio as sibling `<audio>` elements per the render contract — never inside `<video>`.

---

## 9 · Inherits / Overrides vs MOTION_PHILOSOPHY

| | MOTION_PHILOSOPHY (Infinite) | LINEAR V2 |
|---|---|---|
| **Inherits** | One idea per beat · dark negative space · motion never fully stops · hold the outro · callbacks · determinism (no `Math.random()`/`Date.now()`) · Law #11 timeline padding · frame-boundary snapping · velocity-matched seams | same |
| Default transition | Motion-blurred whip-streak | **Camera moves through one world** — optical log-zooms, blurred dives, rack-focus pulls; slow fades into rests |
| Type treatment | Chrome gradient + halo glow, kinetic scaling | Flat cool gray-white **Geist**; type is quiet — **UI is the character** |
| Unifying texture | Perspective grid + crosshairs + grain + vignette | Matte cobalt void + faint vignette + DoF **only** — no grid, no grain |
| Palette | ≤5 symbolic colors, light-as-brand | **Cobalt ramp + blossom (4 action slots only) + semantic data hues (data/status only)** |
| Audio | VO-driven, 0.15 pad | **Music-driven** at 0.7–0.8 (or VO-pinned when scripted) |

---

## 10 · Anti-Patterns

- ❌ **Blossom leaking outside the 4 accent slots** — never on headlines, title cards, body text, borders, pill chrome, station top-edge glints, or data marks.
- ❌ **`mix-blend-mode: difference` on blossom progress sweeps** — produces muddy green; use the §6 twin-label width-clip recipe.
- ❌ **Semantic data hues leaking onto chrome, or re-keying semantic hues onto cobalt/blossom** — blossom = *actions*, semantic hue = *values*, cobalt = everything else.
- ❌ **Chrome gradients, halo glows, light streaks, or kinetic scale stunts on type.**
- ❌ **Inter font or external Google Fonts CDN links in offline renders** — always self-host Geist + Geist Mono.
- ❌ **Block cursors** — 2px blossom beam in inputs, trailing blossom `_` on mono/code only.
- ❌ **Rounded app-cards for flow stations** — stations are radius-0 terminal blueprints.
- ❌ **Recessing passed stations backward or exiting them** — park overhead as blurred foreground depth.
- ❌ **Linear `scale` + `translate` zooms** — produces curved trajectories and choppy speed jumps; always use optical logarithmic scale + perspective-correct pan.
- ❌ **Hidden `opacity: 0` pills inside typing inputs** — pushes the caret away from text; use `display: none` until typing finishes.
- ❌ **Unfixed-width flex metric columns or bars pre-growing during scene fade-in** — causes sideways layout jumps and hides the first bar's rise.
- ❌ **Fast sharp movers, 4-sample temporal blur ghosting, or un-locked discrete text** — use 16-sample 180° shutter blur and freeze discrete text/counters to `t_frame`.
- ❌ **Flat frontal dashboards, pre-formed data, or hard room-to-room cuts inside sprints.**
- ❌ **Scale-pops or fade-outs on title cards / outro logo.**
- ❌ **Elastic/bouncy easing** (`elastic.*`, `bounce.*`) or **non-atomic MP4 overwrites**.
- ❌ **Full-screen linear gradients** (H.264 banding), **`transparent` keyword in gradients**, or `Math.random()`/`Date.now()`/`repeat: -1`.

---

## 11 · Pre-Flight Checklist & V2 Self-Test

- [ ] **Desaturate test:** converted to grayscale, luminance hierarchy matches canonical Linear (near-black void, barely-lit surfaces, hairline borders, gray-white type)
- [ ] **Blossom audit:** every `#F0A8C2` pixel is strictly a fill state change (`#152848` text), emphasis edge glow, live cursor, or send flash; station top-edge glints stay cool white
- [ ] **Semantic data audit:** every non-cobalt, non-blossom color is a semantic data mark, status/priority chip, or untinted foreign content — never chrome or headlines
- [ ] **Geist only:** Geist 400/500/600 + Geist Mono 400/500 self-hosted; zero Inter
- [ ] **Beat map & frame-snapping:** hits land on beat; tween end-times snap to `1/30` boundaries; Law #11 duration anchor on sub-compositions
- [ ] **Optical camera & motion blur:** fast zooms use logarithmic scale + perspective-correct pan (no `will-change: transform` >2×); 16-sample 180° shutter temporal blur with discrete text/carets/timecodes/counters locked to `t_frame`
- [ ] **Caret & metric integrity:** post-type pills `display: none` until typing ends; fixed-width metric column (zero sideways jump); all bars start at `scaleY(0)` *after* fade-in and visibly rise with labels riding their tops
- [ ] **Rack-focus dissolves & hold drifts:** no flat crossfades, no dead static holds inside sprints; passed stations park overhead
- [ ] **Outro:** ~1s fade-in, no scale, dead-still hold to final frame, no fade-out
- [ ] **Atomic render & visual verification:** temp-file atomic MP4 write with 1920×1080 frame assertion; contact sheet + hero frames extracted and inspected
