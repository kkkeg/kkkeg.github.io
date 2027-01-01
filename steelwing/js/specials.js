// One finishing move for each character. The caster's own page runs it with real = true and deals the damage;
// every other page in a party or a duel runs the same show with real = false.
import * as THREE from 'three';
import { limbGeo } from './actors.js';
import { sfx } from './sound.js';
import { held } from './gear.js';
import * as more from './specials2.js';
const { sin, cos, min, max, hypot, atan2, abs, random, PI } = Math;
let root, bark;

export function unleash(G, u, real) {
  const core = u.has('core'), F = G.fx, K = u.K, C = K.beam, mul = u.step('core', [1, 1.43, 1.6, 1.8]) * u.step('big', [1, 1.15, 1.22, 1.3]) * (.5 + .5 * K.pow), wide = core ? 1.2 : 1, x0 = u.pos.x, z0 = u.pos.z, yaw = u.yaw; let struck = false;
  const foes = () => (u.peer ? u.foe ? [G.hero] : G.enemies.filter(e => !e.foe) : [...G.enemies]).filter(e => e !== u && !e.dead && e.st !== 'die' && e.st !== 'sleep' && e.st !== 'rise');
  const near = (x, z, r, n = 99) => foes().map(e => [hypot(e.pos.x - x, e.pos.z - z) - (e.rad || .5), e]).filter(q => q[0] < r).sort((a, b) => a[0] - b[0]).slice(0, n).map(q => q[1]);
  const hit = (e, n, from, kb = 3, big = false) => { if (!real) return; if (e.foe) { if (!struck) struck = G.damage(e, 14, from, 3, 'beam'); } else G.damage(e, n * mul, from, kb, big); }; // in a duel a whole move counts once
  const wipe = (x, z, r) => { if (real || u.foe !== true) for (const s of G.shots) if (!s.own && hypot(s.m.position.x - x, s.m.position.z - z) < r) s.dead = true; };
  const at = (t, f) => t ? G.later.push({ t, f: () => { if (!u.gone) f(); } }) : f(), here = () => u.pos;
  const shake = a => G.shake(u.peer ? a * .4 : a), step = (x, z) => { if (!real || u.dead) return; u.pos.x = x; u.pos.z = z; G.bound(u.pos, .55, true); };

  if (more.has(u.id)) return more.run(u.id, { G, u, real, core, F, K, C, mul, wide, x0, z0, yaw, foes, near, hit, wipe, at, here, shake, step });
  if (u.id === 'flame') { // rings of fire roll outwards
    sfx('boom'); for (let i = 0; i < 3; i++) at(i * .17, () => { const r = (2 + i * 1.9) * wide; shake(.5); F.ring(x0, z0, r + 1, C, .45); F.crack(x0, z0, C, r * .8); for (let k = 0, n = 6 + i * 4; k < n; k++) { const a = k / n * 6.283 + i; F.pillar(x0 + sin(a) * r, z0 + cos(a) * r, k % 2 ? 0xff6a1a : 0xffb03a, 2.6 + i * .5); } F.burst(x0, .6, z0, 24, { c: 0xffa040, v: 9 + i * 3, up: 4, s: .4 }); wipe(x0, z0, r + 1); for (const e of near(x0, z0, r + 1)) { hit(e, [30, 30, 38][i], { x: x0, z: z0 }, 6, i === 2); if (real && !e.foe) e.fire = 3.4; } if (i) sfx('boom'); }); return;
  }
  if (u.id === 'silver') { // the hammer splits the ground
    const x = x0 + sin(yaw) * 1.9, z = z0 + cos(yaw) * 1.9; sfx('boom'); sfx('rumble'); shake(1); F.card(F.tex.ring, x, .6, z, C, 1, 8 * wide, .4, { top: 1, a: .7 }); F.crack(x, z, C, 3.6 * wide); F.burst(x, .3, z, 26, { c: 0xffe0a0, v: 10, up: 5, s: .34 }); F.ring(x, z, 7 * wide, 0xfff0c0, .5); for (let k = 0; k < 8; k++) { const a = yaw + k * PI / 4; at(.05 + (k % 2) * .06, () => F.row(x, z, a, 5.5 * wide, k % 2 ? C : 0x8fe0ff, 4)); }
    wipe(x, z, 6); for (const e of near(x, z, 6 * wide)) { const c = hypot(e.pos.x - x, e.pos.z - z) - (e.rad || .5) < 3.2; hit(e, c ? 100 : 62, { x, z }, 14, true); if (real && !e.foe) e.slow = 2.2; } at(.22, () => { shake(.5); F.ring(x, z, 8 * wide, C, .5); }); return;
  }
  if (u.id === 'tree') { // roots burst out under the enemies
    root ||= limbGeo(3.1, .34, .5, 2); bark ||= new THREE.MeshLambertMaterial({ map: G.tex.bark, color: 0xb09080 }); for (let i = 0; i < 3; i++) at(i * .24, () => {
      const p = here(), L = near(p.x, p.z, 13, core ? 8 : 6), spots = L.length ? L.map(e => [e.pos.x, e.pos.z, e]) : [0, 1, 2, 3].map(k => [p.x + sin(yaw + k * 1.57) * 2.5, p.z + cos(yaw + k * 1.57) * 2.5]); sfx('rumble'); shake(.45);
      for (const [x, z, e] of spots) { const g = new THREE.Group(); for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(root, bark), a = k * 2.1 + random(); m.position.set(sin(a) * .55, 0, cos(a) * .55); m.rotation.set(cos(a) * .35, random() * 6, -sin(a) * .35); m.castShadow = true; g.add(m); } g.position.set(x, -3.3, z); F.add(g, .75, k => { g.position.y = k < .18 ? -3.3 + k / .18 * 3.2 : k < .6 ? -.1 : -.1 - ((k - .6) / .4) ** 2 * 3.4; g.rotation.y += .05; }); F.ring(x, z, 1.9, C, .35); F.burst(x, .3, z, 9, { c: 0xff6a3a, v: 5, up: 4 }); if (e) hit(e, 33, { x: x + random() - .5, z: z + random() - .5 }, 4, i === 2); } if (real && L.length) u.heal(4);
    }); return;
  }
  if (u.id === 'horned') { // from one enemy to the next, faster than they can see
    let last = null; for (let i = 0; i < 6; i++) at(i * .115, () => {
      if (u.dead) return; const p = here(), L = near(p.x, p.z, 11), e = L.find(q => q !== last) || L[0]; F.ghost(u.c, C); sfx(i % 2 ? 'swing' : 'dash'); let x = p.x, z = p.z, a = u.yaw; if (e) { last = e; a = i * 2.4; x = e.pos.x; z = e.pos.z; if (real) { const r = (e.rad || .5) + .9; step(x - sin(a) * r, z - cos(a) * r); u.yaw = atan2(x - u.pos.x, z - u.pos.z); a = u.yaw; } hit(e, 23, here(), 2, i === 5); if (real) u.heal(2.5); }
      for (const t of [-.9, .9]) F.slash(x - sin(a) * 1.1, 1.3, z - cos(a) * 1.1, a, 2.9 * wide, t > 0 ? 1 : -1, t, i % 2 ? C : 0xff8a6a, .28); F.card(F.tex.line, x, 1.3, z, 0xffffff, 2, 6, .2, { top: 1, q: .12, thin: 1, r: i }); shake(.28); if (real) for (const o of near(x, z, 2.3 * wide)) if (o !== e) hit(o, 15, here(), 3);
    }); return;
  }
  if (u.id === 'rust') { // saws fly out in every direction and come off the walls
    for (let i = 0; i < 2; i++) at(i * .22, () => { const p = here(), n = core ? 11 : 8; sfx('shot'); sfx('heavy'); shake(.45); F.ring(p.x, p.z, 2.6, C, .35); F.burst(p.x, 1, p.z, 18, { c: 0xffc27a, v: 9, s: .3 }); for (let k = 0; k < n; k++) { const a = yaw + (k + i * .5) / n * 6.283; G.shoot({ own: true, fake: !real, x: p.x + sin(a) * .5, y: .9, z: p.z + cos(a) * .5, yaw: a, v: 12, r: .75, dmg: real ? 27 * mul : 0, T: 2, pierce: true, bounce: 1, kind: 'saw', c: 0xffa040 }); } }); return;
  }
  if (u.id === 'dragon') { // a cone of cold breath
    sfx('wind'); sfx('beam'); const L = 8.5 * wide; for (let i = 0; i < 8; i++) at(i * .09, () => {
      const p = here(), x = p.x + sin(yaw) * .7, z = p.z + cos(yaw) * .7; for (let k = 0; k < 16; k++) { const a = yaw + (random() - .5) * 1.05, v = 13 + random() * 8; F.dart(x, 1.5, z, sin(a) * v, -1.2 + random() * 1.5, cos(a) * v, k % 3 ? C : 0xffffff, 1.7, .16, .5); } for (let k = 0; k < 7; k++) { const a = yaw + (random() - .5) * 1, r = L * (.25 + .75 * random()); F.card(F.tex.glow, x + sin(a) * r, .9, z + cos(a) * r, k % 2 ? C : 0xd8f4ff, .8, 3, .4, { a: .5 }); }
      wipe(x + sin(yaw) * 4, z + cos(yaw) * 4, 4); for (const e of foes()) { const dx = e.pos.x - p.x, dz = e.pos.z - p.z, d = hypot(dx, dz) - (e.rad || .5), a = abs(atan2(sin(atan2(dx, dz) - yaw), cos(atan2(dx, dz) - yaw))); if (d < L && (a < .66 || d < .8)) { hit(e, 16, p, 1, i === 7); if (real && !e.foe) e.slow = 2.6; } }
      if (i === 7) { shake(.5); for (const t of [-.4, 0, .4]) F.row(x, z, yaw + t, L, 0xbfeaff, 5); }
    }); return;
  }
  if (u.id === 'beast') { // one leap, then claws everywhere
    const e = near(x0, z0, 9, 1)[0]; F.ghost(u.c, C); if (e) { const d = hypot(e.pos.x - x0, e.pos.z - z0) || 1, r = (e.rad || .5) + 1; step(e.pos.x - (e.pos.x - x0) / d * r, e.pos.z - (e.pos.z - z0) / d * r); } sfx('roar'); shake(.5); for (let i = 0; i < 5; i++) at(.03 + i * .13, () => {
      if (u.dead) return; const p = here(), a = yaw + i * 1.3, r = 3.3 * wide; sfx('heavy'); shake(.35); for (const o of [-.35, 0, .35]) F.slash(p.x, 1.15 + o, p.z, a + o * .5, r + .3, i % 2 ? 1 : -1, (i % 2 ? .5 : -.5) + o * .4, o ? C : 0xffb080, .3); if (i === 4) { F.boom(p.x, 1, p.z, C, 1.1); F.crack(p.x, p.z, C, 3); } wipe(p.x, p.z, r); for (const q of near(p.x, p.z, r)) hit(q, i === 4 ? 34 : 20, p, i === 4 ? 9 : 1, i === 4);
    }); return;
  }
  if (u.id === 'storm') { // a whirlwind that hunts and drags everything in
    const g = new THREE.Group(), R = 2.7 * wide, T = 2.1; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.55 + i * .36, .4 + i * .3, .95, 14, 1, true), F.glowMat(i % 2 ? C : 0xdff2ff, .26)); m.position.y = .45 + i * .72; g.add(m); } let x = x0 + sin(yaw) * 1.5, z = z0 + cos(yaw) * 1.5, n = 0, l = 0; g.position.set(x, 0, z); sfx('wind'); sfx('rumble');
    F.add(g, T, k => { const dt = (k - l) * T; l = k; const e = near(x, z, 14, 1)[0]; if (e) { const dx = e.pos.x - x, dz = e.pos.z - z, d = hypot(dx, dz) || 1, v = min(d, 5.5 * dt); x += dx / d * v; z += dz / d * v; } else { x += sin(yaw) * 3 * dt; z += cos(yaw) * 3 * dt; } const s = wide * min(1, k * 8, (1 - k) * 6); g.position.set(x, 0, z); g.scale.set(s, s, s); g.children.forEach((m, i) => { m.rotation.y -= dt * (14 - i); m.position.x = sin(k * 22 + i * .7) * .18 * i; m.position.z = cos(k * 19 + i * .7) * .18 * i; }); for (let i = 0; i < 2; i++) { const a = random() * 6.28, r = R * (.4 + random() * .7); F.spark(x + cos(a) * r, random() * 3, z + sin(a) * r, { c: i ? C : 0xffffff, v: 0, dx: -sin(a) * 9 - cos(a) * 3, dz: cos(a) * 9 - sin(a) * 3, up: 3, g: -2, s: .3, t: .5 }); }
      if (k * T > n * .2 && n < 10) { n++; wipe(x, z, R + .5); shake(.16); for (const q of near(x, z, R)) { const dx = q.pos.x - x, dz = q.pos.z - z; hit(q, 12, { x: q.pos.x + dx, z: q.pos.z + dz }, 2.5, n === 10); } } }, () => g.children.forEach(m => m.geometry.dispose())); return;
  }
  if (u.id === 'viking') { // a ring of axes that widens around it
    const g = new THREE.Group(), n = core ? 7 : 5, T = 1.7; for (let i = 0; i < n; i++) { const q = new THREE.Group(), m = held('scimitar', .0032, 0); m.rotation.z = PI / 2; m.userData.blade.castShadow = true; q.add(m); g.add(q); } sfx('boom'); let l = 0, k0 = 0; F.ring(x0, z0, 4, C, .45);
    F.add(g, T, k => { const dt = (k - l) * T, p = here(), R = (1.3 + 2.9 * sin(min(1, k * 1.15) * PI * .62)) * wide; l = k; g.position.set(p.x, 1, p.z); g.rotation.y -= dt * 10; g.children.forEach((q, i) => { const a = i / n * PI * 2; q.position.set(sin(a) * R, 0, cos(a) * R); q.rotation.y = a; q.rotation.x += dt * 16; q.scale.setScalar(min(1, k * 7, (1 - k) * 6)); F.spark(p.x + sin(a + g.rotation.y) * R, 1, p.z + cos(a + g.rotation.y) * R, { c: C, v: 1, g: 1, s: .34, t: .3 }); }); if (k * T > k0 * .19 && k0 < 8) { k0++; sfx('swing'); shake(.2); wipe(p.x, p.z, R + .8); for (const e of near(p.x, p.z, R + .7)) hit(e, 18, p, k0 === 8 ? 9 : 1.5, k0 === 8); } }); return;
  }
  if (u.id === 'mage') { // stars fall on whoever is standing
    sfx('cast'); const n = core ? 15 : 11; F.ring(x0, z0, 5, C, .6); for (let i = 0; i < n; i++) at(.08 + i * .09, () => {
      const p = here(), L = near(p.x, p.z, 13), e = L[i % max(1, L.length)], a = random() * 6.28, x = e ? e.pos.x + (random() - .5) * .8 : p.x + sin(a) * (2 + random() * 4), z = e ? e.pos.z + (random() - .5) * .8 : p.z + cos(a) * (2 + random() * 4), c = [0xff6a9a, 0xffd24a, 0x6affc0, 0x5ad0ff, 0xb06cff][i % 5];
      F.card(F.tex.line, x, 3, z, c, 1.4, 8, .22, { top: 1, q: .12, thin: 1, r: .3 }); F.pillar(x, z, c, 4.5); F.boom(x, .8, z, c, .7); sfx(i % 2 ? 'hit' : 'heavy'); shake(.22); wipe(x, z, 2); for (const q of near(x, z, 1.7 * wide)) hit(q, (q === e ? 32 : 18) * min(1, .3 + .14 * L.length), { x, z }, 3, i === n - 1);
    }); return;
  }
  if (u.id === 'shark') { // a wall of water rolls out in front of it
    const w = 4.4 * wide, L = 13, T = .95, g = new THREE.Group(), geo = new THREE.CylinderGeometry(1.5, 1.5, w * 2, 18, 1, true, PI * .1, PI * 1.05).rotateZ(PI / 2); for (const [s, c, o] of [[1, C, .5], [.86, 0xdffcff, .4], [1.16, 0x1a98b0, .35]]) { const m = new THREE.Mesh(geo, F.glowMat(c, o)); m.scale.set(1, s, s); g.add(m); } g.rotation.y = yaw; const done = new Set(); let l = 0; sfx('wind'); sfx('boom'); shake(.5);
    F.add(g, T, k => { const d = k * L, x = x0 + sin(yaw) * d, z = z0 + cos(yaw) * d, dt = (k - l) * T; l = k; g.position.set(x, .9 * min(1, k * 6), z); g.scale.setScalar(min(1, k * 6, (1 - k) * 5)); g.children.forEach((m, i) => { m.rotation.x += dt * (7 + i * 2); }); for (let i = 0; i < 5; i++) { const o = (random() - .5) * 2 * w; F.spark(x + cos(yaw) * o, random() * 2.4, z - sin(yaw) * o, { c: i % 2 ? 0xdffcff : C, v: 2, dx: sin(yaw) * 5, dz: cos(yaw) * 5, up: 4, s: .42, t: .5 }); } for (const s of G.shots) if (!s.own && (real || u.foe !== true)) { const ax = s.m.position.x - x, az = s.m.position.z - z; if (abs(ax * sin(yaw) + az * cos(yaw)) < 1.6 && abs(ax * cos(yaw) - az * sin(yaw)) < w) s.dead = true; } for (const e of foes()) { const ax = e.pos.x - x, az = e.pos.z - z; if (!done.has(e) && abs(ax * sin(yaw) + az * cos(yaw)) < 1.5 + (e.rad || .5) && abs(ax * cos(yaw) - az * sin(yaw)) < w + (e.rad || .5)) { done.add(e); hit(e, 108, { x: x - sin(yaw) * 2, z: z - cos(yaw) * 2 }, 15, true); if (real && !e.foe) e.slow = 1.6; if (real) u.heal(3); F.burst(e.pos.x, 1, e.pos.z, 14, { c: 0xbff6ff, v: 7, up: 5 }); } } }, () => geo.dispose()); return;
  }
  if (u.id === 'hood') { // its shadows strike from everywhere at once
    sfx('dash'); F.burst(x0, 1.2, z0, 26, { c: C, v: 4, g: -1, t: .8 }); const L = near(x0, z0, 12, core ? 7 : 5), pts = L.length ? L : [0, 1, 2, 3].map(k => ({ pos: { x: x0 + sin(yaw + k * 1.57) * 2.5, z: z0 + cos(yaw + k * 1.57) * 2.5 }, none: true })); for (let i = 0; i < 12; i++) at(.1 + i * .075, () => {
      const e = pts[i % pts.length], a = i * 2.1, x = e.pos.x, z = e.pos.z, r = u.c.root, px = r.position.x, pz = r.position.z, ry = r.rotation.y; r.position.set(x - sin(a) * 1.5, r.position.y, z - cos(a) * 1.5); r.rotation.y = a; F.ghost(u.c, C); r.position.set(px, r.position.y, pz); r.rotation.y = ry; r.updateMatrixWorld(true);
      for (const t of [-.5, .5]) F.slash(x - sin(a) * .6, 1.2, z - cos(a) * .6, a, 2.5 * wide, t > 0 ? 1 : -1, t, t > 0 ? C : 0xe8d8ff, .26); sfx(i % 2 ? 'swing' : 'hit'); shake(.2); wipe(x, z, 2); if (!e.none) hit(e, 27 * min(1, .3 + .14 * L.length), { x: x - sin(a), z: z - cos(a) }, 1.5, i > 11 - pts.length); for (const o of near(x, z, 1.8 * wide)) if (o !== e) hit(o, 9, { x, z }, 1);
    }); return;
  }
  // the first hero: a beam that goes through everything
  const w = core ? 1.5 : .95, L = 17, x = x0 + sin(yaw) * .9, z = z0 + cos(yaw) * .9; F.beam(x, 1.35, z, yaw, w * .8, L, C, .75); sfx('beam'); if (!real) return; G.shake(.6); G.beamT = { t: 0, n: 0, x, z, yaw, w, L, dmg: 18 * mul }; u.vel.set(-sin(yaw) * 5, 0, -cos(yaw) * 5);
}
