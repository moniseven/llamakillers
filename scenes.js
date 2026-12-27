// scenes.js: what each battlefield looks like and what goes off in it.
// Positions are u,v in the PAINTING (0..1), so an explosion stays on its tank whatever the
// screen's shape. p = [smoke, fire flicker, rain, searchlight]. `on` tints the llama.
// saw = what a picture description says after "stands with his arms crossed" or whatever he does in this pose.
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
const dim = (u, v) => (fx) => { fx.light(u, v, .15, .16, [1, .6, .3], .7); fx.glow(u, v, 46, [1, .58, .28], .22, .6); fx.shake(.12); };   // the same by day, against a bright sky

// Film scenes: beats are cues on the film's own clock, so a gun flashes on the very frame its barrel
// kicks, every time the loop comes round. fx.at(name) = [u, v, metres away], measured in Blender.
const beats = (list) => { let was = null; return (fx) => { const c = fx.clock(); if (c === null) return; if (was !== null && c !== was) for (const [x, fn] of list) if (was < c ? x > was && x <= c : x > was || x <= c) fn(fx); was = c; }; };
const heading = (a, b) => Math.atan2((b[1] - a[1]) / 1.78, b[0] - a[0]);
const seen = ([u, v, z]) => z > 0 && u > -.05 && u < 1.05 && v > -.05 && v < 1.05;
// Bursts from moving muzzles: [anchor, angle or function, size].
const crews = (list, gap = 1.6) => { const g = list.map(() => ({ n: 0, w: R() * gap })); return (fx, dt) => list.forEach(([a, dir, z], i) => { const q = g[i]; q.w -= dt; if (q.w > 0) return; if (!q.n) q.n = 2 + (R() * 3 | 0); const p = fx.at(a); if (seen(p)) fx.shot(p[0], p[1], (typeof dir === 'function' ? dir(fx) : dir) + (R() - .5) * .06, 1.3, z); q.n--; q.w = q.n ? .13 : gap * (.6 + R()); }); };
const from = (fx, dt, rate, a, fn) => { if (R() < rate * dt) { const p = fx.at(a); if (seen(p)) fn(p); } };

