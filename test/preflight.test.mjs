// Tests for scripts/preflight.mjs. Run: node --test test/
// Fixtures in test/fixtures/ are synthetic compositions. The "good" ones were
// cross-checked against `hyperframes lint` (CLI 0.10.6) to make sure the CLI
// accepts them, so a preflight blocker on them is a false positive.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, cpSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..");
const script = join(repo, "scripts", "preflight.mjs");
const fixtures = join(here, "fixtures");

function preflight(name) {
  const r = spawnSync(process.execPath, [script, join(fixtures, name)], {
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
  // Strip ANSI so assertions read plain text.
  const out = (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, "");
  const blockers = [...out.matchAll(/✗ (\w+)/g)].map((m) => m[1]);
  const advisories = [...out.matchAll(/⚠ (\w+)/g)].map((m) => m[1]);
  return { status: r.status, out, blockers, advisories };
}

test("a well-formed composition passes", () => {
  const r = preflight("good-basic");
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(r.blockers, []);
});

test("root data-start plus an inline <video data-start> is not a blocker (CLI exempts the root)", () => {
  const r = preflight("root-start-with-inline-video");
  assert.deepEqual(r.blockers, [], r.out);
  assert.equal(r.status, 0, r.out);
});

test("object-literal registration window.__timelines={main:tl} is recognised", () => {
  const r = preflight("registration-object-literal");
  assert.deepEqual(r.blockers, [], r.out);
  assert.equal(r.status, 0, r.out);
});

test("dot-notation registration window.__timelines.intro = tl is recognised", () => {
  const r = preflight("registration-dot-notation");
  assert.deepEqual(r.blockers, [], r.out);
  assert.equal(r.status, 0, r.out);
});

test("registration in a local <script src> file is recognised", () => {
  const r = preflight("registration-external-script");
  assert.deepEqual(r.blockers, [], r.out);
  assert.equal(r.status, 0, r.out);
});

test("a === comparison is not mistaken for a registration", () => {
  const r = preflight("comparison-is-not-registration");
  assert.ok(r.blockers.includes("no_timeline_registered"), r.out);
  assert.equal(r.status, 1, r.out);
});

test("a timeline key that does not match the root id is a blocker", () => {
  const r = preflight("timeline-key-mismatch");
  assert.ok(r.blockers.includes("timeline_key_mismatch"), r.out);
  assert.equal(r.status, 1);
});

test("tweens on any gsap.timeline() variable count as timeline content", () => {
  const r = preflight("custom-timeline-variable");
  assert.deepEqual(r.blockers, [], r.out);
  assert.equal(r.status, 0, r.out);
});

test("a registered timeline with no tweens is a blocker", () => {
  const r = preflight("empty-timeline");
  assert.ok(r.blockers.includes("empty_timeline"), r.out);
  assert.equal(r.status, 1);
});

test("a root without an id attribute gets the root_missing_id advisory", () => {
  const r = preflight("root-missing-id");
  assert.ok(r.advisories.includes("root_missing_id"), r.out);
  assert.equal(r.status, 0, r.out);
});

test("a missing data-composition-src target is a blocker", () => {
  const r = preflight("sub-composition-missing");
  assert.ok(r.blockers.includes("sub_composition_src_missing"), r.out);
  assert.equal(r.status, 1);
});

test("no root composition element is a blocker", () => {
  const r = preflight("no-root");
  assert.ok(r.blockers.includes("root_composition_missing"), r.out);
  assert.equal(r.status, 1);
});

test("npm run preflight:all exits non-zero when a project fails", () => {
  const pkg = JSON.parse(readFileSync(join(repo, "package.json"), "utf8"));
  const cmd = pkg.scripts["preflight:all"];
  const tmp = mkdtempSync(join(tmpdir(), "preflight-all-"));
  try {
    mkdirSync(join(tmp, "scripts"));
    cpSync(script, join(tmp, "scripts", "preflight.mjs"));
    cpSync(join(fixtures, "good-basic"), join(tmp, "video-projects", "a-good"), { recursive: true });
    cpSync(join(fixtures, "empty-timeline"), join(tmp, "video-projects", "b-bad"), { recursive: true });
    cpSync(join(fixtures, "good-basic"), join(tmp, "video-projects", "c-good"), { recursive: true });
    const r = spawnSync("sh", ["-c", cmd], { cwd: tmp, encoding: "utf8" });
    assert.notEqual(r.status, 0, "a failing project must fail the sweep");
    // The sweep still checks every project rather than stopping at the first failure.
    assert.match(r.stdout, /c-good/);

    rmSync(join(tmp, "video-projects", "b-bad"), { recursive: true });
    const ok = spawnSync("sh", ["-c", cmd], { cwd: tmp, encoding: "utf8" });
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
