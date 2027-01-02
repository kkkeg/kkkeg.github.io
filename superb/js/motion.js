// What the eye sees. The engine's pose decides who gets hit; this layer follows it with springs,
// bending knees and elbows, planted feet and trailing cloth, and draws the weight behind every blow.
let VIS = null; // set while a fighter is being drawn with its living pose
const SOFT = /^(wing|imp|cloak|tent|tail|chain|claw|bat|skulls|neck)/, STIFF = /^(sword|axe|gun|shield|hammer|maul|saw|scythe|pal|sickle|spear|blade|spr|top)/;
const ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, dirOf = q => Array.isArray(q) ? q[0] : q, mix = (a, b, k) => a + (b - a) * k;
function spring(o, k, to, w, z, dt) { const n = Math.ceil(dt / .005), h = dt / n; let x = o[k], v = o.d[k] || 0; for (let i = 0; i < n; i++) { v += (w * w * (to - x) - 2 * z * w * v) * h; x += v * h; } o[k] = x; o.d[k] = v; }

// How each one carries itself: stride, bob (rise and fall), thump (weight of a footfall), roll (rocking from side to side),
// arm (swing), lift (of the feet), low (bent knees), hunch, rate and idle (breathing), snap (quickness), react (to a blow), tuck (in the air).
const GAIT0 = { stride: 1, bob: 1, thump: 0, roll: .25, arm: 1, lift: 1, low: 0, hunch: 0, rate: 1, idle: 1, snap: 1, react: 1, tuck: 1, hop: 0, glide: 0, lurch: 0, nod: 0 };
const TYPE = {
  heavy: { stride: 1.12, bob: .8, thump: 1, roll: .8, arm: .7, lift: 1.15, low: .012, rate: .72, idle: .9, snap: .8, react: .55, tuck: .6 },
  knight: { stride: 1.05, bob: .8, roll: .2, arm: .85, react: .85 },
  quick: { stride: 1.25, bob: 1.5, roll: .12, arm: 1.35, lift: 1.7, low: .022, hunch: 3, rate: 1.7, idle: 1.5, snap: 1.35, react: 1.3, tuck: 1.25 },
  bouncy: { stride: .85, bob: 1.8, roll: 1.1, arm: 1.5, lift: 1.9, rate: 1.55, idle: 1.7, snap: 1.2, react: 1.5, tuck: 1.25, hop: 1 },
  beast: { stride: 1.2, bob: 1.5, roll: .7, arm: 1.2, lift: 1.4, low: .03, hunch: 7, rate: .95, idle: 1.4, snap: 1.05, react: .85 },
  soldier: { stride: .82, bob: .35, roll: .1, arm: .3, lift: .8, low: .035, hunch: 4, rate: .9, idle: .7, snap: 1.1 },
  ghost: { rate: .6, idle: 1.5, snap: .85, react: 1.1, glide: 1 },
  lord: { rate: .65, idle: .7, snap: .85, react: .6, glide: .6, hunch: -3 },
  crawl: { rate: .8, idle: 1.3, snap: .85, react: .8, lurch: 1 },
};
const GAIT = { ecl: ['knight', { thump: .5, react: .8 }], cube: ['quick', { roll: .8, idle: 1.3, hunch: 3 }], robot: ['heavy', { thump: .8, react: .7, arm: 1 }], skel: ['quick', { stride: .62, wide: 1.3, roll: .9, idle: 1.8, hunch: 5 }], witch: ['ghost', { glide: 0, stride: .7, lift: .8, hunch: 2, bob: .7 }], tree: ['crawl', { lurch: 1.3, rate: .6 }], k1: ['crawl', { lurch: .5, rate: 1.1 }], k2: ['crawl', { lurch: .8, react: .6 }], k3: ['lord', { glide: 1 }], gen: ['knight', { thump: .35 }], abyss: ['beast', { stride: 1.05, thump: .5, roll: .9, hunch: 3 }], burger: ['bouncy', { hop: .5, idle: 1.3 }], daisy: ['beast', { bob: 1.8, roll: 1.2, rate: 1.3, hunch: 1 }], axe: ['heavy', { thump: .9 }], saber: ['knight', { stride: 1.15 }], sniper: ['soldier', { stride: .95 }], sky: ['quick', { stride: .7, wide: 1.2, bob: .8, lift: 1.2, idle: 1, low: 0, hunch: 0 }], rex: ['heavy', { hunch: 3, thump: 1.1 }], forest: ['soldier', { low: .045, hunch: 6 }], thunder: ['quick', { low: .03 }], titan: ['heavy', { stride: 1.2, thump: 1.25, rate: .62 }], crown: ['lord', {}], eyes: ['beast', { stride: .65, wide: 1.25, low: .02, rate: 1.4 }], reaper: ['ghost', { hunch: 2, nod: -.2 }], dragon: ['beast', { roll: .5, hunch: 2 }], iron: ['heavy', { roll: 1.3, thump: 1.3, arm: 1.1, stride: .95, rate: .62 }], chi: ['beast', { hunch: 1, react: .6 }], meg: ['beast', { thump: 1, roll: 1.2, react: .5, rate: .8, snap: .9 }], kid: ['bouncy', { hop: 1.3, stride: 1.4 }], pri: ['ghost', { glide: 1.4, rate: 1.1 }], vik: ['heavy', { roll: 1.5, thump: .6, arm: 1, react: .8, hunch: 3 }], joy: ['bouncy', { roll: 1.4, hop: .6, stride: .95 }], cas: ['heavy', { stride: 1, thump: .9, roll: .4 }] };
for (const k in GAIT) GAIT[k] = { ...GAIT0, ...TYPE[GAIT[k][0]], ...GAIT[k][1] };
function newborn(f) {
  const y = FACE[f.c.id] || .5, v = { d: {}, q: {}, fr: {}, lean: f.c.idle.lean || 0, head: 0, hx: 0, hy: 0, sy: 1, tw: 0, yaw: y, hp: 0, sh: 0, hd: 0, nod: 0, tl: 0, fy: y, bk: 0, turn: 1, late: 0, vd: f.d, step: 0, dent: 0, px: 0, py: 0, dir: f.d, ph: 0, air: false, vy: 0, low: false, cur: {}, foot: {} };
  for (const g of ['F', 'B']) v.foot[g] = { x: 0, y: 0, z: 0, p: 0, n: 1, d: {} };
  for (const k in f.c.P) { const r = f.c.P[k].rest; v.cur[k] = { a: r, s: 1, b: 0, k: 0, n: 0, p: 0, q: 0, w: 0, e: 0, fa: r, fk: 0, fp: 0, fq: 0, kw: 0, ro: 0, d: {} }; } return v;
}
// How a leg strikes: A pushes with the sole (toes up), B comes round with the hip turned over (toes to the side), L sweeps low, J is the kick in the air.
const ROUND = /^(skel|joy)$/; // the light ones come round with every kick
function kickOf(f, m) { if (!m || !m.hit || f.c.stubby && f.c.id === 'kid' || !f.c.jt) return ''; if (!m.hit.some(h => h.startsWith('leg'))) return ''; return m.air ? 'J' : m.id === 'low' || m.id === 'j4' || m.id === 'up' || ROUND.test(f.c.id) ? 'B' : 'A'; }
const TOE = { ecl: 40, cube: 40, robot: 15, gen: 84, saber: 80, axe: 5, sniper: 84, burger: 30, sky: 12, rex: 20, forest: 12, thunder: 84, titan: 50, daisy: 20, skel: 25, abyss: 20, eyes: 50, iron: 40, chi: 72, joy: 28, cas: 50 }; // how far sideways the toes of each leg were painted
const PLANT = {"forest": {"A": 0.058, "B": 0.068}, "sky": {"A": 0.06}}; // standing leg of a kick: how far the foot stays behind, in parts of the height
const TURNED = {"forest": {"A": -0.6, "B": -0.6, "s": 0.05, "n": 0.8, "p": 0.2, "c": 0.25}, "sky": {"A": -0.55, "s": 0.31, "n": 0.8, "p": 0.2, "c": 0.25}}; // the standing foot of a kick points its toes at the opponent; the number turns it a little more
const KICKS = { // thigh, knee, where the toes look (90: up or ahead, 0: to the side); then lean, forward, down (part of the height), turn of the whole figure, hips, shoulders, tilt
  A: { w: [4, 98, 84, -2, -8, .035, .3, .1, 0, 0], h: [-7, 16, 86, -11, 14, .065, .42, .15, 0, .05], r: [24, 72, 80, 5, 16, .05, .25, .1, 0, 0] },
  B: { w: [34, 92, 60, 6, -4, .05, -.25, -.1, -.3, 0], h: [-20, 20, 8, -18, -4, .04, .5, .3, .1, .08], r: [18, 68, 40, 2, 12, .05, .5, .2, 0, 0] }
};
function aimOf(f, m, h) { const a = dirOf(m.h[h]), k = kickOf(f, m), K = KICKS[k]; if (!K || a === undefined) return [a, 0]; return [k === 'B' && m.id === 'up' ? a * .8 : K.h[0] + (a - 6) * .5, K.h[1]]; }
// One step of the living pose; p is the pose the engine is heading for.
function live(f, dt, p) {
  if (F.fast || dt <= 0) return; dt = Math.min(dt, .034);
  const c = f.c, H = c.h, P = c.P, v = f.v ??= newborn(f), m = f.move, t = f.t, st = f.st, idle = c.idle, W0 = GAIT[c.id], s = (F.clock + f.phase) * W0.rate, legs = !!c.legs, face = FACE[c.id];
  const atk = st === 'atk' && m, wind = atk && t < m.st * .72, hit = atk && !wind && t < m.st + m.act, hold = atk && !wind && !hit && t < m.st + m.act + m.rec * .3; if (hold) p = m.h;
  const strike = hit || hold, lying = st === 'fly' || st === 'down' || st === 'dead', air = f.y < -2 && !lying, vx = f.vx * f.d, run = atk ? hit && m.step > 500 && !m.leap && Math.abs(vx) > 260 : st === 'dash', walk = st === 'walk' || run, w = wind ? 27 : hit ? 58 : hold ? 30 : st === 'hit' ? 26 : st === 'guard' ? 19 : lying ? 15 : 15 * W0.snap, z = wind ? .85 : hit ? .66 : hold ? .55 : st === 'guard' ? .78 : .62;
  // Turning round: a step for each foot, the head first, then shoulders and hips. While the old side is still seen, v.vd keeps it.
  if (v.dir !== f.d) { v.dir = f.d; v.late = f.free || st === 'jump' ? 0 : 1; v.turn = v.late ? .3 : 0; if (v.late) flip(f, v); } if (v.turn < 1) { v.turn = Math.min(1, v.turn + dt * (v.late || !(f.free || st === 'jump') ? 8 : 3.1 * W0.snap)); if (v.turn >= TURN && v.vd !== f.d) flip(f, v); if (v.turn >= 1) v.fy = face; }
  const before = atk && m.hit ? m.hit.map(h => { const u = v.cur[toolKey(f, h)]; return u && [h.startsWith('leg') ? u.fa : u.a, h.startsWith('leg') ? u.fk : u.k, u.s, u.ro || 0]; }) : null, step = v.ph * TAU, sF = P.legF ? Math.sign(P.legF.piv[0]) || 1 : 1;

  const kn = atk ? kickOf(f, m) : '', back = kn && !wind && !strike && t < m.st + m.act + m.rec * .62, KP = KICKS[kn] && (wind ? KICKS[kn].w : strike ? KICKS[kn].h : back ? KICKS[kn].r : null);
  twirl(f, v, m, dt);
  // Which side strikes: the rear shoulder turns into the blow, the front one lengthens it.
  let kick = 0, side = 0; if (atk && m.hit) for (const h of m.hit) { if (h.startsWith('leg')) { kick = 1; side = Math.sign(P[legKey(f, h)].piv[0]) || 1; } else if (P[h] && !side) { let q = P[h]; while (q.par) q = P[q.par]; side = Math.abs(q.piv[0]) > H * .03 ? Math.sign(q.piv[0]) : 0; } }
  // Weight: lean, hips and twist
  let L = p.lean ?? idle.lean ?? 0, hx = (p.x || 0) * .8, hy = legs ? 0 : (p.y || 0), sy = p.sy ?? 1, tw = 0, Y = face, sh = 0, hp = 0, nod = 0, tl = 0; const sq = Math.max(0, 1 - sy) * H;
  if (wind) L *= 1.3; else if (hit) L *= 1.12; if (st === 'hit') { if (v.low) L = 19; hx -= v.low ? 24 : 16; hy += v.low ? 22 : 9; tw = -.8; }
  if (legs) { const k = c.stubby ? .5 : .84; hy += sq * k + (air ? 0 : p.y || 0); sy = sy < 1 ? 1 - (1 - sy) * (c.stubby ? .45 : .2) : sy; }
  if (atk && !air) { const k = clamp(L, -20, 28); hx += k * (legs ? 1.7 : .8); if (legs) hy += Math.abs(k) * .8 + (wind ? 12 : 4); }
  let bk = 0; const ri = W0.react, am = W0.idle; if (st === 'hit') { L *= ri; hx *= ri; }
  if (st === 'idle' || st === 'walk' || st === 'guard' || st === 'crouch') { L += W0.hunch; if (legs) hy += H * W0.low * .12; nod += W0.nod - W0.hunch * .012; }
  if (st === 'idle') { const q = Math.sin(s * 1.05); L += 1.4 * q * am; hx += 5 * q * am; hy += (legs ? H * .003 + 1.8 * am * Math.sin(s * 2.1) : 4.5 * am * Math.sin(s * 2.1)); bk = .018 * W0.roll * q; if (W0.lurch) hx += 5 * W0.lurch * Math.sin(s * 3.3) * Math.sin(s * .7); if (W0.glide) hy += 9 * W0.glide * Math.sin(s * 1.5); Y += .035 * Math.sin(s * 1.05 + 1); sh = -.05 + .05 * Math.sin(s * 1.05 + .4); hp = .04 * q; tl = .03 * Math.sin(s * 1.05 - .7); nod += .03 * am * Math.sin(s * 2.1 - .8); }
  else if (st === 'walk') { const o = Math.cos(step), fwd = vx >= 0 ? 1 : -1; L += 1.4 * Math.sin(step * 2); const down = Math.max(0, Math.cos(step * 2)); if (legs) { const S = H * (run ? .19 : c.stubby ? .11 : .13) * W0.stride, x = S * (1 - 4 * (v.ph % .5)), R = H * c.hip; hy += R - Math.sqrt(Math.max(R * R - x * x, 0)) - H * .004; L *= .6; } else hy += H * .017 + H * .011 * W0.bob * Math.cos(step * 2); hy += H * .022 * W0.thump * down ** 5 - H * .03 * W0.hop * Math.max(0, -Math.cos(step * 2)); bk = sF * W0.roll * .05 * Math.cos(step - .5);
    if (!legs) { L += 5 * W0.glide * fwd; hy += 10 * W0.glide * Math.sin(s * 2.4); bk = .05 * W0.glide * Math.sin(s * 1.9); if (W0.lurch) { const q = Math.sin(t * 5.2), j = Math.max(0, q) ** 2; hx += (26 * j - 8) * W0.lurch * fwd; L += (9 * j - 3) * W0.lurch * fwd; hy += (6 - 12 * j) * W0.lurch; bk = .05 * W0.lurch * Math.sin(t * 2.6); } } Y = face + (fwd > 0 ? .04 : -.05); hp = -sF * o * .11; sh = sF * o * .13 - .03; tl = .03 * Math.sin(step); nod += .03 * W0.bob * Math.sin(step * 2 + 1); hx += 3 * fwd; }
  else if (st === 'guard') { hx -= 9; if (legs) hy *= .62; Y = face - .1; sh = -.12; nod += .16; L = Math.min(L + 13, 9); }
  else if (st === 'crouch') { hy += 2 * Math.sin(s * 2.1); nod -= .08; L += 5; } else if (st === 'crush') { hy += 15 + 8 * Math.sin(t * 7); hx += 12 * Math.sin(t * 5); Y = face - .3 + .4 * Math.sin(t * 4); nod = .3; tl = .2 * Math.sin(t * 5 + 1); }
  else if (st === 'win') { hy += 5 + 5 * Math.sin(t * 6); Y = face - .28 + .26 * Math.sin(t * 1.7); sh = .1 * Math.sin(t * 3); nod = -.12; } else if (st === 'dash') { hx += Math.sign(vx) * 14; hy += H * .03; Y = face + .22 * Math.sign(vx); nod = -.1 * Math.sign(vx); }
  else if (st === 'jump') { Y = face + .04; nod = f.vy < 0 ? -.14 : .16; L += f.vy < 0 ? 3 : 7; sh = .06; } else if (st === 'hit') { Y = v.low ? face + .02 : face - .42 * ri; sh = v.low ? .1 : -.24 * ri; nod = (v.low ? .2 : -.42) * Math.min(1.2, ri); tl = v.low ? .08 : -.12 * ri; } else if (lying) { Y = st === 'fly' ? face - .1 : face + .15; nod = st === 'fly' ? .2 + .15 * Math.sin(t * 9) : -.1; sh = st === 'fly' ? .2 * Math.sin(t * 8) : 0; }
  else if (atk) {
    const su = m.id === 'su'; tw = wind ? -.6 : strike ? .6 : 0;
    let g = !side ? wind ? face - .45 : strike ? face + .12 : face : side < 0 ? wind ? face - .62 : strike ? face + .2 : face + .05 : wind ? face + .22 : strike ? face - .42 : face - .1; if (su && strike) g = face - .1 + .2 * Math.sin(t * 2.2);
    if (kick) { Y = mix(face, g, .8); sh = -(g - face) * .7; } else { Y = mix(face, g, .5); sh = (g - face) * .5; } nod = wind ? .1 : strike ? -.05 : 0;
  }
  if (KP) { const big = W0.thump > .6 ? .8 : 1; L = KP[3] * big; hx = KP[4] + (p.x || 0) * .5; hy = KP[5] * H; sy = 1; Y = face; hp = KP[7]; sh = KP[8]; tl = KP[9]; nod = strike ? .06 : .1; }
  if (v.air && f.y >= -2 && !lying) { v.d.hy = (v.d.hy || 0) + Math.min(900, 240 + Math.abs(v.vy) * .55) * (1 + W0.thump * .35); v.d.lean = (v.d.lean || 0) + 90; v.d.nod = (v.d.nod || 0) + 2.4; } v.air = f.y < -2; if (v.air) v.vy = f.vy;
  spring(v, 'lean', L, w, z, dt); spring(v, 'head', p.head ?? 0, w, z, dt); spring(v, 'hx', hx, w * .9, z, dt); spring(v, 'hy', hy, legs ? st === 'walk' ? 46 : Math.max(18, w * .8) : 14, st === 'walk' && legs ? .85 : .6, dt); spring(v, 'sy', sy, 24, .6, dt); spring(v, 'tw', tw, w * .85, .7, dt); spring(v, 'dent', 0, 34, .24, dt);
  { const su = m && m.id === 'su', k = wind ? 22 : strike ? su ? 9 : 40 : st === 'hit' ? 24 : st === 'win' ? 7 : 12; spring(v, 'yaw', Y, k, .7, dt); spring(v, 'hp', hp, k, .7, dt); spring(v, 'sh', sh, k * .86, .62, dt); spring(v, 'nod', nod, k, .55, dt); spring(v, 'tl', tl, k, .55, dt); spring(v, 'bk', bk, 13, .6, dt); // the head keeps looking at the opponent
    spring(v, 'hd', st === 'hit' && !v.low ? -.25 : lying ? .1 : clamp(face + .1 - v.yaw - v.sh, -.5, st === 'win' ? .15 : .55), 16, .8, dt); if (v.turn >= 1 && walk || Math.abs(v.fy - (face + v.yaw) / 2) > .16) v.stepAt = .16; v.stepAt = (v.stepAt || 0) - dt; if (v.stepAt > 0 || lying || air) spring(v, 'fy', walk ? face + .05 : (face + v.yaw) / 2, 16, .9, dt); }
  const jt = legs && joints(f), lv = jt ? jt.legF.V + jt.rise : 0; v.hy = clamp(v.hy, -H * .12, lv ? Math.min(H * .25, lv * .24) : H * (c.stubby ? .14 : .25)); v.sy = clamp(v.sy, .78, 1.15); v.nod = clamp(v.nod, -.7, .6);

  // Legs: feet stay on the ground and the knees follow, unless the leg is kicking or in the air
  if (legs) {
    const S = H * (run ? .19 : c.stubby ? .11 : .13) * W0.stride; if (walk) v.ph = (v.ph + vx * dt / (4 * S) + 9) % 1;
    { const n = Math.floor(v.ph * 2 + .06) % 2; if (n !== v.step) { v.step = n; if (st === 'walk' && t > .2 && W0.thump > .3 && f.y > -2) { if (!F.quiet) Snd.play('step'); if (!calm) F.shake = Math.max(F.shake, 1.6 * W0.thump); const X = f.x + f.d * (S * Math.sign(vx) + 20); part('smoke', X, -4, rnd(-60, 60), rnd(-40, -10), rnd(.3, .5), 60 * W0.thump, [.26, .24, .28], { add: 0, grow: 110, a: .38 }); } } }
    for (const g of ['F', 'B']) {
      const key = 'leg' + g, ft = v.foot[g], lead = Math.sign(P[key].piv[0]) === 1, kicks = atk && m.hit && m.hit.includes(key); let x = 0, y = 0, tp = 0, n = 1, fast = 24, dz = 0;
      if (walk) { const u = (v.ph + (g === 'F' ? 0 : .5)) % 1, k = Math.max(0, (u - .5) * 2); x = u < .5 ? S * (1 - 4 * u) : S * (2 * k * k * (3 - 2 * k) - 1); y = u < .5 ? 0 : -Math.sin(k * Math.PI) * (lv ? Math.min(H, lv * 2.2) : H) * (run ? .1 : .046 * W0.lift); tp = vx < 0 ? 0 : u < .36 ? 0 : u < .5 ? (u - .36) * 3.4 : mix(.48, -.2, ease(0, .85, k)); n = W0.wide || .74; fast = run ? 60 : Math.min(60, 20 + t * 150); if (W0.hop) y -= H * .025 * W0.hop * Math.max(0, -Math.cos(step * 2)); }
      else if (atk) { x = lead ? hx > 0 ? hx * 1.3 : hx * .25 : hx > 0 ? -hx * .3 : hx * .5; if (strike && !lead) tp = clamp(hx * .012, 0, .42); if (KP && !kicks) x -= H * (PLANT[c.id]?.[kn] || 0); } else if (st === 'guard') x = lead ? 12 : -20; else if (st === 'crouch') { x = lead ? 16 : -20; if (!lead) tp = .3; } else if (st === 'hit') { x = lead ? -8 : -40; if (lead) tp = -.2; }
      ft.w ??= 1; spring(ft, 'w', KP && !kicks && TURNED[c.id]?.[kn] !== undefined ? -1 : 1, KP ? 46 : 24, 1, dt); const px = ft.x; spring(ft, 'x', x, fast, .85, dt); spring(ft, 'n', n, 14, 1, dt); spring(ft, 'p', c.stubby ? 0 : tp, walk ? 45 : 22, .9, dt); if (!walk) y = -Math.min(H * .06, Math.abs(ft.x - px) / dt * .07 + Math.abs(v.d.fy || 0) * H * .03 * (v.stepAt > 0 ? 1 : 0)); if (v.turn < 1 && !air) y -= Math.sin(Math.PI * clamp((v.turn - (g === 'F' ? .1 : .35)) / .6, 0, 1)) * H * .045; spring(ft, 'y', y, 55, .9, dt);
      for (const n of [key, key + '2']) {
        const q = P[n], u = v.cur[n]; if (!q) continue; let fa = q.rest, fk = 0, fp = 0, fq = 0, fw = 0, kw = 0, qk = 24, fo = air || lying ? 1 : 0, st2 = 1;
        const to = TOE[c.id] || 0; let ro = kicks && kn === 'J' ? 78 - to : kicks && kn === 'L' ? 20 - to : 0; if (kicks && KP) { fw = 1; kw = 1; qk = wind ? 36 : strike ? 62 : 26; ro = KP[2] - to; const A = aimOf(f, m, key); fa = wind || back ? near(60, KP[0]) : A[0]; fk = wind || back ? KP[1] : A[1]; st2 = strike ? 1 + ((m.h[key]?.[1] ?? 1) - 1) * .55 : 1; }
        else if (kicks && (wind || strike)) { fw = 1; kw = 1; qk = wind ? 34 : 64; if (wind) { fa = near(60, 48); fk = 96; } else { const h = p[key]; fa = dirOf(h) ?? q.rest - 80; st2 = Array.isArray(h) ? h[1] ?? 1 : 1; } }
        else if (lying) { fw = 1; const o = Math.sin(t * 15 + (lead ? 0 : 2)); if (st === 'fly') { fp = lead ? 48 + o * 14 : 12 - o * 14; fq = lead ? -62 : -44; } else { fp = lead ? 40 : 6; fq = lead ? -66 : -10; } fa = mix(90, q.rest, .7); }
        else if (air) { fw = 1; const up = f.vy < -60, tk = W0.tuck; fa = mix(90, q.rest, .5); if (atk) { fp = lead ? 58 : 4; fq = lead ? -84 : -52; } else if (up) { fp = (lead ? 50 : 12) * tk; fq = (lead ? -70 : -46) * tk; } else { fp = lead ? 34 : 6; fq = lead ? -36 : -34; } }
        fa = near(u.fa, fa); spring(u, 'fa', fa, qk, .72, dt); spring(u, 'fk', fk, qk, .75, dt); spring(u, 'fp', fp, 17, .75, dt); spring(u, 'fq', fq, 17, .75, dt); if (kicks && (wind || strike || back)) fo = 0; spring(u, 'ro', ro, strike ? 50 : 30, .9, dt); u.fo = (u.fo || 0) + (fo - (u.fo || 0)) * (1 - Math.exp(-dt * 30)); spring(u, 'kw', kw, 30, .9, dt); u.w += (fw - u.w) * (1 - Math.exp(-dt * (fw ? kicks ? 60 : 26 : 15))); u.s += (st2 - u.s) * (1 - Math.exp(-dt * 40));
      }
    }
  }

  // Arms, weapons, wings and everything that trails behind
  const ax = -vx - v.d.hx * .5, ay = -f.vy; let i = 0;
  for (const key in P) {
    if (key === 'body' || (legs && key.startsWith('leg'))) continue; const q = P[key], u = v.cur[key], soft = SOFT.test(key), stiff = STIFF.test(key), arm = /^arm/.test(key), r = p[key] ?? idle[key], sk = 's' + key[0].toUpperCase() + key.slice(1), up = q.par && /^arm/.test(q.par) ? v.cur[q.par] : null, sd = Math.sign(q.piv[0]) || 1; i++;
    const boing = q.carry && !(mine0(m, atk)); let a = dirOf(r) ?? q.rest, sc = (Array.isArray(r) ? r[1] : null) ?? p[sk] ?? idle[sk] ?? 1, b = Array.isArray(r) ? r[2] || 0 : 0, k = 0; if (key === 'jaw') a = Math.max(a, q.rest + 30 * (v.mo || 0)); const mine = atk && m.hit && (m.hit.includes(key) || m.hit.some(h => c.held?.[h] === key || P[h]?.par === key || P[P[h]?.par]?.par === key));
    if (q.carry) sc *= atk ? 1 : 1 + .05 * Math.sin(s * 2.1 - .6) + (st === 'walk' ? .06 * Math.sin(step * 2) : 0); if (atk && m.w && m.h) { const A = dirOf(m.w[key]), B = dirOf(m.h[key]); if (A !== undefined && B !== undefined) { const e = clamp(B - A, -110, 110), D = near(A, B) - A; if (wind) a -= Math.sign(D) * Math.min(Math.abs(e) * .1, 165 - Math.abs(D)); else if (hold) a += e * .11; } }
    if (c.robe && !atk && /^cloak/.test(key)) a -= sd * clamp(v.hy * .4, 0, 28); // the long sleeves stay above the ground
    if (key === 'maul' && r === idle[key]) a -= v.lean * .9; // stays plumb while the body leans
    a += Math.sin(s * 2.3 + q.piv[0] * .05) * q.sway * (atk ? .2 : 1); b += Math.sin(s * 1.9 + q.piv[1] * .03) * q.bend * (atk ? .5 : 1);
    if (st === 'walk' && !q.par) a += Math.sin(step + (sd < 0 ? Math.PI : 0)) * -(soft ? 3 : 2); if (st === 'idle' && !soft) a += Math.sin(s * 2.1 - .9 - i * .35) * (stiff ? 1.2 : 2);
    if (lying && st === 'fly') a += Math.sin(t * 19 + i * 2) * 12; if (st === 'crush') a += Math.sin(t * 5 + i) * 6;
    const A = u.a * D2R, drag = clamp((Math.cos(A) * ay - Math.sin(A) * ax) * (soft ? .045 : stiff ? .006 : .015), -36, 36) * (mine ? .2 : 1); a += drag;
    const free = arm && !q.par && !P[key.replace('U', 'L')]?.par && !c.carry; if (free) { const back = Math.cos(A) < -.3 && Math.sin(A) < 0 ? 1 : -1; k = back * (wind ? mine ? 40 : 22 : strike && mine ? -3 : strike ? 12 : st === 'guard' ? 30 : st === 'fly' ? 24 + 16 * Math.sin(t * 15 + i) : air ? 16 : 5); if (st === 'walk' || st === 'idle' || st === 'crouch') a += (mix(90, q.rest, .62) - q.rest) * (Math.abs(q.rest - 90) < 75 ? 1 : 0); if (st === 'win') k = (Array.isArray(r) ? r[3] : 0) ?? 0; }

    // In depth: arms swing fore and aft against the legs, elbows close forwards, wings beat; a striking limb turns towards the opponent.
    let pp = 0, qq = 0, ww = 0, ee = 0;
    if (arm || stiff) {
      const o = Math.cos(step) * (sd === sF ? -1 : 1);
      if (atk && (mine || m.h?.[key] !== undefined || m.w?.[key] !== undefined)) ww = wind ? .75 : t < m.st + m.act + m.rec * .55 ? 1 : .3; else if (atk) { pp = wind ? 26 : strike ? -22 : 0; qq = wind ? 30 : 44; }
      else if (st === 'walk') { pp = o * (stiff ? 8 : 24) * W0.arm + 3; qq = 16 + 20 * Math.max(0, Math.cos(step - .35) * (sd === sF ? -1 : 1)) * W0.arm; } else if (st === 'dash') { pp = 32 * sd * Math.sign(vx); qq = 46; } else if (st === 'idle') { pp = 5 + 3.5 * am * Math.sin(s * 2.1 - .5 - sd * .4); qq = 13 + 4 * Math.sin(s * 2.1 - 1.4); }
      else if (st === 'guard') { pp = 18; qq = 26; ww = stiff ? .7 : .25; } else if (st === 'jump') { pp = f.vy < 0 ? 34 : -16; qq = f.vy < 0 ? 22 : 34; } else if (st === 'crouch') { pp = 22; qq = 34; } else if (st === 'hit') { pp = v.low ? 44 : 34; qq = v.low ? 26 : 10; } else if (st === 'fly') { pp = 36 + 18 * Math.sin(t * 13 + i * 2); qq = 24; } else if (lying) { pp = -8; qq = 14; } else if (st === 'crush') { pp = 14; qq = 20; }
      if (!arm) { pp *= .5; qq = 0; } if (up) { pp = up.pt + (up.qt || 0) * (arm ? 1 : 0); ww = Math.max(ww, up.wt); if (arm) qq = 0; } if (c.stubby) qq = 0; u.pt = pp; u.qt = arm ? qq : 0; u.wt = ww; if (P[key.replace('U', 'L')]?.par === key || !arm) { u.qt *= .7; qq = 0; }
    } else if (key.startsWith('wing')) ee = -sd * (.1 + (air || st === 'dash' || walk ? .3 : .16) * Math.sin(s * (air ? 11 : 3.1) + (atk ? 1 : 0))) + (atk ? sd * (wind ? .35 : -.25) : 0); else if (/^cloak/.test(key)) { pp = clamp(-vx * .05 - (st === 'hit' ? -20 : 0) + f.vy * .02, -30, 26); } else if (/^(tent|claw|chain|tail|bat|neck)/.test(key)) { ee = (key === 'neck' ? .02 : .16) * Math.sin(s * 1.7 + i * 1.3); if (mine) { ww = strike ? 1 : .5; ee = 0; } }
    const W = mine && strike ? 64 : (soft ? .62 : stiff ? .95 : 1) * (!atk ? w : wind ? 27 : w * .8), Z = mine && hit ? .62 : soft ? .36 : z, dq = mine && strike ? 60 : atk ? 24 : 13;
    spring(u, 'p', pp, dq, .7, dt); spring(u, 'q', qq, dq, .7, dt); spring(u, 'w', ww, dq, .95, dt); spring(u, 'e', ee, 14, .8, dt);
    spring(u, 'a', near(u.a, a), boing ? 20 : W, boing ? .24 : Z, dt); if (Math.abs(u.a) > 720) u.a -= Math.sign(u.a) * 360; if (boing) spring(u, 's', sc, 21, .2, dt); else spring(u, 's', sc * (mine && hit ? 1.05 : 1), mine || q.carry ? 60 : 24, .8, dt); if (q.carry) u.s = Math.max(.34, u.s); spring(u, 'k', k, mine && strike ? 70 : 24, .68, dt);
    if (arm || stiff) b = 0; b += soft ? drag * .45 - clamp(u.d.a * .035, -26, 26) : stiff || arm ? 0 : -clamp(u.d.a * .008, -9, 9); u.b += (b - u.b) * (1 - Math.exp(-dt * (soft ? 13 : 24)));
  }
  express(f, v, dt); if (atk && m.hit && !Hero.has(f) && t >= m.st * .72 && t < m.st + m.act + .03) sweepTrail(f, m, before, dt);
  if ((st === 'hit' || run) && f.y > -2 && Math.abs(f.vx) > 240 && Math.random() < dt * 34) part('smoke', f.x + rnd(-30, 30), rnd(-14, 2), f.vx * .15, rnd(-90, -20), rnd(.3, .6), rnd(50, 90), [.26, .24, .28], { add: 0, grow: 120, a: .45 });
}
// v.sp is a turn of the whole figure about its own axis: through a sweep or a rising blow, thrown through the air, at its entrance and when it has won.
function twirl(f, v, m, dt) {
  const st = f.st, t = f.t, id = f.c.id, e = (a, b, k) => TAU * ease(a, b, k); let on = true; v.sp ??= 0; if (!Solid.on || calm) { v.sp = 0; return; }
  if (f.show) v.sp = f.show;
  else if (st === 'atk' && m && m.id === 'j4') { if (t > m.st + m.act) on = false; else v.sp = e(0, 1, clamp(t / m.st, 0, 1)); }
  else on = false;
  if (!on && v.sp) { const g = Math.round(v.sp / TAU) * TAU; v.sp += clamp(g - v.sp, -dt * (st === 'atk' ? 26 : 15), dt * (st === 'atk' ? 26 : 15)); if (Math.abs(g - v.sp) < .01) v.sp = 0; } // round to the front again
}
const TURN = .2; // how far into the turn the figure has shown its side and the other hand comes to the front
function flip(f, v) { v.vd = f.d; v.lean *= -1; v.hx *= -1; v.d.lean = -(v.d.lean || 0); v.d.hx = -(v.d.hx || 0); for (const g of ['F', 'B']) { v.foot[g].x *= -1; v.foot[g].d.x = -(v.foot[g].d.x || 0); } }
// Where the body faces during a turn: on to its side, then round to the other opponent.
const turned = (v, y, k) => { const t = clamp(v.turn + k, 0, 1); if (v.vd !== v.dir) return mix(y, 1.32, ease(0, TURN, Math.min(t, TURN))); return mix(-1.32, y, ease(TURN, 1, Math.max(t, TURN))); };
// Where the blow really lands on the picture: the part of the limb that is nearest to the front of the other body.
function contact(at, f, x, y) {
  const m = at.move, o = [0, 0]; if (Hero.has(at) && at.st === 'atk' && m?.hit) return Hero.contact(at, f, x, y); if (F.fast || !at.v || !f.v || at.st !== 'atk' || !m?.hit) return [x, y]; let best = null, D = 1e9; const fx = f.x - at.d * f.c.w * .5, y0 = f.y - f.c.h * (f.st === 'crouch' ? .84 : 1) * (f.st === 'down' ? .3 : 1), out = VIS; if (out) return [x, y];
  enter(at); if (VIS) { for (const h of m.hit) { const key = legKey(at, h), q = at.c.P[at.c.held?.[h] ?? key] || at.c.P[key], n = at.c.held?.[h] ?? key, pts = []; if (q) for (let k = 1; k > .14; k -= .07) pts.push(limbPoint(at, n, mix(q.piv[0], q.tip[0], k), mix(q.piv[1], q.tip[1], k), [0, 0])); else pts.push(tipAt(at, h)); pts.forEach(([X, Y], i) => { const d = Math.abs(X - fx) + Math.max(0, y0 - Y, Y - f.y + 14) * 1.6 + i * 5; if (d < D) { D = d; best = [X, Y]; } }); } leave(at); }
  if (!best || Math.hypot(best[0] - x, best[1] - y) > 280) return [x, y]; return [clamp(best[0], f.x - f.c.w * .8, f.x + f.c.w * .8), clamp(best[1], y0, f.y - 14)];
}
// Several points per frame along the turn of the limb, so that a fast swing leaves a round arc.
function sweepTrail(f, m, before, dt) {
  enter(f); for (const [j, h] of m.hit.entries()) {
    const T = f.trail[h] ??= [], key = toolKey(f, h), q = f.c.P[key], put = (a, b, t) => { const z = T[T.length - 1], y = T[T.length - 2]; if (y && h.startsWith('leg') && Math.hypot(z[0] - a[0], z[1] - a[1]) < 60 && (z[0] - y[0]) * (a[0] - z[0]) + (z[1] - y[1]) * (a[1] - z[1]) < .85 * Math.hypot(z[0] - y[0], z[1] - y[1]) * Math.hypot(a[0] - z[0], a[1] - z[1])) return; if (!z || Math.hypot(z[0] - a[0], z[1] - a[1]) > 7) T.push([a[0], a[1], t, b[0], b[1]]); };
    if (!q || !before[j]) { const a = tipAt(f, h); put([a[0], a[1] - 60], [a[0] - f.d * 10, a[1] + 70], F.clock); continue; }
    const u = f.cur[key], [ka, kk] = h.startsWith('leg') ? ['fa', 'fk'] : ['a', 'k'], now = [u[ka], u[kk], u.s, u.ro || 0], n = clamp(Math.ceil((Math.abs(now[0] - before[j][0]) + (ka === 'fa' ? Math.abs(now[0] + now[1] - before[j][0] - before[j][1]) : 0)) / 9), 1, 10), jt = ka === 'fa' && joints(f)?.[key], fl = jt ? (q.tip[1] - jt.A[1]) * 1.15 : 0, axis = r => { const K = f.v.fr[key] = frameOf(f, key), o = [0, 0]; world(f, K.E[0] + K.d1[0] * r, K.E[1] + K.d1[1] * r, o, K.E[2] + K.d1[2] * r); return o; }; for (let i = 1; i <= n; i++) { f.v.fr = {}; [u[ka], u[kk], u.s, u.ro] = now.map((x, k) => mix(before[j][k], x, i / n)); put(jt ? axis(fl) : limbPoint(f, key, q.tip[0], q.tip[1], [0, 0]), jt ? axis(-jt.t1[2] * .7) : limbPoint(f, key, mix(q.piv[0], q.tip[0], .42), mix(q.piv[1], q.tip[1], .42), [0, 0]), F.clock - dt * (1 - i / n)); } f.v.fr = {};
  } leave(f);
}
const mine0 = (m, atk) => atk && m.hit && m.hit.includes('top');
const toolKey = (f, h) => f.c.held?.[h] ?? legKey(f, h);
// Drawing swaps the engine's pose for the living one.
function enter(f) { const v = f.v; if (!v || VIS) return; v.g0 = f.g; v.c0 = f.cur; v.x0 = f.x; v.d0 = f.d; f.d = v.vd; f.g = { lean: v.lean, head: v.head, x: 0, y: 0, sx: f.g.sx, sy: v.sy, roll: f.g.roll }; f.cur = v.cur; if (F.stop > 0 && f.hurt > 0) f.x += Math.sin(F.clock * 118) * f.hurt * (calm ? .3 : 1); VIS = v; ready(f, v); }
function leave(f) { const v = VIS; if (!v || f.v !== v) return; f.g = v.g0; f.cur = v.c0; f.x = v.x0; f.d = v.d0; VIS = null; }
// ---- The skeleton in depth ----
// Everything is worked out as seen from the ring side: x runs towards the opponent, y down, z towards the viewer.
// A figure stands three quarters turned (c.face); hips, shoulders and head turn by themselves, limbs swing fore and aft.
const FACE = { ecl: .35, cube: .35, robot: .48, skel: .38, witch: .43, tree: .33, k1: .43, k2: .43, k3: .43, gen: .33, abyss: .23, burger: .38, daisy: .23, axe: .43, saber: .49, sniper: .33, sky: .48, rex: .33, forest: .38, thunder: .25, titan: .39, crown: .43, eyes: .28, reaper: .43, dragon: .25, iron: .38, chi: .35, meg: .17, kid: .35, pri: .43, vik: .45, joy: .49, cas: .49 };
const NECK = { robot: .07, burger: .13, cas: .15, joy: .13, k1: .15, k2: .16, k3: .1, witch: .075, kid: 0, meg: 0, eyes: 0, dragon: 0, pri: 0, tree: 0 }; // from the middle of the head down to the neck
const headR = f => Hero.has(f) ? Hero.radius(f) : (NECK[f.c.id] ?? .095) * f.c.h;
function ready(f, v) { // once per drawing: how far each height of the body is turned
  const y = yawOf(f), top = FACE[f.c.id] + .26, SP = SPAN[f.c.id] || [-.95, top], lim = a => v.turn < 1 || f.all ? a : clamp(a - (v.sp || 0), SP[0], SP[1]) + (v.sp || 0), q = v.q, far = v.turn < 1; v.fr = {}; q.y = y; q.hip = lim(y + v.hp); q.sh = lim((far ? turned(v, v.yaw, .1) + (v.sp || 0) : y) + v.sh + v.tw * .1); q.head = (far ? turned(v, v.yaw, .24) + (v.sp || 0) : lim(q.sh + v.hd)) - q.sh; q.fw = .62 - FACE[f.c.id]; q.t = Math.sin((F.clock + f.phase) * 2.1 - .5) * .013;
}
function torsoLive(f, lx, ly, o) {
  const v = VIS, Q = v.q, H = f.c.h, hip = -H * f.c.hip, up = -ly / H, legs = f.c.legs, s = (hip - ly) / H, hi = clamp(s / .4, 0, 1), k = legs ? ease(-.1, .12, s) * (.62 + .5 * clamp(s / .5, 0, 1)) : clamp(up / f.c.hip, 0, 1);
  const hx = lx - f.c.headL[0], hy = ly - f.c.headL[1], q = Math.max(0, 1 - Math.hypot(hx, hy) / (H * .3)), e = q * q * (3 - 2 * q) * v.head, br = Q.t * hi, R = headR(f);
  let X = lx * (1 + br) + hx * e + (legs ? 0 : -v.d.hx * .035 * (1 - k)), Y = (ly - hip) * (1 + br) + hy * e, Z = Q.t * hi * H * .5;
  if (R && hy < R * 1.3) { // the head nods, tilts and turns on the neck
    const w = (1 - ease(R * .85, R * 1.3, hy)) * (1 - ease(R * 1.9, R * 2.7, Math.abs(hx))); if (w > 0) { const nx = f.c.headL[0], ny = f.c.headL[1] + R - hip, t = v.tl * w, n = v.nod * w, d = Q.head * w; let a = X - nx, b = Y - ny; const ct = Math.cos(t), st = Math.sin(t); [a, b] = [a * ct - b * st, a * st + b * ct]; Z -= b * Math.sin(n); b *= Math.cos(n); const cd = Math.cos(d), sd = Math.sin(d); X = nx + a * cd + Z * sd; Z = Z * cd - a * sd; Y = ny + b; }
  }
  if (f.c.robe && Y > 0 && v.hy > 0) { const g = clamp((-hip - 6 - v.hy) / (-hip * .8), .35, 1); Y *= g; X *= 1 + (1 - g) * .45 * Math.min(1, Y / 60); Z += (1 - g) * 26 * Math.min(1, Y / 60); } // a long robe folds when she crouches
  if (v.bk) { const a = v.bk * k, x = X; X -= Y * a; Y += x * a; } // rocking from side to side
  const y = mix(Q.hip, Q.sh, legs ? ease(0, .34, s) : ease(.1, .6, up)), c = Math.cos(y), n = Math.sin(y), x = X * c + Z * n; Z = Z * c - X * n;
  const a = v.lean * D2R * k, C = Math.cos(a), S = Math.sin(a), al = x * .94 + Z * .342, cr = Z * .94 - x * .342, A = al * C - Y * S;
  o[0] = A * .94 - cr * .342 + v.hx; o[1] = al * S + Y * C + hip + v.hy - (legs ? joints(f)?.rise || 0 : 0); o[2] = a; o[3] = A * .342 + cr * .94; o[4] = y; if (f.c.id === 'robot' && lx > 0 && !GD.on) guard(f, v, lx, ly, o); return o;
}
const GD = { on: 0, p: [0, 0, 0, 0, 0] };
function guard(f, v, lx, ly, o) { const u = v.cur.legF, sc = f.c.sc, x = lx / sc, y = ly / sc + f.c.foot; if (!u || u.w < .02 || x < 165 || y < 440) return; const g = u.w * clamp(1.05 - Math.sin(u.fa * D2R), 0, 1) * ease(165, 205, x) * ease(440, 530, y); if (!g) return; GD.on = 1; const P = torsoLive(f, 185 * sc, (480 - f.c.foot) * sc, GD.p); GD.on = 0; const t = -g * 1.35, c = Math.cos(t), s = Math.sin(t), X = o[0] - P[0], Y = o[1] - P[1]; o[0] = P[0] + X * c - Y * s; o[1] = P[1] + X * s + Y * c; }
const norm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; a[0] /= l; a[1] /= l; a[2] /= l; return a; }, mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], add3 = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], back3 = (n, z) => { norm3(n); return [-n[0] * z, -n[1] * z, -n[2] * z, n[0], n[1], n[2]]; };
// Limbs turn about the middle of their thickness: how far that lies in front of the picture plane.
const midOf = (f, q) => { if (q.z0 === undefined) { const R = REL[q.tex]?.r, l = window.Solid?.mid?.(q.tex, /^leg/.test(q.tex.split("_")[1]) ? .4 : .2); q.z0 = l !== undefined ? l * f.c.sc : R ? (R[0] + R[1] * .5 - R[2] * .75) * f.c.sc : 0; } return q.z0; };
// A picture plane turned by y and swung forward by p: its x and y axes.
const plane = (y, p, fw) => { const s = Math.sin(p), g = y + fw; return [[Math.cos(y), 0, -Math.sin(y)], norm3([Math.sin(g) * s, Math.cos(p), Math.cos(g) * s])]; };
const onto = (B, a) => { const c = Math.cos(a), s = Math.sin(a); return norm3([B[0][0] * c + B[1][0] * s, B[0][1] * c + B[1][1] * s, B[0][2] * c + B[1][2] * s]); }, sideOf = (n, d) => norm3([-n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1]]);
// Where knee and ankle lie in the pictures of the legs (rear leg, front leg; % of the picture), and how straight each figure stands.
const JOINT = { robot: [56, 42, 48, 76, 36, 42, 48, 76], gen: [58, 42, 35, 77, 42, 37, 36, 82], saber: [50, 43, 28, 75, 40, 37, 42, 78], axe: [54, 43, 31, 75, 46, 43, 69, 75], sniper: [56, 45, 25, 80, 45, 40, 45, 84], burger: [55, 45, 30, 76, 50, 45, 52, 78], sky: [38, 45, 48, 81, 50, 46, 22, 78], rex: [55, 47, 31, 78, 42, 42, 46, 80], forest: [48, 44, 54, 82, 50, 44, 74, 82], thunder: [56, 42, 23, 80, 58, 39, 58, 83], titan: [42, 42, 66, 78, 58, 42, 62, 80], daisy: [42, 48, 75, 82, 62, 48, 66, 84], skel: [49, 46, 49, 88, 51, 46, 51, 88], abyss: [40, 50, 72, 82, 64, 48, 72, 84], eyes: [56, 46, 36, 68, 38, 45, 39, 86], iron: [42, 42, 55, 76, 52, 43, 56, 78], chi: [45, 42, 73, 75, 50, 40, 40, 80], meg: [68, 42, 66, 80, 32, 42, 36, 80], vik: [48, 42, 42, 76, 40, 42, 38, 80], joy: [44, 46, 40, 78, 46, 46, 48, 78], cas: [46, 42, 68, 77, 54, 43, 56, 80], witch: [61, 50, 57, 81, 37, 50, 45, 82] };
// The painted legs are bowed: the middle line of each picture (% of its width, every 5% of its height), taken out when it is drawn.
const BOW = {"robot_legL":[65,64,64,66,67,67,66,65,64,63,61,60,59,57,55,52,49,47,45,40,35],"robot_legR":[30,32,34,34,32,32,34,35,37,39,41,43,46,48,49,51,53,54,56,60,62],"gen_legB":[78,79,80,79,77,73,69,63,59,57,54,52,48,42,37,32,31,30,29,30,32],"gen_legF":[15,16,20,25,28,32,34,33,30,29,30,32,35,38,40,40,40,44,47,50,57],"saber_legB":[83,83,82,79,76,71,64,56,50,47,45,43,39,35,31,27,25,24,23,23,24],"saber_legF":[28,29,28,29,32,35,36,36,35,34,33,33,35,38,39,41,45,49,56,63,70],"axe_legB":[80,80,79,77,74,70,65,59,54,50,46,44,42,37,32,29,28,27,26,24,24],"axe_legF":[19,20,21,23,26,30,35,41,46,50,53,55,58,63,68,71,71,72,74,75,76],"sniper_legB":[85,84,83,80,76,72,67,60,54,51,48,46,41,34,30,28,25,21,20,21,21],"sniper_legF":[21,21,22,23,24,28,35,43,45,44,42,41,43,46,48,50,50,51,54,60,66],"burger_legB":[70,69,68,68,65,61,59,55,50,47,45,43,41,37,32,28,25,22,20,19,18],"burger_legF":[44,40,39,39,39,41,42,44,44,44,44,44,45,47,49,52,53,56,63,72,79],"sky_legB":[37,37,37,35,33,33,35,38,40,38,35,33,34,36,38,39,42,45,50,60,69],"sky_legF":[79,79,77,74,69,64,60,55,50,46,43,41,38,33,29,24,22,21,19,16,15],"rex_legB":[64,67,71,73,73,70,66,62,56,52,50,50,48,44,39,36,34,31,29,27,25],"rex_legF":[22,23,23,23,24,25,29,33,38,42,45,47,49,54,58,61,62,63,65,68,70],"forest_legB":[64,60,59,60,61,61,61,60,57,57,59,61,60,59,57,55,53,50,45,37,27],"forest_legF":[35,35,35,36,38,39,41,43,47,52,55,57,59,62,66,69,71,73,75,76,76],"thunder_legB":[85,84,82,79,76,72,68,63,57,51,47,44,42,40,40,40,40,40,40,40,40],"thunder_legF":[19,19,21,24,28,33,41,49,54,55,54,54,54,55,57,59,61,63,65,67,69],"titan_legB":[29,29,29,30,32,35,39,42,44,47,50,53,55,58,61,64,65,67,68,71,73],"titan_legF":[63,63,64,64,65,65,61,58,58,60,63,65,65,63,61,60,57,53,47,38,28],"daisy_legB":[32,30,28,28,29,31,31,31,34,39,44,49,53,57,62,69,74,78,78,76,75],"daisy_legF":[82,80,76,74,73,74,77,78,78,76,75,75,75,74,73,72,71,70,69,68,69],"skel_legB":[51,51,49,48,47,45,44,44,45,46,47,47,47,47,47,47,47,47,50,52,52],"skel_legF":[45,47,50,52,53,54,56,56,55,54,53,53,53,53,53,53,54,53,50,47,48],"abyss_legB":[33,33,32,31,30,31,32,33,34,38,43,48,52,57,63,70,76,79,79,77,76],"abyss_legF":[72,70,69,68,69,72,74,74,73,71,71,71,70,69,68,67,66,66,64,62,60],"eyes_legB":[73,73,73,73,72,72,73,71,67,61,55,50,46,42,37,33,30,28,27,26,26],"eyes_legF":[32,32,32,33,33,33,33,33,35,37,37,38,38,39,39,39,39,39,39,39,39],"iron_legB":[35,33,30,30,31,33,35,38,42,45,48,49,50,53,57,58,58,60,62,63,60],"iron_legF":[80,80,79,77,77,76,76,75,74,72,67,61,58,57,56,54,53,50,46,43,43],"chi_legB":[16,16,17,18,19,24,34,42,44,45,47,49,58,67,70,72,73,74,75,76,76],"chi_legF":[79,79,78,77,76,73,67,62,60,59,57,56,54,49,43,39,38,37,37,37,37],"vik_legB":[54,54,54,56,58,58,55,52,49,48,47,45,43,41,39,37,35,31,27,24,22],"vik_legF":[39,39,39,38,37,36,35,35,35,34,33,33,35,36,38,40,44,49,58,70,77],"joy_legB":[46,52,57,56,50,50,49,48,46,45,44,42,41,40,39,39,39,38,35,32,30],"joy_legF":[44,44,42,39,36,36,37,39,41,42,42,41,40,40,40,40,41,45,52,62,69],"cas_legB":[27,27,27,27,27,30,36,43,46,48,51,53,55,58,61,64,66,67,69,71,71],"cas_legF":[60,59,58,59,63,64,61,59,56,55,56,57,57,55,53,51,48,45,40,32,25],"witch_legB":[66,66,66,66,66,66,66,67,67,66,65,65,63,62,61,58,55,52,45,32,22],"witch_legF":[37,37,37,38,38,38,38,38,38,38,39,39,40,41,42,43,45,48,55,65,73],"dragon_legB":[23,23,22,22,23,23,24,25,25,27,37,51,58,60,62,64,63,62,61,61,61],"dragon_legF":[83,82,81,77,70,61,50,43,39,40,42,44,45,45,45,45,45,45,45,45,45],"meg_legB":[43,47,49,50,52,55,56,58,65,69,67,64,60,58,57,59,62,64,66,67,67],"meg_legF":[56,53,51,50,47,45,43,41,34,31,32,36,39,42,42,40,38,36,34,33,33]}, BOWED = {};
const STRAIGHT = { dragon: .95 };
function joints(f) { // the painted legs may be bent: measured here once, so that they can be straightened and then bent in depth
  const c = f.c, J = JOINT[c.id], ax = RIG[c.id].axis, H = c.h; if (c.jt !== undefined) return c.jt; if (!J || c.stubby) return c.jt = null;
  const o = { rise: 0 }, ex = STRAIGHT[c.id] || .993; let r = 0; const n = c.P.legF2 ? 4 : 2;
  ['legB', 'legF', 'legB2', 'legF2'].filter(k => c.P[k]).forEach(key => {
    const q = c.P[key], b = q.b, i = q.tex === c.P.legF.tex ? 1 : 0, at = (x, y) => [(b[0] + (b[2] - b[0]) * x / 100 - ax) * c.sc * q.m, (b[1] + (b[3] - b[1]) * y / 100 - c.foot) * c.sc], K = at(J[i * 4], J[i * 4 + 1]), A = at(J[i * 4 + 2], J[i * 4 + 3]), R = [...q.piv], un = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
    const W = BOW[q.tex], bw = BOWED[c.id] ?? 1; let bow = null; if (W && bw) { // straight from hip to ankle
      { const y = R[1] + (A[1] - R[1]) * .24, f = clamp(((y / c.sc + c.foot) - b[1]) / (b[3] - b[1]) * 20, 0, 19.99), n = f | 0; R[0] = clamp(at(mix(W[n], W[n + 1], f - n), 0)[0], R[0] - H * .06, R[0] + H * .06); }
      bow = []; for (let i = 0; i <= 20; i++) { const t = i / 20, y = R[1] + (A[1] - R[1]) * t, f = clamp(((y / c.sc + c.foot) - b[1]) / (b[3] - b[1]) * 20, 0, 19.99), n = f | 0, m = at(mix(W[n], W[n + 1], f - n), 0)[0]; bow.push((m - mix(R[0], A[0], t)) * bw * ease(0, .3, t) * (1 - ease(.86, 1, t))); }
      K[0] = mix(K[0], mix(R[0], A[0], (K[1] - R[1]) / (A[1] - R[1])), bw);
    }
    const t0 = un(R, K), t1 = un(K, A), L = t0[2] + t1[2], x = (A[0] - R[0]) * .5, V = A[1] - R[1], bi = (a, b) => { const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
    o[key] = { bow, hx: R[0], y0: R[1], y1: A[1], K, A, t0, t1, L, x: R[0] + x, dx: x, V, bk: bi(t0, t1), ba: bi(t1, [0, 1]) }; r += (Math.sqrt(Math.max((ex * L) ** 2 - x * x, V * V)) - V) / n;
  });
  o.rise = clamp(r, 0, H * .055); for (const k in o) if (k !== 'rise') { const j = o[k]; j.g = clamp(Math.hypot(j.V + o.rise, j.dx) / (ex * j.L), .7, 1.15); } return c.jt = o;
}
const HIPIN = { any: [-.065, .035, -.06, .03, 0, .05, .2], forest: [-.065, .062, -.06, .042, 0, 0, 0], robot: [0, .02, 0, .02, 0, .05, .2], axe: [-.05, -.02, -.05, -.01, 0, .05, .2], iron: [-.05, -.02, -.05, -.01, 0, .05, .2], abyss: [-.05, -.02, -.05, -.01, 0, .05, .2] }; // a raised leg comes out of the hip socket: inwards and up, in parts of the height
const SIDE = {"forest": {"legF": 0.05}}; // a leg that stands a little further out, in parts of the height; a kick is left alone
function frameOf(f, key) {
  const v = VIS, q = f.c.P[key], u = f.cur[key], Q = v.q, rest = q.rest * D2R, z0 = midOf(f, q);
  if (f.c.legs && key.startsWith('leg')) {
    const c = Math.cos(Q.hip), s = Math.sin(Q.hip), so = f.c.h * (SIDE[f.c.id]?.[key] || 0) * (1 - u.w), px = (joints(f)?.[key]?.hx ?? q.piv[0]) + so, R = [px * c + v.hx + z0 * s, q.piv[1] + v.hy, z0 * c - px * s], ft = v.foot[key[3]], fy = (v.sp || 0) + (v.turn < 1 ? turned(v, v.fy, key[3] === 'F' ? .12 : -.16) : f.all ? v.fy + (f.spin || 0) : clamp(v.fy + (f.spin || 0), (SPAN[f.c.id] || [-.95])[0], FACE[f.c.id] + .26)), cf = Math.cos(fy), sf = Math.sin(fy), gy = Q.hip + Q.fw, G = [Math.sin(gy), 0, Math.cos(gy)];
    const N = [sf, 0, cf], H0 = [s, 0, c], j = joints(f)?.[key]; { const w = Math.max(u.w, ease(8, 26, Math.abs(v.lean)) * .85); if (w > .01) { torsoLive(f, q.piv[0] * .8, q.piv[1] - f.c.h * .03, TL); const r = f.c.jt?.rise || 0, a = v.lean * D2R * .35, dy = f.c.h * .03; R[0] = mix(R[0], TL[0] - Math.sin(a) * dy + z0 * Math.sin(TL[4]), w); R[1] = mix(R[1], TL[1] + r + Math.cos(a) * dy, w); R[2] = mix(R[2], TL[3] + z0 * Math.cos(TL[4]), w); } }
    if (!j) { // boots without a knee
      const T = [q.tip[0] * cf * ft.n + ft.x + z0 * sf, Math.min(q.tip[1] + ft.y, q.tip[1] + 4), -q.tip[0] * sf * ft.n + (ft.z || 0) + z0 * cf];
      let d = add3(T, R, -1), D = Math.hypot(...d); norm3(d); { const t = Math.hypot(d[0], d[2]); if (t > .45) { const k = ease(.45, 1, t) * .2 + .45; d = [d[0] / t * k, Math.sqrt(Math.max(0, 1 - k * k)) || .1, d[2] / t * k]; norm3(d); D = Math.min(D, Math.max(.72 * q.len, (T[1] - R[1]) / d[1])); } } if (u.w > .01) { d = norm3(mix3(d, onto(plane(mix(Q.hip, 0, u.kw), u.fp * D2R, Q.fw), u.fa * D2R), u.w)); D = mix(D, q.len, u.w); } const s0 = sideOf(H0, d); return { q, u, R, l: clamp(D / q.len, .72, 1.12) * q.len, st: 1, d0: d, s0, n0: back3(cross3(d, s0), z0) };
    }
    R[1] -= f.c.jt.rise; let g = mix(j.g, u.s, u.w); const la = j.t0[2] * j.g, lb = j.t1[2] * j.g, h0 = -j.A[1];
    // the foot as painted, flat on the ground; it tips over the toes or on the heel
    const fm = (ft.w ?? 1) < 0 ? -1 : 1, fw = fy + (fm < 0 ? TURNED[f.c.id]?.A || 0 : 0); let X = [Math.cos(fw) * fm, 0, -Math.sin(fw) * fm], Y = [0, 1, 0], A = [(j.x + so) * cf * ft.n + ft.x + z0 * sf, j.A[1] + Math.min(ft.y, 4), -(j.x + so) * sf * ft.n + (ft.z || 0) + z0 * cf]; const fp9 = ft.p + (fm < 0 ? (TURNED[f.c.id].p || 0) * Math.min(1, -ft.w) : 0), cp = Math.cos(fp9), sp = Math.sin(fp9);
    if (Math.abs(fp9) > .01) { const e = f.c.h * (fp9 > 0 ? .085 : -.025), xg = X[0] * G[0] + X[2] * G[2]; for (let i = 0; i < 3; i++) { const dn = i === 1 ? 1 : 0, gg = G[i] * cp + dn * sp, dd = dn * cp - G[i] * sp; X[i] += xg * (gg - G[i]); Y[i] = dd; A[i] += G[i] * e + dn * h0 - gg * e - dd * h0; } }
    let d = add3(A, R, -1), D = Math.hypot(...d); norm3(d); const most = (la + lb) * 1.05; if (D > most) { A = add3(R, d, most); D = most; } const e = Math.max(0, 1 - D / (la + lb)), k = D / (la + lb) / (1 - e * ease(.02, .14, e)), a = la * k, b = lb * k; D = Math.max(D, (a + b) * .3);
    const x0 = clamp((a * a - b * b + D * D) / (2 * D), -a, a), h = Math.sqrt(Math.max(0, a * a - x0 * x0)), sd = Math.sign(q.piv[0]) * .06, ga = Q.hip * .2, po = [Math.sin(ga) + sd * .4, 0, Math.cos(ga)], pd = po[0] * d[0] + po[2] * d[2], pole = norm3(add3(po, d, -pd)); // the knee goes forwards, never sideways
    let d0 = norm3(add3(d.map(x => x * x0), pole, h)), d1 = norm3(add3(d.map(x => x * D), d0, -a)), s0 = sideOf(H0, d0), s1 = sideOf(norm3([N[0] + H0[0], 0, N[2] + H0[2]]), d1); g *= mix(k, 1, u.w);
    if (u.w > .01) {
      const y = mix(Q.hip, 0, u.kw), fw = mix(Q.fw, .12 - y, u.fo || 0), e0 = onto(plane(y, u.fp * D2R, fw), u.fa * D2R), e1 = onto(plane(y, (u.fp + u.fq) * D2R, fw), (u.fa + u.fk) * D2R); d0 = norm3(mix3(d0, e0, u.w)); d1 = norm3(mix3(d1, e1, u.w)); s0 = sideOf(H0, d0); s1 = sideOf(norm3([N[0] + H0[0], 0, N[2] + H0[2]]), d1); if (Math.abs(u.ro) > .5) { const ro = u.ro * D2R * u.w, rc = Math.cos(ro), rs = Math.sin(ro), R1 = (s, d) => { const n = cross3(d, s); return [0, 1, 2].map(i => s[i] * rc + n[i] * rs); }; s0 = R1(s0, d0); s1 = R1(s1, d1); }
      const [tx, ty] = j.t1, fx = [0, 1, 2].map(i => d1[i] * tx - s1[i] * ty), fy = [0, 1, 2].map(i => d1[i] * ty + s1[i] * tx); X = mix3(X, fx, u.w); Y = mix3(Y, fy, u.w);
    }
    const hi = clamp(1.05 - d0[1], 0, 1) * u.w; { const [sx, sy, ux = .035, uy = -.02, sz = 0] = HIPIN[f.c.id] || HIPIN.any, e = clamp(-d0[1] * 2.2 - .25, 0, 1); R[0] -= f.c.h * mix(sx, ux, e) * hi; R[1] -= f.c.h * mix(sy, uy, e) * hi; R[2] += f.c.h * sz * hi; } norm3(X); norm3(Y); const nf = cross3(X, Y).map(x => x * fm); { const e = Math.max(.4, Math.min(1, Math.abs(ft.w ?? 1))) * (fm < 0 ? TURNED[f.c.id].n || 1 : 1); if (e < 1) X = X.map(x => x * e); } const J = add3(R, d0, j.t0[2] * g), E = add3(J, d1, j.t1[2] * g); return { q, u, R, j, g, hi, hx: HIPIN[f.c.id] || HIPIN.any, l: 1, d0, d1, J, E, X, Y, s0, s1, n0: back3(cross3(d0, s0), z0), n1: back3(cross3(d1, s1), z0), n2: back3(nf, z0), fm, id: f.c.id };
  }
  let R, th, y, N; if (q.par) { const p = v.fr[q.par] ??= frameOf(f, q.par), o = [0, 0, 0]; at3(p, q.at[0], q.at[1], o); R = o; th = p.out; y = p.y0; N = p.N; } else { torsoLive(f, q.piv[0], q.piv[1], TL); R = [TL[0], TL[1], TL[3]]; th = TL[2]; y = TL[4]; N = [Math.sin(y), 0, Math.cos(y)]; }
  const E = mix(y, 0, u.w) + u.e, A = plane(E, u.p * D2R, Q.fw), B = Math.abs(u.q) > .3 ? plane(E, (u.p + u.q) * D2R, Q.fw) : null, NA = norm3(cross3(A[0], A[1])), NB = B ? norm3(cross3(B[0], B[1])) : NA; R = add3(R, N, q.par && /^arm/.test(key) ? midOf(f, f.c.P[q.par]) : z0); if (!q.par && /^arm/.test(key)) { const up = ease(20, 130, Math.abs(u.a - q.rest)) * Math.max(0, .35 - Math.sin(u.a * D2R)) + Math.max(0, u.p) * .003; R[1] -= f.c.h * .02 * up; R[0] += f.c.h * .006 * clamp(u.p / 30, -1, 1); } return { q, u, R, th, N: NB, nA: back3([...NA], z0), nB: back3([...NB], z0), y0: y, out: th + (q.carry ? (u.a - q.rest) * D2R * .55 : 0), A, B, f, key };
}
const SPAN = { kid: [.06, .5], meg: [-.05, .36], dragon: [.02, .24] }; // how far each may turn
const ELBOW = { skel_armF: .23, skel_armB: .27, k1_armU: .3, k1_armM: .26, k3_armU: .36, abyss_armF: .3, abyss_armB: .3, daisy_armF: .28, daisy_armB: .28, axe_armF: .22, sky_armB: .34, rex_armB: .24, thunder_armB: .38, thunder_armF: .32, crown_armB: .16, crown_armF: .16, eyes_armB: .27, eyes_armF: .4, reaper_armB: .42, dragon_armF: .42, dragon_armB: .28, iron_armB: .22, chi_armF: .42, meg_armF: .38, meg_armB: .34, kid_armF: .42, kid_armB: .42, vik_armB: .45, vik_armF: .45 }; // where the painted arms bend
const TL = [0, 0, 0, 0, 0];
function at3(K, lx, ly, o) {
  const q = K.q, c = K.u, rest = q.rest * D2R, ax = Math.cos(rest), ay = Math.sin(rest), vx = lx - q.piv[0], vy = ly - q.piv[1]; let al = vx * ax + vy * ay, cr = vy * ax - vx * ay; const r = al / q.len, rr = Math.hypot(vx, vy) / q.len;
  if (K.st) { al *= K.l / q.len; for (let i = 0; i < 3; i++) { o[i] = K.R[i] + K.n0[i] + K.d0[i] * al + K.s0[i] * cr; o[i + 3] = K.n0[i + 3]; } return o; }
  if (K.j) { // thigh, shin and foot, each in its own painted direction
    const j = K.j, g = K.g; if (j.bow) { const t = (ly - j.y0) / (j.y1 - j.y0) * 20; if (t > 0 && t < 20) { const n = t | 0; lx -= mix(j.bow[n], j.bow[n + 1], t - n); } }
    const W = j.L * (K.w ??= .05 + .1 * Math.min(1.5, Math.acos(clamp(K.d0[0] * K.d1[0] + K.d0[1] * K.d1[1] + K.d0[2] * K.d1[2], -1, 1)))), [ax, ay] = j.t0, [bx, by] = j.t1, kx = lx - j.K[0], ky = ly - j.K[1], fx = lx - j.A[0], fy = ly - j.A[1], u = ease(-W, W, kx * j.bk[0] + ky * j.bk[1]), n = K.fm < 0 ? ease(-W * TURNED[K.id].c - 1, -W * TURNED[K.id].c + 1, fx * j.ba[0] + fy * j.ba[1]) : ease(-W * .7, W * .45, fx * j.ba[0] + fy * j.ba[1]);
    const f9 = K.fm < 0 ? j.L * (TURNED[K.id].s) : 0, wx = lx - j.hx, a9 = (wx * ax + vy * ay) * g, tl = j.t0[2] * g, a0 = K.hi && a9 < 0 ? a9 * (1 - (K.hx[6]) * K.hi) : a9, nr = K.hi ? 1 - (K.hx[5]) * K.hi * (1 - ease(-.1 * tl, .55 * tl, a9)) : 1, c0 = (vy * ax - wx * ay) * nr, a1 = (kx * bx + ky * by) * g, c1 = ky * bx - kx * by;
    for (let i = 0; i < 3; i++) { let x = 0, m = 0; if (u < 1) { x = K.R[i] + K.n0[i] * nr + K.d0[i] * a0 + K.s0[i] * c0; m = K.n0[i + 3] * nr; } if (u) { m = mix(m, K.n1[i + 3], u); x = mix(x, K.J[i] + K.n1[i] + K.d1[i] * a1 + K.s1[i] * c1, u); } if (n) { m = mix(m, K.n2[i + 3], n); x = mix(x, K.E[i] + K.n2[i] + K.X[i] * (K.fm < 0 ? fx - f9 : fx) + K.Y[i] * fy, n); } o[i] = x; o[i + 3] = m; } return o;
  }
  const s = c.s, w = q.carry ? 1 : s < 1 ? s : 1 + (s - 1) * .15; al *= s; cr *= w; const A = K.th + (c.a + c.b * rr ** 1.4) * D2R, ca = Math.cos(A), sa = Math.sin(A); let x = ca * al - sa * cr, y = sa * al + ca * cr; const [e, d] = K.A;
  if (!c.k && !K.B) for (let i = 0; i < 3; i++) { o[i] = K.R[i] + K.nA[i] + e[i] * x + d[i] * y; o[i + 3] = K.nA[i + 3]; } else { // the elbow
    const el = ELBOW[q.tex] || .5, h = q.len * s * el, k = A + c.k * D2R, u = ease(el - .065, el + .065, r), kx = ca * h, ky = sa * h, b = al - h, X = Math.cos(k) * b - Math.sin(k) * cr, Y = Math.sin(k) * b + Math.cos(k) * cr, D = (K.B || K.A)[1]; for (let i = 0; i < 3; i++) o[i + 3] = mix(K.nA[i + 3], K.nB[i + 3], u), o[i] = K.R[i] + mix(K.nA[i] + e[i] * x + d[i] * y, K.nB[i] + e[i] * (kx + X) + d[i] * ky + D[i] * Y, u);
  }
  return o;
}
const P3 = [0, 0, 0, 0, 0, 1];
const limb3 = (f, key, lx, ly, o) => { at3(VIS.fr[key] ??= frameOf(f, key), lx, ly, P3); world(f, P3[0], P3[1], o, P3[2]); if (MOLD) { let x = P3[3], y = P3[4]; const r = f.g.roll; if (Math.abs(r) > .5) { const c = Math.cos(r * D2R), s = Math.sin(r * D2R); [x, y] = [x * c - y * s, x * s + y * c]; } o[3] = x * f.d; o[4] = y; o[5] = P3[5]; } return o; };

// ---- The weight of a blow ----
const POW = { stop: [.045, .07, .105, .165, .27], punch: [.1, .22, .45, .85, 1.25], kick: [3, 6, 13, 26, 38], dim: [0, 0, .12, .6, .85], glow: [.18, .35, .5, .75, .9] };
function buzz(ms) { if (!F.quiet && !F.demo && store.get('buzz', true) && navigator.vibrate && navigator.userActivation?.hasBeenActive) try { navigator.vibrate(ms); } catch { } }
function jolt(f, d, pow, y) { // the body gives way where it was struck
  const v = f.v; f.hurt = [4, 6, 9, 14, 18][pow]; f.fl = calm ? .2 : POW.glow[pow]; if (!v) return; const k = .5 + pow * .3, s = d * f.d, h = (f.y - y) / f.c.h; v.low = h < .5 && f.y > -2; v.px = s * -30; v.py = clamp(y - f.y, -f.c.h, -20); v.dent = s * (16 + 9 * pow); v.d.dent = 0;
  v.d.lean = (v.d.lean || 0) + s * (v.low ? -260 : 420) * k; v.d.head = (v.d.head || 0) - 1.6 * k; v.d.hx = (v.d.hx || 0) + s * 230 * k; v.d.hy = (v.d.hy || 0) + 90 * k; v.d.tw = (v.d.tw || 0) - 9 * k; v.d.nod = (v.d.nod || 0) + (v.low ? 5 : -9) * k; v.d.sh = (v.d.sh || 0) - s * 5 * k; v.d.tl = (v.d.tl || 0) - s * 4 * k;
  for (const n in v.cur) if (!n.startsWith('leg')) { const u = v.cur[n]; u.d.a = (u.d.a || 0) + rnd(-1, 1) * 380 * k + (SOFT.test(n) ? 260 * k : 0) * (Math.random() < .5 ? 1 : -1); u.d.k = (u.d.k || 0) + rnd(-260, 260) * k; }
}
function snap(f) { // the attacker is caught exactly at full stretch
  const v = f.v, m = f.move; if (!v || f.st !== 'atk' || !m.hit) return; for (const h of m.hit) { const e = f.c.held?.[h]; if (e && m.h[e]) v.cur[e].a = mix(v.cur[e].a, near(v.cur[e].a, dirOf(m.h[e])), .7); const u = v.cur[legKey(f, h)], leg = h.startsWith('leg'), AK = leg ? aimOf(f, m, h) : null, a = leg ? AK[0] : dirOf(m.h[h]); if (!u || a === undefined) continue; if (leg) { u.fa = near(u.fa, a); u.a = mix(u.a, near(u.a, a), .8); u.k *= .15; u.fk = mix(u.fk, AK[1], .85); { const K = KICKS[kickOf(f, m)]; if (K) u.ro = mix(u.ro || 0, K.h[2] - (TOE[f.c.id] || 0), .8); } u.w = Math.max(u.w, .9); } else { u.a = mix(u.a, near(u.a, a), .7); u.k *= .2; } }
}
function smash(at, f, x, y, d, pow, col, cut) {
  const c = LIGHT[col] || LIGHT.orange, W = LIGHT.white, s = [.62, .85, 1.15, 1.65, 2.2][pow]; snap(at); [x, y] = contact(at, f, x, y); jolt(f, d, pow, y); sfx((cut ? 'cut' : 'hit') + pow);
  let a = d > 0 ? rnd(-.5, .5) : Math.PI + rnd(-.5, .5); for (const k in at.trail) { const T = at.trail[k], n = T.length; if (n > 1 && Math.hypot(T[n - 1][0] - T[n - 2][0], T[n - 1][1] - T[n - 2][1]) > 8) a = Math.atan2(T[n - 1][1] - T[n - 2][1], T[n - 1][0] - T[n - 2][0]); }
  part('glow', x, y, 0, 0, .15, 270 * s, c, { grow: 260, a: .75 }); part('burst', x, y, 0, 0, .1 + pow * .025, 230 * s, c, { grow: 900, rot: rnd(TAU) }); part('burst', x, y, 0, 0, .08 + pow * .02, 135 * s, W, { grow: 600, rot: rnd(TAU) });
  if (cut) { const r = a + rnd(-.25, .25); part('cut', x, y, 0, 0, .2 + pow * .04, 360 * s, c, { h: .15, rot: r, grow: 1100 }); part('cut', x, y, 0, 0, .17 + pow * .04, 340 * s, W, { h: .055, rot: r, grow: 1100 }); if (pow > 2) part('cut', x, y, 0, 0, .2, 250 * s, W, { h: .05, rot: r + 1.2, grow: 700 }); }
  else part('ring', x, y, d * 160, 0, .22 + pow * .03, 80 * s, W, { w: .5, grow: 1100 * s });
  if (pow > 1) part('ring', x, y, 0, 0, .3 + pow * .04, 60 * s, c, { grow: 1300 * s });
  for (let i = [5, 8, 13, 20, 32][pow]; i--;) { const q = i % 5 === 0 ? a + Math.PI + rnd(-1, 1) : a + rnd(-1, 1) * rnd(.2, 1.1), v = rnd(500, 1500) * (.7 + s * .5); part('streak', x, y, Math.cos(q) * v, Math.sin(q) * v, rnd(.12, .3) + pow * .03, rnd(9, 20) * (.8 + pow * .12), i % 3 ? c : W, { drag: 5, gy: 700 }); }
  const L = LIGHT[f.c.col]; for (let i = [0, 2, 5, 10, 16][pow]; i--;) { const u = d * rnd(80, 760) + rnd(-260, 260), v = rnd(-900, 60); part('shard', x + u * .11, y + v * .11, u, v, rnd(.45, .95), rnd(11, 26) * (.8 + pow * .12), i % 2 ? [.34, .33, .38] : L.map(v => v * .55), { add: 0, gy: 2300, drag: .6, spin: rnd(-16, 16), rot: rnd(TAU) }); }
  if (pow > 1 && f.y > -60) for (let i = pow * 2; i--;) part('smoke', f.x + rnd(-40, 40), rnd(-16, 0), d * rnd(40, 420), rnd(-90, -10), rnd(.4, .8), rnd(70, 120), [.26, .24, .28], { add: 0, grow: 150, a: .5 });
  if (pow > 2 && f.y > -140) { part('crack', f.x, 8, 0, 0, 1.1, 460 * s * .7, [.02, .01, .03], { h: .2, add: 0, u: 1, rot: 0 }); part('ring', f.x, 4, 0, 0, .4, 160, c, { h: .16, grow: 1700, u: 1 }); for (const e of [-1, 1]) for (let i = 4; i--;) part('smoke', f.x + e * 50, -8, e * rnd(260, 760), rnd(-70, -10), rnd(.4, .8), 90, [.3, .27, .3], { add: 0, grow: 170, a: .55, drag: 3 }); }
  F.px = x; F.py = y; if (!calm) { F.punch = Math.max(F.punch, POW.punch[pow]); F.kick += d * POW.kick[pow]; F.dim = Math.max(F.dim, POW.dim[pow]); if (pow > 2) { F.rays = 1; F.raySeed = Math.random() * 99; } }
  UI.bump(f, pow); if (pow) buzz([0, 8, 16, 38, 90][pow]);
}
// Feel fades in real time, more slowly while the blow is frozen.
function settle(dt) { const k = F.stop > 0 ? .35 : 1; F.punch *= Math.exp(-dt * 9 * k); F.kick *= Math.exp(-dt * 15 * k); F.dim *= Math.exp(-dt * 10 * k); F.rays *= Math.exp(-dt * 10 * k); for (const f of F.p) { f.fl = (f.fl || 0) * Math.exp(-dt * 20); if (F.stop <= 0) f.hurt = 0; } }
Object.assign(F, { punch: 0, kick: 0, dim: 0, rays: 0, raySeed: 0, px: 0, py: 0 });

function drawPart(p) { const a = p.a * Math.min(1, p.life / p.max * 1.6); if (p.k === 'streak') GL.line(p.x, p.y, p.x - p.vx * .05, p.y - p.vy * .05, p.s * Math.min(1, p.life / p.max * 1.5), p.c, a, p.add); else GL.fx(p.k, p.x, p.y, p.s * (p.w || 1), p.s * (p.h || 1), p.rot, p.c, a, p.add); }
// The swoosh a striking limb leaves: a sheet between two points of the limb, smoothed over time.
function drawTrail(f, life = .17) {
  const C = LIGHT[f.c.col], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (const k in f.trail) { const T = f.trail[k] = f.trail[k].filter(q => F.clock - q[2] < life); if (T.length < 2) continue; const A = [], B = [];
    const n = T.length; let far = 0; for (let j = 1; j < n; j++) far += Math.hypot(T[j][0] - T[j - 1][0], T[j][1] - T[j - 1][1]); if (far < 30) continue; let run = 0;
    for (let j = 0; j < n; j++) { if (j) run += Math.hypot(T[j][0] - T[j - 1][0], T[j][1] - T[j - 1][1]); const q = [T[Math.max(0, j - 1)], T[j], T[Math.min(n - 1, j + 1)], T[Math.min(n - 1, j + 2)]]; for (let i = 0; i < (j < n - 1 ? 2 : 1); i++) { const u = i / 2, g = k => cr(q[0][k], q[1][k], q[2][k], q[3][k], u), x = g(0), y = g(1), t = mix(T[j][2], q[2][2], u), a = (1 - (F.clock - t) / life) * Math.min(1, run / (far * .5)) * Math.min(1, .15 + (far - run) / 70); A.push([x, y, g(3), g(4), a]); B.push([x, y, mix(x, g(3), .32), mix(y, g(4), .32), a]); } }
    GL.strip(A, C, .85); GL.strip(B, LIGHT.white, .95); }
}
function drawRays(vw, vh) { if (F.rays < .05) return; const n = 26; for (let i = 0; i < n; i++) { const r = Math.sin(i * 91.7 + F.raySeed) * .5 + .5, a = (i + r * .8) / n * TAU, c = Math.cos(a), s = Math.sin(a), R = vw * (.24 + .16 * r), E = vw * .95; GL.line(F.px + c * R, F.py + s * R, F.px + c * E, F.py + s * E, 16 + 34 * r, LIGHT.white, .5 * F.rays * (.4 + r * .6)); } }
// ---- Faces ----
// Where the eyes and the mouth are on each picture, in hundredths of it: eyes [x, y, width, height], the light in them, how they shut
// (1: a lid of skin, 0: the light goes out), mouth [x, upper lip, lower lip, half width, curve, down to the chin, opens by, slant].
const EXPR = {
  ecl: [[[66, 15.4, 2.4, 1], [76, 15.4, 2, 1]], 'orange', 0], cube: [[[78, 47, 5, 4], [90, 46.5, 5, 4]], 'cyan', 0],
  robot: [[[47.4, 15.2, 1.3, .8], [51.9, 15.2, 1.3, .8]], 'green', 0], gen: [[[68.3, 18.5, 2.4, 1.3]], 'cyan', 0], saber: [[[57.5, 19, 2.6, 1.1], [66, 18.8, 1.6, .9]], 'cyan', 0], axe: [[[61.8, 21.8, 2.6, 1], [67.6, 21.5, 2.2, 1]], 'gold', 0],
  sniper: [[[49.8, 23.6, 2, 1.1], [54.4, 23, 1.6, 1.2]], 'green', 0], burger: [[[57.6, 30.2, 4.6, 3.4], [78.3, 32.8, 3.6, 3.3]], 'pink', 1, [67.8, 37.2, 37.2, 5, 0, 5, 4.6, 0], .45], sky: [[[52, 22.8, 4, 1.6], [60.2, 22.8, 4, 1.6]], 'gold', 0], rex: [[[57, 17.8, 3.4, 1.6], [64.3, 17.8, 3.4, 1.6]], 'gold', 0],
  forest: [[[50.8, 17.4, 7.5, 2.8]], 'green', 0], thunder: [[[64.7, 26.2, 4.6, 2.4], [76, 25.4, 2.4, 1.8]], 'cyan', 0], titan: [[[43.4, 15.7, 2.3, .9], [50, 15.6, 2.3, .9]], 'cyan', 0], daisy: [[[18.1, 29.6, 1.7, 1.2], [31.3, 28.3, 1.8, 1.2]], 'red', 1, [26, 32.7, 32.7, 9.5, 0, 4.5, 3.6, -1.3]],
  skel: [[[42.9, 22.2, 4.4, 2.8], [56, 22.2, 4.4, 2.8], [46.3, 18.2, 1.4, 1.2], [53, 18.2, 1.4, 1.2]], 'red', 0, [49.4, 28.9, 35.5, 16, -4.5, 7, 5, 0]], witch: [[[36.8, 18.6, 3.5, 1], [50.9, 17.9, 3.3, 1.1], [41.3, 15, 1.9, 1.5]], 'green', 1, [45.5, 21.3, 22.7, 8.4, -1.2, 3, 2, -.6]],
  tree: [[[52.8, 19.9, 2.4, 2.4], [41, 20, 3, 3]], 'red', 0, [49.6, 27.5, 35.5, 11.5, -3, 5, 3.6, 0]], abyss: [[[25, 27.7, 2.6, 1.1], [17.6, 28.6, 1.6, .9]], 'red', 0], k1: [[[43.7, 29.2, 3.2, 2.2], [56.4, 29.2, 3.2, 2.2], [43.7, 18.6, 1.7, 1.7], [56.3, 18.5, 1.7, 1.7]], 'red', 1, [49.8, 32.6, 39.4, 6, 0, 4, 3.4, 0]],
  k2: [[[40.2, 33.6, 3.6, 2.2], [60, 33.6, 3.6, 2.2], [37.4, 27.7, 2.4, 1.7], [62.8, 27.7, 2.4, 1.7]], 'orange', 1, [50, 39.4, 50.5, 14, 1, 6, 4.8, 0]], k3: [[[40, 25, 3.6, 1.9], [55.7, 25, 3.6, 1.9], [46.5, 19.8, 1.5, 2.6]], 'red', 1, [47.5, 30.5, 35.5, 6.5, 1, 4, 2.6, 0]],
  crown: [[[55, 13.6, 2.3, .8], [63, 13.8, 2.3, .8]], 'red', 0], eyes: [[[65, 37.4, 7, 6], [48.5, 22.5, 4.5, 3], [40, 47, 4, 3], [53, 57.5, 4, 4]], 'red', 1], reaper: [[[43.8, 11, 2.2, 1], [51.3, 11, 1.8, 1]], 'violet', 0], dragon: [[[39.6, 51.4, 7, 5.5], [22, 77, 16, 8, 1]], 'cyan', 0],
  iron: [[[34.7, 33, 2.1, 1.8], [42.4, 32.4, 2.3, 1.8]], 'orange', 0, [38.5, 41, 41, 6.5, -.6, 5, 3.6, 0]], chi: [[[37.6, 35.4, 7, 3.2], [51, 28, 5.4, 2.6], [30.3, 28.9, 5, 2.4], [37.6, 21.5, 4.6, 2.3]], 'pink', 1, [25.5, 39.6, 51, 10, 0, 5, 4.4, 0]], meg: [[[37.2, 28.2, 2.4, 2.1]], 'red', 1],
  kid: [[[8.2, 37.4, 2.6, 4.2], [50.5, 37.8, 5.4, 5.2]], 'blue', 1, [37, 57.2, 66, 26.5, -6, 10, 7.5, 0], .4], pri: [[[46.6, 37, 7.5, 4.6], [71.8, 52.7, 8, 4.4]], 'gold', 1, [46.6, 71, 75.3, 18, -2, 8.5, 6, 0]], vik: [[[37.8, 30.4, 3.4, 1.8], [60.6, 30.4, 3.4, 1.8], [42.4, 27.2, 1.8, .9], [57.5, 27.3, 1.8, .9]], 'red', 0, [50, 42.2, 42.2, 14.5, -1, 6.5, 4.4, 0]],
  joy: [[[28.7, 35.7, 7, 3.6], [68.7, 36.2, 7, 3.6]], 'gold', 0, [47.5, 47.4, 47.4, 21, -2.6, 7, 4.8, 0]], cas: [[[21.8, 43, 9, 2.2], [61, 42.4, 9.5, 2.2]], 'violet', 0, [41, 50.5, 55, 34, 0, 4.6, 3.6, 0]],
};
const FACED = { dragon: 'neck', pri: 'top' }, faced = id => FACED[id] || 'body';
// What the face does: v.mo the mouth, v.eg the light in the eyes, v.li the lids.
function express(f, v, dt) {
  const st = f.st, m = f.move, t = f.t, atk = st === 'atk' && m, su = atk && m.id === 'su', cine = F.cine > 0 && F.cineBy === f, big = atk && (su || /^(sp|spf|sg|hv|up)$/.test(m.id)), on = atk && t > m.st * .55 && t < m.st + m.act + .12, c = F.clock + f.phase * 3;
  let mo = 0, eg = 0, li = 0; const talk = .72 + .28 * Math.sin(c * 21) * Math.sin(c * 8.3);
  if (cine) { mo = 1 - F.cine / CINE > .3 ? talk : .1; eg = 1; } else if (atk) { mo = su ? talk : on ? big ? .9 : .5 : .08; eg = su ? .85 : big ? .55 : .15; li = on ? .12 : .3; }
  else if (st === 'hit') { mo = .6; li = .75; } else if (st === 'fly') { mo = .85; li = .6; } else if (st === 'dead') { mo = .3; li = 1; } else if (st === 'down' || st === 'crush') { mo = .35; li = .7; }
  else if (st === 'guard') li = .4; else if (st === 'win') { mo = t < 1.5 ? .25 + .75 * talk * Math.min(1, t * 4) : .22; eg = t < 1.5 ? .9 : .4; } else if (st === 'dash' || st === 'jump') { li = .15; mo = .12; }
  else { if (f.hp < 250) mo = .16 + .14 * Math.sin(c * 5.5); if (f.meter >= 100) eg = .22 + .12 * Math.sin(c * 6); }
  if ((v.bw = (v.bw ?? 1 + Math.random() * 3) - dt) < .13) { if (v.bw < 0) v.bw = Math.random() < .2 ? .3 : 1.6 + Math.random() * 3.4; else if (st !== 'dead' && eg < .5) li = 1; }
  const k = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r)); v.mo = k(v.mo || 0, mo, 24); v.eg = k(v.eg || 0, eg, 11); v.li = k(v.li || 0, li, 38);
}
const EYE = { on: 0 };
function faceOf(f) { const e = EXPR[f.c.id], v = f.v; if (!e || !v || v.mo === undefined) return null; EYE.e = e; EYE.mo = v.mo; EYE.eg = v.eg * (e[4] || 1); EYE.li = v.li; EYE.c = LIGHT[e[1]]; return EYE; }
// Light that spills out of the eyes. Called while the living pose is in place.
function eyeshine(f, a) {
  const v = f.v, e = EXPR[f.c.id]; if (!VIS || !e || !(v.eg > .12) || a < .9 || Math.cos(yawOf(f)) < .1) return; const c = f.c, n = faced(c.id), q = c.P[n], b = q.b, ax = RIG[c.id].axis, C = LIGHT[e[1]], cine = F.cine > 0 && F.cineBy === f;
  const far = e[0].length > 1 && c.id !== 'dragon' && Math.abs(yawOf(f)) > .18 ? (e[0][0][0] - e[0][1][0]) * (b[2] - b[0]) * q.m * yawOf(f) > 0 ? 0 : 1 : -1; // the eye on the side turned away
  for (const [i, [x, y, w]] of e[0].entries()) { if (i > 1 || (c.id === 'dragon' && i)) break; const lx = (b[0] + (b[2] - b[0]) * x / 100 - ax) * c.sc * q.m, ly = (b[1] + (b[3] - b[1]) * y / 100 - c.foot) * c.sc, r = Math.abs(b[2] - b[0]) * w / 100 * c.sc; let p;
    if (n === 'body') { torso(f, lx, ly, T1); p = world(f, T1[0], T1[1], [0, 0], T1[3]); } else p = limbPoint(f, n, lx, ly, [0, 0]);
    GL.fx('glow', p[0], p[1], 30 + r * 5, 26 + r * 4, 0, C, (i === far ? .12 : .6) * v.eg, 1); if (cine && i !== far) { const u = 1 - F.cine / CINE, s = Math.max(0, 1 - Math.abs(u - .22) / .2); if (s > 0) { GL.fx('glow', p[0], p[1], 420 * s, 16, 0, C, s, 1); GL.fx('glow', p[0], p[1], 240 * s, 7, 0, LIGHT.white, s, 1); GL.fx('spark', p[0], p[1], 90 * s, 90 * s, u * 3, LIGHT.white, .8 * s, 1); } } }
}

