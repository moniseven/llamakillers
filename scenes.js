// scenes.js: what each battlefield looks like and what goes off in it.
// Positions are u,v in the PAINTING (0..1), so an explosion stays on its tank whatever the
// screen's shape. p = [smoke, fire flicker, rain, searchlight]. `on` tints the llama.
// pan = where a narrow (phone) screen starts and ends its sideways sweep.
const R = Math.random, P = Math.PI;
// Fires each cue once as the scene clock passes it. Cues are [time, function].
const cues = (list) => { const s = new Set(); return { run(t, fx) { list.forEach(([x, fn], i) => { if (t >= x && t < x + .5 && !s.has(i)) { s.add(i); fn(fx); } }); }, clear() { s.clear(); } }; };
// Short bursts of rifle fire from muzzles [u, v, angle, size]. Bursts, never a strobe.
const guns = (list, gap = 1.6) => { const g = list.map(() => ({ n: 0, w: R() * gap })); return (fx, dt) => list.forEach(([u, v, a, z], i) => { const q = g[i]; q.w -= dt; if (q.w > 0) return; if (!q.n) q.n = 2 + (R() * 3 | 0); fx.shot(u, v, a + (R() - .5) * .07, 1.3, z || 1); q.n--; q.w = q.n ? .13 : gap * (.6 + R()); }); };
const embers = (fx, dt, rate, u0, u1, v0, v1) => { if (R() < rate * dt) fx.ember(u0 + R() * (u1 - u0), v0 + R() * (v1 - v0)); };
const dust = (fx, dt, rate, u0, u1, v, c, a = .2) => { if (R() < rate * dt) fx.puff(u0 + R() * (u1 - u0), v, 36, c, a, 5, .02 + R() * .02, -.008); };
const scene = (o) => ({ enter() { this.cue?.clear(); }, ...o });
// Shellfire beyond the horizon: a glow in the haze and a rumble.
const far = (u, v) => (fx) => { fx.light(u, v, .28, .5, [1, .6, .3], .6); fx.glow(u, v, 55, [1, .58, .28], .45, .5); fx.shake(.22); };

