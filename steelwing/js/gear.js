// Wings, tentacles and weapons cut out of the front illustrations, hung on the 3D bodies.
import * as THREE from 'three';
import { SHEET, PIECE } from './gearmap.js';
const { sin, PI } = Math, geos = {}; let solid, glass;
// How far each drawn piece ripples at its tip; whatever is not listed is stiff.
const FLEX = { dragonWing: 16, mageWing: 24, darkWing: 18, wave: 22, bugWing: 5, bugWing2: 5, vikTent: 16, vikTent2: 16, hoodTent: 18, hoodTent2: 18, armA: 20, armB: 14, armC: 10, armD: 10, armE: 16, armF: 8, armG: 10, armH: 10, armI: 12, rgWing: 3, tentEye: 16, tentBig: 18, spTail: 10, spWing: 16, chBat: 16, chTail: 10, seHorn: 14, seArm: 10, seBlade: 10, tyWing: 18, wiWing: 20, wiLow: 18, wiArm: 8 }, clock = { value: 0 };
export const tickGear = t => { clock.value = t % 3600; };
const ripple = m => { m.onBeforeCompile = s => { s.uniforms.gT = clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aF; uniform float gT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nif(aF>0.){ float q=length(position.xy), o=modelMatrix[3].x+modelMatrix[3].z*1.7; transformed.z+=aF*(sin(q*.021-gT*5.5+o)+.5*sin(q*.037-gT*8.3+position.y*.02+o)); transformed.y+=aF*.3*sin(q*.018-gT*4.1+o); }'); }; m.customProgramCacheKey = () => 'ripple'; return m; };
// Loose things trail behind whoever wears them: a soft spring pulled by speed and by turning.
export function drape(c, t) {
  const p = c.root.position, y = c.root.rotation.y, w = c.dr ||= { t, x: p.x, z: p.z, y, a: 0, va: 0, b: 0, vb: 0 }, dt = Math.min(.05, t - w.t); if (dt <= 0) { if (dt < -.5) w.t = t; return w; } const dx = p.x - w.x, dz = p.z - w.z, far = dx * dx + dz * dz > 4; let dy = y - w.y; dy = Math.atan2(sin(dy), Math.cos(dy)); w.t = t; w.x = p.x; w.z = p.z; w.y = y; if (far) return w;
  const s = sin(y), q = Math.cos(y), lim = (v, m) => Math.max(-m, Math.min(m, v)), f = lim((dx * s + dz * q) / dt / 6, 1.5), r = lim((dx * q - dz * s) / dt / 6, 1.2) + lim(dy / dt / 9, 1);
  w.va += ((f - w.a) * 70 - w.va * 8) * dt; w.a += w.va * dt; w.vb += ((r - w.b) * 70 - w.vb * 8) * dt; w.b += w.vb * dt; const u = c.u.uSw; if (u) u.value.set(-w.b * 85, w.a * 26, -w.a * 135, t % 3600); return w;
}
export function setGear(t) {
  solid = ripple(new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .32, alphaTest: .42, side: THREE.DoubleSide })); glass = ripple(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .92 }));
}
// k: sheet pixels per illustration pixel; bend: how far the outer end curves back
export function piece(n, k = 1, bend = 0, clear = false) {
  const key = n + k + bend; if (!geos[key]) { const [x, y, w, h, rx, ry, f] = PIECE[n], q = k / f, g = new THREE.PlaneGeometry(w * q, h * q, 10, 8).translate((w / 2 - rx) * q, (ry - h / 2) * q, 0), p = g.attributes.position, u = g.attributes.uv, R = Math.max(w, h) * q; for (let i = 0; i < p.count; i++) { u.setXY(i, (x + u.getX(i) * w) / SHEET[0], 1 - (y + (1 - u.getY(i)) * h) / SHEET[1]); p.setZ(i, -((Math.hypot(p.getX(i), p.getY(i)) / R) ** 2) * bend); } g.computeVertexNormals(); const F = new Float32Array(p.count); for (let i = 0; i < p.count; i++) F[i] = (FLEX[n] || 0) * Math.min(1, Math.hypot(p.getX(i), p.getY(i)) / R * 1.1) ** 1.6; g.setAttribute('aF', new THREE.BufferAttribute(F, 1)); geos[key] = g; }
  const m = new THREE.Mesh(geos[key], clear ? glass : solid); m.castShadow = !clear; m.userData.cut = true; return m;
}
// Both sides of a pair: `side` is where the drawing reaches, 1 for the right of the picture and -1 for the left.
function pair(c, part, n, side, [x, y, z], k, bend, open, sway, speed, clear, tilt = 0) {
  c.flap ||= []; for (const s of [1, -1]) { const g = new THREE.Group(), m = piece(n, k, bend, clear); m.scale.x = s * side; m.rotation.z = -s * tilt; g.add(m); g.position.set(s * x, y, z); c.J[part].add(g); c.flap.push({ g, s, open, sway, speed, o: c.flap.length * .35 }); }
}
// a single piece that is drawn on one side and trails behind
function lone(c, part, n, side, [x, y, z], k, bend, open, sway, speed) { c.flap ||= []; const g = new THREE.Group(); g.add(piece(n, k, bend)); g.position.set(x, y, z); c.J[part].add(g); c.flap.push({ g, s: side, open, sway, speed, o: c.flap.length * .35 }); }
export function flap(c, t, k = 1) { const w = drape(c, t); c.live?.(t, k); if (!c.flap) return; const on = c.u.uDis.value < .5; for (const f of c.flap) { const a = sin(t * f.speed - f.o); f.g.visible = on; f.g.rotation.set(-w.a * .1, f.s * (f.open + a * f.sway * k + w.a * .34) - w.b * .22, f.s * a * f.sway * .35 * k - w.b * .1); } }
// Something to hold: the drawing's tip points away from the grip, like the built blades.
export function held(n, k, turn = PI / 2, grip) {
  const g = new THREE.Group(), q = new THREE.Group(), m = piece(n, k); m.rotation.x = PI; q.rotation.y = turn; q.add(m); g.add(q); g.userData.blade = q; if (grip) { const [r, a, b, color] = grip, s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, b - a, 8).translate(0, (a + b) / 2, 0), new THREE.MeshLambertMaterial({ color })); s.castShadow = true; g.add(s); } return g;
}
export function tail(pts, R, color, tip, spikes = 0) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(cv, 26, R, 8), p = g.attributes.position, u = g.attributes.uv, q = new THREE.Vector3(), A = new THREE.Color(color), B = new THREE.Color(tip), C = new THREE.Color(), col = [];
  for (let i = 0; i < p.count; i++) { const k = u.getX(i); cv.getPointAt(k, q); const f = (1 - k * .9) * (1 + .13 * Math.cos(k * 120)); p.setXYZ(i, q.x + (p.getX(i) - q.x) * f, q.y + (p.getY(i) - q.y) * f, q.z + (p.getZ(i) - q.z) * f); C.lerpColors(A, B, Math.max(0, k - .7) / .3); col.push(C.r, C.g, C.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const o = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), m = new THREE.Mesh(g, mat); m.castShadow = true; o.add(m);
  const cone = new THREE.ConeGeometry(R * .34, R * 1.5, 5).translate(0, R * .6, 0), cm = new THREE.MeshLambertMaterial({ color }); for (let i = 0; i < spikes; i++) { const k = .06 + i / spikes * .8, s = new THREE.Mesh(cone, cm), a = cv.getPointAt(k), b = cv.getTangentAt(k); s.position.copy(a); s.position.y += R * (1 - k * .9) * .7; s.rotation.x = Math.atan2(b.y, -b.z) * -1 - .5; s.scale.setScalar(1 - k * .7); s.castShadow = true; o.add(s); } return o;
}
export function wear(kind, c) { // returns nothing; everything hangs on c
  const J = c.J, P = (...a) => pair(c, 'torso', ...a);
  if (kind === 'dragon') P('dragonWing', 1, [26, 250, -85], .9, 120, .42, .34, 2.4);
  if (kind === 'beast') { P('claw', -1, [48, 205, -95], 1.05, -130, .25, .16, 1.9); P('claw2', -1, [60, 130, -100], 1, -120, .3, .18, 2.3); }
  if (kind === 'storm') { P('wave', 1, [95, 95, -110], 1, 60, .25, .1, 1.7, true); P('bugWing', 1, [20, 130, -75], 1.55, 30, .2, .35, 13, true); P('bugWing2', 1, [20, 70, -75], 1.5, 30, .2, .35, 13, true); }
  if (kind === 'viking') { P('vikTent', -1, [50, 75, -70], .8, -60, .25, .14, 2.6); P('vikTent2', -1, [50, 5, -70], .8, -60, .3, .14, 2.2); }
  if (kind === 'mage') P('mageWing', -1, [25, 215, -95], .78, 90, .3, .22, 3.1);
  if (kind === 'hood') { P('hoodTent', 1, [55, 30, -60], .85, -50, .25, .2, 2.2); P('hoodTent2', 1, [55, -30, -60], .85, -50, .3, .2, 1.8); }
  if (kind === 'tree') { // its arms reach out on all four sides: the drawn ones in front, their mirror images behind
    // name, side it is drawn on, height of the root, turn in front, turn behind
    for (const [n, side, y, a, b] of [['armA', 1, 620, -.12, 1], ['armB', -1, 638, -.1, .95], ['armC', -1, 563, -.45, 0], ['armD', -1, 507, -.3, 1.25], ['armE', -1, 446, .1, .8], ['armF', 1, 662, .35, 0], ['armG', 1, 539, -.4, 1.2], ['armH', 1, 491, -.2, 0], ['armI', 1, 450, .15, .75]]) for (const [s, open] of b ? [[side, a], [-side, b]] : [[side, a]]) {
      const g = new THREE.Group(), m = piece(n, .9, open < .5 ? 50 : 70); m.scale.x = s * side; g.add(m); g.position.set(s * 42, y, open < .5 ? 30 : -35); J.torso.add(g); (c.flap ||= []).push({ g, s, open, sway: .13, speed: 1 + (y % 7) * .09, o: c.flap.length * .8 });
    }
  }
  if (kind === 'horned') P('darkWing', 1, [22, 165, -70], 1.25, 90, .2, .22, 2.6, false, .42);
  if (kind === 'azure') P('azWing', 1, [34, 250, -95], 1, 60, .2, .16, 2.8);
  if (kind === 'ranger') P('rgWing', 1, [62, 215, -95], .95, 30, .3, .05, 1.8);
  if (kind === 'duck') P('darkWing', 1, [22, 175, -75], 1.3, 90, .2, .22, 2.6, false, .42);
  if (kind === 'spider') { P('spWing', 1, [40, 170, -60], 1.05, 90, .3, .2, 2.5); lone(c, 'torso', 'spTail', -1, [0, -10, -60], 1, 90, 1.05, .2, 1.6); }
  if (kind === 'chimera') { P('chWing', 1, [40, 225, -95], 1.1, 80, .22, .16, 2.3); P('chBat', -1, [45, 70, -85], 1.05, 70, .35, .22, 2.9); lone(c, 'torso', 'chTail', 1, [0, -20, -70], 1, 90, 1, .2, 1.7); }
  if (kind === 'prophet') { P('tentEye', 1, [95, 330, -75], 1.1, -30, .25, .16, 1.6); P('tentBig', 1, [95, 355, -45], 1, 50, .25, .18, 1.9); }
  if (kind === 'seer') { P('seHorn', 1, [105, 320, -60], 1.1, 40, .2, .12, 1.7, true); P('seArm', 1, [105, 250, -45], 1.1, 30, .15, .2, 2.1); P('seBlade', 1, [120, 70, -55], 1.15, 30, .2, .2, 1.9, true); }
  if (kind === 'tyrant') { // the two horns are watchful: they lean this way and that, each in its own time
    P('tyWing', 1, [30, 105, -95], .92, 80, .3, .2, 2.2); for (const s of ['R', 'L']) J['horn' + s].rotation.order = 'YXZ';
    const st = new THREE.MeshLambertMaterial({ color: 0x3a2c4c }), am = new THREE.MeshLambertMaterial({ color: 0x8a4ad8, emissive: 0x5a1ab0, emissiveIntensity: .5, flatShading: true }), lid = new THREE.Mesh(new THREE.BoxGeometry(186, 8, 184), st); lid.position.y = 226; J.head.add(lid); // what the crown stands on, and what grows inside it
    for (const [x, z, h, r, a] of [[0, -6, 78, 24, 0], [34, 16, 52, 17, -.3], [-36, 10, 58, 18, .28], [14, -40, 46, 16, -.1], [-20, 42, 36, 14, .15]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5).translate(0, h / 2, 0), am); m.position.set(x, 222, z); m.rotation.set(z * .005, x, a); m.castShadow = true; J.head.add(m); }
    c.live = (t, k) => { for (const [q, s] of [['R', -1], ['L', 1]]) J['horn' + q].rotation.set(sin(t * 1.3 * k + s) * .05, sin(t * .9 + s * 1.7) * .07, sin(t * 1.1 * k + s * .8) * .05); };
  }
  if (kind === 'witch') { P('wiWing', 1, [50, 320, -105], 1.25, 90, .25, .24, 2.7); P('wiLow', 1, [60, 240, -110], 1.25, 80, .35, .22, 2.4); P('wiArm', 1, [110, 330, -50], 1.1, 20, .15, .1, 1.8); }
  if (kind === 'blade') { const s = piece('bladeShield', .86, 30); s.position.set(34, -110, 62); s.rotation.y = .3; J.foreL.add(s); }
  if (kind === 'toy') { const f = piece('flower', 1); f.position.set(16, -185, 30); f.rotation.x = .9; J.foreL.add(f); }
  if (kind === 'silver') { const s = piece('shield', .56, 30); s.position.set(30, -118, 58); s.rotation.y = .3; J.foreL.add(s); }
}
