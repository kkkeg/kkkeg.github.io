'use strict';
// 캐릭터·소총 모델과 피격 판정
function partGeo(list) {   // [도형, x, y, z, 색, 회전x, 회전y, 회전z]
  const b = new Batch(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  for (const [g, x, y, z, c, rx = 0, ry = 0, rz = 0] of list) b.geo('p', g, m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one), c);
  const B = b.b.p, o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); o.setIndex(B.i);
  return o;
}
const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cy = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const rb = (w, h, d, r = .05) => {   // 모서리가 둥근 상자
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const b = Math.min(r * .6, d / 3), g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelSize: b * .5, bevelThickness: b, bevelSegments: 2, curveSegments: 3, steps: 1 }); g.translate(0, 0, -(d - b * 2) / 2); return g;
};
let bodyMat = null;
const getBodyMat = () => bodyMat ??= new THREE.MeshLambertMaterial({ vertexColors: true });

// 총구가 -z를 향한다. 원점은 손잡이 부근
function rifleGeo() {
  const W = '#a56c3d', M = '#4b5258', S = '#343a3f', H = Math.PI / 2;
  return partGeo([
    [rb(.052, .12, .3, .02), 0, -.045, .3, W, -.09], [rb(.056, .13, .02, .02), 0, -.06, .455, '#22201f', -.09], [rb(.05, .06, .5, .02), 0, -.02, -.14, W], [rb(.045, .12, .05, .015), 0, -.09, .11, W, .35],
    [rb(.046, .05, .32, .012), 0, .025, -.02, M], [cy(.014, .018, .72), 0, .028, -.52, M, H], [cy(.024, .024, .1), 0, .028, -.9, S, H], [bx(.034, .09, .1), 0, -.085, -.05, S],
    [cy(.024, .024, .24, 14), 0, .1, 0, S, H], [cy(.036, .025, .09, 14), 0, .1, -.16, S, H], [cy(.036, .036, .03, 14), 0, .1, -.215, S, H], [cy(.031, .025, .07, 14), 0, .1, .15, S, H], [bx(.014, .05, .03), 0, .065, -.07, S], [bx(.014, .05, .03), 0, .065, .07, S], [cy(.014, .014, .05), .03, .1, 0, S, 0, 0, H], [cy(.014, .014, .04), 0, .13, 0, S],
    [cy(.03, .03, .004, 16), 0, .1, -.232, '#7fb8d8', H],
  ]);
}
const boltGeo = () => partGeo([[cy(.011, .011, .13), 0, 0, 0, '#c9cdd0', Math.PI / 2], [cy(.007, .007, .06), .03, -.012, .05, '#c9cdd0', 0, 0, 1.2], [new THREE.SphereGeometry(.014, 8, 6), .058, -.024, .05, '#22262a']]);