export const SCENES = [
  scene({ id: 'camp', name: 'Base camp', secs: 9, pan: [.16, .20], p: [.55, .5, 0, 0], grade: [1, 1, 1], smoke: [.90, .78, .56], on: [1, 1, 1],
    cue: cues([[2.2, far(.33, .24)], [4.6, far(.66, .20)], [6.7, far(.31, .28)]]),
    run(fx, t, dt) { this.cue.run(t, fx); dust(fx, dt, 1.2, -.02, .3, .88, [.72, .60, .42]); embers(fx, dt, 5, 0, 1, .7, 1); } }),

  // The Christmas truce: nobody shoots tonight. Shown only while the Christmas theme is on.
  scene({ id: 'xmas', only: 'xmas', pose: 'thumbs', name: 'Christmas truce', secs: 13, fy: .52, pan: [.18, .82], p: [.12, 0, 0, 0], grade: [1.08, 1.06, 1.04], smoke: [.42, .48, .62], on: [.80, .82, .92],
    ball: 1,
    run(fx, t, dt) {
      [[93, 145], [129, 148], [110, 190], [148, 214], [155, 247], [123, 292], [92, 314], [69, 240], [30, 342], [178, 331], [186, 397], [14, 402], [50, 412], [18, 464]].forEach(([x, y], i) => { const w = Math.sin(t * (1.3 + i % 5 * .3) + i * 2.4); if (w > .55 && R() < dt * 9) fx.glow(x / 1536, y / 864, 17, [[1, .82, .4], [1, .3, .3], [.45, .75, 1]][i % 3], .55, .5); });
      if (R() < dt * 2) fx.glow(.0716, .084, 46, [1, .85, .4], .35, .9);
      for (const [u, v, s] of [[.158, .225, 9], [.281, .37, 7], [.975, .105, 12]]) if (R() < dt * 1.3) fx.puff(u, v, s, [.55, .60, .72], .38, 5, .010, -.035, 9);
      this.ball -= dt; if (this.ball < 0) { this.ball = .45 + R() * .8; const left = R() < .5; if (left) fx.snowball(.375, .60, .30 + R() * .14, -.42 - R() * .12); else fx.snowball(.765 + R() * .06, .60, -.32 - R() * .14, -.40 - R() * .14); } } }),

  scene({ id: 'armor', pose: 'ready', name: 'Tank duel', secs: 11, pan: [.27, .80], p: [.7, 1.4, 0, 0], grade: [1, .97, .93], smoke: [.78, .64, .46], on: [1, .95, .87],
    cue: cues([
      [1.6, (fx) => fx.shell(.450, .455, -.32)], [2.0, (fx) => fx.boom(.93, .40, .9)],
      [4.6, (fx) => fx.shell(.693, .533, -2.86)], [5.0, (fx) => fx.boom(.05, .42, .9)],
      [7.6, (fx) => fx.shell(.450, .455, -.32)], [8.0, (fx) => fx.boom(.86, .62, 1.25)]]),
    mg: guns([[.174, .443, -.35, .7]], 2.4),
    run(fx, t, dt) { this.cue.run(t, fx); this.mg(fx, dt); embers(fx, dt, 9, .55, .95, .42, .62); dust(fx, dt, 2.2, 0, .42, .84, [.74, .56, .36], .26); dust(fx, dt, 1.4, .7, 1, .76, [.74, .56, .36], .22);
      if (R() < dt * 2.2) fx.puff(.833, .40, 16, [.2, .17, .15], .5, 5, .012, -.05, 16); if (R() < dt * 1.8) fx.puff(.63, .52, 10, [.24, .2, .17], .45, 5, .01, -.04, 12); } }),

  scene({ id: 'rooftop', pose: 'salute', name: 'Rooftop drop', secs: 11, fy: .40, pan: [.24, .74], p: [.35, 1.3, 1, .42], grade: [1.08, 1.08, 1.08], smoke: [.30, .30, .27], on: [.66, .72, .74],
    rotors: [[.2604, .160, 292, 30, 4, 4.5], [.044, .196, 38, 44, 4, 3]],
    rifles: guns([[.618, .546, P + .04, .9], [.783, .522, P + .02, .8], [.309, .623, .10, .45]], 1.7),
    cue: cues([[2.6, (fx) => fx.sky()], [5.2, (fx) => fx.boom(.40, .60, .7, true)], [7.9, (fx) => fx.sky()], [8.8, (fx) => fx.boom(.13, .74, .8, true)]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t > 1) this.rifles(fx, dt); embers(fx, dt, 12, .08, .55, .62, .9); if (R() < dt * 1.6) fx.puff(.17, .76, 14, [.20, .17, .14], .4, 5, .01, -.05, 14); } }),

  scene({ id: 'site', pose: 'cutters', name: 'Bomb site', secs: 11.2, clock: 11, fy: .60, pan: [.20, .22], p: [.5, 0, 0, 0], grade: [1, .98, .94], smoke: [.93, .80, .58], on: [1, .97, .90],
    beep: 0,
    enter() { this.beep = .4; this.done = false; },
    run(fx, t, dt) {
      // The display beeps faster and faster, as they do. Never quicker than about three a second.
      const left = this.clock - t; this.beep -= dt;
      if (this.beep <= 0 && left > .3) { this.beep = Math.max(.34, left * .13); fx.light(.243, .705, .10, 1.5, [1, .10, .06], .2); fx.glow(.243, .704, 30, [1, .12, .08], .95, .2); fx.glow(.243, .704, 90, [1, .1, .06], .28, .22); }
      dust(fx, dt, 1.6, .3, .7, .78, [.86, .70, .46], .2); embers(fx, dt, 3, 0, 1, .6, 1);
      if (left <= .15 && !this.done) { this.done = true; fx.boom(.20, .68, 1.7); fx.bang(.20, .68); } } }),

  scene({ id: 'breach', pose: 'grenade', name: 'Warehouse breach', secs: 11, fy: .52, pan: [.17, .82], p: [1.0, .25, 0, 0], grade: [1.05, 1.02, .98], smoke: [.62, .58, .52], on: [.86, .83, .78],
    ct: guns([[.2135, .405, -.42, .9], [.321, .4745, -.02, .9], [.381, .495, .02, .7]], 1.5),
    tt: guns([[.674, .542, P, .75], [.786, .529, P, .95]], 1.5),
    cue: cues([[4.4, (fx) => { fx.puff(.47, .62, 30, [.5, .48, .44], .5, 2, 0, -.02); fx.bang(.47, .60); }]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t > .9 && (t < 4.3 || t > 6.2)) { this.ct(fx, dt); this.tt(fx, dt); }
      if (R() < dt * 2.4) fx.puff(.45 + R() * .2, .66, 34, [.50, .47, .43], .24, 5, (R() - .5) * .02, -.03, 22); embers(fx, dt, 4, .3, .8, .4, .8); } }),

  scene({ id: 'jets', pose: 'hips', name: 'Gunship run', secs: 12, fy: .53, haze: [1.3, .82, .68], pan: [.26, .78], p: [.55, .5, 0, 0], grade: [1.04, 1.02, 1.0], smoke: [.52, .33, .25], on: [1.0, .86, .78],
    // Three gunships cross the valley at different depths and speeds, noses down, bobbing.
    fly(t) { return [
      { u: -.16 + t * .088, v: .27 + Math.sin(t * 1.3) * .012, w: 190, a: .09 + Math.sin(t * 1.1) * .02, haze: .10 },
      { u: -.42 + t * .092, v: .40 + Math.sin(t * 1.5 + 2) * .010, w: 118, a: .08 + Math.sin(t * 1.4) * .02, haze: .34 },
      { u: 1.22 - t * .105, v: .34 + Math.sin(t * 1.2 + 4) * .012, w: 150, a: -.09 + Math.sin(t * 1.2 + 1) * .02, haze: .20, flip: true }]; },
    cue: cues([[1.8, (fx) => fx.shell(.7415, .727, -2.92)], [4.9, (fx) => fx.shell(.7415, .727, -2.92)], [8.1, (fx) => fx.shell(.7415, .727, -2.92)],
      [2.6, (fx) => fx.boom(.13, .68, .8, true)], [6.2, (fx) => fx.boom(.30, .72, 1.0)], [9.2, (fx) => fx.boom(.62, .70, .9)]]),
    flak: 1, gun: 0,
    run(fx, t, dt) { this.cue.run(t, fx); embers(fx, dt, 8, .05, .95, .7, .95);
      this.flak -= dt; if (this.flak < 0) { this.flak = .5 + R() * .9; const u = .08 + R() * .84, v = .16 + R() * .26; fx.light(u, v, .10, .7, [1, .6, .3], .16); fx.glow(u, v, 24, [1, .7, .35], .9, .16); for (let i = 0; i < 4; i++) fx.puff(u + (R() - .5) * .02, v + (R() - .5) * .025, 13 + R() * 9, [.22, .13, .11], .6, 2.6, .006, -.006, 8); }
      this.gun -= dt; if (this.gun < 0) { const f = this.fly(t)[t % 4 < 2 ? 0 : 2], m = f.flip ? -1 : 1; this.gun = t % 2 < .8 ? .14 : .4; if (f.u > .02 && f.u < .98) fx.shot(f.u + m * .045, f.v + .035, f.flip ? P - .55 : .55, 1.0, .5); } } }),

  scene({ id: 'beach', pose: 'point', name: 'Beach landing', secs: 11, fy: .58, pan: [.18, .78], p: [.45, .2, 0, 0], grade: [1.03, 1.02, 1], smoke: [.62, .64, .60], on: [.95, .97, .94],
    squad: guns([[.349, .658, -.16, .75], [.235, .653, -.10, .65], [.137, .653, -.08, .6]], 1.5), mg: guns([[.735, .475, P - .32, .95]], .9),
    cue: cues([[1.7, (fx) => fx.splash(.30, .55, 1.2)], [3.6, (fx) => fx.sand(.55, .74, 1.1)], [5.8, (fx) => fx.splash(.41, .53, .9)], [7.4, (fx) => fx.sand(.24, .88, 1.2)], [9.2, (fx) => fx.boom(.80, .50, 1.1)]]),
    run(fx, t, dt) { this.cue.run(t, fx); this.squad(fx, dt); this.mg(fx, dt); if (R() < dt * 2) fx.puff(.64, .46, 13, [.22, .20, .18], .5, 5, .012, -.05, 14); if (R() < dt * 1.5) fx.puff(R() * .3, .60, 16, [.86, .92, .90], .35, 1.6, .01, -.03, 18); } }),

  scene({ id: 'snow', pose: 'fist', name: 'Frozen pass', secs: 11, fy: .56, pan: [.20, .78], p: [.5, 0, 0, 0], grade: [.94, .96, .99], smoke: [.88, .92, .98], on: [.92, .96, 1.02], weather: 'snow',
    ski: guns([[.357, .635, -.10, .8]], 1.1),
    cue: cues([[2.4, (fx) => fx.shell(.620, .475, P + .03)], [2.8, (fx) => fx.snowburst(.16, .90, 1.3)], [6.6, (fx) => fx.shell(.620, .475, P + .03)], [7.0, (fx) => fx.snowburst(.30, .84, 1.2)], [9.0, (fx) => fx.boom(.80, .60, .8)]]),
    run(fx, t, dt) { this.cue.run(t, fx); this.ski(fx, dt); if (R() < dt * 3) fx.puff(-.03 + R() * .8, .80 + R() * .15, 34, [.94, .96, 1], .26, 4, .06, -.004, 20); } }),

  scene({ id: 'naval', pose: 'coffee', name: 'Night broadside', secs: 12, fy: .50, pan: [.24, .80], p: [.35, 1.4, 0, 0], grade: [1.1, 1.08, 1.08], smoke: [.24, .22, .26], on: [.70, .68, .74],
    cue: cues([[1.6, (fx) => fx.shell(.297, .445, -.45)], [2.0, (fx) => fx.shell(.362, .460, -.42)], [3.0, (fx) => fx.boom(.79, .42, 1.2)], [5.2, (fx) => fx.splash(.60, .86, 1.8)], [7.0, (fx) => fx.shell(.297, .445, -.45)], [7.4, (fx) => fx.shell(.362, .460, -.42)], [8.3, (fx) => fx.boom(.88, .50, 1.5)], [10.2, (fx) => fx.splash(.47, .90, 1.5)]]),
    run(fx, t, dt) { this.cue.run(t, fx); embers(fx, dt, 16, .64, .96, .25, .62); if (R() < dt * 2.2) fx.puff(.90, .24, 20, [.24, .12, .08], .5, 5, .014, -.05, 18); if (R() < dt * 2.4) fx.puff(.40 + R() * .06, .78, 10, [.70, .76, .84], .4, 1.4, .02, -.05, 16); } }),

  scene({ id: 'sniper', pose: 'shoulder', name: "Sniper's nest", secs: 11, fy: .50, pan: [.22, .84], p: [.5, 0, 0, 0], grade: [1.02, 1, .97], smoke: [.88, .76, .60], on: [1, .95, .88],
    cue: cues([[1.2, (fx) => fx.glint(.873, .235)], [2.6, (fx) => fx.shot(.388, .520, -.33, 1.6, 1.5)], [2.95, (fx) => fx.chip(.862, .30)], [4.8, (fx) => fx.glint(.862, .40)], [5.4, (fx) => fx.shot(.862, .400, P - .24, 1.6, .7)], [5.8, (fx) => fx.chip(.17, .66)], [7.6, (fx) => fx.shot(.388, .520, -.30, 1.6, 1.5)], [7.95, (fx) => { fx.chip(.862, .40); fx.boom(.862, .42, .7); }]]),
    run(fx, t, dt) { this.cue.run(t, fx); dust(fx, dt, 1.4, .3, .9, .80, [.80, .68, .52], .2); embers(fx, dt, 3, 0, 1, .5, 1); } }),
];
