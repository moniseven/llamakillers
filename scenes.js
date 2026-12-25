// scenes.js: what each battlefield looks like and what goes off in it.
// All positions are u,v in the PAINTING (0..1), so an explosion stays on its tank whatever
// the screen's shape. p = [smoke, fire flicker, rain, searchlight]. `on` tints the llama.
// pan = where a narrow screen starts and ends its sideways sweep.
const R = Math.random;
// Fire `fn` once when the scene clock passes each time in `at`.
const cues = (at, fn) => { const s = new Set(); return { run: (t) => at.forEach((x, i) => { if (t >= x && t < x + .4 && !s.has(i)) { s.add(i); fn(i); } }), clear: () => s.clear() }; };
// Short bursts of rifle fire from a list of muzzles [u, v, angle, size].
const guns = (list, gap = 1.3) => { const g = list.map(() => ({ n: 0, w: R() * gap })); return (fx, dt) => list.forEach(([u, v, a, z], i) => { const q = g[i]; q.w -= dt; if (q.w > 0) return; if (!q.n) q.n = 2 + (R() * 4 | 0); fx.shot(u, v, a + (R() - .5) * .06, 1.3, z || 1); q.n--; q.w = q.n ? .11 : gap * (.6 + R()); }); };
const embers = (fx, dt, rate, u0, u1, v0, v1) => { if (R() < rate * dt) fx.glowDrift(u0 + R() * (u1 - u0), v0 + R() * (v1 - v0)); };

const campFar = cues([2.2, 5.4, 8.3], (i) => { const u = [.22, .74, .30][i], v = .30; FXR.light(u, v, .30, .55, [1, .6, .3], .5); FXR.shake(.25); FXR.glow(u, v, 60, [1, .6, .3], .5, .45); });
let FXR; // set on every run, so cue callbacks can reach the effects

export const SCENES = [
  { id: 'camp', name: 'Base camp', secs: 10, fy: .5, pan: [.24, .76], p: [.55, .5, 0, 0], grade: [1, 1, 1], smoke: [.90, .78, .56], on: [1, 1, 1],
    enter() { campFar.clear(); },
    run(fx, t, dt) { FXR = fx; campFar.run(t); if (R() < dt * 1.2) fx.puff(-.02 + R() * .3, .86, 40, [.72, .60, .42], .22, 6, .03, -.008); } },
];
