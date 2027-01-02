// Every blow, shot, roar and crash, worked out sample by sample ahead of time. Layers of noise, struck metal and low thuds
// would be too much for a phone to build while fighting; as finished clips they cost nothing. No page or browser is needed here.
export const RATE = 32000;
const { sin, cos, min, max, exp, PI, tan, tanh, abs, floor } = Math, R = Math.random, near = (v, k = .06) => v * (1 + (R() * 2 - 1) * k);
const clip = T => new Float32Array(Math.ceil(T * RATE));
// loudness over time: a seconds up, then falling; the last stretch is always brought to nothing
const env = (t, T, a, k) => (t < a ? t / a : exp(-k * (t - a) / (T - a))) * min(1, (T - t) / (T * .12));
const WAVE = { sin: p => sin(p * 2 * PI), saw: p => 2 * (p - floor(p)) - 1, tri: p => 4 * abs(p - floor(p + .5)) - 1, sq: p => p - floor(p) < .5 ? 1 : -1 };
function tone(d, { at = 0, f, to = f, T, g = 1, w = 'sin', a = .002, k = 4, bend = 5, vib = 0, vf = 6 }) {
  const n = min(d.length, (at + T) * RATE | 0), W = WAVE[w]; let p = 0; for (let i = at * RATE | 0, t = 0; i < n; i++, t += 1 / RATE) { const q = to + (f - to) * exp(-bend * t / T); p += q * (1 + vib * sin(vf * 2 * PI * t)) / RATE; d[i] += W(p) * g * env(t, T, a, k); }
}
function hiss(d, { at = 0, f, to = f, T, g = 1, q = 1, type = 'bp', a = .001, k = 4, bend = 4 }) { // noise through a moving filter, of the kind that cannot run away
  const n = min(d.length, (at + T) * RATE | 0), r = 1 / q; let s1 = 0, s2 = 0, c = 0, a1 = 0, a2 = 0, a3 = 0; for (let i = at * RATE | 0, m = 0, t = 0; i < n; i++, m++, t += 1 / RATE) {
    if (m % 24 === 0) { c = tan(PI * min(.44, (to + (f - to) * exp(-bend * t / T)) / RATE)); a1 = 1 / (1 + c * (c + r)); a2 = c * a1; a3 = c * a2; }
    const x = R() * 2 - 1, v = x - s2, b = a1 * s1 + a2 * v, l = s2 + a2 * s1 + a3 * v; s1 = 2 * b - s1; s2 = 2 * l - s2; d[i] += (type === 'bp' ? b * r * 1.5 : type === 'lp' ? l * 1.6 : x - r * b - l) * g * env(t, T, a, k); }
}
function bell(d, { at = 0, f, T, g = 1, k = 5, fall = .75 }) { // struck things: each partial dies sooner the higher it is
  f.forEach((q, i) => { const L = T / (1 + i * .35); tone(d, { at, f: near(q, .012), T: L, g: g * fall ** i, a: .0008, k }); });
}
function grit(d, { at = 0, T, n, f, g = 1, type = 'bp' }) { for (let i = 0; i < n; i++) { const u = R() ** 1.6; hiss(d, { at: at + u * T, f: near(f, .5), T: .012 + R() * .035, g: g * (1 - u * .8) * (.4 + R() * .6), q: 2, type }); } } // crumbs, sparks, splinters
function done(d, k = 1, peak = .92) { let m = 0, s = 0; for (const v of d) s += v; s /= d.length; for (let i = 0; i < d.length; i++) { d[i] = k > 0 ? tanh((d[i] - s) * k) : d[i] - s; m = max(m, abs(d[i])); } for (let i = 0; i < d.length; i++) d[i] *= peak / (m || 1); const e = min(d.length, 400); for (let i = 0; i < e; i++) d[d.length - 1 - i] *= i / e; return d; }