let charGeo = null;
function getCharGeo() {
  if (charGeo) return charGeo;
  const mk = t => {
    const C = TEAM[t].color, D = TEAM[t].dark, K = '#2b2f36', SK = '#f0c39c', P = ['#4a5160', '#5b4a44', '#5a5340', '#46405c'][t];
    return {
      torso: partGeo([[rb(.42, .5, .25, .09), 0, .28, 0, C], [rb(.44, .12, .27, .05), 0, .06, 0, D], [bx(.05, .4, .27), -.12, .3, 0, '#f4f1e8'], [bx(.05, .4, .27), .12, .3, 0, '#f4f1e8'], [rb(.32, .38, .16, .06), 0, .3, .2, K], [rb(.24, .16, .06, .03), 0, .22, .3, D], [new THREE.TorusGeometry(.11, .045, 6, 12), 0, .55, .01, D, Math.PI / 2]]),
      head: partGeo([[rb(.23, .25, .24, .08), 0, 0, 0, SK], [rb(.255, .13, .27, .06), 0, .095, .01, C], [bx(.21, .022, .13), 0, .05, -.18, D], [cy(.02, .02, .02, 8), 0, .165, 0, D], [bx(.035, .035, .02), -.055, -.005, -.123, '#22201f'], [bx(.035, .035, .02), .055, -.005, -.123, '#22201f'], [rb(.245, .17, .16, .05), 0, -.02, .062, '#2c211b'], [bx(.03, .03, .025), 0, -.045, -.13, '#e2ad85']]),
      thigh: partGeo([[rb(.17, .44, .19, .06), 0, -.2, 0, P]]), shin: partGeo([[rb(.15, .4, .17, .05), 0, -.17, 0, P], [rb(.16, .1, .29, .04), 0, -.36, -.05, '#efece4'], [bx(.165, .035, .3), 0, -.405, -.05, C]]),
      arm: partGeo([[rb(.12, .32, .13, .045), 0, -.14, 0, C], [bx(.125, .04, .135), 0, -.2, 0, '#f4f1e8']]), fore: partGeo([[rb(.105, .28, .11, .04), 0, -.12, 0, C], [rb(.1, .1, .1, .035), 0, -.28, 0, K]]),
    };
  };
  return charGeo = { t: TEAM.map((_, t) => mk(t)), rifle: rifleGeo() };
}
let glintTex = null;
class Avatar {
  constructor(scene, team) {
    const G = getCharGeo(), g = G.t[team], m = getBodyMat(); this.scene = scene; this.team = team;
    const mesh = (geo, parent, x, y, z) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.position.set(x, y, z); parent.add(o); return o; };
    this.root = new THREE.Group(); this.fall = new THREE.Group(); this.root.add(this.fall);
    this.hip = new THREE.Group(); this.hip.position.y = .82; this.fall.add(this.hip); this.torso = mesh(g.torso, this.hip, 0, 0, 0); this.head = mesh(g.head, this.torso, 0, .74, 0);
    this.legs = [-1, 1].map(s => { const a = mesh(g.thigh, this.hip, s * .105, .02, 0), b = mesh(g.shin, a, 0, -.41, 0); return { a, b, s }; });
    this.gun = new THREE.Group(); this.gun.position.set(.08, .56, -.2); this.torso.add(this.gun); const r = mesh(G.rifle, this.gun, 0, 0, 0); r.scale.setScalar(1.12);
    this.arms = [-1, 1].map(s => { const a = mesh(g.arm, this.torso, s * .25, .48, 0), b = mesh(g.fore, a, 0, -.27, 0); return { a, b, s }; });
    glintTex ??= canvasTex(128, 128, c => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.12, 'rgba(255,255,255,.9)'); q.addColorStop(.35, 'rgba(210,235,255,.25)'); q.addColorStop(1, 'rgba(200,230,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); c.fillStyle = 'rgba(255,255,255,.8)'; for (const v of [0, 1]) { c.beginPath(); v ? (c.moveTo(0, 64), c.lineTo(64, 61), c.lineTo(128, 64), c.lineTo(64, 67)) : (c.moveTo(64, 14), c.lineTo(67, 64), c.lineTo(64, 114), c.lineTo(61, 64)); c.fill(); } }, false);
    this.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); this.glint.visible = false; scene.add(this.glint);
    scene.add(this.root); this.c = 0; this.ph = 0; this.dead = 0; this.kick = 0;
  }
  // 손목 위치에 팔을 맞춘다 (2관절)
  static ik(arm, tx, ty, tz) {
    const { a, b } = arm, dx = tx - a.position.x, dy = ty - a.position.y, dz = tz - a.position.z, L1 = .27, L2 = .28, d = clamp(Math.hypot(dx, dy, dz), .1, L1 + L2 - .005);
    const k = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), e = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    const dir = Avatar._v.set(dx, dy, dz).normalize(); a.quaternion.setFromUnitVectors(Avatar._down, dir); a.rotateX(-k); b.rotation.set(Math.PI - e, 0, 0);
  }
  update(dt, e, camPos) {
    this.c = damp(this.c, e.crouch ? 1 : 0, 12, dt); const c = this.c;
    this.root.position.set(e.x, e.y, e.z); this.root.rotation.y = e.yaw;
    const sp = Math.hypot(e.mvx || 0, e.mvz || 0); this.ph += dt * (4 + sp * 1.5); const w = clamp(sp / 4, 0, 1);
    this.hip.position.y = lerp(.82, .185, c) + Math.abs(Math.sin(this.ph)) * .035 * w; this.torso.rotation.x = lerp(-.04, -.12, c);
    for (const L of this.legs) { const sw = Math.sin(this.ph + (L.s > 0 ? Math.PI : 0)) * .65 * w; L.a.rotation.x = lerp(sw, L.s > 0 ? 1.75 : 1.45, c); L.b.rotation.x = lerp(-Math.max(0, -sw) * 1.3 - .05 * w, L.s > 0 ? -1.9 : -2.5, c); }
    const aim = e.pitch - this.torso.rotation.x; this.head.rotation.x = clamp(aim, -.9, .9); this.kick = damp(this.kick, 0, 9, dt);
    const low = e.reload || (w > .5 && !e.scoped) ? 1 : 0; this.low = damp(this.low || 0, low, 9, dt);
    this.gun.rotation.set(aim - this.low * .55 + this.kick * .12, this.low * .5, 0); this.gun.position.set(.07, lerp(.6, .42, this.low), -.24 + this.kick * .05);
    const q = this.gun.quaternion, p = this.gun.position, v = Avatar._w;
    v.set(.02, -.1, .13).applyQuaternion(q).add(p); Avatar.ik(this.arms[1], v.x, v.y, v.z); v.set(0, -.05, -.26).applyQuaternion(q).add(p); Avatar.ik(this.arms[0], v.x, v.y, v.z);
    if (e.alive) { this.dead = 0; this.fall.rotation.set(0, 0, 0); this.fall.position.y = 0; }
    else { this.dead = Math.min(1, this.dead + dt * 1.9); const k = this.dead * this.dead * (3 - 2 * this.dead); this.fall.rotation.set(k * 1.5, 0, k * .25); this.fall.position.y = k * .14; }
    // 조준경 반사광: 나를 겨눈 상대는 반짝인다
    let g = 0;
    if (e.scoped && e.alive && camPos) {
      const d = dirOf(e.yaw, e.pitch), ey = e.y + lerp(1.6, .95, c), x = camPos.x - e.x, y = camPos.y - ey, z = camPos.z - e.z, l = Math.hypot(x, y, z) || 1, dot = (d.x * x + d.y * y + d.z * z) / l; g = clamp((dot - .965) / .03, 0, 1);
      this.glint.position.set(e.x + d.x * .55, ey + d.y * .5, e.z + d.z * .55); this.glint.scale.setScalar((.5 + g * .9) * (1 + Math.sin(performance.now() * .02) * .1)); this.glint.material.opacity = g;
    }
    this.glint.visible = g > .02 && this.root.visible;
  }
  dispose() { this.scene.remove(this.root, this.glint); this.glint.material.dispose(); }
}
Avatar._v = new THREE.Vector3(); Avatar._w = new THREE.Vector3(); Avatar._down = new THREE.Vector3(0, -1, 0);

