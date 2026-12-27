#!/usr/bin/env node
// Transcribe with the OperatorOS entry point and write a HyperFrames transcript.json.
//
// HyperFrames' own `npx hyperframes transcribe <media>` runs whisper.cpp, whose
// models are deleted on Andy's Mac. This script runs
// $OPERATOROS_ROOT/_shared/scripts/transcribe.py instead (tuned full Cohere). If
// Cohere fails it stops; it never switches engine (Andy, 2026-12-26). Parakeet v3
// runs only with --engine parakeet, when Andy picks it. Then it converts the JSON
// ({segments:[{words:[{start,end,word}]}]}, word text with a leading space) into
// the normalized word array HyperFrames reads: [{id, text, start, end}].
//
// Usage (from the video project folder, or pass --project):
//   node ../../scripts/transcribe.mjs <media>                    # Cohere
//   node ../../scripts/transcribe.mjs <media> --engine parakeet  # only when Andy picks it
//   node ../../scripts/transcribe.mjs <canonical.json>           # convert only
//   node ../../scripts/transcribe.mjs <media> --project video-projects/foo
//
// Writes <project>/transcript.json and keeps the entry point's full outputs
// (<stem>.json/.srt/.vtt/.txt/.tsv, with asr_provenance) in <project>/transcript-asr/.
// To also patch caption HTML, run `npx hyperframes transcribe transcript.json`
// in the project folder afterwards (an import, not a transcription).

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";

const DEFAULT_ROOT = "/Users/andy/Projects/OperatorOS";

function fail(msg) {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
}

function parseArgs(argv) {
  const opts = { input: null, project: process.cwd(), engine: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--project") opts.project = resolve(argv[++i] ?? fail("--project needs a value"));
    else if (a === "--engine") opts.engine = argv[++i] ?? fail("--engine needs a value");
    else if (a === "-h" || a === "--help") {
      console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 22).join("\n"));
      process.exit(0);
    } else if (!opts.input) opts.input = resolve(a);
    else fail(`unexpected argument ${a}`);
  }
  if (!opts.input) fail("usage: node scripts/transcribe.mjs <media|canonical.json> [--project <dir>] [--engine parakeet]");
  if (opts.engine && !["cohere", "parakeet"].includes(opts.engine)) {
    fail(`--engine must be cohere or parakeet (Whisper engines were removed), got ${opts.engine}`);
  }
  return opts;
}

export function toHyperframesWords(canonical) {
  const words = [];
  for (const seg of canonical.segments ?? []) {
    for (const w of seg.words ?? []) {
      const text = String(w.word ?? w.text ?? "").trim();
      if (!text) continue;
      words.push({
        id: `w${words.length}`,
        text,
        start: Math.round(Number(w.start) * 1000) / 1000,
        end: Math.round(Number(w.end) * 1000) / 1000,
      });
    }
  }
  return words;
}

function runEntryPoint(media, outDir, engine) {
  const root = process.env.OPERATOROS_ROOT || DEFAULT_ROOT;
  const script = join(root, "_shared", "scripts", "transcribe.py");
  if (!existsSync(script)) {
    fail(`OperatorOS transcribe entry point not found at ${script}. Set OPERATOROS_ROOT to the OperatorOS checkout.`);
  }
  const args = [script, media, "--output_dir", outDir];
  // --no-fallback keeps an older transcribe.py from moving to Parakeet.
  args.push("--engine", engine ?? "cohere", ...(engine === "parakeet" ? [] : ["--no-fallback"]));
  const python = process.env.OPERATOROS_PYTHON || "python3";
  const r = spawnSync(python, args, { stdio: "inherit" });
  if (r.error) fail(`could not run ${python}: ${r.error.message}`);
  if (r.status !== 0) fail(`transcribe.py exited ${r.status}`);
  const stem = basename(media, extname(media));
  const out = join(outDir, `${stem}.json`);
  if (!existsSync(out)) fail(`transcribe.py wrote no ${out}`);
  return out;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!existsSync(opts.input)) fail(`not found: ${opts.input}`);
  mkdirSync(opts.project, { recursive: true });

  let canonicalPath = opts.input;
  if (extname(opts.input).toLowerCase() !== ".json") {
    const asrDir = join(opts.project, "transcript-asr");
    mkdirSync(asrDir, { recursive: true });
    canonicalPath = runEntryPoint(opts.input, asrDir, opts.engine);
  } else if (opts.engine) {
    fail("--engine applies only when transcribing media, not when converting a JSON");
  }

  const canonical = JSON.parse(readFileSync(canonicalPath, "utf8"));
  if (!Array.isArray(canonical.segments)) {
    fail(`${canonicalPath} is not OperatorOS canonical JSON (no segments[])`);
  }
  const words = toHyperframesWords(canonical);
  if (words.length === 0) fail(`no words in ${canonicalPath}`);

  const outPath = join(opts.project, "transcript.json");
  writeFileSync(outPath, JSON.stringify(words, null, 2) + "\n");
  const prov = canonical.asr_provenance ?? {};
  console.log(`Wrote ${words.length} words -> ${outPath} (${prov.engine ?? "?"} ${prov.model ?? ""})`.trimEnd());
}

if (process.argv[1]?.endsWith("transcribe.mjs")) {
  main();
}