const swish = (d, f, to, T, g = 1, q = 1.3) => hiss(d, { f, to, T, g, q, a: T * .42, k: 3.4, bend: 2 }), thud = (d, f, to, T, g = 1, at = 0) => { tone(d, { at, f, to, T, g: g * .62, k: 4.2, bend: 7 }); tone(d, { at, f: f * 2.6, to: to * 3.2, T: T * .6, g: g * .3, w: 'tri', k: 4.5, bend: 6 }); }, snap = (d, g = .8, f = 7000) => hiss(d, { f, T: .014, g, type: 'hp', k: 3 });
// [swing, blow, great blow] of each kind of weapon; v: this one's own pitch
const ARMS = {
  blade: [v => { const d = clip(.24); swish(d, 700 * v, 5200 * v, .22); bell(d, { at: .05, f: [2150 * v, 3270 * v], T: .16, g: .05 }); return done(d, 1.2); },
    v => { const d = clip(.34); snap(d); hiss(d, { f: 4200 * v, to: 700, T: .12, g: .9 }); thud(d, 190 * v, 60, .15, .8); bell(d, { f: [1870 * v, 2790 * v, 4120 * v, 5630 * v], T: .32, g: .16 }); return done(d, 1.7); },
    v => { const d = clip(.62); snap(d, 1); hiss(d, { f: 5200 * v, to: 300, T: .26, g: 1 }); thud(d, 135 * v, 36, .42, 1.3); bell(d, { f: [1240 * v, 1910 * v, 2870 * v, 4310 * v], T: .6, g: .2 }); hiss(d, { at: .03, f: 700, to: 90, T: .4, g: .7, type: 'lp' }); return done(d, 2.2); }],
  great: [v => { const d = clip(.34); swish(d, 300 * v, 2400 * v, .32, 1, 1); tone(d, { f: 90, to: 150, T: .3, g: .3, a: .12 }); return done(d, 1.4); },
    v => { const d = clip(.4); snap(d, .6); hiss(d, { f: 2600 * v, to: 240, T: .2, g: 1 }); thud(d, 140 * v, 42, .26, 1.2); bell(d, { f: [620 * v, 1010 * v, 1720 * v], T: .3, g: .2 }); return done(d, 2); },
    v => { const d = clip(.8); snap(d, .8); hiss(d, { f: 2600 * v, to: 120, T: .42, g: 1.1 }); thud(d, 105 * v, 29, .6, 1.5); bell(d, { f: [410 * v, 690 * v, 1180 * v, 1990 * v], T: .55, g: .24 }); grit(d, { at: .06, T: .5, n: 14, f: 1500, g: .3 }); return done(d, 2.6); }],
  hammer: [v => { const d = clip(.36); swish(d, 200 * v, 1500 * v, .34, 1, .9); tone(d, { f: 70, to: 130, T: .32, g: .4, a: .14 }); return done(d, 1.4); },
    v => { const d = clip(.42); hiss(d, { f: 1900 * v, to: 150, T: .17, g: 1, type: 'lp' }); thud(d, 130 * v, 38, .3, 1.5); bell(d, { f: [385 * v, 640 * v, 1090 * v], T: .24, g: .26 }); return done(d, 2.2); },
    v => { const d = clip(.95); snap(d, .5, 4000); hiss(d, { f: 1300 * v, to: 70, T: .55, g: 1.1, type: 'lp' }); thud(d, 92 * v, 26, .75, 1.8); bell(d, { f: [205 * v, 388 * v, 655 * v], T: .5, g: .3 }); grit(d, { at: .05, T: .7, n: 24, f: 1100, g: .36 }); return done(d, 2.8); }],
  axe: [v => { const d = clip(.3); swish(d, 420 * v, 3300 * v, .28); return done(d, 1.3); },
    v => { const d = clip(.36); snap(d, .8, 5000); hiss(d, { f: 2600 * v, to: 380, T: .13, g: 1 }); thud(d, 160 * v, 48, .22, 1.1); bell(d, { f: [930 * v, 1480 * v, 2390 * v], T: .2, g: .2 }); hiss(d, { at: .03, f: 900, to: 300, T: .09, g: .5, q: 3 }); return done(d, 2); },
    v => { const d = clip(.7); snap(d, 1, 5000); hiss(d, { f: 3000 * v, to: 180, T: .3, g: 1.1 }); thud(d, 118 * v, 32, .5, 1.5); bell(d, { f: [720 * v, 1150 * v, 1900 * v], T: .36, g: .22 }); grit(d, { at: .05, T: .35, n: 12, f: 2200, g: .35 }); return done(d, 2.5); }],
  fire: [v => { const d = clip(.34); swish(d, 380 * v, 2300 * v, .32, 1, .8); grit(d, { at: .05, T: .24, n: 8, f: 3600, g: .25 }); return done(d, 1.4); },
    v => { const d = clip(.46); snap(d, .6); hiss(d, { f: 2400 * v, to: 300, T: .4, g: .9, type: 'lp', k: 5 }); thud(d, 175 * v, 52, .18, .9); bell(d, { f: [1560 * v, 2380 * v], T: .2, g: .12 }); grit(d, { at: .05, T: .35, n: 14, f: 4200, g: .3 }); return done(d, 1.9); },
    v => { const d = clip(.95); hiss(d, { f: 3200 * v, to: 120, T: .85, g: 1.1, type: 'lp', k: 4 }); thud(d, 120 * v, 30, .55, 1.4); bell(d, { f: [1100 * v, 1730 * v, 2600 * v], T: .4, g: .15 }); grit(d, { at: .08, T: .75, n: 30, f: 4200, g: .32 }); return done(d, 2.3); }],
  fist: [v => { const d = clip(.18); swish(d, 500 * v, 2100 * v, .16, 1, 1); return done(d, 1.2); },
    v => { const d = clip(.26); hiss(d, { f: 2300 * v, to: 300, T: .08, g: 1.1 }); thud(d, 230 * v, 62, .14, 1.3); hiss(d, { at: .012, f: 900, to: 200, T: .09, g: .6, type: 'lp' }); return done(d, 2.2); },
    v => { const d = clip(.58); snap(d, .5, 4500); hiss(d, { f: 1900 * v, to: 140, T: .2, g: 1.1 }); thud(d, 150 * v, 34, .42, 1.7); thud(d, 75, 30, .4, .7, .04); return done(d, 2.7); }],
  volt: [v => { const d = clip(.2); swish(d, 900 * v, 4200 * v, .17, .8); tone(d, { f: 1400, to: 300, T: .12, g: .14, w: 'saw' }); return done(d, 1.3); },
    v => { const d = clip(.3); snap(d, 1); thud(d, 220 * v, 70, .12, 1); for (let i = 0; i < 5; i++) tone(d, { at: i * .022, f: near(2600, .4), to: 300, T: .03, g: .4, w: 'saw' }); hiss(d, { f: 6000, to: 2500, T: .16, g: .4, type: 'hp' }); return done(d, 2); },
    v => { const d = clip(.75); snap(d, 1); thud(d, 130 * v, 32, .45, 1.4); for (let i = 0; i < 14; i++) tone(d, { at: i * .03 + R() * .015, f: near(2900, .5), to: 200, T: .04, g: .45 * (1 - i / 16), w: 'saw' }); hiss(d, { f: 5200, to: 400, T: .5, g: .7 }); return done(d, 2.5); }],
  claw: [v => { const d = clip(.22); for (let i = 0; i < 3; i++) hiss(d, { at: i * .022, f: 1100 * v, to: 5200 * v, T: .14, g: .7, q: 2.2, a: .05, bend: 2 }); return done(d, 1.3); },
    v => { const d = clip(.3); for (let i = 0; i < 3; i++) hiss(d, { at: i * .026, f: 5600 * v, to: 1300, T: .07, g: 1, q: 1.8 }); thud(d, 200 * v, 58, .15, .9); hiss(d, { at: .03, f: 700, to: 180, T: .14, g: .6, type: 'lp' }); return done(d, 2); },
    v => { const d = clip(.6); for (let i = 0; i < 4; i++) hiss(d, { at: i * .034, f: 5200 * v, to: 700, T: .13, g: 1.1, q: 1.6 }); thud(d, 130 * v, 34, .4, 1.5); hiss(d, { at: .05, f: 800, to: 90, T: .3, g: .8, type: 'lp' }); return done(d, 2.5); }],
  lash: [v => { const d = clip(.28); swish(d, 260 * v, 2900 * v, .25, 1, 1.8); return done(d, 1.3); },
    v => { const d = clip(.3); snap(d, 1, 5500); hiss(d, { f: 1500 * v, to: 260, T: .14, g: 1 }); thud(d, 180 * v, 64, .16, 1); tone(d, { at: .02, f: 420 * v, to: 150, T: .1, g: .3, vib: .2, vf: 40 }); return done(d, 2); },
    v => { const d = clip(.62); snap(d, 1, 5000); hiss(d, { f: 1700 * v, to: 120, T: .34, g: 1 }); thud(d, 120 * v, 33, .46, 1.4); tone(d, { at: .03, f: 300 * v, to: 80, T: .3, g: .4, vib: .2, vf: 28 }); return done(d, 2.4); }],
  magic: [v => { const d = clip(.34); swish(d, 1100 * v, 4600 * v, .24, .5, 2); bell(d, { at: .04, f: [1320 * v, 1980 * v, 2640 * v], T: .28, g: .22 }); return done(d, 1); },
    v => { const d = clip(.5); hiss(d, { f: 3000 * v, to: 600, T: .12, g: .6 }); thud(d, 260 * v, 90, .14, .7); bell(d, { f: [880 * v, 1320 * v, 2217 * v, 3520 * v], T: .48, g: .34 }); return done(d, 1.4); },
    v => { const d = clip(1); hiss(d, { f: 4200 * v, to: 300, T: .4, g: .7 }); thud(d, 140 * v, 38, .45, 1.2); [0, .05, .1, .16].forEach((at, i) => bell(d, { at, f: [660 * v * 1.335 ** i, 990 * v * 1.335 ** i, 1980 * v], T: .7, g: .24 })); return done(d, 1.8); }],
  crystal: [v => { const d = clip(.34); swish(d, 900 * v, 4200 * v, .22, .8); bell(d, { at: .05, f: [3100 * v, 4700 * v], T: .24, g: .1 }); return done(d, 1.1); },
    v => { const d = clip(.5); snap(d, .8); thud(d, 180 * v, 56, .16, .9); bell(d, { f: [2093 * v, 3136 * v, 4435 * v, 6270 * v], T: .48, g: .3, fall: .8 }); grit(d, { at: .02, T: .16, n: 8, f: 5600, g: .3 }); return done(d, 1.6); },
    v => { const d = clip(1); snap(d, 1); thud(d, 118 * v, 31, .5, 1.4); bell(d, { f: [1397 * v, 2093 * v, 3322 * v, 4978 * v], T: .9, g: .3, fall: .82 }); grit(d, { at: .03, T: .5, n: 26, f: 5600, g: .36 }); hiss(d, { f: 1600, to: 120, T: .3, g: .8 }); return done(d, 2.1); }],
  saw: [v => { const d = clip(.34); tone(d, { f: 150 * v, to: 260 * v, T: .32, g: .5, w: 'saw', a: .08, k: 2.5 }); hiss(d, { f: 2600, to: 4200, T: .3, g: .5, a: .1 }); return done(d, 1.5); },
    v => { const d = clip(.36); tone(d, { f: 320 * v, to: 190 * v, T: .22, g: .5, w: 'saw', k: 2, vib: .08, vf: 70 }); hiss(d, { f: 4800, to: 2600, T: .22, g: .9, q: 2, k: 2.2 }); thud(d, 170 * v, 50, .18, 1); grit(d, { at: .04, T: .26, n: 12, f: 6000, g: .4 }); return done(d, 2.1); },
    v => { const d = clip(.78); tone(d, { f: 300 * v, to: 120 * v, T: .5, g: .6, w: 'saw', k: 2, vib: .1, vf: 60 }); hiss(d, { f: 5000, to: 1600, T: .5, g: 1, q: 2, k: 2.4 }); thud(d, 115 * v, 30, .5, 1.5); grit(d, { at: .05, T: .6, n: 30, f: 6200, g: .42 }); return done(d, 2.6); }],
  water: [v => { const d = clip(.3); swish(d, 300 * v, 1700 * v, .27, 1, .8); return done(d, 1.2); },
    v => { const d = clip(.38); hiss(d, { f: 2000 * v, to: 350, T: .22, g: 1 }); thud(d, 200 * v, 66, .15, 1); for (let i = 0; i < 4; i++) tone(d, { at: .03 + R() * .16, f: near(380, .3), to: near(1100, .3), T: .06, g: .32, bend: 2 }); return done(d, 1.8); },
    v => { const d = clip(.85); hiss(d, { f: 2600 * v, to: 180, T: .6, g: 1.1 }); thud(d, 125 * v, 32, .45, 1.5); for (let i = 0; i < 12; i++) tone(d, { at: .05 + R() * .5, f: near(340, .4), to: near(1000, .3), T: .07, g: .3, bend: 2 }); return done(d, 2.3); }],
  gun: [v => { const d = clip(.1); swish(d, 1200, 3000, .09, .6); return done(d, 1); },
    v => { const d = clip(.2); snap(d, .8); hiss(d, { f: 4600 * v, to: 900, T: .07, g: 1 }); thud(d, 280 * v, 85, .1, .9); return done(d, 1.8); },
    v => { const d = clip(.5); snap(d, 1); hiss(d, { f: 3200 * v, to: 160, T: .28, g: 1.1 }); thud(d, 150 * v, 38, .35, 1.4); return done(d, 2.3); }],
  dark: [v => { const d = clip(.34); swish(d, 240 * v, 1100 * v, .3, 1, 1.6); tone(d, { f: 110, to: 70, T: .3, g: .35, w: 'tri', a: .1 }); return done(d, 1.3); },
    v => { const d = clip(.44); hiss(d, { f: 1300 * v, to: 200, T: .2, g: .9 }); thud(d, 150 * v, 44, .28, 1.3); bell(d, { f: [233 * v, 329 * v, 494 * v], T: .4, g: .22 }); return done(d, 2); },
    v => { const d = clip(1); hiss(d, { f: 1500 * v, to: 80, T: .6, g: 1, type: 'lp' }); thud(d, 98 * v, 26, .75, 1.7); bell(d, { f: [155 * v, 220 * v, 329 * v, 466 * v], T: .9, g: .26 }); return done(d, 2.5); }],
};
const SHOTS = {
  rifle: v => { const d = clip(.42); snap(d, 1.2); hiss(d, { f: 6000 * v, to: 400, T: .13, g: 1.2, type: 'lp' }); thud(d, 260 * v, 60, .13, 1.1); hiss(d, { at: .05, f: 1100, to: 500, T: .36, g: .18, k: 3 }); return done(d, 2.4); },
  sniper: v => { const d = clip(.7); snap(d, 1.3); hiss(d, { f: 7500 * v, to: 250, T: .2, g: 1.3, type: 'lp' }); thud(d, 190 * v, 42, .26, 1.4); hiss(d, { at: .06, f: 900, to: 300, T: .6, g: .26, k: 3 }); return done(d, 2.6); },
  plasma: v => { const d = clip(.24); tone(d, { f: 1900 * v, to: 240, T: .18, g: .6, w: 'saw', bend: 4 }); tone(d, { f: 950 * v, to: 120, T: .2, g: .6, bend: 4 }); hiss(d, { f: 5000, to: 1200, T: .07, g: .5 }); return done(d, 1.4); },
  cannon: v => { const d = clip(.6); hiss(d, { f: 1700 * v, to: 90, T: .4, g: 1.1, type: 'lp' }); thud(d, 135 * v, 33, .45, 1.7); snap(d, .5, 4000); return done(d, 2.6); },
  orb: v => { const d = clip(.34); bell(d, { f: [740 * v, 1110 * v, 1760 * v], T: .32, g: .36 }); swish(d, 900, 3200, .2, .5); thud(d, 240, 110, .12, .5); return done(d, 1.3); },
};
const STUFF = { // what was struck
  metal: v => { const d = clip(.3); bell(d, { f: [1730 * v, 2610 * v, 3890 * v, 5480 * v, 7130 * v], T: .3, g: .4, fall: .85 }); snap(d, .5); return done(d, 1.2); },
  wood: v => { const d = clip(.16); bell(d, { f: [330 * v, 545 * v, 905 * v], T: .11, g: .7, k: 6 }); hiss(d, { f: 1700 * v, to: 500, T: .06, g: .7 }); grit(d, { at: .02, T: .1, n: 4, f: 2400, g: .4 }); return done(d, 1.7); },
  bone: v => { const d = clip(.16); bell(d, { f: [1180 * v, 1960 * v, 3150 * v], T: .06, g: .8 }); bell(d, { at: .045, f: [1420 * v, 2280 * v], T: .05, g: .5 }); hiss(d, { f: 3000, to: 1200, T: .03, g: .6 }); return done(d, 1.5); },
  flesh: v => { const d = clip(.2); hiss(d, { f: 800 * v, to: 160, T: .17, g: 1, type: 'lp', q: 2 }); tone(d, { f: 260 * v, to: 90, T: .12, g: .8 }); hiss(d, { at: .02, f: 2200, to: 700, T: .07, g: .3, q: 3 }); return done(d, 1.9); },
  crystal: v => { const d = clip(.5); bell(d, { f: [2637 * v, 3951 * v, 5588 * v, 7459 * v], T: .48, g: .5, fall: .85 }); grit(d, { T: .1, n: 5, f: 6500, g: .4 }); return done(d, 1); },
  stone: v => { const d = clip(.26); hiss(d, { f: 1500 * v, to: 300, T: .1, g: 1 }); thud(d, 210 * v, 80, .1, .8); grit(d, { at: .02, T: .2, n: 9, f: 1900, g: .5 }); return done(d, 1.9); },
  water: v => { const d = clip(.26); hiss(d, { f: 1500, to: 400, T: .14, g: .7 }); for (let i = 0; i < 4; i++) tone(d, { at: R() * .12, f: near(420, .3), to: near(1300, .3), T: .07, g: .5, bend: 2 }); return done(d, 1.4); },
};
const SMASH = {
  wood: () => { const d = clip(.8); hiss(d, { f: 2600, to: 250, T: .16, g: 1 }); thud(d, 150, 55, .22, 1); for (let i = 0; i < 7; i++) bell(d, { at: i * .05 + R() * .05, f: [near(360, .35), near(680, .3), near(1150, .3)], T: .1, g: .7 * (1 - i / 9) }); grit(d, { at: .03, T: .6, n: 26, f: 2300, g: .5 }); return done(d, 2); },
  stone: () => { const d = clip(1.1); hiss(d, { f: 1500, to: 120, T: .4, g: 1, type: 'lp' }); thud(d, 115, 34, .45, 1.4); for (let i = 0; i < 9; i++) { const at = .06 + R() * .6; thud(d, near(190, .3), 70, .09, .6 * (1 - at), at); } grit(d, { at: .03, T: .95, n: 40, f: 1500, g: .5 }); return done(d, 2.2); },
  crystal: () => { const d = clip(1.2); snap(d, 1); hiss(d, { f: 6500, to: 2200, T: .2, g: .8 }); for (let i = 0; i < 16; i++) { const f = 1900 + R() * 4600, at = R() ** 1.5 * .7; bell(d, { at, f: [f, f * 1.51, f * 2.1], T: .3 + R() * .2, g: .32 * (1 - at) }); } grit(d, { T: .8, n: 26, f: 6500, g: .35 }); return done(d, 1.5); },
  metal: () => { const d = clip(1.1); thud(d, 170, 60, .2, 1); for (let i = 0; i < 5; i++) bell(d, { at: i * .1 + R() * .04, f: [near(520, .25), near(1130, .2), near(1870, .2), near(3010, .2)], T: .4, g: .5 * (1 - i / 6) }); grit(d, { at: .03, T: .6, n: 16, f: 4600, g: .35 }); return done(d, 1.8); },
  soft: () => { const d = clip(.6); hiss(d, { f: 1100, to: 180, T: .3, g: 1, type: 'lp' }); thud(d, 170, 60, .18, 1); for (let i = 0; i < 5; i++) tone(d, { at: .04 + R() * .3, f: near(300, .3), to: near(800, .3), T: .07, g: .35, bend: 2 }); return done(d, 1.8); },
};
const MORE = {
  stepL: v => { const d = clip(.09); hiss(d, { f: 1500 * v, to: 400, T: .05, g: .8 }); thud(d, 190 * v, 90, .05, .5); return done(d, 1.2); },
  stepH: v => { const d = clip(.3); hiss(d, { f: 900 * v, to: 120, T: .13, g: .9, type: 'lp' }); thud(d, 105 * v, 42, .2, 1.3); bell(d, { f: [310 * v, 520 * v], T: .1, g: .14 }); return done(d, 2); },
  stepB: v => { const d = clip(.55); hiss(d, { f: 600 * v, to: 60, T: .35, g: 1, type: 'lp' }); thud(d, 78 * v, 27, .42, 1.6); grit(d, { at: .04, T: .35, n: 9, f: 900, g: .3 }); return done(d, 2.5); },
  skid: v => { const d = clip(.22); hiss(d, { f: 2600 * v, to: 900, T: .2, g: 1, q: 1.6, a: .02, k: 3 }); return done(d, 1.1); },
  dash: v => { const d = clip(.34); swish(d, 420 * v, 3600 * v, .22, 1, .9); hiss(d, { at: .06, f: 2600, to: 500, T: .26, g: .5, k: 3 }); thud(d, 150, 70, .1, .5); return done(d, 1.4); },
  dashH: v => { const d = clip(.48); swish(d, 200 * v, 1700 * v, .28, 1, .8); thud(d, 95, 40, .26, 1.1); hiss(d, { at: .08, f: 1300, to: 200, T: .36, g: .6, k: 3 }); return done(d, 1.9); },
  hurt: v => { const d = clip(.42); hiss(d, { f: 1700 * v, to: 200, T: .16, g: 1 }); thud(d, 170 * v, 48, .28, 1.4); tone(d, { f: 330 * v, to: 110, T: .22, g: .4, w: 'saw' }); return done(d, 2.4); },
  block: v => { const d = clip(.7); snap(d, 1); bell(d, { f: [1180 * v, 1770 * v, 2620 * v, 3930 * v, 5300 * v], T: .68, g: .4, fall: .85 }); thud(d, 260, 110, .1, .7); return done(d, 1.5); },
  kill: v => { const d = clip(.72); hiss(d, { f: 3200 * v, to: 120, T: .4, g: 1 }); thud(d, 180 * v, 34, .5, 1.5); hiss(d, { at: .08, f: 900, to: 2600, T: .5, g: .35, a: .1, k: 3 }); grit(d, { at: .05, T: .4, n: 12, f: 2600, g: .35 }); return done(d, 2.2); },
  boom: v => { const d = clip(1.5); snap(d, 1, 3500); hiss(d, { f: 2400 * v, to: 60, T: 1.2, g: 1.2, type: 'lp', k: 4.5 }); thud(d, 120 * v, 24, .9, 1.9); thud(d, 60, 26, .8, .8, .1); grit(d, { at: .1, T: 1.1, n: 34, f: 1700, g: .36 }); return done(d, 3); },
  rumble: v => { const d = clip(1.2); hiss(d, { f: 260 * v, to: 60, T: 1.1, g: 1.3, type: 'lp', k: 3.5 }); thud(d, 62 * v, 28, .9, 1.5); for (let i = 0; i < 6; i++) thud(d, near(90, .3), 40, .14, .7, R() * .7); grit(d, { T: .9, n: 18, f: 800, g: .4 }); return done(d, 2.6); },
  cast: v => { const d = clip(.75); swish(d, 500, 2600, .5, .35, 2); [0, .07, .14].forEach((at, i) => bell(d, { at, f: [392 * v * 1.26 ** i, 588 * v * 1.26 ** i, 1176 * v], T: .55, g: .3 })); return done(d, 1.3); },
  charge: v => { const d = clip(.7); tone(d, { f: 90 * v, to: 760 * v, T: .62, g: .4, w: 'saw', a: .4, k: 1, bend: -2.1 }); hiss(d, { f: 500, to: 5200, T: .62, g: .7, a: .45, k: 1, bend: 1 }); bell(d, { at: .5, f: [1320 * v, 1980 * v], T: .18, g: .3 }); return done(d, 1.5); },
  beam: v => { const d = clip(1.4); snap(d, 1); tone(d, { f: 420 * v, to: 78, T: 1.2, g: .6, w: 'saw', k: 2.6, bend: 3, vib: .03, vf: 31 }); tone(d, { f: 96, to: 34, T: 1.2, g: 1.1, k: 2.6 }); hiss(d, { f: 4200, to: 300, T: 1.2, g: .8, k: 3, bend: 2 }); return done(d, 2.2); },
  laser: v => { const d = clip(1.6); tone(d, { f: 176 * v, to: 158 * v, T: 1.5, g: .5, w: 'saw', a: .05, k: 1.4, vib: .02, vf: 37 }); tone(d, { f: 353 * v, to: 316 * v, T: 1.5, g: .25, w: 'sq', a: .05, k: 1.4 }); hiss(d, { f: 3200, to: 2000, T: 1.5, g: .5, q: 2.5, a: .04, k: 1.5 }); tone(d, { f: 88, to: 52, T: 1.4, g: .7, k: 1.6 }); return done(d, 1.6); },
  wind: v => { const d = clip(1.7); hiss(d, { f: 260 * v, to: 1700, T: .9, g: 1, q: 1.7, a: .4, k: 2, bend: 1.6 }); hiss(d, { at: .5, f: 1800, to: 300, T: 1.2, g: .9, q: 1.5, a: .2, k: 2.4, bend: 2 }); return done(d, 1.3); },
  // the last blow on a boss: the air is sucked in, then everything drops
  final: () => { const d = clip(2.6); hiss(d, { f: 300, to: 7000, T: .3, g: .8, a: .27, k: 1, bend: 1 }); snap(d, 0); hiss(d, { at: .3, f: 5200, to: 70, T: 1.6, g: 1.3, type: 'lp', k: 4.5 }); thud(d, 130, 22, 1.7, 2.2, .3); bell(d, { at: .3, f: [196, 294, 466, 740, 1175], T: 2.1, g: .28, fall: .8 }); grit(d, { at: .4, T: 1.6, n: 40, f: 2400, g: .3 }); return done(d, 3); },
  fall: () => { const d = clip(1.9); hiss(d, { f: 900, to: 50, T: 1.1, g: 1.2, type: 'lp' }); thud(d, 74, 22, 1.1, 2); thud(d, 62, 24, .7, 1.2, .2); for (let i = 0; i < 8; i++) { const at = .15 + R() * 1.1; thud(d, near(150, .3), 50, .12, .55 * (1.3 - at), at); } grit(d, { at: .06, T: 1.6, n: 50, f: 1200, g: .42 }); return done(d, 2.8); },
};
// Voices. f: pitch; T: length; gr: growl per second; F: the three resonances of the throat; br: breath; dr: roughness
const V = {
  tree: { f: 46, T: 2.1, gr: 13, F: [230, 520, 1100], br: .5, dr: 3, creak: 1 }, toy: { f: 196, T: 1.3, gr: 24, F: [700, 1500, 2600], br: .1, dr: 2, tin: 1, up: 1 }, viking: { f: 88, T: 1.6, gr: 31, F: [480, 1050, 2300], br: .7, dr: 3 }, pup: { f: 215, T: .95, gr: 38, F: [820, 1700, 2900], br: .4, dr: 2.2, up: 1 }, horned: { f: 64, T: 1.9, gr: 27, F: [380, 880, 2100], br: .6, dr: 3.6 }, mage: { f: 170, T: 1.5, gr: 9, F: [640, 1260, 2500], br: .4, dr: 1.6, chant: 1 }, prophet: { f: 72, T: 2, gr: 8, F: [300, 760, 1800], br: .9, dr: 2.4, chant: 1 }, rust: { f: 70, T: 1.7, gr: 46, F: [520, 1400, 3100], br: .5, dr: 4, tin: 1 }, chimera: { f: 82, T: 1.8, gr: 36, F: [430, 1120, 2200], br: .7, dr: 3.4, two: 1.43 }, shark: { f: 58, T: 1.7, gr: 21, F: [290, 720, 1500], br: .9, dr: 3.2 },
  tyrant: { f: 66, T: 2, gr: 18, F: [420, 980, 2400], br: .4, dr: 3, glass: 1, two: 1.5 }, spider: { f: 128, T: 1.5, gr: 66, F: [900, 2100, 3900], br: 1.3, dr: 2.6 }, dragon: { f: 54, T: 2.2, gr: 24, F: [340, 820, 1900], br: 1.1, dr: 3.6, glass: .5 }, seer: { f: 104, T: 1.9, gr: 7, F: [520, 1020, 2600], br: .4, dr: 1.9, chant: 1, two: 1.335 }, hood: { f: 98, T: 1.2, gr: 15, F: [560, 1300, 2700], br: 1.7, dr: 1.7 }, witch: { f: 290, T: 1.5, gr: 52, F: [1050, 1900, 3200], br: .5, dr: 2.6, caw: 4 }, beast: { f: 60, T: 2, gr: 33, F: [420, 940, 1900], br: .8, dr: 4 }, storm: { f: 92, T: 2, gr: 11, F: [400, 1100, 2200], br: 2.2, dr: 1.8 }, king: { f: 50, T: 2.2, gr: 14, F: [300, 700, 1700], br: .6, dr: 3.2, two: 1.19, chant: 1 }, sun: { f: 44, T: 2.6, gr: 10, F: [280, 640, 1900], br: .8, dr: 3.4, two: 1.5, chant: 1 },
};
function roar(k) {
  const o = V[k] || V.beast, d = clip(o.T), n = d.length, src = new Float32Array(n); let p = 0, p2 = 0, j = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, u = t / o.T, arc = o.up ? .9 + .5 * sin(u * PI * 1.1) : .8 + .5 * sin(PI * min(1, u * 1.5 + .1)) - .25 * u; j += (R() * 2 - 1 - j) * .002; const f = o.f * arc * (1 + j * 2.5 + (o.chant ? .012 * sin(t * 32) : 0)); p += f / RATE; p2 += f * (o.two || 1) / RATE;
    const g = .55 + .45 * (o.gr > 20 ? WAVE.tri(t * o.gr * (1 + j)) : sin(t * o.gr * 2 * PI)), e = o.caw ? max(0, sin(PI * ((u * o.caw) % 1))) ** .6 * (1 - u * .5) : min(1, t / .09) * min(1, (1 - u) * 2.6) ** 1.4; src[i] = (WAVE.saw(p) * .7 + (o.two ? WAVE.saw(p2) * .4 : WAVE.sq(p * .5) * .25) + (R() * 2 - 1) * o.br * .6) * g * e;
  }
  for (let q = 0; q < 3; q++) { const r = 1 / [3.5, 5, 6][q], w = [1, .9, .6][q]; let s1 = 0, s2 = 0, a1 = 0, a2 = 0, a3 = 0; for (let i = 0; i < n; i++) { if (i % 48 === 0) { const c = tan(PI * o.F[q] * (1 + .15 * sin(i / n * PI)) / RATE); a1 = 1 / (1 + c * (c + r)); a2 = c * a1; a3 = c * a2; } const v = src[i] - s2, b = a1 * s1 + a2 * v, l = s2 + a2 * s1 + a3 * v; s1 = 2 * b - s1; s2 = 2 * l - s2; d[i] += b * w; } }
  for (let i = 0; i < n; i++) d[i] += src[i] * .12; tone(d, { f: o.f, to: o.f * .55, T: o.T, g: .9, a: .05, k: 2.5 });
  if (o.creak) for (let i = 0; i < 26; i++) bell(d, { at: R() * (o.T - .2), f: [near(260, .4), near(610, .3)], T: .07, g: .9 }); if (o.tin) for (let i = 0; i < 12; i++) bell(d, { at: i / 12 * (o.T - .3), f: [near(940, .2), near(1510, .2), near(2480, .2)], T: .12, g: .55 }); if (o.glass) bell(d, { at: .05, f: [1318, 1975, 2793, 4186], T: o.T * .9, g: .5 * o.glass }); return done(d, o.dr);
}
// name -> [how many different takes, how loud, how to make one]
export const CLIPS = {}; const put = (n, c, g, f) => { CLIPS[n] = [c, g, f]; };
for (const k in ARMS) { put('swing.' + k, 2, .3, ARMS[k][0]); put('hit.' + k, 3, .66, ARMS[k][1]); put('heavy.' + k, 2, .9, ARMS[k][2]); }
for (const k in SHOTS) put('shot.' + k, 2, k === 'cannon' || k === 'sniper' ? .6 : .42, SHOTS[k]); for (const k in STUFF) put('on.' + k, 2, .3, STUFF[k]); for (const k in SMASH) put('smash.' + k, 1, .62, SMASH[k]); for (const k in V) put('roar.' + k, 1, .85, () => roar(k));
const LOUD = { stepL: .07, stepH: .2, stepB: .5, skid: .14, dash: .36, dashH: .46, hurt: .7, block: .5, kill: .7, boom: .95, rumble: .75, cast: .34, charge: .42, beam: .7, laser: .42, wind: .55, final: 1, fall: 1 }; for (const k in MORE) put(k, k[0] === 's' ? 3 : k === 'final' || k === 'fall' ? 1 : 2, LOUD[k], MORE[k]);
// which weapon each hero sounds like, and what each enemy is made of
export const WEAPON = { hero: 'blade', flame: 'fire', silver: 'hammer', blade: 'blade', azure: 'blade', crimson: 'great', titan: 'great', ranger: 'gun', bolt: 'volt', soldier: 'gun', robo: 'fist', tree: 'lash', viking: 'axe', horned: 'blade', mage: 'magic', rust: 'saw', shark: 'claw', dragon: 'crystal', hood: 'blade', beast: 'claw', storm: 'great', toy: 'hammer', pup: 'water', duck: 'fire', prophet: 'lash', chimera: 'claw', spider: 'claw', tyrant: 'crystal', seer: 'magic', witch: 'claw', king: 'dark', sun: 'fire' };
export const GUN = { ranger: 'sniper', soldier: 'rifle', seer: 'orb', king: 'cannon', sun: 'orb' };
const M = { metal: 'can bomb drone crane dog armor toy rust sun', wood: 'chess barrel book pump tree', bone: 'crab beetle mantis viking dragon spider', crystal: 'lamp ice tyrant', stone: 'turtle magma', water: 'jelly puffer pup shark cloud storm' }; export const MADE = {}; for (const k in M) for (const q of M[k].split(' ')) MADE[q] = k;
export const bake = n => { const c = CLIPS[n]; return Array.from({ length: c[0] }, (_, i) => c[2](c[0] > 1 ? .94 + i * .12 / (c[0] - 1) : 1)); };