export const SCENES = [
  // Everybody starts here: the camp and the llama as one real place, built to scale in Blender (tools/blender/hero).
  // frame = what the picture covers and solid = where he is, both in the base picture's units; far = how near the
  // helicopter is in the depth picture, so its live rotor passes behind whatever stands in front of it.
  scene({ id: 'hero3d', saw: 'between sandbags in a dusty desert army camp, a tank and a truck behind him', film: 1, solid: [672, 8, 656, 1132.8], frame: [-160, -190, 2320, 1350], far: .32, name: 'Home base', secs: 12, pan: [.5, .5], p: [.10, 0, 0, 0], grade: [1, 1, 1], smoke: [.93, .80, .62], on: [1, 1, 1],
    blade: [.50, .40, .29], rotors: [[.6747, .5835, 193, 9, 4, 1.7], [.8201, .5755, 20, 36, 4, 1.4]],
    cue: cues([[3.1, dim(.30, .44)], [6.4, dim(.64, .45)], [9.3, dim(.27, .44)]]),
    run(fx, t, dt) { this.cue.run(t, fx); dust(fx, dt, 1.1, .02, .34, .80, [.80, .64, .45], .16); dust(fx, dt, 1.6, .56, .68, .72, [.84, .68, .49], .16); embers(fx, dt, 2.5, 0, 1, .7, 1); } }),

  // ---- film
  scene({ id: 'canyon3d', saw: 'as two fighter jets chase each other through a red rock canyon', film: 1, pose: 'flex', name: 'Canyon run', secs: 12, fy: .46, pan: [.33, .63], p: [.10, 0, 0, 0], grade: [1.02, 1.01, 1], smoke: [.98, .84, .70], on: [1.04, .95, .87], burst: 1,
    beat: beats([[1.1, (fx) => fx.boom(.90, .62, .7, true)], [3.7, (fx) => fx.boom(.10, .70, .8, true)]]),
    run(fx, t, dt) { this.beat(fx); const a = fx.at('noseA'), c = fx.at('noseC');
      // the leader is hunted: rounds stitch the rock around him, and flares fall away behind
      this.burst -= dt; if (this.burst < 0) { this.burst = t % 3 < 1.1 ? .13 : .5; if (t % 3 < 1.1) { const g = fx.at('gunA'); fx.shot(g[0], g[1], .55 + R() * .1, 1.1, .8); fx.chip(.70 + R() * .28, .45 + R() * .35); } }
      if (t % 5 > 3.6 && R() < dt * 9) { const w = fx.at('tailC'); fx.rocket(w[0], w[1], .10 * (R() - .5), 0, .35, .7); }
      for (const n of ['tipA', 'tipC']) from(fx, dt, 16, n, ([u, v]) => fx.puff(u, v, 3.5, [1, .97, .92], .35, .9, (.5 - u) * .10, -.03, 7));
      from(fx, dt, 7, 'tailA', ([u, v]) => fx.glow(u, v, 24, [1, .62, .28], .22, .12)); from(fx, dt, 7, 'tailC', ([u, v]) => fx.glow(u, v, 20, [1, .62, .28], .22, .12)); } }),

  scene({ id: 'camp', saw: 'between sandbags and camouflage nets in a hazy desert camp', name: 'Base camp', secs: 9, pan: [.16, .20], p: [.55, .5, 0, 0], grade: [1, 1, 1], smoke: [.90, .78, .56], on: [1, 1, 1],
    cue: cues([[2.2, far(.33, .24)], [4.6, far(.66, .20)], [6.7, far(.31, .28)]]),
    run(fx, t, dt) { this.cue.run(t, fx); dust(fx, dt, 1.2, -.02, .3, .88, [.72, .60, .42]); embers(fx, dt, 5, 0, 1, .7, 1); } }),

  // ---- film: the camp as a vector display draws it (tools/blender/wire). Two clips, the camp (`back`) and
  // the man, so he can stand in front of the banner as he does at home. `ink` turns every live effect green.
  scene({ id: 'wire3d', saw: 'in the desert camp, all of it drawn in glowing green lines like an old computer display', film: 1, back: 1, solid: [672, 8, 656, 1132], frame: [-160, -190, 2320, 1350], ink: [.34, 1, .42], name: 'Wireframe', secs: 14, pan: [.5, .5], p: [0, 0, 0, 0], grade: [1, 1, 1], smoke: [.1, .3, .15], on: [1, 1, 1],
    // Beats on the film's seven-second clock: the tank answers twice, blasts open out on the hills.
    beat: beats([[.9, (fx) => fx.wire(.88, .59, .9)], [2.1, (fx) => { const g = fx.at('gun'); if (seen(g)) fx.shot(g[0], g[1], -.16, 2.0, 1.8); }], [2.5, (fx) => fx.wire(.80, .57, 1.3)], [4.0, (fx) => fx.wire(.10, .56, 1)], [5.3, (fx) => { const g = fx.at('gun'); if (seen(g)) fx.shot(g[0], g[1], -.20, 2.0, 1.8); }], [5.8, (fx) => fx.wire(.93, .63, .8)]]),
    men: crews([['s2', -.35, .55], ['s3', -2.75, .55], ['s4', -2.9, .55]], 2.6), aa: guns([[.17, .66, -1.15, .7], [.84, .66, -2.0, .7]], 2.8),
    run(fx, t, dt) { this.beat(fx); if (t > 1) { this.men(fx, dt); this.aa(fx, dt); } } }),

  scene({ id: 'armor', saw: 'between two tanks firing at each other in a burning desert town', pose: 'ready', name: 'Tank duel', secs: 11, pan: [.27, .80], p: [.7, 1.4, 0, 0], grade: [1, .97, .93], smoke: [.78, .64, .46], on: [1, .95, .87],
    cue: cues([
      [1.6, (fx) => fx.shell(.450, .455, -.32)], [2.0, (fx) => fx.boom(.93, .40, .9)],
      [4.6, (fx) => fx.shell(.693, .533, -2.86)], [5.0, (fx) => fx.boom(.05, .42, .9)],
      [7.6, (fx) => fx.shell(.450, .455, -.32)], [8.0, (fx) => fx.boom(.86, .62, 1.25)]]),
    mg: guns([[.174, .443, -.35, .7]], 2.4),
    run(fx, t, dt) { this.cue.run(t, fx); this.mg(fx, dt); embers(fx, dt, 9, .55, .95, .42, .62); dust(fx, dt, 2.2, 0, .42, .84, [.74, .56, .36], .26); dust(fx, dt, 1.4, .7, 1, .76, [.74, .56, .36], .22);
      if (R() < dt * 2.2) fx.puff(.833, .40, 16, [.2, .17, .15], .5, 5, .012, -.05, 16); if (R() < dt * 1.8) fx.puff(.63, .52, 10, [.24, .2, .17], .45, 5, .01, -.04, 12); } }),

  scene({ id: 'rooftop', saw: 'on a rainy city rooftop, a helicopter hovering behind him and two soldiers firing', pose: 'salute', name: 'Rooftop drop', secs: 11, fy: .40, pan: [.24, .74], p: [.35, 1.3, 1, .42], grade: [1.08, 1.08, 1.08], smoke: [.30, .30, .27], on: [.66, .72, .74],
    rotors: [[.2604, .160, 292, 30, 4, 4.5], [.044, .196, 38, 44, 4, 3]],
    rifles: guns([[.618, .546, P + .04, .9], [.783, .522, P + .02, .8], [.309, .623, .10, .45]], 1.7),
    cue: cues([[2.6, (fx) => fx.sky()], [5.2, (fx) => fx.boom(.40, .60, .7, true)], [7.9, (fx) => fx.sky()], [8.8, (fx) => fx.boom(.13, .74, .8, true)]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t > 1) this.rifles(fx, dt); embers(fx, dt, 12, .08, .55, .62, .9); if (R() < dt * 1.6) fx.puff(.17, .76, 14, [.20, .17, .14], .4, 5, .01, -.05, 14); } }),

  scene({ id: 'site', saw: 'in a sunny desert courtyard, a bomb with a running countdown on the crate beside him', pose: 'cutters', name: 'Bomb site', secs: 11.2, clock: 11, fy: .60, pan: [.20, .22], p: [.5, 0, 0, 0], grade: [1, .98, .94], smoke: [.93, .80, .58], on: [1, .97, .90],
    beep: 0,
    enter() { this.beep = .4; this.done = false; },
    run(fx, t, dt) {
      // The display beeps faster and faster, as they do. Never quicker than about three a second.
      const left = this.clock - t; this.beep -= dt;
      if (this.beep <= 0 && left > .3) { this.beep = Math.max(.34, left * .13); fx.light(.243, .705, .10, 1.5, [1, .10, .06], .2); fx.glow(.243, .704, 30, [1, .12, .08], .95, .2); fx.glow(.243, .704, 90, [1, .1, .06], .28, .22); }
      dust(fx, dt, 1.6, .3, .7, .78, [.86, .70, .46], .2); embers(fx, dt, 3, 0, 1, .6, 1);
      if (left <= .15 && !this.done) { this.done = true; fx.boom(.20, .68, 1.7); fx.bang(.20, .68); } } }),

  scene({ id: 'breach', saw: 'in a smoky warehouse while two armed teams shoot at each other', pose: 'grenade', name: 'Warehouse breach', secs: 11, fy: .52, pan: [.17, .82], p: [1.0, .25, 0, 0], grade: [1.05, 1.02, .98], smoke: [.62, .58, .52], on: [.86, .83, .78],
    ct: guns([[.2135, .405, -.42, .9], [.321, .4745, -.02, .9], [.381, .495, .02, .7]], 1.5),
    tt: guns([[.674, .542, P, .75], [.786, .529, P, .95]], 1.5),
    cue: cues([[4.4, (fx) => { fx.puff(.47, .62, 30, [.5, .48, .44], .5, 2, 0, -.02); fx.bang(.47, .60); }]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t > .9 && (t < 4.3 || t > 6.2)) { this.ct(fx, dt); this.tt(fx, dt); }
      if (R() < dt * 2.4) fx.puff(.45 + R() * .2, .66, 34, [.50, .47, .43], .24, 5, (R() - .5) * .02, -.03, 22); embers(fx, dt, 4, .3, .8, .4, .8); } }),

  // ---- film
  scene({ id: 'train3d', saw: 'between a speeding red train with fighters on its roof and an armoured truck in the snow', film: 1, pose: 'pistols', name: 'Runaway express', secs: 12, fy: .50, pan: [.18, .82], p: [.10, 0, 0, 0], grade: [1, 1, 1], smoke: [.86, .88, .96], on: [.92, .90, 1], weather: 'snow',
    team: crews([['g1', .10, .55], ['g2', .12, .5], ['g0', .16, .6]], 1.5), gunner: crews([['t1', (fx) => Math.PI + .28, .9], ['t2', (fx) => Math.PI + .2, .6]], 1.2), hit: 1,
    run(fx, t, dt) { if (t > .8) { this.team(fx, dt); this.gunner(fx, dt); this.hit -= dt; if (this.hit < 0) { this.hit = .6 + R(); const p = fx.at('side'); fx.spark(p[0] + (R() - .6) * .16, p[1] + (R() - .5) * .12); } }
      from(fx, dt, 24, 'plowR', ([u, v]) => fx.puff(u + (R() - .5) * .03, v, 16, [.93, .95, 1], .50, 1.1, .10 + R() * .10, -.10 - R() * .12, 60)); from(fx, dt, 16, 'plow', ([u, v]) => fx.puff(u + (R() - .5) * .06, v + .02, 20, [.93, .95, 1], .5, 1.0, (R() - .5) * .2, -.06 - R() * .1, 60));
      for (const n of ['wh1', 'wh1b', 'wh2']) from(fx, dt, 9, n, ([u, v]) => fx.puff(u, v, 10, [.93, .95, 1], .42, 1.3, -.05 - R() * .05, -.03 - R() * .03, 34));
      from(fx, dt, 5, 'exh', ([u, v]) => fx.puff(u, v, 7, [.30, .29, .36], .40, 1.8, .06, -.05, 22)); for (const n of ['headL', 'headR', 'lamp1', 'lamp1b']) from(fx, dt, 8, n, ([u, v]) => fx.glow(u, v, 40, [1, .92, .72], .22, .25)); } }),

  scene({ id: 'jets', saw: 'in a valley under a red sky, attack helicopters crossing behind him', pose: 'hips', name: 'Gunship run', secs: 12, fy: .53, haze: [1.3, .82, .68], pan: [.26, .78], p: [.55, .5, 0, 0], grade: [1.04, 1.02, 1.0], smoke: [.52, .33, .25], on: [1.0, .86, .78],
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

  scene({ id: 'beach', saw: 'on a beach as soldiers advance from a landing ship towards a bunker', pose: 'point', name: 'Beach landing', secs: 11, fy: .58, pan: [.18, .78], p: [.45, .2, 0, 0], grade: [1.03, 1.02, 1], smoke: [.62, .64, .60], on: [.95, .97, .94],
    squad: guns([[.349, .658, -.16, .75], [.235, .653, -.10, .65], [.137, .653, -.08, .6]], 1.5), mg: guns([[.735, .475, P - .32, .95]], .9),
    cue: cues([[1.7, (fx) => fx.splash(.30, .55, 1.2)], [3.6, (fx) => fx.sand(.55, .74, 1.1)], [5.8, (fx) => fx.splash(.41, .53, .9)], [7.4, (fx) => fx.sand(.24, .88, 1.2)], [9.2, (fx) => fx.boom(.80, .50, 1.1)]]),
    run(fx, t, dt) { this.cue.run(t, fx); this.squad(fx, dt); this.mg(fx, dt); if (R() < dt * 2) fx.puff(.64, .46, 13, [.22, .20, .18], .5, 5, .012, -.05, 14); if (R() < dt * 1.5) fx.puff(R() * .3, .60, 16, [.86, .92, .90], .35, 1.6, .01, -.03, 18); } }),

  scene({ id: 'snow', saw: 'in a snowy mountain pass, between soldiers in white and a white tank', pose: 'fist', name: 'Frozen pass', secs: 11, fy: .56, pan: [.20, .78], p: [.5, 0, 0, 0], grade: [.94, .96, .99], smoke: [.88, .92, .98], on: [.92, .96, 1.02], weather: 'snow',
    ski: guns([[.357, .635, -.10, .8]], 1.1),
    cue: cues([[2.4, (fx) => fx.shell(.620, .475, P + .03)], [2.8, (fx) => fx.snowburst(.16, .90, 1.3)], [6.6, (fx) => fx.shell(.620, .475, P + .03)], [7.0, (fx) => fx.snowburst(.30, .84, 1.2)], [9.0, (fx) => fx.boom(.80, .60, .8)]]),
    run(fx, t, dt) { this.cue.run(t, fx); this.ski(fx, dt); if (R() < dt * 3) fx.puff(-.03 + R() * .8, .80 + R() * .15, 34, [.94, .96, 1], .26, 4, .06, -.004, 20); } }),

  scene({ id: 'naval', saw: 'at sea by night, between a battleship firing its guns and a ship in flames', pose: 'coffee', name: 'Night broadside', secs: 12, fy: .50, pan: [.24, .80], p: [.35, 1.4, 0, 0], grade: [1.1, 1.08, 1.08], smoke: [.24, .22, .26], on: [.70, .68, .74],
    cue: cues([[1.6, (fx) => fx.shell(.297, .445, -.45)], [2.0, (fx) => fx.shell(.362, .460, -.42)], [3.0, (fx) => fx.boom(.79, .42, 1.2)], [5.2, (fx) => fx.splash(.60, .86, 1.8)], [7.0, (fx) => fx.shell(.297, .445, -.45)], [7.4, (fx) => fx.shell(.362, .460, -.42)], [8.3, (fx) => fx.boom(.88, .50, 1.5)], [10.2, (fx) => fx.splash(.47, .90, 1.5)]]),
    run(fx, t, dt) { this.cue.run(t, fx); embers(fx, dt, 16, .64, .96, .25, .62); if (R() < dt * 2.2) fx.puff(.90, .24, 20, [.24, .12, .08], .5, 5, .014, -.05, 18); if (R() < dt * 2.4) fx.puff(.40 + R() * .06, .78, 10, [.70, .76, .84], .4, 1.4, .02, -.05, 16); } }),

  scene({ id: 'sniper', saw: 'in a ruined city, a hidden sniper aiming past a broken clock tower', pose: 'shoulder', name: "Sniper's nest", secs: 11, fy: .50, pan: [.22, .84], p: [.5, 0, 0, 0], grade: [1.02, 1, .97], smoke: [.88, .76, .60], on: [1, .95, .88],
    cue: cues([[1.2, (fx) => fx.glint(.873, .235)], [2.6, (fx) => fx.shot(.388, .520, -.33, 1.6, 1.5)], [2.95, (fx) => fx.chip(.862, .30)], [4.8, (fx) => fx.glint(.862, .40)], [5.4, (fx) => fx.shot(.862, .400, P - .24, 1.6, .7)], [5.8, (fx) => fx.chip(.17, .66)], [7.6, (fx) => fx.shot(.388, .520, -.30, 1.6, 1.5)], [7.95, (fx) => { fx.chip(.862, .40); fx.boom(.862, .42, .7); }]]),
    run(fx, t, dt) { this.cue.run(t, fx); dust(fx, dt, 1.4, .3, .9, .80, [.80, .68, .52], .2); embers(fx, dt, 3, 0, 1, .5, 1); } }),

  // ---- film
  scene({ id: 'tank3d', saw: 'on a street lined with palms as a column of tanks rolls through', film: 1, pose: 'rocket', name: 'Iron column', secs: 13, fy: .49, pan: [.18, .78], p: [.05, 0, 0, 0], grade: [.97, .95, .92], smoke: [.93, .79, .58], on: [1.03, .96, .86],
    // The barrels kick at .18 and .62 of a seven-second loop.
    beat: beats([[1.26, (fx) => { const a = fx.at('gunA'); fx.shell(a[0], a[1], heading(fx.at('gunA0'), a)); }], [1.75, (fx) => fx.boom(.93, .44, .8)], [4.34, (fx) => { const a = fx.at('gunB'); fx.shell(a[0], a[1], heading(fx.at('gunB0'), a)); }], [4.9, (fx) => fx.sand(.07, .82, 1.5)], [6.2, far(.40, .40)]]),
    mg: crews([['mgB', (fx) => P - .12, .55]], 1.8),
    run(fx, t, dt) { this.beat(fx); if (t > 1) this.mg(fx, dt); embers(fx, dt, 5, 0, 1, .4, .8);
      for (const [n, z] of [['dustA', 1.5], ['dustA2', 1.5], ['dustB', 1], ['dustB2', 1]]) from(fx, dt, 5, n, ([u, v]) => fx.puff(u, v, 13 * z, [.80, .65, .44], .26, 2.2, (.5 - u) * .08, -.015 - R() * .02, 20 * z));
      from(fx, dt, 2.4, 'far1', ([u, v]) => fx.puff(u, v, 9, [.24, .20, .18], .55, 6, .008, -.045, 13)); from(fx, dt, 2.4, 'far2', ([u, v]) => fx.puff(u, v, 10, [.26, .21, .18], .55, 6, .008, -.045, 14)); from(fx, dt, 3, 'far2', ([u, v]) => fx.glow(u + (R() - .5) * .01, v + .01, 12, [1, .5, .18], .5, .5)); } }),

  scene({ id: 'trench', saw: 'over a muddy trench full of soldiers, with barbed wire and small fires', pose: 'megaphone', name: 'Over the top', secs: 11, fy: .52, pan: [.20, .74], p: [.55, 1.3, .35, 0], grade: [1.12, 1.1, 1.1], smoke: [.36, .33, .30], on: [.80, .78, .76],
    cue: cues([[1.4, far(.30, .40)], [2.4, (fx) => fx.sand(.46, .74, 1.4)], [4.0, (fx) => fx.sky()], [5.0, (fx) => fx.boom(.80, .44, 1.1)], [6.6, (fx) => fx.sand(.70, .86, 1.5)], [8.2, far(.62, .40)], [9.3, (fx) => fx.boom(.28, .42, .9)]]),
    run(fx, t, dt) { this.cue.run(t, fx); embers(fx, dt, 9, .2, .8, .40, .72); if (R() < dt * 2) fx.puff(.27, .36, 12, [.16, .14, .13], .5, 5, .01, -.05, 14); if (R() < dt * 1.4) fx.puff(.735, .44, 9, [.18, .16, .15], .45, 4, .01, -.045, 12); } }),

  scene({ id: 'jungle', saw: 'in a jungle river, between a patrol boat and soldiers wading through the water', pose: 'binoc', name: 'River patrol', secs: 11, fy: .54, pan: [.20, .80], p: [.5, 0, 0, 0], grade: [1.02, 1.02, 1], smoke: [.72, .82, .70], on: [.92, .98, .88],
    mg: guns([[.335, .555, -.10, .9]], .9), hidden: guns([[.56, .46, 2.75, .6], [.66, .40, 2.8, .6]], 1.8),
    cue: cues([[2.8, (fx) => fx.splash(.42, .78, 1)], [5.4, (fx) => fx.splash(.10, .84, 1.1)], [7.2, (fx) => fx.boom(.58, .52, .9)], [9.0, (fx) => fx.splash(.60, .82, 1.2)]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t > .8) this.mg(fx, dt); if (t > 2) this.hidden(fx, dt); if (R() < dt * 5) fx.glow(R(), .2 + R() * .5, 5, [1, .95, .5], .7, 1.6); if (R() < dt * 2.4) fx.puff(R(), .66 + R() * .08, 30, [.82, .90, .82], .16, 5, .02, -.004, 16); if (R() < dt * 3) fx.puff(.04 + R() * .33, .76, 7, [.92, .97, .94], .4, .9, -.03, -.02, 16); } }),

  scene({ id: 'embassy', saw: 'in an embassy hall, between police with a shield and masked gunmen', pose: 'shield', name: 'Embassy rescue', secs: 11, fy: .56, pan: [.18, .80], p: [.7, 0, 0, 0], grade: [1.02, 1, .98], smoke: [.84, .78, .70], on: [.98, .93, .87],
    tt: guns([[.650, .450, P - .10, .85], [.778, .420, P - .12, .95]], 1.2), hit: 1,
    cue: cues([[6.0, (fx) => { fx.puff(.60, .74, 30, [.8, .76, .7], .5, 2, 0, -.02); fx.bang(.60, .72); }]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t > .9 && (t < 5.9 || t > 8)) { this.tt(fx, dt); this.hit -= dt; if (this.hit < 0) { this.hit = .5 + R() * .7; fx.spark(.27 + (R() - .5) * .05, .60 + (R() - .5) * .16); } }
      if (R() < dt * 2.2) fx.paper(R(), -.02); if (R() < dt * 1.6) fx.puff(.52 + R() * .1, .62, 24, [.86, .82, .76], .28, 5, -.01, -.02, 20); } }),

  scene({ id: 'nvg', saw: 'outside a fortress at night, everything green as if seen through night-vision goggles', pose: 'radio', name: 'Night raid', secs: 12, fy: .56, pan: [.20, .78], p: [.35, 0, 0, 0], grade: [1.08, 1.08, 1.12], smoke: [.30, .30, .34], on: [.62, .66, .78],
    team: guns([[.375, .605, -.06, .8], [.302, .645, .22, .5]], 1.6), roof: guns([[.892, .262, 2.55, .7]], 1.9),
    cue: cues([[8.6, (fx) => fx.boom(.80, .60, 1.2)]]),
    run(fx, t, dt) {
      // Halfway in, the goggles come down: the picture turns green and their aiming lasers show.
      const g = Math.max(0, Math.min(1, (t - 3.2) * 4, (8.4 - t) * 4)); this.grade = [1.08 - .70 * g, 1.08 + .42 * g, 1.12 - .62 * g]; this.on = [.62 - .28 * g, .66 + .24 * g, .78 - .40 * g];
      if (g > .5) { fx.laser(.375, .602, -.10 + Math.sin(t * 1.3) * .03, .62); fx.laser(.302, .642, -.22 + Math.sin(t * 1.7 + 1) * .04, .60); }
      this.cue.run(t, fx); if (t > 4.2) { this.team(fx, dt); this.roof(fx, dt); } if (R() < dt * 4) fx.glow(.875, .243, 20, [1, .75, .35], .35, .4); dust(fx, dt, 1.2, .3, .9, .80, [.5, .38, .28], .18); } }),

  scene({ id: 'market', saw: 'in a market street while soldiers trade fire among carpets and stalls', pose: 'gunner', name: 'Bazaar ambush', secs: 11, fy: .50, pan: [.18, .80], p: [.5, 0, 0, 0], grade: [1, .99, .96], smoke: [.90, .78, .58], on: [1.02, .97, .89],
    tt: guns([[.694, .174, P - .42, .9], [.641, .582, P - .02, .95]], 1.2), us: guns([[.297, .570, -.48, .85], [.155, .512, -.95, .75]], 1.4), hit: 1,
    run(fx, t, dt) { if (t > .8) { this.tt(fx, dt); this.us(fx, dt); this.hit -= dt; if (this.hit < 0) { this.hit = .7 + R(); R() < .55 ? fx.fruit(.05 + R() * .22, .70) : fx.chip(.72 + R() * .25, .20 + R() * .3); } } dust(fx, dt, 2, 0, .9, .86, [.86, .70, .48], .22); } }),

  // ---- film
  scene({ id: 'carrier3d', saw: 'on the deck of an aircraft carrier at sunset as jets are launched', film: 1, pose: 'coffee', name: 'Catapult launch', secs: 15, fy: .47, pan: [.18, .80], p: [.12, 0, 0, 0], grade: [1.02, 1, .99], smoke: [.98, .84, .72], on: [1.03, .94, .88],
    beat: beats([[.35, (fx) => { const a = fx.at('noz'); fx.light(a[0], a[1], .4, .22, [1, .62, .3], 1.4); }], [1.7, (fx) => { const a = fx.at('noz'); fx.shake(.8); fx.light(a[0], a[1], .5, .45, [1, .65, .3], .8); for (let i = 0; i < 16; i++) fx.puff(a[0] + (R() - .3) * .10, a[1] + .12 + R() * .05, 26, [1, .92, .84], .5, 2.2, (R() - .35) * .16, -.03 - R() * .05, 60); }]]),
    run(fx, t, dt) { this.beat(fx); const c = fx.clock() ?? 0, a = fx.at('noz');
      // the glow of the burners stays on them all the way down the deck, shrinking with distance
      if (c > .3 && c < 5 && seen(a) && a[2] > 4 && R() < dt * 30) { const z = Math.min(1.5, 16 / a[2]); fx.glow(a[0], a[1], 46 * z, [1, .58, .24], .16, .14); }
      if (c > 1.7 && c < 3.2) from(fx, dt, 22, 'noz', ([u, v, z]) => fx.puff(u, v + .5 / z, 260 / z, [1, .92, .84], .35, 2, .02, -.03, 40));
      from(fx, dt, 5, 'cat', ([u, v]) => fx.puff(u + (R() - .5) * .10, v, 14, [1, .95, .90], .34, 2.6, .03, -.03, 34)); from(fx, dt, 3, 'cat0', ([u, v]) => fx.puff(u + R() * .1, v, 24, [1, .95, .90], .30, 2.6, .04, -.03, 44)); from(fx, dt, .9, 'mast', ([u, v]) => fx.glow(u, v, 14, [1, .3, .2], .8, .5)); } }),

  scene({ id: 'train', saw: 'in a freight yard, between police along the wagons and masked men guarding crates', pose: 'pistols', name: 'Freight yard', secs: 11, fy: .46, pan: [.20, .80], p: [.9, 0, .3, 0], grade: [1.1, 1.1, 1.08], smoke: [.42, .46, .44], on: [.74, .77, .76],
    us: guns([[.214, .326, -.82, .8], [.298, .447, -.70, .7]], 1.5), tt: guns([[.735, .530, P + .14, .7], [.800, .470, P + .10, .8]], 1.4), hit: 1,
    cue: cues([[5.2, (fx) => fx.boom(.88, .66, 1.1)]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t > .9) { this.us(fx, dt); this.tt(fx, dt); this.hit -= dt; if (this.hit < 0) { this.hit = .6 + R(); fx.spark(R() < .5 ? .04 + R() * .2 : .74 + R() * .2, .2 + R() * .5); } }
      const f = Math.sin(t * 31) * Math.sin(t * 7.3) > .55 ? .25 : 1; if (R() < dt * 9) { fx.glow(.302, .112, 40, [1, .78, .40], .20 * f, .35); fx.glow(.382, .368, 22, [1, .78, .40], .18, .35); } if (R() < dt * 1.8) fx.puff(R(), .82, 40, [.50, .54, .52], .22, 6, .02, -.01, 22); } }),

  scene({ id: 'reactor', saw: 'in front of two cooling towers, a crew in yellow protective suits arriving by truck', pose: 'flex', name: 'Reactor alert', secs: 11, fy: .52, pan: [.18, .80], p: [.35, 0, 0, 0], grade: [1.01, 1.01, .97], smoke: [.80, .80, .76], on: [.96, .96, .91],
    alarm: 0, us: guns([[.27, .62, .02, .7]], 2.2),
    cue: cues([[4.4, (fx) => fx.boom(.90, .80, 1.1)], [4.7, (fx) => fx.toxic(.88, .84)], [8.4, (fx) => fx.boom(.66, .78, 1.0)], [8.7, (fx) => fx.toxic(.66, .82)]]),
    run(fx, t, dt) { this.cue.run(t, fx);
      if (R() < dt * 3) fx.puff(.24 + R() * .12, .12, 34, [.93, .93, .92], .40, 6, .012, -.04, 26); if (R() < dt * 3) fx.puff(.64 + R() * .12, .13, 34, [.93, .93, .92], .40, 6, .012, -.04, 26);
      this.alarm -= dt; if (this.alarm < 0) { this.alarm = 1.1; for (const [u, v] of [[.062, .06], [.885, .12]]) { fx.glow(u, v, 40, [1, .16, .08], .9, .7); fx.light(u, v, .22, .7, [1, .12, .06], .7); } } } }),

  scene({ id: 'metro', saw: 'on a dim subway platform while officers with torches search a train', pose: 'map', name: 'Last train', secs: 11, fy: .52, pan: [.20, .82], p: [.8, 0, 0, 0], grade: [1.06, 1.08, 1.04], smoke: [.52, .62, .55], on: [.80, .88, .82],
    us: guns([[.193, .515, .10, .8], [.297, .515, .06, .85]], 1.3), tt: guns([[.735, .440, P - .06, .8], [.800, .430, P - .05, .85]], 1.4), hit: 1, dim: 0,
    cue: cues([[5.0, (fx) => { fx.puff(.55, .70, 30, [.7, .8, .74], .5, 2, 0, -.02); fx.bang(.55, .68); }]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t > .8 && (t < 4.9 || t > 6.8)) { this.us(fx, dt); this.tt(fx, dt); this.hit -= dt; if (this.hit < 0) { this.hit = .6 + R(); fx.chip(.68 + R() * .3, .22 + R() * .35); } }
      // One tube is dying: a slow, uneven dip in the whole platform's light, no strobe.
      const d = 1 - .22 * Math.max(0, Math.sin(t * 2.1) * Math.sin(t * 3.7 + 1)); this.grade = [1.06 * d, 1.08 * d, 1.04 * d]; if (R() < dt * 2) fx.puff(.44 + R() * .1, .66, 30, [.70, .78, .72], .22, 5, -.01, -.02, 24); } }),

  scene({ id: 'para', saw: 'in a green field under a pink sky full of parachutes, a transport plane behind him', extra: ['chute'], pose: 'peace', name: 'Airborne', secs: 13, fy: .48, pan: [.20, .80], p: [.35, 0, 0, 0], grade: [1.02, 1.01, 1], smoke: [.92, .78, .72], on: [1.02, .96, .90],
    // Fourteen canopies at different depths, each sinking and swinging at its own pace.
    fly(t) {
      this.men ||= Array.from({ length: 16 }, (_, i) => { const z = .2 + .8 * ((i * 7) % 16) / 15, f = (i * .381) % 1; return { z, u0: i % 2 ? .01 + f * .33 : .66 + f * .33, v0: (i * .617) % 1, tex: 'chute', w: 42 + 100 * z, haze: .42 * (1 - z) }; }).sort((a, b) => a.z - b.z);
      return this.men.map((m, i) => { const x = m.v0 * 1.3 + t * (.040 + .045 * m.z); return { ...m, u: m.u0 + t * .004 * m.z + Math.sin(t * .7 + i) * .006, v: x % 1.3 - .20, a: Math.sin(t * 1.1 + i * 1.7) * .09 }; }).filter((m) => m.v < .58 + .55 * m.z); },
    mg: guns([[.20, .60, -.5, .6]], 2.6), flak: 1.5,
    run(fx, t, dt) { this.flak -= dt; if (this.flak < 0) { this.flak = 1 + R() * 1.4; const u = R(), v = .12 + R() * .3; fx.glow(u, v, 20, [1, .7, .4], .8, .15); for (let i = 0; i < 4; i++) fx.puff(u + (R() - .5) * .02, v + (R() - .5) * .02, 11 + R() * 7, [.34, .26, .26], .5, 2.6, .006, -.004, 8); } dust(fx, dt, 1.6, -.05, .25, .70, [.86, .78, .62], .3); } }),

  scene({ id: 'carrier', saw: 'on the deck of an aircraft carrier at sunset, between two parked fighter jets', extra: ['jeta'], pose: 'thumbs', name: 'Flight deck', secs: 12, fy: .50, pan: [.18, .80], p: [.45, .3, 0, 0], grade: [1.03, 1.01, .99], smoke: [.92, .82, .74], on: [1, .95, .90],
    // Two launches: a jet climbs away from the deck and off to the right.
    fly(t) { const o = []; for (const s of [2.2, 7.4]) { const q = t - s; if (q > 0 && q < 4.5) o.push({ tex: 'jeta', u: .30 + q * q * .055 + q * .06, v: .52 - q * .055 - q * q * .012, w: 95 + q * 34, a: -.20, haze: .18 }); } return o; },
    cue: cues([[2.0, (fx) => { fx.shake(.6); fx.light(.30, .55, .4, .9, [1, .65, .3], .8); }], [7.2, (fx) => { fx.shake(.6); fx.light(.30, .55, .4, .9, [1, .65, .3], .8); }]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (R() < dt * 14) for (const [u, v] of [[.087, .575], [.155, .565]]) fx.glow(u, v, 26 + R() * 12, [1, .62, .28], .34, .14); if (R() < dt * 5) fx.puff(.30 + R() * .35, .62, 26, [.94, .88, .82], .34, 3, .05 * (R() - .3), -.02, 34);
      for (const s of [2.2, 7.4]) { const q = t - s; if (q > .1 && q < 4 && R() < dt * 16) fx.glow(.30 + q * q * .055 + q * .06 - .045, .535 - q * .055 - q * q * .012 + .02, 16, [1, .6, .25], .8, .25); } } }),

  scene({ id: 'dogfight', saw: 'high above the clouds as one fighter jet hunts another', extra: ['jeta', 'jetb'], pose: 'salute', name: 'Dogfight', secs: 12, fy: .46, pan: [.26, .76], p: [.5, 0, 0, 0], grade: [1.02, 1.01, 1], smoke: [.95, .80, .70], on: [1, .95, .93],
    at(t) { return { a: { tex: 'jeta', u: .20 + Math.sin(t * .55) * .07, v: .47 + Math.sin(t * .9) * .06, w: 340, a: Math.sin(t * .9 + 1.2) * .10 }, b: { tex: 'jetb', u: .80 + Math.sin(t * .62 + 2) * .06, v: .50 + Math.sin(t * .8 + 1) * .08, w: 330, a: .10 + Math.sin(t * .8 + 2.2) * .12 } }; },
    fly(t) { const p = this.at(t); return [p.b, p.a]; }, gun: 1,
    cue: cues([[4.2, (fx) => { fx.rocket(.30, .50, .30, .45, .02, 1); }], [5.3, (fx) => fx.boom(.80, .46, .8)], [8.8, (fx) => { fx.rocket(.30, .48, .30, .50, 0, 1); }], [9.9, (fx) => fx.boom(.84, .52, 1.3)]]),
    run(fx, t, dt) { this.cue.run(t, fx); const { a, b } = this.at(t); this.gun -= dt; if (this.gun < 0) { this.gun = t % 2.6 < 1 ? .12 : .5; if (t % 2.6 < 1) fx.shot(a.u + .15, a.v - .01, a.a * .6, 1.3, .7); }
      if (R() < dt * 16) fx.glow(b.u + .035, b.v + .115, 18, [1, .5, .18], .8, .22); if (R() < dt * 9) fx.puff(b.u + .05, b.v + .12, 15, [.24, .17, .14], .6, 3, .10, .02, 22); if (R() < dt * 7) fx.puff(a.u - .17, a.v + .03, 9, [1, .95, .92], .4, 2.2, -.13, 0, 16); if (R() < dt * 2) fx.puff(1.05, R(), 60, [1, .86, .78], .22, 6, -.22, 0, 20); } }),

  // ---- film
  scene({ id: 'heli3d', saw: 'above a city at night as two helicopters sweep it with searchlights', film: 1, pose: 'radio', name: 'Night insertion', secs: 13, fy: .43, pan: [.31, .69], p: [.12, 0, .8, 0], grade: [1.16, 1.14, 1.12], smoke: [.30, .36, .37], on: [.68, .76, .80], haze: [.7, .9, .95],
    door: crews([['gunA', .55, .9]], 1.5), low: crews([['gunC', 2.0, .55]], 1.7), blink: 0, side: 0,
    cue: cues([[2.6, (fx) => fx.sky()], [5.4, (fx) => fx.boom(.55, .74, .7, true)], [8.4, (fx) => fx.sky()], [10.4, (fx) => fx.boom(.90, .80, .8, true)]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t > 1.4) { this.door(fx, dt); this.low(fx, dt); } this.blink -= dt; if (this.blink < 0) { this.blink = .9; for (const n of ['navA', 'navC']) { const p = fx.at(n); if (seen(p)) fx.glow(p[0], p[1], n === 'navA' ? 34 : 22, [1, .16, .10], .9, .4); } }
      for (const n of ['lampA', 'lampC']) from(fx, dt, 12, n, ([u, v, z]) => fx.glow(u, v, 1100 / z, [.86, .95, .92], .16, .25)); embers(fx, dt, 8, 0, 1, .5, .95); } }),

  scene({ id: 'artillery', saw: 'between two heavy guns firing into the dusk', pose: 'megaphone', name: 'Fire mission', secs: 11, fy: .46, pan: [.22, .80], p: [.4, 0, 0, 0], grade: [1.25, 1.2, 1.2], smoke: [.34, .27, .22], on: [.72, .66, .62],
    cue: cues([[1.4, (fx) => fx.shell(.408, .300, -.55)], [2.6, (fx) => fx.shell(.652, .395, P + .50)], [3.6, far(.55, .48)], [5.6, (fx) => fx.shell(.408, .300, -.55)], [6.4, (fx) => fx.shell(.652, .395, P + .50)], [7.6, far(.47, .48)], [8.0, far(.62, .47)], [9.4, (fx) => { fx.shell(.408, .300, -.55); fx.shell(.652, .395, P + .50); }]]),
    run(fx, t, dt) { this.cue.run(t, fx); embers(fx, dt, 7, .1, .9, .5, .9); dust(fx, dt, 1.6, 0, 1, .82, [.42, .31, .22], .22); } }),

  scene({ id: 'bridge', saw: 'in front of a broken bridge over a gorge, an armoured car on one side and a guard post on the other', pose: 'ready', name: 'Broken bridge', secs: 11, fy: .50, pan: [.20, .84], p: [.45, 0, 0, 0], grade: [1.04, 1.03, 1.02], smoke: [.74, .78, .72], on: [.95, .97, .92],
    apc: guns([[.262, .412, .02, .9]], 1.3), post: guns([[.828, .503, P - .05, .8]], 1.0),
    cue: cues([[3.0, (fx) => fx.splash(.46, .74, 1.3)], [4.8, (fx) => fx.boom(.27, .54, 1.2)], [6.4, (fx) => fx.splash(.38, .86, 1.5)], [8.4, (fx) => fx.boom(.90, .46, 1.4)]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t > .8) { this.apc(fx, dt); if (t < 8.4) this.post(fx, dt); } if (R() < dt * 2) fx.puff(.03, .44, 22, [.66, .64, .58], .35, 5, .012, -.03, 20); if (t > 8.4 && R() < dt * 5) fx.puff(.90, .42, 16, [.2, .18, .16], .55, 4, .01, -.06, 20); } }),

  // ---- film
  scene({ id: 'beach3d', saw: 'on a beach as soldiers run from landing craft past steel barriers', film: 1, pose: 'shoulder', name: 'First wave', secs: 15, fy: .53, pan: [.18, .82], p: [.18, 0, 0, 0], grade: [1.02, 1.01, 1], smoke: [.80, .84, .80], on: [.96, .97, .94],
    mg: crews([['mg', (fx) => P - .16, 1]], .9), men: crews([['m0', -.05, .5], ['m1', -.05, .5], ['m2', -.05, .5], ['m3', -.05, .5], ['m4', -.05, .5], ['m5', -.05, .5]], 3.4),
    cue: cues([[1.6, (fx) => { const p = fx.at('sea3'); fx.splash(p[0], p[1], .8); }], [3.4, (fx) => { const p = fx.at('sand1'); fx.sand(p[0], p[1], 1.2); }], [5.4, (fx) => { const p = fx.at('sea1'); fx.splash(p[0], p[1], 1.2); }], [7.6, (fx) => { const p = fx.at('sand2'); fx.sand(p[0], p[1], 1.4); }], [9.4, (fx) => { const p = fx.at('ship'); fx.light(p[0], p[1], .2, .5, [1, .6, .3], .4); fx.glow(p[0], p[1], 26, [1, .7, .35], .8, .3); }], [10.4, (fx) => { const p = fx.at('bunker'); fx.boom(p[0], p[1], 1); }], [12.8, (fx) => { const p = fx.at('sea3'); fx.splash(p[0], p[1], .9); }]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (t < 10.4 || t > 12.6) this.mg(fx, dt); this.men(fx, dt); from(fx, dt, 9, 'bowA', ([u, v]) => fx.puff(u + (R() - .5) * .06, v, 9, [.92, .96, .94], .42, .9, (R() - .4) * .06, -.07, 24)); from(fx, dt, 2, 'dune', ([u, v]) => fx.puff(u, v + .02, 14, [.22, .21, .20], .5, 6, -.010, -.045, 15)); if (t > 10.4) from(fx, dt, 5, 'bunker', ([u, v]) => fx.puff(u, v - .02, 15, [.18, .17, .16], .6, 4, .006, -.06, 20)); } }),

  scene({ id: 'medevac', saw: 'in the desert, between a field hospital tent and a rescue helicopter loading a stretcher', pose: 'coffee', name: 'Medevac', secs: 11, fy: .52, pan: [.18, .82], p: [.95, 0, 0, 0], grade: [1.02, 1, .97], smoke: [.90, .72, .48], on: [1.02, .95, .85],
    rotors: [[.805, .315, 330, 24, 4, 5]], cue: cues([[3.2, far(.45, .46)], [7.0, far(.36, .46)]]),
    run(fx, t, dt) { this.cue.run(t, fx); if (R() < dt * 9) { const a = R() * 6.28; fx.puff(.78 + Math.cos(a) * .14, .70 + Math.sin(a) * .05, 22, [.90, .74, .52], .38, 1.8, Math.cos(a) * .12, -.01, 40); } dust(fx, dt, 5, -.1, .9, .80, [.90, .74, .52], .28); if (R() < dt * 4) fx.paper(-.03 + R() * .5, .3 + R() * .3); } }),

  scene({ id: 'tarmac', saw: 'on an airport apron at night, between a team storming an airliner and an armoured police car', pose: 'pistols', name: 'Hijack rescue', secs: 11, fy: .52, pan: [.18, .80], p: [.3, 0, 0, 0], grade: [1.14, 1.12, 1.12], smoke: [.26, .30, .40], on: [.70, .72, .84],
    blue: 0, side: 0, cue: cues([[4.4, (fx) => { fx.bang(.125, .36); fx.puff(.125, .38, 24, [.7, .72, .78], .5, 2, .02, -.03); }], [5.4, (fx) => fx.shot(.10, .36, -.1, .4, .6)], [5.7, (fx) => fx.shot(.115, .38, .1, .4, .6)], [8.2, (fx) => fx.boom(.06, .72, 1.1)]]),
    run(fx, t, dt) { this.cue.run(t, fx); this.blue -= dt; if (this.blue < 0) { this.blue = .42; this.side ^= 1; const u = this.side ? .752 : .975, c = this.side ? [.15, .35, 1] : [1, .12, .10]; fx.glow(u, .375, 46, c, .9, .4); fx.light(u, .40, .34, .9, c, .4); fx.light(u - .45, .8, .22, .4, c, .4); }
      if (R() < dt * 2.5) fx.glow(.968, .29, 40, [1, .85, .6], .22, .6); if (R() < dt * 1.2) fx.puff(.3 + R() * .5, .78, 30, [.40, .44, .54], .2, 5, .02, -.01, 18); } }),

  scene({ id: 'rockets', saw: 'at sunset beside a rocket launcher, a tank and a ruined farmhouse across the field', pose: 'rocket', name: 'Rocket battery', secs: 11, fy: .54, pan: [.22, .82], p: [.45, 1.0, 0, 0], grade: [1.08, 1.05, 1.03], smoke: [.52, .38, .32], on: [.98, .87, .78],
    cue: cues([[1.3, (fx) => fx.launch(.372, .325, -.72)], [2.2, (fx) => fx.launch(.408, .345, -.72)], [3.4, (fx) => fx.boom(.70, .56, 1.2)], [4.0, (fx) => fx.shell(.727, .660, P + .06)], [4.4, (fx) => fx.sand(.10, .86, 1.3)], [6.0, (fx) => fx.launch(.372, .325, -.72)], [6.7, (fx) => fx.launch(.408, .345, -.72)], [8.3, (fx) => fx.boom(.86, .66, 1.6)]]),
    run(fx, t, dt) { this.cue.run(t, fx); embers(fx, dt, 9, .4, .95, .65, .9); if (R() < dt * 1.8) fx.puff(.96, .44, 14, [.22, .16, .14], .5, 5, .008, -.05, 16); if (t > 8.4 && R() < dt * 6) fx.puff(.86, .62, 16, [.18, .14, .12], .6, 4, .01, -.07, 22); } }),
];