// ---- Direction: where the camera goes when it is not simply following the fight ----
const CINE = 1.15, INTRO = 1.3; // seconds: a super's opening, one entrance
const Shot = { mode: '', ep: -1, t: 0, who: null, y: {}, last: '' };
const longIntro = () => S.mode === 'intro' && S.long;
function faceY(f) { enter(f); const p = headAt(f); leave(f); return p; }
// A close view of f: h is how much of its height fits on the screen, up where the eye rests (0 feet, 1 head), side how far it stands from the middle.
function close(f, h, up, side, o = {}) {
  const asp = F.W / F.H, p = faceY(f), H = f.c.h, R = headR(f); let vh = Math.max(H * h, R * 4.6 * Math.min(1, h / .62)); const w = Math.max(vh * asp, (R * 4.4 + H * .28) * Math.max(1, h / .8)); vh = w / asp; const x = mix(f.x, p[0], up) + side * w, y = mix(f.y - H * .3, p[1] + R * .35, up);
  return { x, w, y, z: 1, r: 0, k: 7, ...o };
}
function direct(dt) {
  const s = Shot, m = S.mode; if (m !== s.mode || S.ep !== s.ep) { s.mode = m; s.ep = S.ep; s.t = 0; } s.t += dt; for (const f of F.p) f.orb = f.show = 0; if (calm || m === 'title' || m === 'online' || m === 'select' || m === 'vs' || F.p.length < 2) return null; const t = s.t;
  if (F.cine > 0 && F.cineBy) { const f = F.cineBy, u = 1 - F.cine / CINE; f.orb = u < .5 ? -.16 + .4 * u : .1; const p = faceY(f); F.px = p[0]; F.py = p[1]; if (u > .12) { F.rays = Math.max(F.rays, .62); F.raySeed = Math.floor(F.clock * 22) * 7.3; }
    return u < .5 ? close(f, .6 - .1 * u, 1, f.d * .07, { r: -f.d * 3.2, k: 15, id: 'su1', bars: 1, hide: 1, solo: f }) : close(f, 1.5 - .15 * u, .55, f.d * .1, { r: f.d * 2.4, k: 12, id: 'su2', bars: 1, hide: 1 }); }
  if (longIntro()) for (const i of [0, 1]) if (t < INTRO * (i + 1)) { const f = F.p[i], u = t / INTRO - i, e = ease(0, .62, u); f.orb = mix(-.34, .06, ease(0, .9, u)); f.show = -Math.PI * .86 * (1 - ease(.1, .6, u)); return close(f, mix(.95, .66, e) - .05 * u, mix(.1, .97, e), f.d * .16, { r: -f.d * 1.6 * (1 - e), k: 14, id: 'in' + i, cut: 1, bars: 1, who: f, solo: f }); }
  if (m === 'ko') { const w = S.winner, l = w && w.o; if (!w) return null;
    if (F.slow < .5 && l) { const asp = F.W / F.H, d = Math.abs(w.x - l.x), W = Math.max(clamp(d + 330, asp < 1 ? 480 : 640, 1100), asp * 440); return { x: (w.x * .4 + l.x * .6), w: W, y: (asp < 1 ? -.3 : -.45) * W / asp + Math.min(0, l.y) * .3, z: 1, r: w.d * 3.4, k: 5, id: 'ko', bars: 1 }; }
    if (w.st === 'win') { const u = clamp(w.t / 1.8, 0, 1), e = ease(0, 1, u); w.orb = -FACE[w.c.id] * .75 * e; return close(w, mix(1.45, .78, e), mix(.35, .95, e), w.d * .1, { r: -w.d * 1.4 * (1 - e), k: 6, id: 'win', bars: 1, hide: 1 }); } }
  if (m === 'result') { const w = S.winner; if (!w) return null; w.orb = -FACE[w.c.id] * .75 + .16 * Math.sin(t * .5); const port = F.H > F.W; return port ? close(w, 1.5, .3, 0, { k: 2.5, id: 'res', hide: 1 }) : close(w, 1.02, .8, .2, { k: 2.5, id: 'res', hide: 1 }); }
  return null;
}
function stage(s) { // black bars, the name of who comes in
  F.solo = s && s.solo || null; const id = s ? s.id : ''; if (id === Shot.last) return; Shot.last = id; document.body.classList.toggle('cine', !!(s && s.bars)); document.body.classList.toggle('enter', !!(s && s.who)); document.body.classList.toggle('bare', !!(s && s.hide)); const e = $('who1'); if (!e) return; e.hidden = !(s && s.who);
  if (s && s.who) { const f = s.who; e.className = f === F.p[1] ? 'r' : ''; e.innerHTML = `<b class="f">${f.c.name}</b><span>${f.c.kind}</span><p>${f.c.line}</p>`; restart(e); }
}
function tilt() { const r = F.tilt || 0, t = Math.abs(r) < .06 ? '' : `rotate(${r.toFixed(2)}deg) scale(${(Math.cos(r * D2R) + Math.abs(Math.sin(r * D2R)) * Math.max(F.W / F.H, F.H / F.W) + .004).toFixed(4)})`; if (t !== Shot.css) { Shot.css = t; $('game').style.transform = t; } }
