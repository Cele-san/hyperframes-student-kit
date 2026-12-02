// Fixture: a composition whose timeline is registered from a local <script src>.
// Guarded so `node --test` discovery (which picks up every .js under test/) can load it.
if (typeof window !== "undefined") {
  window.__timelines = window.__timelines || {};
  const tl = gsap.timeline({ paused: true });
  tl.set({}, {}, 4);
  window.__timelines["main"] = tl;
}