const STAND_H = 1.75, CROUCH_H = 1.12, eyeH = c => lerp(1.6, .95, c);
// 광선과 캐릭터 판정: {t, part} (2 머리, 1 몸통, 0 다리)
function hitBody(o, d, e, max) {
  const c = e.crouch ? 1 : 0, hy = e.y + lerp(1.56, .92, c); let best = null;
  const ex = o.x - e.x, ez = o.z - e.z, rough = ex * d.x + ez * d.z + (o.y - e.y - .9) * d.y; if (rough > 0) return null;
  { const y = o.y - hy, B = ex * d.x + y * d.y + ez * d.z, D = B * B - (ex * ex + y * y + ez * ez - .17 * .17); if (D > 0) { const t = -B - Math.sqrt(D); if (t > 0 && t < max) best = { t, part: 2 }; } }
  const s = Math.sin(-e.yaw), k = Math.cos(-e.yaw), lx = ex * k + ez * s, lz = -ex * s + ez * k, dx = d.x * k + d.z * s, dz = -d.x * s + d.z * k;
  const box = (hx, y0, y1, hz, part) => {
    let a = 0, b = best ? best.t : max; for (const [p, v, l, h] of [[lx, dx, -hx, hx], [o.y - e.y, d.y, y0, y1], [lz, dz, -hz, hz]]) { if (Math.abs(v) < 1e-9) { if (p < l || p > h) return; continue; } let m = (l - p) / v, n = (h - p) / v; if (m > n) [m, n] = [n, m]; a = Math.max(a, m); b = Math.min(b, n); } if (a < b) best = { t: a, part };
  };
  box(.25, lerp(.82, .36, c), lerp(1.4, .8, c), .2, 1); box(.2, 0, lerp(.82, .36, c), lerp(.16, .32, c), 0);
  return best;
}
