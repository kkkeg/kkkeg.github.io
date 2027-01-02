// The modules that live beside the hero instead of in the sword: blades that circle, a drone, mines, fire left behind by a
// dash, the blow that shakes the ground and the spare battery. Friends' heroes only show them (`float`), their own page
// does the hitting (`work`).
import * as THREE from 'three';
import { halo } from './world.js';
import { sfx } from './sound.js';
const { sin, cos, PI, min, max, atan2, hypot, random } = Math;
let bladeG, bodyG, ringG, mineG; const steel = () => new THREE.MeshLambertMaterial({ color: 0xe6ecf2 });
function disc() { // a throwing blade with teeth like a saw
  if (!bladeG) { const s = new THREE.Shape(), n = 9; for (let i = 0; i < n; i++) { const a = i * PI * 2 / n, p = (r, t) => [cos(a + t) * r, sin(a + t) * r]; if (!i) s.moveTo(...p(.34, 0)); s.lineTo(...p(.54, .12)); s.lineTo(...p(.36, .46)); s.lineTo(...p(.34, PI * 2 / n)); } s.holes.push(new THREE.Path().absarc(0, 0, .13, 0, PI * 2, true)); bladeG = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .02, bevelSegments: 1, curveSegments: 8 }).rotateX(-PI / 2); }
  const g = new THREE.Group(), q = new THREE.Group(), m = new THREE.Mesh(bladeG, new THREE.MeshLambertMaterial({ color: 0x9db4c6, emissive: 0x1a5f9c, emissiveIntensity: .45 })); m.castShadow = true; q.add(m); g.add(q, halo(0xbfe8ff, 1, .5)); return g;
}
function pod() {
  bodyG ||= new THREE.SphereGeometry(.17, 18, 12); ringG ||= new THREE.TorusGeometry(.26, .035, 8, 24).rotateX(PI / 2);
  const g = new THREE.Group(), dark = new THREE.MeshLambertMaterial({ color: 0x2b333d }), eye = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 8), new THREE.MeshBasicMaterial({ color: 0x8dffb0 })); eye.position.z = .14;
  const b = new THREE.Mesh(bodyG, steel()), r = new THREE.Mesh(ringG, dark); b.castShadow = true; g.add(b, r, eye, halo(0x8dffb0, .8, .5)); for (const s of [1, -1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(.2, .03, .12), dark); w.position.set(s * .34, .05, 0); w.rotation.z = s * .35; g.add(w); } const top = new THREE.Mesh(new THREE.ConeGeometry(.1, .16, 10), new THREE.MeshLambertMaterial({ color: 0x1fbf7a, emissive: 0x12a060, emissiveIntensity: .6 })); top.position.y = .2; g.add(top); g.scale.setScalar(1.4); return g;
}
// put on what the hero has now
export function fit(h) {
  const k = h.kit ||= { blades: [], pods: [], fires: [], mines: [], hits: new Map(), a: 0, fireT: 0, mineT: 1, podT: .5, n: 0 }, root = h.c.root, want = (list, n, make) => { while (list.length < n) { const m = make(); list.push(m); root.add(m); } list.forEach((m, i) => { m.visible = i < n; }); };
  k.nb = h.step('orbit', [0, 2, 3, 4]); k.np = h.has('drone') ? h.combo('swarm') ? 2 : 1 : 0; want(k.blades, k.nb, disc); want(k.pods, k.np, pod); k.saw = h.combo('saw');
}
// nothing that was left in a room comes along into the next one
export function unpack(h) { const k = h?.kit; if (!k) return; for (const m of k.mines) h.G.scene.remove(m.m); k.mines.length = k.fires.length = 0; k.hits.clear(); }
export function float(h, dt) {
  const k = h.kit; if (!k) return; k.a += dt * 3.6; const R = k.R = k.saw ? 2.5 : 1.85, s = k.saw ? 1.5 : 1;
  for (let i = 0; i < k.nb; i++) { const a = k.a + i * PI * 2 / k.nb - h.yaw, m = k.blades[i]; m.position.set(sin(a) * R, .95, cos(a) * R); m.scale.setScalar(s); m.children[0].rotation.y -= dt * 16; m.visible = !h.dead; }
  for (let i = 0; i < k.np; i++) { const m = k.pods[i], q = i ? -1 : 1; m.position.set(q * 1.35, 2.5 + sin(h.t * 2.6 + i * 2) * .12, -.25); m.rotation.y = (k.look ?? h.yaw) - h.yaw; m.children[1].rotation.y += dt * 9; m.visible = !h.dead; }
}
const near = (G, x, z, r, f) => { for (const e of [...G.enemies]) if (e.st !== 'die' && e.st !== 'rise' && e.st !== 'sleep' && hypot(e.pos.x - x, e.pos.z - z) < r + e.rad) f(e); };
export function work(h, dt, moving) {
  const k = h.kit, G = h.G; if (!k || h.dead) return; k.n += dt;
  if (k.nb) { const d = h.step('orbit', [0, 7, 10, 13]) * (k.saw ? 1.5 : 1) * h.power; for (let i = 0; i < k.nb; i++) { const a = k.a + i * PI * 2 / k.nb, x = h.pos.x + sin(a) * k.R, z = h.pos.z + cos(a) * k.R; near(G, x, z, k.saw ? .7 : .5, e => { if ((k.hits.get(e) || 0) > k.n) return; k.hits.set(e, k.n + .45); G.damage(e, d, h.pos, 2, 'lite'); sfx('hit'); }); } if (k.hits.size > 40) for (const [e] of k.hits) if (e.gone) k.hits.delete(e); }
  if (k.np && (k.podT -= dt) <= 0) { const e = G.nearest(h.pos, 10); k.podT = e ? h.step('drone', [1, .8, .62, .48]) : .2; if (e) { k.look = atan2(e.pos.x - h.pos.x, e.pos.z - h.pos.z); for (let i = 0; i < k.np; i++) { const q = i ? -1 : 1, x = h.pos.x + cos(h.yaw) * 1.35 * q, z = h.pos.z - sin(h.yaw) * 1.35 * q; G.shoot({ own: true, x, y: 2.3, z, yaw: atan2(e.pos.x - x, e.pos.z - z), v: 18, r: .38, dmg: h.step('drone', [0, 6, 8, 10]) * h.power, T: .8, kind: 'bolt', c: 0x8dffb0 }); } sfx('shot'); } }
  if (h.has('trail')) { const big = h.combo('inferno'), r = big ? 1.5 : .95; if (h.dashT > 0 && (k.dropT = (k.dropT || 0) - dt) <= 0) { k.dropT = .045; k.fires.push({ x: h.pos.x, z: h.pos.z, t: 2.6 }); if (k.fires.length > 26) k.fires.shift(); G.burn(h.pos.x, h.pos.z); }
    if (k.fires.length) { for (const f of k.fires) { f.t -= dt; if (random() < .4) G.fx.spark(f.x + (random() - .5) * r * 1.6, .1, f.z + (random() - .5) * r * 1.6, { c: random() > .5 ? 0xff7a2a : 0xffc24a, v: .4, up: 2.8, g: -1, s: big ? .6 : .42, t: .55 }); } k.fires = k.fires.filter(f => f.t > 0); if ((k.fireT -= dt) <= 0) { k.fireT = .35; const d = h.step('trail', [0, 7, 11, 15]) * (big ? 1.5 : 1) * h.power; for (const e of [...G.enemies]) if (k.fires.some(f => hypot(e.pos.x - f.x, e.pos.z - f.z) < r + e.rad)) G.damage(e, d, { x: e.pos.x, z: e.pos.z + 1 }, 0, 'dot'); } } }
  if (h.has('mine')) {
    k.mineT -= dt; if (k.mineT <= 0 && moving && k.mines.length < h.step('mine', [0, 3, 4, 5])) { k.mineT = h.step('mine', [3, 2.8, 2.3, 1.8]); mineG ||= new THREE.CylinderGeometry(.26, .34, .12, 16); const m = new THREE.Group(), b = new THREE.Mesh(mineG, new THREE.MeshLambertMaterial({ color: 0x3a444f })), l = halo(0xff8a3a, 1, .9); b.position.y = .07; l.position.y = .2; m.add(b, l); m.position.set(h.pos.x, 0, h.pos.z); G.scene.add(m); k.mines.push({ m, l, t: 0 }); }
    for (const q of [...k.mines]) { q.t += dt; const { x, z } = q.m.position; q.l.material.opacity = .45 + .45 * sin(q.t * 7); let go = q.t > 16; if (q.t > .35) near(G, x, z, 1.1, () => { go = true; }); if (!go) continue; k.mines.splice(k.mines.indexOf(q), 1); G.scene.remove(q.m); G.fx.boom(x, .5, z, 0xffa04a, .8); G.fx.ring(x, z, 2.6, 0xffa04a, .35); sfx('boom'); G.shake(.2); let n = 0; near(G, x, z, 2.4, e => { n++; G.damage(e, h.step('mine', [0, 30, 44, 60]) * h.power, { x, z }, 6, true); }); if (n && h.combo('recycle')) { h.heal(4); G.say(h.pos, '+4', '#8dffb0', .9); } }
  }
  if (h.raging && random() < .5) G.fx.spark(h.pos.x + (random() - .5), .3 + random() * 1.2, h.pos.z + (random() - .5), { c: 0xff4a3a, v: .3, up: 2.6, g: -1, s: .32, t: .5 });
}
// the third blow goes into the ground
export function quake(h, real) {
  const G = h.G, r = h.step('quake', [0, 2.6, 3, 3.5]), gun = h.K.gunner, x = h.pos.x + sin(h.yaw) * (gun ? 0 : 1.3), z = h.pos.z + cos(h.yaw) * (gun ? 0 : 1.3);
  const go = (R, q) => { G.fx.crack(x, z, 0xffc27a, R); G.fx.ring(x, z, R, 0xffc27a, .4); G.fx.burst(x, .2, z, 14, { c: 0xc8a888, v: 6, up: 4, s: .34 }); sfx('rumble'); if (!real) return; G.shake(.25); near(G, x, z, R, e => { if (!e.foe && !e.boss) e.slow = max(e.slow || 0, .8); G.damage(e, h.step('quake', [0, 12, 18, 25]) * q * h.power, { x, z }, 6); }); };
  go(r, 1); if (h.combo('after')) G.later.push({ t: .3, f: () => { if (!h.gone) go(r * 1.35, .7); } });
}
// down to nothing: the spare battery starts once in every stage
export function spare(h) {
  const G = h.G; if (!h.has('phoenix') || h.spent || G.coop?.duel || G.tut) return false; h.spent = 1; h.hp = Math.round(h.maxHp * h.step('phoenix', [0, .3, .5, .7])); h.inv = 2.2; const { x, z } = h.pos, big = h.combo('rebirth');
  G.fx.pillar(x, z, 0xffb84a, 4.5); G.fx.ring(x, z, big ? 5 : 3, 0xffb84a, .7, .5); G.fx.burst(x, 1, z, 36, { c: 0xffc24a, v: 7, up: 4, s: .4 }); G.glare(.3); G.buzz('special'); sfx('charge'); G.toast('비상 전원', `체력 ${h.hp}(으)로 다시 일어섰습니다`, 1800);
  if (big) { h.gauge = 100; sfx('boom'); near(G, x, z, 5, e => G.damage(e, 80 * h.power, { x, z }, 10, true)); } return true;
}
