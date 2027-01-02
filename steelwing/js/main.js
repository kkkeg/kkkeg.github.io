// Game loop, rooms, camera, input and HUD.
import * as THREE from 'three';
import { loadChars, makeChar, charReady, dyeOf, dye, rest } from './chars.js';
import { FX } from './fx.js';
import { dispose, halo } from './world.js';
import './bosses2.js';
import { STAGES, stageOf, placeOf, DUEL, parse, setOf, DUEL_SET } from './maps.js';
import { Lord } from './bosses.js';
import { setGear, flap, tickGear, held } from './gear.js';
import { isMob, makeMob, poseMob } from './mobs.js';
import { Hero, HEROES, isFree, STARS, STAR_HP, starOf, Boss, rot, clamp } from './actors.js';
import { PROLOGUE, TALE, MIDWAY, MID_END, LAST_WORDS, ENDING, AGAIN, AGAIN_LAST, AGAIN_END } from './story.js';
import { Minion, Rust, KINDS, dress, legs, saw } from './minions.js';
import { UPGRADES, byId, modOf, PARTS, COMBOS, TOP } from './upgrades.js';
import { extras } from './extras.js';
import { arena, MODES, WILD_AT, wa } from './arena.js';
import { wild } from './wild.js';
import { gallery } from './gallery.js';
import { sig, sigMul } from './sigs.js';
import { shuffle, dateOf, dayNo } from './daily.js';
import { duo } from './duo.js';
import { TRICKS, ROOMS, KINDS_OF_ROOM, twoDoors, wavesFor, SHOP, price, LOOT } from './runs.js';
import { Coop, nick, DUEL_OFF } from './coop.js';
import { lobby } from './net.js';
import { unleash } from './specials.js';
import { wider, shelf, clean, newKey, CAP } from './saves.js';
import { LEVELS, BUZZ, canBuzz, setBuzz, buzz } from './options.js';
import { Post } from './post.js';
import { unpack } from './kit.js';
import { Weather } from './weather.js';
import { pack, open as unfold, bring } from './backup.js';
import { linked, openLink, joinLink, cleanCode, recall, forget } from './link.js';
import { startAudio, setSound, setMood, setTune, setHeat, setSpace, setArms, setBeast, pauseAudio, soundbook, sfx } from './sound.js';
import { Rubble } from './rubble.js';
import * as FIN from './finale.js';

const $ = s => document.querySelector(s), { sin, cos, PI, min, max, hypot, atan2, random } = Math;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('steelwing.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('steelwing.' + k, JSON.stringify(v)); } catch { } } };
// Stages went from six to ten: old saves and records move to the same place in the new order, and the four villains who
// used to be small fry have to be beaten again as bosses.
const moved = t => (t / 6 | 0) * 10 + [0, 2, 4, 6, 8, 9][t % 6];
if (store.get('ver', 0) < 4) { const b = store.get('book', null), t = store.get('tier', 0); if (b) { for (const k of ['viking', 'mage', 'hood', 'shark']) delete b[k]; store.set('book', b); } if (t) store.set('tier', moved(t)); store.set('ver', 4); }
if (store.get('ver', 0) < 5) { const t = store.get('tier', 0); if (t) store.set('tier', wider(t)); store.set('ver', 5); }
const clock = s => `${s / 60 | 0}분 ${String(s % 60 | 0).padStart(2, '0')}초`;

const G = {
  sid: '', nm: '', lvI: clamp(store.get('level', 1) | 0, 0, LEVELS.length - 1), low: 1, buzz, kind: 'fight', doors: null, trick: null, tut: null, loot: 0, got: 0, rolls: 0, perks: store.get('perks', {}), daily: null, rule: null, tally: { d: 0, k: 0, r: 0, x: 0, t: 0, n: 0, b: 0, c: 0, s: 0, f: 0, j: 0 }, mode: '', wild: false, perk(k) { return this.coop?.duel || this.tut || this.daily || this.mode ? 0 : clamp(this.perks[k] | 0, 0, 5); }, get deep() { return this.daily ? 1.1 : this.mode ? MODES[this.mode].deep(this.tier) : this.tier * .42; }, get lv() { return this.rule?.level || LEVELS[this.coop?.duel ? 1 : this.lvI]; },
  state: 'load', cut: null, input: { x: 0, y: 0, hold: false }, enemies: [], shots: [], kits: [], later: [], allies: [], coop: null, eid: 0, scale: 1, tier: 0, tex: {}, t: 0, runT: 0, kills: 0, stopT: 0, shakeA: 0, roomI: 0, wave: 0, waveT: 0, pools: [], hits: 0, hitT: 0, kickA: 0,
  nearest(p, r) { let b = null, bd = r; for (const e of this.enemies) { if (e.st === 'die' || e.st === 'sleep' || e.st === 'rise') continue; const d = hypot(e.pos.x - p.x, e.pos.z - p.z) - e.rad; if (d < bd) { bd = d; b = e; } } return b; },
  stop(t) { if (!this.coop) this.stopT = max(this.stopT, t); }, shake(a) { if (!calm) this.shakeA = max(this.shakeA, a); },
  // punch of a blow: the lens jumps in, the screen glares, the count goes up
  kick(a) { if (!calm) this.kickA = max(this.kickA, a); }, glare(a) { if (calm) return; const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = a; void f.offsetWidth; f.style.transition = ''; f.style.opacity = 0; },
  combo() { this.hits++; this.tally.c = max(this.tally.c, this.hits); if (this.hits === 50 && !this.tut && !this.coop?.duel) { X.shelf.top('combo', 50); X.reach(); } this.hitT = 1.8; const c = $('#combo'); if (this.hits < 3) return; c.hidden = false; c.firstChild.textContent = this.hits; c.classList.toggle('hot', this.hits >= 20); c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); },
  damage(e, n, from, kb = 3, big = false) {
    const lite = big === 'lite', dot = lite || big === 'dot'; if (dot) big = false;
    if (e.st === 'die' || e.st === 'sleep' || e.st === 'rise') return false; if (!dot) buzz(big ? 'big' : 'hit'); if (e.foe) return this.coop.strike(e, n, from, big); const weak = e.boss && e.soft; n = Math.round(n * (.92 + random() * .16) * (weak ? e.dazz ? 2 : 1.6 : 1) * sigMul(this.hero, e, lite || dot) * (e.boss ? this.hero.step('frost', [1, 1.15, 1.25, 1.35]) : 1)); const crit = !dot && this.hero.has('crit') && random() < this.hero.step('crit', [0, .15, .22, .3]) * (this.hero.raging && this.hero.combo('kill') ? 2 : 1); if (crit) n *= 2; if (e.plate > 0 && !dot) { n = max(1, Math.round(n * .4)); this.fx.burst(e.pos.x, 1.1, e.pos.z, 8, { c: 0xffd090, v: 6, s: .28 }); sfx('block'); } if (this.hero.has('frost') || (this.hero.chills && !(dot && !lite))) e.slow = this.hero.step('frost', [1.6, 1.6, 2.4, 3.2]);
    const dx = e.pos.x - from.x, dz = e.pos.z - from.z, d = hypot(dx, dz) || 1, hx = e.pos.x - dx / d * e.rad * .7, hz = e.pos.z - dz / d * e.rad * .7;
    if (dot) { this.fx.burst(hx, 1.2, hz, 4, { c: lite ? 0xbfe8ff : 0xff8a3a, v: 3, up: 3, g: 0, s: .34 }); this.say({ x: hx, z: hz, y: e.boss ? 2.4 : e.h }, n, lite ? '#cfeaff' : '#ffb070', .75); }
    else { this.fx.impact(hx, min(1.8, e.h * .5), hz, weak ? 0xffc23a : this.hero.slashC, big, dx / d, dz / d); e.pop = big ? 1.5 : 1; this.combo(); this.say({ x: hx, z: hz, y: e.boss ? 2.6 : e.h }, crit ? n + '!' : n, crit ? '#ff7ad0' : weak ? '#ffd24a' : big ? '#ffb04a' : '#ffffff', crit ? 1.75 : big || weak ? 1.55 : 1.05); }
    if (!dot && e.boss && this.hero.has('nano')) this.hero.heal(this.hero.step('nano', [0, .5, .75, 1])); { const q = min(n, max(0, e.hp)); this.tally.d += q; if (e.boss) this.tally.b += q; } if (e.net) { e.flash = 1; this.coop.wound(e, n, kb, dx / d, dz / d, this.hero.chills); } else this.wound(e, n, kb, dx / d, dz / d); return true;
  },
  // the part that only the page running the monsters may do; `by` is the friend who struck, if any
  wound(e, n, kb, kx, kz, by = '') {
    if (e.st === 'die' || e.st === 'sleep' || e.st === 'rise') return; if (e.plate > 0 && kb > 0 && --e.plate === 0) { this.wx.burst(e.pos.x, 1.2, e.pos.z, 20, { c: 0xffc27a, v: 9, up: 3, s: .4 }); this.wx.ring(e.pos.x, e.pos.z, 1.8, 0xffc27a, .35); } e.hp -= n; e.hit(kb, kx, kz);
    if (e.hp <= 0) { e.hp = 0; e.st = 'die'; e.stT = e.boss ? 2.6 : .6; this.coop?.cast('kill', KINDN.indexOf(e.kind), e.pos.x, e.pos.z, by.slice(0, 5)); this.fell(e); e.fall?.(); if (!by) this.slain(e);
      if (e.boss && (this.coop || !this.hero.dead)) { if (this.mode === 'rush' && !this.stage.end) { cleared(); return; } if (this.coop) this.coop.ph = 'won'; this.win(); } }
  },
  fell(e) { this.kills++; if (!this.coop?.duel && !this.tut) this.loot += (e.boss ? 25 : e.elite ? 5 : 1) * LOOT[this.lvI] * (this.kind === 'supply' ? 3 : 1); if (e.boss) buzz('boss'); if (!this.tut) book(e.kind); sfx('kill'); const c = KINDS[e.kind]?.col ?? 0xff9a4a, { x, z } = e.pos; if (!e.boss) this.fx.boom(x, 1.1, z, c, e.elite ? 1.5 : .85); else { this.fx.ring(x, z, 9, c, .5); this.fx.crack(x, z, c, 3); this.fx.burst(x, 1.6, z, 30, { c, v: 11, up: 3, s: .4, t: .7 }); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; this.fx.dart(x, 1.6, z, cos(a) * 14, random() * 6, sin(a) * 14, i % 2 ? c : 0xffe2a0, 2, .16, .4); } this.kick(.1); const H = min(6, e.h || 4); for (let i = 1; i < 5; i++) this.later.push({ t: i * .11, f: () => { const a = random() * 6.28, r = random() * 1.6; this.fx.impact(x + cos(a) * r, .5 + random() * H * .7, z + sin(a) * r, i % 2 ? c : 0xffe2a0, i % 3 === 0); this.shake(.35); } }); } if (!e.boss) this.kick(.03); },
  slain(e) {
    const h = this.hero; this.tally.k++; if (e.boss) this.tally.f++; if (!e.boss) buzz('kill'); if (h.has('sig') && !h.dead) this.later.push({ t: .1, f: () => sig(h, 'kill', e) }); if (h.has('nano') && !h.dead && !e.boss) { const n = h.step('nano', [0, 4, 6, 8]); h.heal(n); this.say(h.pos, '+' + n, '#8dffb0', .9); } if (h.has('blast') && !e.boss) this.later.push({ t: .14, f: () => { const nova = h.combo('nova'), R = h.step('blast', [0, 2.7, 3.1, 3.5]) * (nova ? 1.35 : 1), D = h.step('blast', [0, 26, 39, 52]) * (nova ? 1.5 : 1), C = nova ? 0x9fe8ff : 0xffa04a; this.fx.ring(e.pos.x, e.pos.z, R + .2, C, .35); this.fx.burst(e.pos.x, .8, e.pos.z, nova ? 26 : 16, { c: nova ? 0xd0f6ff : 0xffb050, v: 8, s: .35 }); for (const o of [...this.enemies]) if (o !== e && hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < R + o.rad) this.damage(o, D, e.pos, 5); } });
  },
  // ---- seen by everyone in a party: effects and hits that come from monsters
  get live() { return this.state === 'play' || (!!this.coop && this.state !== 'over' && this.state !== 'ended'); },
  aim(e) { if (!this.coop) return this.hero; if (!e.tgt || e.tgt.dead || e.tgt.gone || e.tgt.away || this.t > e.tgtT) { e.tgtT = this.t + 1 + random(); const a = [this.hero, ...this.allies].filter(h => !h.dead && !h.away); e.tgt = a.sort((p, q) => hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) - hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z))[e.boss ? random() * a.length | 0 : 0] || this.hero; } return e.tgt; },
  cry(n) { this.coop?.cast('cry', n); sfx(n, 'foe'); }, quake(a) { this.coop?.cast('qk', a); this.shake(a); }, tell(a, b, T = 2600) { this.coop?.cast('tell', a, b, T); this.toast(a, b, T); },
  area(x, z, r, d, from = { x, z }, kick) { this.coop?.cast('ar', x, z, r, d, from.x, from.z, kick ? 1 : 0); this.smite(x, z, r, d, from, kick); },
  smite(x, z, r, d, from, kick) { this.rubble.slam(x, z, r); const h = this.hero; if (hypot(h.pos.x - x, h.pos.z - z) < r && h.hurt(d, from) && kick) { h.vel.x *= 2; h.vel.z *= 2; } },
  lane(x, z, a, w, L, d, net) { if (!net) this.coop?.cast('ln', x, z, a, w, L, d); const h = this.hero, dx = h.pos.x - x, dz = h.pos.z - z, f = dx * sin(a) + dz * cos(a), s = Math.abs(dx * cos(a) - dz * sin(a)); if (f > -.3 && f < L + .3 && s < w / 2 + .3) h.hurt(d, { x: h.pos.x - cos(a) * Math.sign(dx * cos(a) - dz * sin(a)), z: h.pos.z + sin(a) * Math.sign(dx * cos(a) - dz * sin(a)) }); },
  // everyone who stands outside the pools of light is struck
  blot(p, r, d, net) { if (!net) this.coop?.cast('bl', r, d, ...p); const h = this.hero; for (let i = 0; i < p.length; i += 2) if (hypot(h.pos.x - p[i], h.pos.z - p[i + 1]) < r + .15) return; h.hurt(d, { x: h.pos.x, z: h.pos.z - 1 }); },
  pool(x, z, r, T, c, net) { if (!net) this.coop?.cast('pl', x, z, r, T, c); const m = this.fx.decal('circle', c); m.position.x = x; m.position.z = z; m.scale.set(r, 1, r); m.material.uniforms.k.value = 1; this.pools.push({ x, z, r, t: T }); this.fx.add(m, T, k => { m.material.uniforms.o.value = (.85 + .15 * sin(this.t * 9)) * min(1, (1 - k) * 4); if (random() < .2) this.fx.spark(x + (random() - .5) * r, .1, z + (random() - .5) * r, { c, v: 1, up: 2.5, g: 0, s: .3 }); }); },
  hush(net) { if (!net) this.coop?.cast('hush'); this.shots.forEach(s => { if (!s.own) s.dead = true; }); },
  chain(src, dmg) {
    const ice = this.hero.combo('icebolt'); if (ice) dmg *= 1.5; let from = src; const seen = new Set([src]); for (let i = 0, n = this.hero.step('bolt', [2, 2, 3, 4]) + (ice ? 1 : 0); i < n; i++) { let b = null, bd = 5; for (const e of this.enemies) { if (seen.has(e) || e.st === 'die' || e.st === 'rise') continue; const d = e.pos.distanceTo(from.pos); if (d < bd) { bd = d; b = e; } } if (!b) return; seen.add(b);
      const pts = []; for (let k = 0; k <= 8; k++) pts.push(new THREE.Vector3().lerpVectors(from.pos, b.pos, k / 8).add(new THREE.Vector3((random() - .5) * .5, 1.1 + (random() - .5) * .6, (random() - .5) * .5))); const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .06, 4), this.fx.glowMat(ice ? 0xa8ecff : 0xffe27a, 1)); this.fx.add(m, .18, k => { m.material.opacity = 1 - k; }, () => m.geometry.dispose()); this.damage(b, dmg, from.pos, 1); from = b; }
  },
  shoot(o) {
    this.coop?.shot(o);
    const g = new THREE.Group(), F = this.fx;
    if (o.kind === 'hex') { const m = new THREE.Mesh(hexGeo, new THREE.MeshBasicMaterial({ color: 0x1a0a2a })), n = new THREE.Mesh(hexGeo, F.glowMat(o.c, .8)); m.scale.setScalar(.2); n.scale.set(.32, .32, .6); g.add(m, n, halo(o.c, 1.4, .7)); g.scale.setScalar(o.big || 1); }
    else if (o.kind === 'shell') { const m = new THREE.Mesh(F.geo.ball, F.glowMat(0xffe0b0, 1)); m.scale.set(.2, .2, .34); g.add(m, halo(o.c, 1.8, .9)); }
    else if (o.kind === 'wave') { const m = new THREE.Mesh(F.geo.slash, F.glowMat(o.c, .9)), n = new THREE.Mesh(F.geo.slash, F.glowMat(0xffffff, .6)); m.scale.set(1.15, 1, 1.15); n.scale.set(1.08, 1, .9); n.position.z = .14; g.add(m, n); if (o.big) g.scale.setScalar(o.big); }
    else if (o.kind === 'bolt') { const m = new THREE.Mesh(F.geo.ball, F.glowMat(0xffffff, 1)); m.scale.set(.1, .1, .42); g.add(m, halo(o.c, 1.1, .9)); if (o.big) g.scale.setScalar(o.big); }
    else if (o.kind === 'saw') { const m = saw(); m.rotation.x = PI / 2; m.scale.setScalar(.6); g.add(m, halo(o.c, 1.6, .3)); }
    else if (o.kind === 'axe') { const m = held('scimitar', .0036, 0), q = new THREE.Group(); m.rotation.x = PI / 2; m.position.z = -.4; q.add(m); g.add(q, halo(o.c, 1.7, .4)); }
    else if (o.kind === 'cres') { const m = new THREE.Mesh(F.geo.slash, F.glowMat(o.c, .95)), n = new THREE.Mesh(F.geo.slash, F.glowMat(0xffe0d0, .8)); m.scale.set(1.1, 1, 1.1); n.scale.set(.9, 1, .8); n.position.z = .12; m.position.z = n.position.z - .5; n.position.z -= .5; g.add(m, n); }
    else if (o.kind === 'ice') { const m = new THREE.Mesh(F.geo.spike, new THREE.MeshBasicMaterial({ color: 0xe8faff })); m.rotation.x = PI / 2; m.scale.set(.16, .8, .16); m.position.z = -.3; g.add(m, halo(o.c, 1.3, .9)); }
    else if (o.kind === 'eye') { const m = new THREE.Mesh(F.geo.ball, this.eyeMat); m.scale.setScalar(.36); m.rotation.set(-1, PI, 0); g.add(m, halo(o.c, 1.7, .5)); }
    else { const m = new THREE.Mesh(F.geo.ball, new THREE.MeshBasicMaterial({ color: 0xfff2f6 })); m.scale.setScalar(.17); g.add(m, halo(o.c, 1.5, 1)); }
    g.position.set(o.x, o.y, o.z); g.rotation.y = o.yaw; this.scene.add(g); if (this.by) o.foe = this.by.foe; this.shots.push({ ...o, m: g, t: 0, hit: new Set() });
  },
  special(h) { unleash(this, h, true); D.cast(h); this.rubble.hit(h.pos.x, h.pos.z, 3.4); }, mate(a) { D.cast(a); this.rubble.hit(a.pos.x, a.pos.z, 3.4); },
  burn(x, z) { const m = new THREE.Mesh(this.fx.geo.ring, new THREE.MeshBasicMaterial({ map: this.burnTex, color: 0xff6a30, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.position.set(x, .03, z); m.scale.set(.7, 1, .7); this.fx.add(m, 1.8, k => { m.material.opacity = 1 - k; m.material.color.setRGB(1 - k * .9, .4 * (1 - k) ** 2, .16 * (1 - k) ** 3); }); },
  bound(p, r, hero) { if (this.rubble.list.length && this.state !== 'title') this.rubble.push(p, r);
    const { W, D, gate, zmin, zmax } = this.room, X = W / 2 - r, zt = zmin ?? -D / 2 + r + .2; if (hero && gate?.isOpen && Math.abs(p.x) < 1.9 && p.z < zt + .5) { p.x = max(-1.7, min(1.7, p.x)); return; } p.x = max(-X, min(X, p.x)); p.z = max(zt, min(zmax ?? D / 2 - r, p.z));
  },
  spawn(kind, x, z, elite) { const e = new Minion(this, kind, x, z, elite); e.id = ++this.eid; this.enemies.push(e); },
  drop(x, z, id) {
    if (id === undefined) { id = ++this.eid; this.coop?.cast('kit', x, z, id); }
    const g = new THREE.Group(), w = new THREE.MeshLambertMaterial({ color: 0xeef1f2 }), c = new THREE.MeshBasicMaterial({ color: 0x3ddc84 }); g.add(new THREE.Mesh(new THREE.BoxGeometry(.8, .62, .6), w)); for (const [a, b, d] of [[.14, .42, .64], [.42, .14, .64], [.14, .66, .36], [.42, .66, .12]]) g.add(new THREE.Mesh(new THREE.BoxGeometry(a, b, d), c)); g.add(halo(0x3ddc84, 2.6, .6)); g.position.set(x, .5, z); this.scene.add(g); this.kits.push({ m: g, t: 0, id }); this.fx.ring(x, z, 2, 0x3ddc84, .6);
  },
  takeKit(k, mine = true) { if (k.used) return; k.used = true; const h = this.hero; if (mine) this.coop?.s.send(0, 'kt', k.id); if (!h.dead) { h.heal(30); this.say(h.pos, '+30', '#8dffb0', 1.2); this.fx.burst(h.pos.x, 1, h.pos.z, 16, { c: 0x3ddc84, v: 3, up: 3, g: 0 }); } sfx('pick'); this.scene.remove(k.m); },
  say(p, text, color, s = 1) { const e = nums[numI = (numI + 1) % nums.length]; e.t = .75; e.x = p.x + (random() - .5) * .5; e.y = (p.y ?? 2.3) + .2; e.z = p.z; e.el.textContent = text; e.el.style.color = color; e.s = s; },
  toast(a, b = '', T = 2600) { const q = $('#toast'); q.innerHTML = ''; const h = document.createElement('strong'); h.textContent = a; q.append(h); if (b) { const s = document.createElement('span'); s.textContent = b; q.append(s); } q.classList.add('on'); clearTimeout(this.toastT); this.toastT = setTimeout(() => q.classList.remove('on'), T); },
  hurtUI() { const v = $('#hurt'); v.classList.remove('go'); void v.offsetWidth; v.classList.add('go'); },
  lose() { rewind(); this.state = 'over'; setMood('calm'); setTimeout(() => sfx('lose'), 300); this.endT = 1.8; this.result = false; },
  win() { X.beaten(this.tally.n - (this.n0 || 0)); if (this.coop) this.hero.revived = this.hero.dead; this.state = 'over'; this.result = true; if (this.mode) this.cleared = true; this.endT = 3.6; this.shake(1); setMood('calm'); for (const e of this.enemies) if (!e.boss && e.st !== 'die') { e.st = 'die'; e.stT = .6; } unlock(this.stage.boss); this.shots.forEach(s => { s.dead = true; }); setTimeout(() => sfx('win'), 2700); },
};

const KINDN = Object.keys(KINDS);
G.wx = Object.fromEntries(['warnCircle', 'warnLine', 'ring', 'burst', 'slash', 'pillar', 'zap', 'row', 'dusk'].map((n, i) => [n, (...a) => { G.coop?.fx(i, a); return G.fx[n](...a); }])); // drawn here and on every friend's screen

// ---------------------------------------------------------------- set-up
const nums = [], edge = []; let numI = 0, under, renderer, post, cam, W = 1, H = 1, pr = 1, slowN = 0, shadowsOn = true;
const look = new THREE.Vector3(), eye = new THREE.Vector3(), goalL = new THREE.Vector3(), goalE = new THREE.Vector3(), tmp = new THREE.Vector3();
const SIZES = 2280000, LAST = 3;
async function boot() {
  let got = 0; const tick = n => { got += n; const k = min(1, got / SIZES); $('#bar i').style.transform = `scaleX(${k})`; $('#load span').textContent = `캐릭터 불러오는 중 ${Math.round(k * 100)}%`; };
  const pic = (u) => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.blob(); }).then(b => { tick(b.size); return new Promise((ok, no) => { const im = new Image(); im.onload = () => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; t.userData.keep = true; ok(t); }; im.onerror = no; im.src = URL.createObjectURL(b); }); });
  renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = true;
  const [w, b, gr0] = await Promise.all([pic('assets/wing.webp'), pic('assets/bark.webp'), pic('assets/gear.webp'), loadChars(['hero', 'tree'], tick)]);
  b.wrapS = b.wrapT = THREE.MirroredRepeatWrapping; G.tex.wing = w; { const c = document.createElement('canvas'), i = w.image; c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.filter = 'grayscale(1) brightness(1.5)'; x.drawImage(i, 0, 0); G.tex.wingG = new THREE.CanvasTexture(c); G.tex.wingG.colorSpace = THREE.SRGBColorSpace; G.tex.wingG.userData.keep = true; } G.tex.bark = b; setGear(gr0);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#f2e8dc'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#c0403a'; x.lineWidth = 1; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28; x.beginPath(); x.moveTo(64 + cos(a) * 20, 64 + sin(a) * 20); x.lineTo(64 + cos(a + .2) * 60, 64 + sin(a + .2) * 60); x.stroke(); } x.fillStyle = '#d8371f'; x.beginPath(); x.arc(64, 64, 19, 0, 7); x.fill(); x.fillStyle = '#160806'; x.beginPath(); x.arc(64, 64, 9, 0, 7); x.fill();
  const et = new THREE.CanvasTexture(cv); et.colorSpace = THREE.SRGBColorSpace; et.repeat.set(2, 1); G.eyeMat = new THREE.MeshLambertMaterial({ map: et, emissive: 0xffffff, emissiveMap: et, emissiveIntensity: .45 });
  const c2 = document.createElement('canvas'); c2.width = c2.height = 64; const y = c2.getContext('2d'), gr = y.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.6, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); y.fillStyle = gr; y.fillRect(0, 0, 64, 64); G.burnTex = new THREE.CanvasTexture(c2);
  const fetchAll = n => loadChars(n.filter(k => !charReady(k)), () => { }).catch(() => new Promise(r => setTimeout(r, 3000)).then(() => fetchAll(n))); const now = () => { if (G.state === 'title') { if (!charReady(IDS[heroI])) return contUI(); if (G.hero.id !== IDS[heroI]) pickHero(0); contUI(); } if (G.state === 'party') { if (G.hero.id !== IDS[heroI] && charReady(IDS[heroI]) && can(IDS[heroI]) && (!G.coop || G.coop.ph === 'lobby')) pickHero(0); uiKey = ''; partyUI(); } }; 
  // The rest arrives while the title is up, three at a time: whoever was played last, the heroes, then the bosses in the order they are met.
  G.ready = true; { const last = [store.get('last'), ...['run', 'crew'].flatMap(k => runs.all(k).flatMap(r => [r.id, stageOf(r.tier).boss]))], list = [...new Set([...last, ...IDS])].filter(k => HEROES[k] && !charReady(k)), one = () => list.length ? fetchAll([list.shift()]).then(() => { now(); return one(); }) : null; Promise.all([one(), one(), one()]).then(() => { G.all = true; now(); }); }
  G.scene = new THREE.Scene(); G.scene.fog = new THREE.Fog(0, 20, 46); G.scene.background = new THREE.Color(); cam = new THREE.PerspectiveCamera(45, 1, .3, 90);
  under = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-PI / 2), new THREE.MeshLambertMaterial()); under.position.y = -.05; G.scene.add(under);
  G.fx = new FX(G.scene); G.rubble = new Rubble(G); G.fx.onCrack = (x, z, c, r) => G.rubble.slam(x, z, r); post = new Post(renderer); G.sky = new Weather(G.scene, calm); setHero('hero');
  for (let i = 0; i < 22; i++) { const el = document.createElement('b'); $('#nums').append(el); nums.push({ el, t: 0, x: 0, y: 0, z: 0, s: 1 }); }
  for (let i = 0; i < 10; i++) { const el = document.createElement('i'); el.hidden = true; $('#edge').append(el); edge.push(el); }
  resize(); addEventListener('resize', resize); bindInput(); bindExtras(); title(); X.reach(true); $('#load').hidden = true; requestAnimationFrame(frame); comeBack() || fromLink();
}
const draw = () => post.render(G.scene, cam);
function setRes() { renderer.setPixelRatio(pr); post.size(W * pr, H * pr); G.fx.pm.uniforms.h.value = H * pr / (2 * Math.tan(cam.fov * PI / 360)); }
function resize() {
  W = innerWidth; H = innerHeight; pr = min(devicePixelRatio || 1, 2); renderer.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < H ? 50 : 40; cam.updateProjectionMatrix(); setRes();
}

// ---------------------------------------------------------------- flow
function show(id) { if (id && id !== 'pause') $('#toast').classList.remove('on'); for (const e of document.querySelectorAll('.screen')) e.hidden = e.id !== id; $('#hud').hidden = !(id === null || ((id === 'pause' || id === 'leave') && G.state !== 'title')); $('#bKeep').hidden = !!G.tut || !!G.daily || !!G.mode || !!G.coop?.duel; X.sayUI(false); document.body.classList.toggle('playing', id === null); if (id) requestAnimationFrame(() => $('#' + id)?.querySelector('[data-first]')?.focus({ preventScroll: true })); }
function clearActors() { G.enemies.forEach(e => { if (!e.foe) e.remove(); }); G.enemies.length = 0; G.shots.forEach(s => G.scene.remove(s.m)); G.shots.length = 0; G.kits.forEach(k => G.scene.remove(k.m)); G.kits.length = 0; unpack(G.hero); G.pools.length = 0; G.later.length = 0; if (G.fin) FIN.end(G); G.rubble.clear(); G.fx.clear(); G.beamT = null; }
function enter(i) {
  if (i === 0) tally(); G.sunUp = null; showcase(null); clearActors(); if (G.room) { G.scene.remove(G.room.group); dispose(G.room.group); } G.roomI = i; G.stage = stageOf(G.tier); const duel = !!G.coop?.duel; setHeat(false); setTune(duel ? 'duel' : G.stage.end && i === LAST ? 'last' : STAGES.indexOf(G.stage)); const who = !duel && i === LAST ? G.stage.boss : null; G.room = (duel ? DUEL[i % DUEL.length] : placeOf(G.tier, i))(G.tex.bark); if (who === 'tree') { G.room.zmin = -6.2; G.room.zmax = 7.5; } G.scene.add(G.room.group); under.material.color.set(G.room.under); G.scene.fog.color.set(G.room.fog); G.scene.background.set(G.room.fog); { const set = duel ? DUEL_SET[i % DUEL.length] : setOf(G.tier); post.look(set); G.sky.set(set, duel ? [0, 3, 1, 1, 0][i % DUEL.length] : i, G.room.W, G.room.D); }
  G.wild = !duel && (G.mode === 'wild' || (G.mode === 'rush' && G.tier >= WILD_AT)); if (!duel && (G.mode || i >= LAST - 1)) { poster(faceOf()); if (G.stage.mid && !G.mode) poster('tyrant_s'); }
  if (duel || i === 0 || i === LAST) G.kind = 'fight'; G.trick = duel || G.tut ? null : G.stage.trick ? G.stage.tint ? { ...TRICKS[G.stage.trick], name: G.stage.tag } : TRICKS[G.stage.trick] : null; setDoors(null); if (!duel) for (const k of G.stage.cast) makeMob(k, 2, 0xffffff, .5).mat.dispose(); // sculpted once, while the screen is dark
  const h = G.hero; if (i === 0) h.spent = 0; h.pos.set(0, 0, who === 'tree' ? 5 : G.room.D / 2 - 3.2); h.vel.set(0, 0, 0); h.yaw = PI; h.dashT = h.atk = h.spT = 0; G.wave = 0; G.waveT = .9; G.cleared = false; G.cut = null; snapCam = true; renderer.shadowMap.needsUpdate = true; if (!shadowsOn) lightsOff();
  const up = G.mode ? MODES[G.mode].up(G.tier) : (1 + .72 * min(G.deep, 5) + .5 * max(0, G.deep - 5)) * (1 + .05 * clamp((G.daily ? 3 : G.tier) - 3, 0, 15)); // the second factor pays for the twenty modules a hero can wear by then
  G.scale = [1, 1.05, 1.2, 1.15][i % 4] * up * (G.coop?.tough || 1); G.helped = 0; G.boss = !who ? null : who === 'tree' ? new Boss(G, 0, -8.2) : who === 'rust' ? new Rust(G, 0, -4) : new Lord(G, who, 0, -4); if (G.boss && G.wild) { dye({ id: who, c: G.boss.c }, 4); G.boss.name = '각성한 ' + G.boss.name; } if (G.boss) { G.boss.maxHp = G.boss.hp = Math.round(G.boss.maxHp * (who === 'sun' && !G.mode ? 1.08 : 1) * up * G.lv.hp * (G.coop?.boss || 1)); G.boss.id = ++G.eid; if (G.coop && !G.coop.host) { G.boss.net = true; G.boss.nx = G.boss.pos.x; G.boss.nz = G.boss.pos.z; G.boss.nyaw = 0; G.boss.id = -1; } G.enemies.push(G.boss); }
  { const set = duel ? DUEL_SET[i % DUEL.length] : setOf(G.tier); setSpace(set); setArms(h.id, G.allies.map(a => a.id)); if (who) setBeast(who); G.rubble.dress(set, (duel ? 900 : G.tier * 5) + i, who === 'tree'); G.broke = 0; }
  rest(new Set([h.id, G.stage.boss, ...G.allies.map(a => a.id)]));
}
const tally = () => { G.tally = { d: 0, k: 0, r: 0, x: 0, t: 0, n: 0, b: 0, c: 0, s: 0, f: 0, j: 0 }; };
// ---- the day's challenge, goals and colours: see extras.js
const D = duo({ G, $, store, faceAt: (e, id) => faceAt(e, id) });
const X = extras({ G, $, store, show, faceAt: (e, id) => faceAt(e, id), wearKit, recolor, painted: () => { const w = won(); return IDS.filter(k => (owned.has(k) || w.has(k)) && charReady(k)); }, tryOn(id) { setHero(id); const h = G.hero; h.reset(); h.looks(); h.pos.set(0, 0, 5); h.yaw = .35; h.c.mat.color.set(0xffffff); h.c.u.uGlow.value = 1; h.sword.visible = h.core.visible = true; }, start(p) {
  G.coop = null; G.tut = null; tutUI(); startAudio(); sfx('pick'); G.sid = G.nm = ''; G.tier = p.stage; wearKit(p.kit); G.kind = 'fight'; enter(0); $('#fade').classList.remove('on'); offer('첫 방에 가져갈 장비를 고르세요', () => roomIn());
} });
// ---- boss rush and awakened bosses: see arena.js. Alone here; in a party the host runs the same (coop.js).
const A = arena({ G, $, store, show, faceAt: (e, id) => faceAt(e, id), ready: charReady, chosen: () => { if (!can(IDS[heroI])) pickHero(0); return IDS[heroI]; }, shelf: X.shelf, reach: X.reach, beatIt: id => X.dress(id, 4), share: t => X.send($('#endText'), '강철 날개', t), go(mode, tier) {
  G.coop = null; G.tut = null; tutUI(); startAudio(); sfx('pick'); G.sid = G.nm = ''; G.bond = {}; setMode(mode); setHero(IDS[heroI]); G.tier = tier; const h = G.hero; fresh(); h.reset(); h.looks(); h.c.mat.color.set(0xffffff); h.c.u.uGlow.value = 1; h.sword.visible = h.core.visible = true; G.kills = 0; G.runT = 0; G.offered = new Set(); G.fresh = []; enter(LAST); $('#fade').classList.remove('on'); modsUI(); offer(mode === 'rush' ? '보스 연속전에 가져갈 장비를 고르세요' : `각성한 ${wa(KINDS[G.stage.boss].name)} 싸울 장비를 고르세요`, () => roomIn(), MODES[mode].picks);
} });
function setMode(m) { G.mode = m; G.rule = m ? MODES[m] : null; if (!m) G.wild = false; }
function arenaEnd() {
  const c = G.coop, o = A.end(G.result), go = $('#bNextLap'), again = $('#bAgain'); $('#endTale').hidden = true; $('#end').classList.remove('told'); $('#endStats').className = 'day'; $('#endStats').textContent = ''; for (const [k, v] of o.rows) { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); $('#endStats').append(d); }
  saveUI('#end'); if (c) { endWas = null; endButtons(G.result, go, again); if (!c.host) $('#endText').textContent += ' 방장이 고르면 다시 시작합니다.'; } else { go.hidden = false; go.textContent = '다시 도전'; again.hidden = !o.canShare; again.textContent = '기록 보내기'; again.className = 'sub'; $('#bHome').textContent = '처음으로'; } G.share = o.share; show('end'); if (G.result && G.stage.end && !G.auto) dawn();
}
// ---- the picture that fills the screen before a boss
// the sorcerer has a second picture for the awakened fight
const faceOf = () => G.wild && G.stage.boss === 'mage' ? 'mage_w' : G.stage.boss;
const posters = {}; function poster(k) { if (posters[k]) return posters[k]; const im = posters[k] = new Image(); im.src = `assets/art/${k}.webp`; im.decode?.().then(() => { im.ok = true; }).catch(() => { if (im.complete && im.naturalWidth) im.ok = true; else delete posters[k]; }); return im; }
function dayEnd() {
  const w = G.result, rows = X.endDaily(w), go = $('#bNextLap'), again = $('#bAgain'); X.reach(); $('#endTale').hidden = true; $('#end').classList.remove('told'); $('#endStats').className = 'day'; $('#endStats').textContent = ''; for (const [k, v] of rows) { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); $('#endStats').append(d); }
  go.hidden = again.hidden = false; go.textContent = '다시 도전'; again.textContent = '기록 보내기'; again.className = 'sub'; $('#bHome').textContent = '처음으로'; saveUI('#end'); show('end');
}
const dayReady = () => { const p = X.plan(); return charReady(p.hero) && charReady(p.boss); };
function dayUI() { const p = X.plan(), o = X.today(); $('#dayLine').textContent = o ? `내 기록 ${o[1].toLocaleString('ko-KR')}점` : `${HEROES[p.hero].name}, ${p.rule.name}`; $('#dareLine').textContent = `오늘: ${p.rule.name}`; $('#bFeats').classList.toggle('new', !!store.get('feat!', 0)); }
function bindExtras() {
  $('#bDaily').onclick = () => { X.openDaily(); const t = setInterval(() => { const ok = dayReady(); $('#bDayGo').disabled = !ok; $('#bDayGo').textContent = ok ? '도전하기' : '불러오는 중'; if (ok || $('#daily').hidden) clearInterval(t); }, 200); }; $('#bDayGo').onclick = () => dayReady() && X.goDaily(); $('#bDayShare').onclick = () => X.shareDaily($('#dayBest')); $('#bDayBack').onclick = A.dares; $('#bDares').onclick = () => { startAudio(); A.dares(); }; $('#bRush').onclick = A.rush; $('#bWild').onclick = () => A.wild(); $('#bDareBack').onclick = title; for (const b of document.querySelectorAll('.dareBack')) b.onclick = () => { pickHero(0); A.dares(); }; for (const b of document.querySelectorAll('.dareHero')) b.onclick = () => openRoster(); $('#bRushGo').onclick = $('#bWildGo').onclick = A.start;
  $('#bFeats').onclick = () => { startAudio(); X.openFeats(); }; $('#bFeatBack').onclick = title; $('#bBookWild').onclick = () => { const k = bookKind; title(); A.pick(k); A.wild(k); }; $('#bSay').addEventListener('pointerdown', e => { e.preventDefault(); X.sayUI(); });
}
let snapCam = true; const hexGeo = new THREE.OctahedronGeometry(1);
function title() {
  pics.marks();
  if (G.coop) { G.coop.leave(); G.coop = null; shownRooms(null); } G.menu = false; bank(); G.tut = null; G.daily = null; setMode(''); $('#endCrew').hidden = $('#endRow').hidden = $('#splash').hidden = true; tutUI(); G.state = 'title'; G.tier = 0; G.lvI = clamp(store.get('level', 1) | 0, 0, LEVELS.length - 1); told.clear(); pages = pageEnd = caps = choice = null; showcase(null); enter(0); pickHero(0); show('title'); setMood('calm'); setTune('title');
  recordUI(); contUI(); dayUI();
}
// ---- heroes and their unlocks
function recordUI() { const b = store.get(bestKey(G.lvI), 0), w = store.get('wins', 0); $('#record').textContent = w ? `보스 격파 ${w}번${b ? `, ${LEVELS[G.lvI].name} 최고 기록 ${clock(b)}` : ''}${store.get('tier', 0) ? `, 최고 ${store.get('tier', 0) + 1}단계` : ''}` : ''; }
const bestKey = i => i === 1 ? 'best2' : 'best2.' + i;
STAGES.forEach((s, i) => { HEROES[s.boss].how = `${i + 1}단계 보스를 쓰러뜨리면 그 세이브에서 고를 수 있습니다`; });
const IDS = [...Object.keys(HEROES).filter(isFree), ...STAGES.map(s => s.boss)], owned = new Set(IDS.filter(isFree)); // `owned`: who can be picked outside of a save
// A boss joins the run that beat it and nobody else: each save has its own company. Older saves did not write it down, but their stage tells.
const beat = r => Array.isArray(r?.won) ? r.won.filter(k => HEROES[k]) : r ? STAGES.slice(0, r.tier).map(s => s.boss) : [], company = r => new Set([...owned, ...beat(r), ...(r ? [r.id] : [])]), won = () => new Set(['run', 'crew'].flatMap(k => runs.all(k)).flatMap(beat)), can = id => owned.has(id) || ((!!G.coop?.duel || !!G.mode) && won().has(id)), names = a => a.slice(0, 3).map(id => HEROES[id].name).join(', ') + (a.length > 3 ? ` 외 ${a.length - 3}명` : '');
let heroI = IDS.indexOf(store.get('last', 'hero')); if (!owned.has(IDS[heroI])) heroI = 0;
function unlock(id) { if (G.coop?.duel || G.daily || G.mode || beat(saved()).includes(id)) return; G.fresh.push(HEROES[id].name); setTimeout(() => G.toast(HEROES[id].name + ' 합류', '이 세이브에서 고를 수 있습니다', 3200), 1800); }
function setHero(id) { if (G.hero?.id !== id) { G.hero?.remove(); G.hero = new Hero(G, id); G.scene.add(G.hero.c.root); } recolor(); }
function recolor() { const h = G.hero; h.light(X.glow()); if (!G.coop) dye(h, X.paint(h.id)); }
function pickHero(d) {
  if (!can(IDS[heroI])) heroI = max(0, IDS.indexOf(store.get('last', 'hero'))); if (!can(IDS[heroI])) heroI = 0; if (d) { const a = IDS.filter(can); heroI = IDS.indexOf(a[(a.indexOf(IDS[heroI]) + d + a.length) % a.length]); } const id = IDS[heroI], K = HEROES[id], has = can(id), there = charReady(id); setHero(there ? id : 'hero'); const h = G.hero; h.reset(); h.mods = new Set(has && there && id === 'hero' ? ['wings'] : []); h.looks(); h.pos.set(0, 0, 5); h.vel.set(0, 0, 0); h.yaw = .35;
  h.c.mat.color.set(has && there ? 0xffffff : 0x05070a); h.c.u.uGlow.value = has && there ? 1 : 0; h.sword.visible = h.core.visible = has && there; h.c.body.traverse(m => { if (m.isMesh && m.material !== h.c.mat) m.visible = has && there; });
  $('#heroName').textContent = there ? K.name : '불러오는 중'; $('#heroText').textContent = !there ? '잠시만 기다려 주세요' : has ? `${K.text}. 필살기: ${K.sp}` : K.how; if (owned.has(id)) store.set('last', id); contUI();
}
// In the waiting room: step through the heroes this player has; friends see the choice at once.
const faceAt = (e, id) => { const i = max(0, IDS.indexOf(id)); e.style.backgroundPosition = `${i % 6 * 20}% ${(i / 6 | 0) * 20}%`; }, mine = () => IDS.filter(id => can(id) && charReady(id));
function swapHero(d) { if (G.coop?.ph !== 'lobby') return; const a = mine(), i = a.indexOf(G.hero.id); if (!a.length) return; heroI = IDS.indexOf(a[(max(0, i) + d + a.length) % a.length]); startAudio(); sfx('pick'); pickHero(0); uiKey = ''; partyUI(); }
// Every face on one page: a tap picks it. Outside of a save these are the heroes everyone has; for a save, `pick.r`, they are
// joined by the bosses it has beaten, and those still to beat say where they are.
let choice = null;
function openRoster(c) {
  choice = c?.done ? c : null; const list = $('#rosterList'), r = choice?.r, set = choice ? company(r) : new Set(IDS.filter(can)), mate = k => set.has(k) && !isFree(k), ids = choice ? [...IDS.filter(mate), ...IDS.filter(k => !mate(k))] : IDS.filter(k => set.has(k)), lobby = G.state === 'party', now = choice ? choice.now : IDS[heroI]; if (!choice && lobby && G.coop?.ph !== 'lobby') return; startAudio(); sfx('pick'); list.replaceChildren(); const n = beat(r).filter(k => !owned.has(k)).length;
  $('#rosterHead').textContent = choice ? `${r ? called(r) : '이번 판'}에서 쓸 영웅 (${G.coop ? '파티' : '혼자'})` : '캐릭터 고르기'; $('#rosterText').textContent = choice ? n ? `이 세이브에서 이긴 보스 ${n}명을 고를 수 있습니다. 그 보스로 다른 보스를 이기면 별이 늘고 강해집니다. 장비는 그대로입니다.` : '보스를 이기면 이 세이브에 합류합니다. 장비는 그대로 이어집니다.' : G.coop?.duel || G.mode ? '내 세이브에서 이긴 보스도 모두 쓸 수 있습니다.' : '보스는 쓰러뜨린 세이브에서만 고를 수 있습니다. 세이브를 누르면 나옵니다.';
  const x = $('#bRosterX'); x.textContent = choice ? '계속하기' : '닫기'; x.className = choice ? 'main' : 'sub'; x.toggleAttribute('data-first', !!choice); $('#bRosterNo').hidden = !choice?.back;
  for (const id of ids) { const b = document.createElement('button'), f = document.createElement('i'), n = document.createElement('span'), K = HEROES[id], has = set.has(id); f.className = 'face'; faceAt(f, id); const st = mate(id) && choice ? starOf(r?.bond?.[id]) : 0; n.textContent = has ? K.name : '잠김'; b.append(f, n); if (mate(id) && choice) { const e = document.createElement('em'); e.textContent = '★'.repeat(st) + '☆'.repeat(STARS.length - st); e.title = `이 영웅으로 이긴 보스 ${r?.bond?.[id] | 0}명`; b.append(e); } b.classList.toggle('lock', !has); b.classList.toggle('lord', !isFree(id)); b.classList.toggle('mate', mate(id)); b.setAttribute('aria-pressed', id === now); b.setAttribute('aria-label', has ? K.name : `${K.name}, 잠김. ${K.how}`);
    b.onclick = () => { if (!has) { $('#rosterText').textContent = `${K.name}: ${K.how}`; return; } if (!charReady(id)) { $('#rosterText').textContent = `${K.name}: 불러오는 중입니다. 잠시 뒤에 눌러 주세요`; return; } sfx('pick'); if (choice) { chosen(id); return; } if (G.state === 'party' && G.coop?.ph !== 'lobby') return; heroI = IDS.indexOf(id); pickHero(0); closeRoster(); }; list.append(b); }
  show('roster'); requestAnimationFrame(() => list.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' }));
}
function chosen(id) { const c = choice; if (!c) return; choice = null; c.done(id || c.now); }
function closeRoster(back) { if ($('#roster').hidden) return; if (choice) { if (!back) chosen(); else if (choice.back) { const f = choice.back; choice = null; f(); } return; } if (G.state === 'party') { uiKey = ''; show('party'); partyUI(); } else if (G.state === 'title') G.mode ? A.back() : show('title'); }
// the same kit on another pair of shoulders
const starIn = id => isFree(id) ? 0 : starOf(G.bond?.[id]), fitHp = (o, a, b) => { const d = HEROES[b].hp - HEROES[a].hp + STAR_HP * (starIn(b) - starIn(a)), q = o.hp / o.maxHp; return { maxHp: max(1, o.maxHp + d), hp: max(1, Math.round((o.maxHp + d) * q)) }; };
function recast(id) { const o = G.hero; if (o.id === id || !HEROES[id]) return; const keep = { lvl: { ...o.lvl }, mods: new Set(o.mods), boost: o.boost, gauge: o.gauge, yaw: o.yaw, spent: o.spent, ...fitHp(o, o.id, id) }, at = o.pos.clone(); setHero(id); const h = G.hero; h.reset(); Object.assign(h, keep); h.pos.copy(at); h.charges = h.maxCharges; h.looks(); modsUI(); }
// in a party everyone chooses at the same time, and nobody has to wait for long
function choose(done) { const t = { r: saved() || null, now: G.hero.id, done: id => { recast(id); done(); } }; if (G.auto && !G.autoPick) { done(); return; } G.state = 'choose'; openRoster(t); setTimeout(() => { if (choice === t && G.state === 'choose') chosen(); }, 25000); }
// ---- the book of defeated enemies
const seen = store.get('book', {}); function book(k) { seen[k] = (seen[k] || 0) + 1; store.set('book', seen); }
let show3d = null; function showcase(kind) {
  if (show3d) { G.scene.remove(show3d.c.root); show3d.c.mat.dispose(); show3d = null; } if (G.hero) G.hero.c.root.visible = !kind; if (!kind) return; const K = KINDS[kind], got = !!seen[kind], c = isMob(kind) ? makeMob(kind, K.h * 1.12, K.rim, .5) : makeChar(kind, K.show || 2.3, K.rim || 0xffb090, .5, K.gain || 1.3), o = isMob(kind) ? {} : dress(kind, c); c.root.position.set(0, 0, 5); G.scene.add(c.root); show3d = { c, o, kind };
  if (!got) c.root.traverse(m => { if (m.userData.cut) m.visible = false; else if (isMob(kind)) { if (m.isMesh && m.material.color) m.material.color.set(0x05070a); c.u.uGlow.value = 0; } else if (m.material) { if (m.material === c.mat) { m.material.color.set(0x05070a); c.u.uGlow.value = 0; } else if (!m.material.isMeshBasicMaterial) m.material = blackMat; else m.visible = false; } });
}
const pics = gallery({ G, $, store, show, poster, shelf: X.shelf, back: () => openBook(), top: () => onTop() });
const blackMat = new THREE.MeshLambertMaterial({ color: 0x05070a });
let bookKind = 'can'; const ORDER = [...new Set(STAGES.flatMap(s => [...s.cast, s.boss]))];
function openBook(k = bookKind) {
  bookKind = k; G.state = 'book'; const order = ORDER, there = isMob(k) || charReady(k); showcase(there ? k : null); G.hero.c.root.visible = false; show('book'); pics.marks();
  const box = $('#bookList'); box.innerHTML = ''; for (const q of order) { const b = document.createElement('button'); b.textContent = seen[q] ? KINDS[q].name : '???'; b.setAttribute('aria-pressed', q === k); if (q === k) b.dataset.first = ''; b.onclick = () => { const y = box.scrollTop; openBook(q); box.scrollTop = y; }; if (KINDS[q].boss) b.className = 'lord'; box.append(b); }
  const on = box.querySelector('[aria-pressed=true]'); if (on && (on.offsetTop < box.scrollTop || on.offsetTop + on.offsetHeight > box.scrollTop + box.clientHeight)) box.scrollTop = on.offsetTop - box.clientHeight / 2 + 22;
  $('#bookName').textContent = seen[k] ? KINDS[k].name : '미확인'; $('#bookText').textContent = !there ? '불러오는 중입니다.' : seen[k] ? KINDS[k].text : '한 번 쓰러뜨리면 모습과 설명이 열립니다.'; $('#bBookWild').hidden = !seen[k] || !KINDS[k].boss; $('#bookN').textContent = seen[k] ? `쓰러뜨린 수 ${seen[k]}` : '';
}
// ---- runs in progress (saves.js). Each is kept at every room door, with a copy from the start of the stage (`cp`) to go
// back to after a defeat.
function current(r) { if (!HEROES[r.id] || !Array.isArray(r.mods)) return false; if (r.v < 3 || !r.v) { r.room = [0, 1, 2, 2, 3][r.room]; r.v = 3; } if (r.v === 3) for (const q of [r, r.cp]) if (q) { q.v = 4; q.tier = moved(q.tier); } if (r.v === 4) { for (const q of [r, r.cp]) if (q) { q.v = 5; q.tier = wider(q.tier); } } return r.room >= 0 && r.room <= LAST && r.tier >= 0; }
const runs = shelf(store, current), slotKey = () => G.coop ? 'crew' : 'run', slotId = () => G.coop ? G.coop.sid : G.sid, runName = () => (G.coop ? G.coop.nm : G.nm) || '';
const saved = (k = slotKey()) => runs.get(k, slotId()); // the run being played
function save(room, pick, next) {
  if (G.daily || G.mode) return;
  const h = G.hero, k = slotKey(), key = slotId(), old = runs.get(k, key), r = { v: 5, key, sid: G.coop?.sid, name: runName(), lv: G.lvI, lo: G.low, id: h.id, kd: room > 0 && room < LAST && !pick && !next ? G.kind : 'fight', lvl: h.lvl, ph: G.perk('hp'), rr: G.rolls, got: G.got, mods: [...h.mods], hp: h.hp, maxHp: h.maxHp, boost: h.boost, gauge: h.gauge, sp: h.spent, bond: G.bond, room, pick, won: [...new Set([...(old ? beat(old) : []), ...(pick ? [G.stage.boss] : [])])], tier: pick ? G.tier + 1 : G.tier, runT: G.runT, kills: G.kills, with: G.coop ? G.coop.allies.map(a => a.name) : undefined };
  r.cp = room === 0 ? { ...r, hp: h.maxHp } : old && old.tier === r.tier ? old.cp : G.coop ? { ...r, room: 0, kd: 'fight', pick: false, hp: h.maxHp, sp: 0 } : undefined; runs.put(k, r);
}
// beaten: back to the start of the stage. A nameless run that never left the first stage is over.
function rewind() { if (G.coop?.duel || G.tut || G.daily || G.mode) return; const k = slotKey(), r = saved(k), c = r?.cp; if (c && (c.tier > 0 || r.name)) { const id = G.hero.id, q = { ...c, id, ...fitHp(c, c.id, id) }; runs.put(k, { ...q, key: r.key, name: r.name, cp: q }); } else if (r) runs.del(k, r.key); }
const canLoad = r => !!r && G.ready && charReady(r.id) && (r.room < LAST || charReady(stageOf(r.tier).boss)), where = r => `${r.tier + 1}단계 ${stageOf(r.tier).name} ${r.room + 1}번째 방`, called = r => r.name || '이름 없는 세이브';
function contUI() {
  const all = runs.all('run'), id = IDS[heroI], b = $('#bStart'), own = owned.has(id) && charReady(id); b.disabled = !own && !all.some(canLoad); b.textContent = all.length || owned.has(id) ? '출격' : '잠김'; if (all.length) $('#record').textContent = `혼자 하던 판: ${all[0].name ? all[0].name + ', ' : ''}${where(all[0])}`;
  if (!$('#slot').hidden) slotUI();
}
// Which run to go on with, or a new one? Asked only when there are saves.
// Runs played alone are blue and those of a party green, everywhere a save is named. From the title both can be looked at, each
// under its own tab; in a party's room only the party's are there.
const MODE = { run: '혼자용', crew: '파티용' }; let slotWant = ''; function tabUI() { const lob = G.state === 'party'; $('#slotTabs').hidden = lob; $('#slot .panel').dataset.k = slotFor; for (const k in MODE) { const b = $(k === 'run' ? '#tabRun' : '#tabCrew'); b.setAttribute('aria-selected', k === slotFor); b.querySelector('b').textContent = runs.all(k).length; } $('#newRow').hidden = !lob && slotFor === 'crew'; $('#bToParty').hidden = lob || slotFor !== 'crew'; }
let slotFor = null, slotSeen = ''; function openSlot(k) { slotFor = k; slotSeen = ''; $('#newName').value = ''; slotUI(); show('slot'); }
// how many of a party's friends are in the room now: their phones say which parties they have been in
function crewHere(r) { const c = G.coop, adm = c ? c.admit() : [], fr = c ? c.s.friends().filter(f => adm.includes(f.peer)) : [], n = fr.filter(f => Array.isArray(f.d.i?.v) && f.d.i.v.includes(r.key)).length, of = r.with?.length || 0; return { n, of, all: n > 0 && n >= of && n === fr.length }; }
function slotUI() {
  const solo = slotFor === 'run', h = G.hero, id = solo ? IDS[heroI] : h.id, own = owned.has(id) && charReady(id), room = G.state === 'party', list = runs.all(slotFor).map(r => ({ r, c: solo ? null : crewHere(r), ok: canLoad(r) })); if (!solo && room) list.sort((p, q) => (q.r.key === slotWant) - (p.r.key === slotWant) || q.c.all - p.c.all || q.c.n - p.c.n); tabUI();
  const key = JSON.stringify([list.map(q => [q.r.key, q.r.name, q.r.t, q.c, q.ok]), own, id, slotFor, room]); if (key === slotSeen) return; slotSeen = key; $('#slotHead').textContent = room ? '파티 세이브' : '세이브 고르기'; const box = $('#slotList'); box.textContent = '';
  for (const { r, c, ok } of list) {
    const row = document.createElement('div'), b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('small'), d = document.createElement('button'); row.className = 'save ' + slotFor + (c?.all ? ' here' : ''); b.className = 'load'; d.className = 'del'; b.type = d.type = 'button'; b.disabled = !ok; const tag = document.createElement('em'); tag.textContent = MODE[slotFor]; n.textContent = called(r); n.prepend(tag); const lines = [where(r), `${LEVELS[r.lv]?.name || '보통'}, ${HEROES[r.id].name}, 장비 ${r.mods.length}개${beat(r).length ? `, 이긴 보스 ${beat(r).length}명` : ''}`, `${day(r.t)} 저장`]; if (c && !room) lines.push(r.with?.length ? `함께한 친구: ${r.with.join(', ')}` : '함께한 친구 기록 없음'); else if (c) lines.push(r.key === slotWant ? '방금 고른 세이브입니다' : c.all ? `모두 모였습니다: ${r.with.join(', ')}` : r.with?.length ? `함께한 친구: ${r.with.join(', ')} (${c.n}/${c.of}명 모임)` : '함께한 친구 기록 없음');
    for (const l of lines) { const e = document.createElement('span'); e.textContent = l; t.append(e); } b.append(n, t); b.onclick = () => slotGo(r.key); d.textContent = '지우기'; d.setAttribute('aria-label', `${called(r)} 지우기`); d.onclick = () => { if (d.dataset.sure) { runs.del(slotFor, r.key); slotUI(); if (G.state === 'title') { recordUI(); contUI(); } return; } d.dataset.sure = 1; d.textContent = '정말?'; const go = beat(r), e = $('#slotNote'), was = e.textContent, ask = `이 세이브에서 얻은 ${names(go)}도 함께 사라집니다.`; if (go.length) { e.textContent = ask; e.classList.add('warn'); } setTimeout(() => { delete d.dataset.sure; d.textContent = '지우기'; e.classList.remove('warn'); if (e.textContent === ask) e.textContent = was; }, go.length ? 6000 : 3000); }; row.append(b, d); box.append(row);
  }
  box.hidden = !list.length; $('#bFresh').disabled = !own; $('#slotNote').textContent = !solo && !room ? list.length ? '친구와 이어 하는 세이브입니다. 누르면 방 만들기로 갑니다.' : '아직 파티 세이브가 없습니다. 친구와 파티를 하면 여기에 생깁니다.' : !own ? '잠긴 기체로는 새로 시작할 수 없습니다.' : solo ? `${list.length ? '' : '아직 혼자용 세이브가 없습니다. '}새로 시작하면 ${HEROES[id].name}(으)로 1단계부터 합니다.${list.length ? ' 다른 세이브는 그대로 남습니다.' : ''}` : '세이브를 누르면 이어 하고, 처음 온 친구는 비슷한 수의 장비를 받습니다. 새로 시작해도 다른 세이브는 남습니다.';
}
const day = t => { const d = new Date(t || 0); return t ? `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : ''; };
function toParty(key = '') { const r = key && runs.get('crew', key); slotWant = key; if (!owned.has(IDS[heroI])) pickHero(0); openParty(r ? `'${called(r)}' 이어 하기: 파티를 만들고, 친구가 모이면 시작을 누르세요.` : ''); }
function remake(key) { title(); toParty(key); }
function slotBack() { show(G.state === 'party' ? 'party' : 'title'); }
const taken = (k, name, key) => runs.all(k).some(r => r.name === name && r.key !== key);
function slotGo(key) { // without a key: a new run
  const r = key ? runs.get(slotFor, key) : null, nm = key ? '' : clean($('#newName').value); if (key && !canLoad(r)) return; if (slotFor === 'crew' && G.state !== 'party') { toParty(key); return; } if (nm && taken(slotFor, nm)) { $('#slotNote').textContent = `'${nm}' 세이브가 이미 있습니다. 다른 이름을 써 주세요.`; return; }
  if (slotFor === 'run') { if (r) openRoster({ r, now: r.id, done: id => resume(r, id), back: () => openSlot('run') }); else { show(null); begin(nm); } return; } if (!roomReady()) { slotBack(); return; } startAudio(); sfx('pick'); if (r) { G.lvI = LEVELS[r.lv] ? r.lv : G.lvI; G.coop.load(r); } else G.coop.start(0, false, nm);
}
// Giving the run a name, from the menu or after a stage. In a party the host names it for everyone.
function saveUI(at) {
  const e = $('#saveRow'), c = G.coop, r = G.tut || G.mode || c?.duel || G.state === 'title' ? null : saved(), box = $(at + ' .panel'); e.hidden = !r; if (!r) return; box.insertBefore(e, at === '#pause' ? $('#lvRow') : $('#end .btns')); const guest = !!c && !c.host; $('#saveRow strong').textContent = c ? '저장 (파티용)' : '저장 (혼자용)'; e.classList.toggle('crew', !!c); $('#saveLine').hidden = guest; $('#saveName').value = r.name || '';
  $('#saveText').textContent = guest ? r.name ? `방장이 '${r.name}'(으)로 저장했습니다.` : '방장이 세이브 이름을 정합니다.' : r.name ? '' : '이름을 쓰고 저장하면 나중에 골라서 이어 할 수 있습니다.';
}
function saveAs(box = $('#saveName'), note = $('#saveText')) {
  const r = saved(), n = clean(box.value), k = slotKey(), say = t => { note.textContent = t; }; if (!r || (G.coop && !G.coop.host)) return; if (!n) return say('세이브 이름을 먼저 써 주세요.'); if (taken(k, n, r.key)) return say(`'${n}' 세이브가 이미 있습니다. 다른 이름을 써 주세요.`); if (!r.name && runs.all(k).filter(q => q.name).length >= CAP) return say(`세이브는 ${CAP}개까지입니다. 시작 화면에서 안 쓰는 것을 지워 주세요.`);
  if (linked() && !store.get('kept', 0) && navigator.storage?.persist) { store.set('kept', 1); navigator.storage.persist().catch(() => { }); } // ask the browser not to clear the saves by itself
  if (G.coop) G.coop.nm = n; else G.nm = n; runs.put(k, { ...r, name: n }); box.value = n; box.blur(); sfx('pick'); say(`'${n}'(으)로 저장했습니다. ${from(r)}`); return true;
}
// ---- saving and leaving: one window, opened by the disk button, by 나가기 in the menu and by the phone's own back button
const from = r => `${where(r)}부터 이어집니다.`, onTop = () => document.querySelector('.screen:not([hidden])')?.id || null; let leaveTo = null;
function freeName(k, key) { const d = new Date(), n = `${d.getMonth() + 1}월 ${d.getDate()}일`; for (let i = 1; ; i++) { const q = i > 1 ? `${n} (${i})` : n; if (!taken(k, q, key)) return q; } }
function openLeave() {
  const c = G.coop, lob = G.state === 'party'; if (G.state === 'title' || !$('#leave').hidden) return; if (G.state === 'fade' || G.state === 'equip') { setTimeout(openLeave, 300); return; } if (G.tut) { pauseAudio(false); title(); return; }
  if (G.state === 'play') pause(true); leaveTo = onTop(); if (leaveTo === 'pause') leaveTo = null; releaseAll();
  const r = lob || G.mode || c?.duel ? null : saved(), own = !!r && (!c || c.host); $('#lvRowName').hidden = $('#bLvOnly').hidden = !own; $('#bLvNo').hidden = own && !!r.name; $('#leaveHead').textContent = own ? '저장하고 나갈까요?' : lob ? '방에서 나갈까요?' : '게임에서 나갈까요?'; $('#bLvGo').textContent = own ? '저장하고 나가기' : '나가기'; $('#bLvNo').hidden ||= !own; $('#leaveName').value = own ? r.name || freeName(slotKey(), r.key) : '';
  $('#leaveText').textContent = own ? from(r) : lob ? '나가면 방 번호를 다시 눌러야 들어올 수 있습니다.' : c?.duel ? '대결은 저장되지 않습니다.' : r ? `내 장비는 자동으로 저장됩니다. 세이브 이름은 방장이 정합니다.` : G.mode ? '보스 연속전과 각성 보스는 저장되지 않습니다. 나가면 이번 판은 사라집니다.' : G.daily ? '오늘의 도전은 저장되지 않습니다. 나가면 이번 기록은 사라집니다.' : '아직 출격 전이라 저장할 것이 없습니다.';
  $('#leaveMore').textContent = c?.host && !lob && !c.duel && c.allies.length ? '나가면 남은 친구가 방장을 이어받아 계속합니다.' : own && !r.name ? '이름 없이 나가면 최근 것 몇 개만 남습니다.' : ''; $('#leave .panel').dataset.k = slotKey(); show('leave');
}
function stay() { if ($('#leave').hidden) return; if (G.state === 'pause' || (G.coop && G.state === 'play')) pause(false); else show(leaveTo); }
function quit() { pauseAudio(false); title(); }
// The phone's back button. One extra step is kept in the browser's history, put there by a tap because browsers ignore steps a page
// adds by itself; going back uses it up, and instead of the page closing the game goes one screen back.
let armed = false; function arm() { if (armed) return; try { history.pushState({ sw: 1 }, ''); armed = true; } catch { /* not allowed here: back works as it always did */ } }
function goBack() {
  const at = onTop(); if (at === 'leave') stay(); else if (at === 'slot') slotBack(); else if (at === 'roster') closeRoster(true); else if (at === 'backup') $('#bkBack').click(); else if (at === 'homeapp') $('#haBack').click(); else if (at === 'feats' || at === 'dares') title(); else if (at === 'view') pics.leave(); else if (at === 'gallery') openBook(); else if (at === 'daily' || at === 'rush' || at === 'wild') { pickHero(0); A.dares(); } else if (at === 'title') history.back();
  else if (at === 'pause') pause(false); else if (G.state === 'title' || G.state === 'book') title(); else if (at === 'party' && !G.coop) title(); else openLeave();
}
function launch() { if (runs.all('run').length || runs.all('crew').length) openSlot('run'); else if (!store.get('tut', 0) && !store.get('wins', 0)) { show(null); practice(() => begin()); } else begin(); }
// put a saved kit on; `n` is how many pieces everyone should have, for friends whose own save is missing or older
function wearKit(r, n = 0) {
  G.bond = { ...(r?.bond || {}) }; if (r) setHero(r.id); const h = G.hero; h.reset(); tally(); if (r) { h.mods = new Set(r.mods.filter(byId)); h.lvl = {}; for (const m of h.mods) h.lvl[m] = clamp(r.lvl?.[m] | 0, 1, TOP); const add = 8 * max(0, G.perk('hp') - (r.ph | 0)); Object.assign(h, { hp: max(1, r.hp + add), maxHp: r.maxHp + add, boost: r.boost, gauge: r.gauge, spent: r.sp | 0 }); }
  while (h.pieces < n) { const left = UPGRADES.filter(u => h.rank(u.id) < TOP); if (!left.length) { h.boost++; continue; } const u = left[random() * left.length | 0]; h.lvl[u.id] = h.rank(u.id) + 1; h.mods.add(u.id); if (u.id === 'armor') { h.maxHp += 40; h.hp += 40; } }
  h.charges = h.maxCharges; h.looks(); h.c.mat.color.set(0xffffff); h.c.u.uGlow.value = 1; h.sword.visible = h.core.visible = true; Object.assign(G, { fresh: [], kills: r?.kills || 0, runT: r?.runT || 0, offered: new Set(h.mods), kind: ROOMS[r?.kd] ? r.kd : 'fight', rolls: r ? r.rr | 0 : G.perk('luck'), got: r?.got | 0, loot: 0, low: min(r?.lo ?? 1, G.lvI) }); modsUI();
}
function resume(r = saved('run') || runs.all('run')[0], id = '') {
  if (!canLoad(r)) return; G.sid = r.key; G.nm = r.name; if (G.state === 'title' && LEVELS[r.lv]) G.lvI = r.lv; startAudio(); sfx('pick'); G.tier = r.tier; G.tut = null; wearKit(r); if (id) recast(id); enter(r.room); $('#fade').classList.remove('on');
  if (r.pick) offer(`${r.tier + 1}단계 ${stageOf(r.tier).name}에 가져갈 장비를 고르세요`, () => roomIn()); else roomIn();
}
function plain() { G.bond = {}; if (!can(G.hero.id)) setHero(IDS[heroI]); } // a new run starts without the bosses of the old one
function begin(nm = '') { plain(); G.sid = newKey(); G.nm = nm; G.tut = null; tutUI(); fresh(); G.tier = 0; startAudio(); sfx('pick'); G.fresh = []; G.hero.reset(); G.hero.looks(); G.kills = 0; G.runT = 0; G.low = G.lvI; G.offered = new Set(); told.clear(); enter(0); const go = () => offer('출격 전에 장비를 하나 고르세요', () => roomIn()); if (G.auto) go(); else { G.state = 'story'; tell(PROLOGUE, go); } }
// ---------------------------------------------------------------- the tale
const told = new Set(); let pages = null, pageI = 0, pageEnd = null, capT = 0;
function tale() { // what has to be told on entering this room, once a run
  const i = G.roomI, lap = G.tier >= STAGES.length, last = i === LAST && (G.stage.end || G.stage.mid && !lap); if (G.auto || G.tut || G.daily || G.mode || G.coop?.duel || (i && !last)) return null; const k = G.tier + '/' + i; if (told.has(k)) return null; told.add(k);
  return last ? G.stage.mid ? MIDWAY : lap ? AGAIN_LAST : LAST_WORDS : lap ? G.tier % STAGES.length ? null : AGAIN : TALE[G.stage.boss].in;
}
function leaf(el, [who, text]) { const f = el.querySelector('.face'), n = el.querySelector('strong'); f.hidden = n.hidden = !who; if (who) { faceAt(f, who); n.textContent = HEROES[who].name; } el.querySelector('p').textContent = text; el.className = el.className.replace(/ (by|voice)\S*/g, '') + (who ? ' by-' + who : ' voice'); }
function tell(list, end) { pages = list; pageI = 0; pageEnd = end; releaseAll(); leaf($('#tale'), list[0]); tellUI(); show('story'); }
function tellUI() { const a = pages === MIDWAY && pages[pageI][0] === 'tyrant' && poster('tyrant_s'), e = $('#story'); if (a?.ok) e.style.setProperty('--art', `url("${a.src}")`); e.classList.toggle('art', !!a?.ok); const b = $('#tale'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; $('#taleN').textContent = `${pageI + 1} / ${pages.length}`; $('#bTale').textContent = pageI + 1 < pages.length ? '다음' : '계속'; }
function turnPage(all) { if (!pages) return; sfx('dash'); if (!all && ++pageI < pages.length) { leaf($('#tale'), pages[pageI]); tellUI(); return; } const f = pageEnd; pages = pageEnd = null; f?.(); }
// friends cannot all wait for one reader, so a party gets captions that turn by themselves
const SPAN = 4.2; let caps = null; function caption(list) { caps = list; capT = 0; } function captions(dt) { const e = $('#cap'); if (!caps) { if (!e.hidden) e.hidden = true; return; } if (G.state !== 'play') { caps = null; return; } const was = capT ? capT / SPAN | 0 : -1; capT += dt; const i = capT / SPAN | 0; if (i >= caps.length) { caps = null; return; } if (i !== was) { leaf(e, caps[i]); e.hidden = false; $('#bCap').hidden = !(G.coop?.host && G.cut?.kind === 'tale'); } }
function dawn() { // the dead sun is gone and the morning comes up in its place
  const c = 0xffb877; G.scene.fog.color.set(c); G.scene.background.set(c); under.material.color.set(0xe08a5a); post.look(3); G.room.group.traverse(o => { if (o.userData.dead) { o.children.forEach(q => { q.visible = false; }); const h = halo(0xfff0c0, 30, 1), m = new THREE.Mesh(new THREE.SphereGeometry(4, 32, 20), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false })); h.position.z = -.5; G.sunUp = o; o.userData.y = o.position.y; o.add(h, m); } }); G.dawnT = 0; setTune('dawn');
}
function roomIn() {
  const list = tale(); if (list && !G.coop) { G.state = 'story'; setMood('calm'); tell(list, roomIn); return; }
  G.n0 = G.tally.n; if (G.roomI === 0) G.t0 = G.runT; G.state = 'play'; show(null); if (list && G.boss) { G.cut = { kind: 'tale', t: 0, T: list.length * SPAN, end: bossIntro }; caption(list); $('#toast').classList.remove('on'); save(G.roomI, false); setMood('boss'); $('#boss strong').textContent = G.boss.name; return; } if (list) setTimeout(() => G.coop && G.state === 'play' && G.roomI === 0 && caption(list), 2200); if (G.coop && !G.coop.duel) sign(); if (!G.coop?.duel) save(G.roomI, false); if (G.coop?.duel) { $('#boss strong').textContent = G.coop.foes[0]?.name || '친구'; setMood('boss'); G.cut = { kind: 'duel', t: 0, T: 2.4, end() { G.toast('시작', '', 900); sfx('gate'); } }; G.toast(G.room.name, G.coop.pals.length ? `${G.coop.pals.map(a => a.name).join(', ')} 님과 한 팀입니다. 먼저 두 판을 이기면 승리` : '먼저 두 판을 이기면 승리', 2000); return; } if (!G.boss) G.toast(G.room.name, `${G.daily ? '오늘의 도전' : `${G.tier + 1}단계`}, ${G.roomI + 1}번째 방, ${ROOMS[G.kind].name || G.lv.name}`); if (G.roomI === 0 && G.trick) { const T = G.trick; setTimeout(() => { if (G.trick === T && G.state === 'play' && G.roomI === 0) G.toast(T.name + ' 부하들', T.text, 3400); }, list ? 2400 + list.length * SPAN * 1000 : 2500); } setMood(G.boss ? 'boss' : 'fight'); if (G.boss) bossIntro(); }
const BOSSN = () => G.mode === 'rush' ? `${G.tier + 1}/${STAGES.length} ${G.boss.name}` : G.boss.name;
// First the picture, if this phone has it by now, then the boss itself. A tap moves on.
function bossIntro() {
  const im = poster(faceOf()), e = $('#splash'); $('#boss strong').textContent = BOSSN(); if (!im.ok || G.auto) { meet(3.6); return; } const q = TALE[G.stage.boss].cry; e.style.setProperty('--art', `url("${im.src}")`); e.classList.toggle('wild', !!G.wild); e.querySelector('em').textContent = [G.mode === 'rush' ? `${G.tier + 1} / ${STAGES.length}` : '', G.wild ? '각성' : ''].filter(Boolean).join(' '); e.querySelector('span').textContent = G.boss.title || '둥지의 주인'; e.querySelector('strong').textContent = KINDS[G.stage.boss].name; e.querySelector('q').textContent = q; e.classList.remove('off'); e.hidden = false; $('#toast').classList.remove('on'); sfx('roar'); G.buzz('special');
  G.cut = { kind: 'art', t: 0, T: G.mode === 'rush' ? 2.1 : 2.8, end() { e.classList.add('off'); setTimeout(() => { if (e.classList.contains('off')) e.hidden = true; }, 380); meet(G.boss.D?.heavy ? 3 : 1.7, true); } };
}
function meet(T, seen) { $('#card strong').textContent = G.boss.name; $('#card span').textContent = G.boss.title || '둥지의 주인'; $('#card q').textContent = TALE[G.stage.boss].cry; G.cut = { kind: 'boss', t: 0, T, end() { if (!G.boss.net) G.boss.wake(); $('#card').classList.remove('on'); } }; $('#toast').classList.remove('on'); if (!seen) $('#card').classList.add('on'); setTimeout(() => { sfx('roar'); G.shake(.8); }, seen ? 250 : 700); }
// Who waits in each room is written in maps.js. Spawn points are random, away from the hero.
function spawnWave(w, asIs) {
  const sq = G.coop ? G.coop.squad().filter(a => !a.dead) : [], used = [], at = (far) => { let x, z, n = 0; do { x = (random() - .5) * (G.room.W - 4); z = (random() - .5) * (G.room.D - 5); } while (++n < 60 && (hypot(x - G.hero.pos.x, z - G.hero.pos.z) < far || hypot(x - G.hero.pos.x, z - G.hero.pos.z) > far + 6 || sq.some(a => hypot(x - a.pos.x, z - a.pos.z) < 3.2) || used.some(u => hypot(u[0] - x, u[1] - z) < 2))); used.push([x, z]); return [x, z]; };
  const { n, elites } = parse(w, G.stage.cast), more = (G.coop?.crowd || 1) * G.lv.n; if (more > 1 && !asIs) { const own = Object.entries(n).flatMap(([k, c]) => Array(c).fill(k)), all = own.length + elites.length, room = max(0, 13 - G.enemies.length - all), src = own.length ? own : elites; for (let i = 0, m = min(room, Math.round(all * (more - 1))); i < m; i++) { const k = src[(i * 2 + (i * 2 / src.length | 0)) % src.length]; n[k] = (n[k] || 0) + 1; } }
  for (const q of elites) { G.spawn(q, ...at(6), true); G.tell('대장 ' + KINDS[q].name, KINDS[q].role === 'rush' ? '붉은 길에서 비켜나세요' : KINDS[q].role === 'bomb' ? '부풀어 오르면 멀리 떨어지세요' : '바닥의 붉은 원을 피하세요'); } for (const k in n) for (let i = 0; i < n[k]; i++) G.spawn(k, ...at(KINDS[k].role === 'melee' ? 4 : 6));
}
let reroll = null;
// Three cards: new modules, or a higher rank of one already worn.
// boss rush: after every third boss the road forks, and everyone chooses for themselves
const FORKS = [
  { id: 'rest', name: '숨 고르기', c: ['#58e0a0', '#1a7a58'], tag: '회복', text: '체력을 60% 회복합니다.' },
  { id: 'supply', name: '보급품', c: ['#ffc24a', '#a8660e'], tag: '장비', text: '이번에는 장비를 두 개 고릅니다.' },
  { id: 'danger', name: '피의 계약', c: ['#ff5a4a', '#7a1420'], tag: '공격', text: '공격력이 18% 오르고, 최대 체력이 15% 줄어듭니다.' },
];
function fork(go) {
  G.state = 'pick'; $('#pickHead').textContent = `갈림길: 보스 ${G.tier + 1}명을 이겼습니다`; const box = $('#cards'), t0 = performance.now(), h = G.hero; box.innerHTML = ''; let taken = false; $('#bRoll').hidden = true; reroll = null;
  FORKS.forEach((f, i) => {
    const b = document.createElement('button'), full = f.id === 'rest' && h.hp >= h.maxHp; b.className = 'card fork'; b.style.setProperty('--i', i); b.style.setProperty('--c1', f.c[0]); b.style.setProperty('--c2', f.c[1]); if (!i) b.dataset.first = ''; b.innerHTML = `<span class="ic">${ROOMS[f.id].icon}</span><strong>${f.name}</strong><span class="rk"><em>${f.tag}</em></span><span class="tx">${f.text}</span><span class="mate">${f.id === 'rest' ? full ? '지금은 체력이 가득합니다' : `지금 체력 ${Math.ceil(h.hp)} / ${h.maxHp}` : f.id === 'danger' ? h.pact ? `이미 ${h.pact}번 맺었습니다` : '연속전이 끝날 때까지 이어집니다' : ''}</span>`;
    b.onclick = () => { if (taken || performance.now() - t0 < 350) return; taken = true; sfx('pick'); if (f.id === 'rest') { h.hp = min(h.maxHp, h.hp + Math.round(h.maxHp * .6)); } else if (f.id === 'danger') { h.pact++; h.maxHp = Math.round(h.maxHp * .85); h.hp = min(h.hp, h.maxHp); modsUI(); } go(f.id === 'supply' ? 2 : 1); }; box.append(b);
  });
  show('pick'); if (G.coop) { const first = box.children[0]; setTimeout(() => { if (!taken && first.isConnected && G.state === 'pick') first.click(); }, 30000); }
}
function offer(head, done, count) {
  if (count === undefined && G.mode === 'rush' && G.cleared && (G.tier + 1) % 3 === 0) { fork(n => offer(head, done, n)); return; }
  const left = count ?? (G.kind === 'danger' && G.cleared ? 2 : 1) * (G.daily && G.rule?.picks || 1);
  const random = X.roll(`${left}/${G.rolls}`); G.state = 'pick'; const h = G.hero, duel = !!G.coop?.duel, off = u => duel && DUEL_OFF.has(u.id), mix = a => shuffle(a, random);
  let fresh = UPGRADES.filter(u => !h.has(u.id) && !off(u) && u.id !== 'sig'); const untold = fresh.filter(u => !G.offered.has(u.id)); if (untold.length >= 3) fresh = untold; fresh = mix(fresh); if (!duel && !h.has('sig') && h.pieces && (h.pieces > 3 || random() < .35)) fresh.push(byId('sig')); const more = mix(UPGRADES.filter(u => h.has(u.id) && h.rank(u.id) < TOP && !off(u))), pool = [];
  while (pool.length < 3 && (fresh.length || more.length)) pool.push(more.length && (!fresh.length || random() < (pool.length ? .42 : .3)) ? more.pop() : fresh.pop()); pool.push(...PARTS.slice(0, 3 - pool.length)); pool.forEach(u => G.offered.add(u.id)); pool.forEach((u, i) => { if (u.id === 'sig') pool[i] = modOf('sig', h.id); });
  $('#pickHead').textContent = head + (left > 2 ? ` (앞으로 ${left}개)` : left > 1 ? ' (두 개 중 첫 번째)' : ''); const box = $('#cards'); box.innerHTML = ''; const t0 = performance.now(); let taken = false;
  pool.forEach((u, i) => {
    const b = document.createElement('button'), n = h.rank(u.id), pair = COMBOS.find(c => !n && !duel && (c.a === u.id && h.has(c.b) || c.b === u.id && h.has(c.a))), mates = pair || n || duel ? [] : COMBOS.filter(c => c.a === u.id || c.b === u.id), mate = mates[random() * mates.length | 0]; b.className = 'card ' + (u.type || 'part') + (pair ? ' duo' : ''); if (!i) b.dataset.first = ''; b.style.setProperty('--i', i);
    b.innerHTML = `<span class="ic">${u.icon}</span><strong>${u.name}</strong><span class="rk" aria-label="${u.type ? `${n + 1}급` : '부품'}">${u.type ? [1, 2, 3].map(q => `<i class="${q <= n ? 'on' : q === n + 1 ? 'new' : ''}"></i>`).join('') : ''}<em>${!u.type ? '부품' : n ? `${n + 1}급으로 강화` : u.id === 'sig' ? '전용 장비' : '새 장비'}</em></span><span class="tx">${n ? u.up[n - 1] : u.text}</span>${pair ? `<span class="duoT"><b>조합 완성: ${pair.name}</b>${pair.text}</span>` : mate ? `<span class="mate">${byId(mate.a === u.id ? mate.b : mate.a).name}와 만나면 ${mate.name}</span>` : ''}`;
    b.onclick = () => { if (taken || performance.now() - t0 < 350) return; taken = true; reroll = null; take(u, left > 1 ? () => offer(head, done, left - 1) : done); }; box.append(b);
  });
  box.querySelectorAll('.sig .ic').forEach(e => { const f = document.createElement('i'); f.className = 'face'; faceAt(f, h.id); e.replaceChildren(f); }); const roll = $('#bRoll'); roll.hidden = duel || G.rolls < 1; roll.textContent = `다시 뽑기 (${G.rolls}번 남음)`; reroll = () => { if (taken || G.rolls < 1 || performance.now() - t0 < 350) return; taken = true; G.rolls--; sfx('pick'); offer(head, done, left); }; show('pick');
  if (G.coop) { const first = box.children[0]; setTimeout(() => { if (!taken && first.isConnected && G.state === 'pick') first.click(); }, 30000); }
}
function take(u, done) {
  const h = G.hero, was = COMBOS.filter(c => h.combo(c.id)); if (u.id === '+power') h.boost++; else if (u.id === '+hp') { h.maxHp += 25; h.hp += 25; } else if (u.id === '+fix') h.hp = h.maxHp; else { h.lvl[u.id] = h.rank(u.id) + 1; h.mods.add(u.id); }
  h.looks(); if (u.id === 'armor') { h.maxHp += 40; h.hp += 40; } if (u.id === 'wings') h.charges = h.maxCharges; X.kitSeen(); X.reach(); sfx('pick'); show(null); const duos = G.coop?.duel ? [] : COMBOS.filter(c => h.combo(c.id) && !was.includes(c)), duo = duos[0], n = h.rank(u.id);
  G.state = 'equip'; G.cut = { kind: 'equip', t: 0, T: duo ? 2.6 : 1.7, end: done }; h.yaw = .5; const c = duo ? 0xffd24a : 0x8fe8ff; G.fx.ring(h.pos.x, h.pos.z, 2.6, c, .6); G.fx.burst(h.pos.x, 1.4, h.pos.z, duo ? 60 : 30, { c, v: 5, up: 2 });
  if (duo) { G.fx.pillar(h.pos.x, h.pos.z, c, 5); G.buzz('special'); G.toast('조합 완성: ' + duos.map(q => q.name).join(', '), duo.text, 2500); } else G.toast(u.name + (u.id === '+fix' ? ' 완료' : n > 1 ? ` ${n}급` : ' 장착'), '', 1500); modsUI();
}
// boss rush: one more has fallen, the next is waiting
function rested() {
  const h = G.hero; G.cleared = true; G.shots.forEach(s => { if (!s.own) s.dead = true; }); for (const e of G.enemies) if (!e.boss && !e.foe && e.st !== 'die') { e.st = 'die'; e.stT = .6; } setMood('calm'); setTimeout(() => sfx('win'), 2300); if (h.dead) h.revive(); const n = Math.round(min(h.maxHp * MODES.rush.mend, h.maxHp - h.hp)); h.hp += n; if (n) G.say(h.pos, '+' + n, '#8dffb0', 1.3);
  G.toast(`보스 ${G.tier + 1}명 격파`, `체력 ${n} 회복, 다음은 ${G.tier + 1 === WILD_AT ? '각성한 ' : ''}${KINDS[stageOf(G.tier + 1).boss].name}`, 3000); poster(stageOf(G.tier + 1).boss); X.reach(); bank(); G.pickT = 3.2;
}
function cleared() {
  if (G.mode === 'rush') { rested(); return; } X.reach();
  G.cleared = true; G.shots.forEach(s => { if (!s.own) s.dead = true; }); setMood('calm'); const h = G.hero, n = G.rule?.dry ? 0 : min(G.lv.mend + 6 * G.perk('mend'), h.maxHp - h.hp); h.hp += n; if (n >= 1) G.say(h.pos, '+' + Math.round(n), '#8dffb0', 1.2); G.toast('방을 정리했습니다', n >= 1 ? `체력 ${Math.round(n)} 회복` : '');
  const q = bank(); if (q) setTimeout(() => G.state === 'play' && G.say(G.hero.pos, `부품 +${q}`, '#ffd24a', 1.15), 500);
  G.pickT = 1.5; if (G.coop) { if (h.dead) h.revive(); }
}
function openGate() {
  if (G.mode === 'rush') { G.state = 'play'; return; } // a guest: the host is already on the way to the next boss
  if (!G.coop?.duel && !G.tut) save(G.roomI + 1, false, true); // this room is done, so a save made from here on starts at the next
  G.state = 'play'; sfx('gate'); const two = G.roomI < LAST - 1 && (G.coop && !G.coop.host ? G.coop.doors : twoDoors(!G.daily && G.hero.hp < G.hero.maxHp * .5, X.roll('door'), G.rule?.dry));
  if (two?.length === 2) { setDoors(two); document.body.classList.add('two'); G.toast('다음 방을 고르세요', G.coop ? '한 명이 들어가면 모두 이동합니다' : '빛나는 자리로 들어가면 이동합니다', 1900); } else { G.room.gate.open(); G.toast('문이 열렸습니다', '위쪽 문으로 들어가세요'); }
}
// two lights on the floor, each leading to another kind of room
const doorEl = [];
function setDoors(a) {
  for (const d of G.doors || []) { G.scene.remove(d.g); d.g.traverse(m => { m.material?.dispose?.(); }); } G.doors = null; doorEl.forEach(e => { e.hidden = true; }); if (!a) { document.body.classList.remove('two'); return; }
  G.doors = a.map((k, i) => {
    const R = ROOMS[k], g = new THREE.Group(), x = (i ? 1 : -1) * 2.9, z = -G.room.D / 2 + 4.2; g.position.set(x, 0, z); const col = G.fx.glowMat(R.col, .32), m = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 3.4, 28, 1, true).translate(0, 1.7, 0), col); col.side = THREE.DoubleSide; const r = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 40).rotateX(-PI / 2), G.fx.glowMat(R.col, .95)); r.position.y = .07; const h = halo(R.col, 5.5, .6); h.position.y = .9; g.add(m, r, h); G.scene.add(g);
    const e = doorEl[i] ||= $('#doors').appendChild(document.createElement('div')); e.className = 'door ' + k; e.innerHTML = `<span class="ic">${R.icon}</span><strong>${R.name}</strong><span>${R.text}</span>`; e.hidden = false; return { k, x, z, g, r, m, e };
  }); G.doorT = .6;
}
const inDoor = p => G.doors && G.doorT <= 0 ? G.doors.find(d => hypot(p.x - d.x, p.z - d.z) < 1.25) : null;
function doorsUI(dt) { if (!G.doors) return; G.doorT -= dt; const on = G.state === 'play' && !G.cut; for (const d of G.doors) { d.r.rotation.y += dt; d.m.material.opacity = .26 + .1 * sin(G.t * 4 + d.x); d.e.hidden = !on; if (!on) continue; tmp.set(d.x, 3.7, d.z).project(cam); const w = min(150, W * .42) / 2 + 6, x = clamp((tmp.x * .5 + .5) * W, d.x < 0 ? w : max(w * 3, W / 2 + w), d.x < 0 ? min(W - w * 3, W / 2 - w) : W - w), y = clamp((-tmp.y * .5 + .5) * H, 150, H - 190); d.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; } }
function arrive() { if (G.kind !== 'rest') return; const h = G.hero; if (h.dead) return; const n = Math.round(min(h.maxHp * .5, h.maxHp - h.hp)); h.hp += n; setTimeout(() => G.say(h.pos, '+' + n, '#8dffb0', 1.5), 500); G.fx.ring(h.pos.x, h.pos.z, 3, 0x58e0a0, .8); }
function nextRoom() { G.state = 'fade'; $('#fade').classList.add('on'); G.fadeT = .45; }
function finish() {
  bank(); if (G.daily) { dayEnd(); return; } if (G.mode) { arenaEnd(); return; } const w = G.result, grew = w && !G.coop?.duel ? grow() : ''; if (G.coop) { if (w && !G.coop.duel) { store.set('wins', store.get('wins', 0) + 1); G.hero.hp = G.hero.maxHp; save(0, true); } } else if (w) { const key = bestKey(G.low), b = store.get(key, 0); store.set('wins', store.get('wins', 0) + 1); if (!G.tier && (!b || G.runT < b)) store.set(key, G.runT); G.hero.hp = G.hero.maxHp; save(0, true); store.set('tier', max(store.get('tier', 0), G.tier + 1)); }
  const go = $('#bNextLap'), again = $('#bAgain'), r0 = G.coop?.duel ? null : saved(), on = w || !!r0; go.hidden = !on; go.textContent = w ? `${G.tier + 2}단계로 이어하기` : `${G.tier + 1}단계 처음부터 다시`; again.className = on ? 'sub' : 'main'; again.textContent = on ? '영웅 바꿔서 이어하기' : '1단계부터 새로'; go.toggleAttribute('data-first', on); again.toggleAttribute('data-first', !on);
  const nx = stageOf(G.tier + 1); $('#endHead').textContent = w ? G.stage.end ? '세상을 구했습니다' : KINDS[G.stage.boss].name + ' 격파' : '기체가 멈췄습니다'; $('#endText').textContent = (w ? G.stage.end ? `끝판왕 ${KINDS[G.stage.boss].name}까지 보스 ${STAGES.length}명을 모두 쓰러뜨렸습니다. 이어 하면 더 강한 밤이 옵니다.` : `다음은 ${nx.name}, 보스는 ${KINDS[nx.boss].name}입니다.` : G.boss && !G.boss.gone ? `${G.boss.name}의 체력이 ${Math.ceil(G.boss.hp / G.boss.maxHp * 100)}% 남았습니다.` : `${G.roomI + 1}번째 방, ${G.room.name}에서 쓰러졌습니다.`) + (G.fresh.length ? ` 새로 합류: ${G.fresh.join(', ')}.` : '') + grew;
  $('#endStats').className = ''; $('#endStats').innerHTML = ''; for (const [k, v] of G.coop?.duel ? G.coop.stats() : [['단계', `${G.tier + 1}단계, ${G.lv.name}`], ['시간', clock(G.runT)], ['처치', G.kills + '마리'], ['기체', G.hero.K.name], ['장비', [...G.hero.mods].map(m => modOf(m, G.hero.id).name + (G.hero.rank(m) > 1 ? ' ' + G.hero.rank(m) : '')).join(', ') || '없음'], ['부품', `이번 판 +${G.got}, 모두 ${store.get('parts', 0)}개`]]) { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); $('#endStats').append(d); } $('#bHome').textContent = '처음으로'; again.hidden = false; if (G.coop) coopEnd(w, go, again, grew); if (G.coop?.duel && w) X.shelf.add('duel'); X.reach(); saveUI('#end'); { const t = w && !G.coop?.duel; $('#endTale').hidden = !t; $('#end').classList.toggle('told', !!t); if (t) { faceAt($('#endTale .face'), G.stage.boss); $('#endTale p').textContent = TALE[G.stage.boss].out; } } if (w && G.stage.end && !G.auto && !G.coop?.duel) { dawn(); tell(G.tier >= STAGES.length ? AGAIN_END : ENDING, () => show('end')); } else if (w && G.stage.mid && G.tier < STAGES.length && !G.auto && !G.daily && !G.coop?.duel) { setTune('dawn'); tell(MID_END, () => show('end')); } else show('end');
}
// a boss on the player's side has beaten another one
function grow() {
  const h = G.hero; if (isFree(h.id)) return ''; const s0 = h.star, n = (G.bond[h.id] | 0) + 1; G.bond = { ...G.bond, [h.id]: n }; const s = h.star; if (s > s0) { h.maxHp += STAR_HP; h.looks(); }
  return s > s0 ? ` ${h.K.name} 성장: 별 ${s}개${s > 2 ? ', 필살기가 더 빨리 찹니다.' : ', 공격력과 체력이 올랐습니다.'}` : s < STARS.length ? ` ${h.K.name}의 다음 별까지 보스 ${STARS[s] - n}명.` : '';
}
function pause(p) { if (G.state === 'title') { show('title'); return; } const ui = () => { $('#bResume').textContent = '계속하기'; $('#bQuit').hidden = false; $('#bTut').hidden = $('#bBackup').hidden = $('#bHomeApp').hidden = true; segUI(); saveUI('#pause'); const c = G.coop, no = c && !c.duel && c.code && linked(); $('#pauseNo').hidden = !no; if (no) $('#pauseNo').textContent = c.size < c.max ? `방 번호 ${c.code}. 친구가 지금 들어와도 함께 싸울 수 있습니다.` : `방 번호 ${c.code}. 자리가 다 찼습니다.`; }; if (p) ui(); if (G.coop) { if (G.state !== 'play' && p) return; G.menu = p; $('#pause h2').textContent = '메뉴'; $('#bQuit').textContent = '방 나가기'; show(p ? 'pause' : G.state === 'pick' ? 'pick' : null); if (p) releaseAll(); return; } if (p && G.state === 'play') { G.state = 'pause'; $('#pause h2').textContent = '일시정지'; $('#bQuit').textContent = '나가기'; show('pause'); pauseAudio(true); releaseAll(); } else if (!p && G.state === 'pause') { G.state = 'play'; show(null); pauseAudio(false); } }

// ---------------------------------------------------------------- workshop
function bank() { const n = Math.round(G.loot); G.loot = 0; if (n > 0) { G.got += n; store.set('parts', store.get('parts', 0) + n); } return n; }
function fresh() { G.kind = 'fight'; G.loot = 0; G.got = 0; G.rolls = G.mode ? MODES[G.mode].rolls : G.perk('luck'); if (G.mode) tally(); }
function openShop() { shopUI(); show('shop'); }
function shopUI() {
  const have = store.get('parts', 0), box = $('#shopList'); $('#shopN').textContent = have; box.textContent = '';
  for (const q of SHOP) {
    const n = clamp(G.perks[q.id] | 0, 0, q.max), full = n >= q.max, cost = full ? 0 : price(n), d = document.createElement('div'); d.className = 'ware';
    d.innerHTML = `<span class="ic">${byId(q.icon).icon}</span><strong>${q.name}</strong><span class="rk">${Array.from({ length: q.max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><span class="tx">${q.unit}</span><button ${full || have < cost ? 'disabled' : ''} aria-label="${q.name} ${full ? '완료' : `부품 ${cost}개로 올리기`}">${full ? '완료' : `<small>부품</small>${cost}`}</button>`;
    d.querySelector('button').onclick = () => { const now = store.get('parts', 0); if (now < cost || full) return; store.set('parts', now - cost); G.perks[q.id] = n + 1; store.set('perks', G.perks); startAudio(); sfx('pick'); buzz('kill'); shopUI(); }; box.append(d);
  }
}
// ---------------------------------------------------------------- practice
// Four short lessons in an empty hangar. Nothing is saved and nobody can lose.
const coarse = matchMedia('(pointer: coarse)').matches, LESSON = [
  { head: '움직이기', text: coarse ? '화면 왼쪽을 누른 채 끌어 보세요' : 'W A S D나 화살표로 움직여 보세요', hint: '', T: 5, go(u) { u.p = G.hero.pos.clone(); }, run(u) { const p = G.hero.pos; u.n += hypot(p.x - u.p.x, p.z - u.p.z); u.p.copy(p); } },
  { head: '공격', text: coarse ? '공격 버튼을 누르고 있으면 이어서 벱니다' : 'J나 마우스를 누르고 있으면 이어서 벱니다', hint: '#bAtk', T: 1, go() { G.spawn('can', clamp(G.hero.pos.x, -3, 3), G.hero.pos.z - 4.5); }, run(u) { u.n = G.enemies.length ? 0 : 1; } },
  { head: '돌진', text: coarse ? '붉은 원이 차기 전에 돌진 버튼으로 빠져나오세요' : '붉은 원이 차기 전에 Space로 빠져나오세요', hint: '#bDash', T: 2, go(u) { u.w = .8; }, run(u, dt) { const h = G.hero; if (h.dashT > 0 && u.c) u.d = true; if (u.c && (u.c.t -= dt) <= 0) { const inside = hypot(h.pos.x - u.c.x, h.pos.z - u.c.z) < u.c.r; G.fx.pillar(u.c.x, u.c.z, 0xff4a30, 2.5); G.shake(.2); if (!inside && u.d) { u.n++; G.say(h.pos, '좋아요', '#8dffb0', 1.2); } else G.say(h.pos, inside ? '맞았습니다' : '돌진을 써 보세요', '#ff9a86', 1.1); u.c = null; u.w = .9; } if (!u.c && (u.w -= dt) <= 0 && u.n < 2) { u.d = false; u.c = { x: h.pos.x, z: h.pos.z, r: 1.9, t: 1.5 }; G.fx.warnCircle(h.pos.x, h.pos.z, 1.9, 1.5, 0xff4a30); } } },
  { head: '필살기', text: coarse ? '별 모양 버튼이 가득 차면 필살기를 씁니다' : 'K를 눌러 필살기를 쓰세요', hint: '#bSp', T: 1, go() { G.hero.gauge = 100; const { x, z } = G.hero.pos; for (const a of [-1.6, 0, 1.6]) G.spawn('can', clamp(x + a, -5, 5), z - 4 + Math.abs(a) * .3); }, run(u) { const h = G.hero; if (h.spT > 0) u.s = true; if (!u.s) h.gauge = 100; else if (h.spT <= 0) { for (const e of G.enemies) if (e.st !== 'die' && e.hp > 20) e.hp = 20; if (!G.enemies.length) u.n = 1; } } },
];
function practice(end) { G.coop = null; G.tier = 0; G.tut = { i: -1, end }; const h = G.hero; if (!owned.has(h.id)) setHero('hero'); G.hero.reset(); G.hero.looks(); modsUI(); enter(0); G.state = 'play'; show(null); setMood('calm'); $('#fade').classList.remove('on'); lesson(0); }
function lesson(i) { const u = Object.assign(G.tut, { i, n: 0, c: null, s: false, d: false, t: 0, done: 0 }); LESSON[i].go(u); tutUI(); }
function tutor(dt) { const u = G.tut, L = LESSON[u.i], h = G.hero; h.hp = h.maxHp; if (u.done) { if ((u.done -= dt) <= 0) u.i + 1 < LESSON.length ? lesson(u.i + 1) : tutEnd(); return; } L.run(u, dt); $('#tut i').style.transform = `scaleX(${min(1, u.n / L.T)})`; if (u.n >= L.T) { u.done = 1; sfx('pick'); G.buzz('kill'); $('#tut').classList.add('ok'); } }
function tutEnd() { const u = G.tut; if (!u) return; store.set('tut', 1); G.tut = null; tutUI(); u.end(); }
function tutUI() { const u = G.tut, L = u && LESSON[u.i]; $('#tut').hidden = !L; document.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); if (!L) return; $('#tut').classList.remove('ok'); $('#tut small').textContent = `연습 ${u.i + 1} / ${LESSON.length}`; $('#tut strong').textContent = L.head; $('#tut p').textContent = L.text; $('#tut i').style.transform = 'scaleX(0)'; if (L.hint) $(L.hint).classList.add('hint'); }

// ---------------------------------------------------------------- friends
// The lobby is everyone who has this page open; a waiting group is announced in its host's presence.
let lob = { room: undefined, mine: null, msg: '' }, uiT = 0, uiKey = '';
const COOP = { eye: () => { if (G.boss?.kind === 'sun' && G.boss.rage && !G.mode) G.boss.dazzle(); }, paint: id => X.paint(id), glow: () => X.glow(), today: () => X.today(), best: () => A.best().n, said: (...a) => X.said(...a), saved() { X.shelf.add('save'); X.reach(); }, heir, fresh, plain, choose, inDoor, arrive, enter, offer, roomIn, setMode, openGate, cleared, nextRoom, fade() { const f = $('#fade'); f.style.transition = 'none'; f.classList.add('on'); void f.offsetWidth; f.style.transition = ''; f.classList.remove('on'); }, leave(msg) { title(); openParty(msg); }, lobby(msg) { G.tier = 0; G.menu = false; G.cut = null; enter(0); setMood('calm'); $('#fade').classList.remove('on'); pickHero(0); openParty(msg); }, wearKit, crew: id => runs.get('crew', id), sids: () => runs.all('crew').slice(0, 24).map(r => r.key), named(n) { const r = saved('crew'); if (!r || r.name === n) return; runs.put('crew', { ...r, name: n }); if (n) G.toast('저장했습니다', `방장이 정한 이름: ${n}`, 2600); if (G.menu) saveUI('#pause'); else if (G.state === 'ended') saveUI('#end'); }, hold() { G.state = 'wait'; show(null); } };
const myName = () => nick(store.get('nick', '') || '파일럿');
function openParty(msg = '') {
  setTune('title'); G.state = 'party'; lob.msg = msg; uiKey = ''; show('party'); $('#nick').value = store.get('nick', ''); if (linked()) lob.room = LINK; if (lob.room === undefined) lobby().then(r => { lob.room = r; if (G.state === 'party') partyUI(); }); partyUI();
}
function shownRooms(v) { lob.mine = v; lob.room?.presence({ party: v }).catch(() => { }); }
// A party can be joined while it fights, so its room stays on the list as long as there is a place.
function sign() { const c = G.coop, v = c?.host && !c.duel && c.run && c.size < c.max ? { c: c.code, m: c.mode, n: c.size, h: c.name, g: 1 } : null; if (JSON.stringify(v) !== JSON.stringify(lob.mine)) shownRooms(v); }
function openRooms() { const out = []; for (const p of lob.room?.peers() || []) { const q = p.presence?.party; if (p.sameTab || p.kind !== 'viewer' || !q || typeof q.c !== 'string' || !/^[a-z0-9]{6,12}$/.test(q.c)) continue; out.push({ peer: p.peer, c: q.c, m: ['duel', 'rush'].includes(q.m) ? q.m : 'party', n: max(1, min(4, q.n | 0)), g: !!q.g, name: nick(q.h) }); } return out; }
// Opened by a plain link there is no list of rooms: the host sends a link (or reads out a code) and friends need no account.
const LINK = { link: true, peers: () => [], connected: () => true, async presence() { } };
async function enterRoom(get) { lob.anon = !store.get('nick', ''); // came by an invitation without a name yet: the name can still be given in the room
  if (lob.busy || !lob.room) return; lob.busy = true; lob.msg = ''; partyUI(); let c = null; try { c = await get(); } catch (e) { lob.msg = lob.room.link && e.message || '방에 연결하지 못했습니다. 잠시 뒤 다시 눌러 주세요.'; }
  lob.busy = false; if (c && G.state !== 'party') c.leave(); else if (c) { G.coop = c; if (lob.room.link) lob.code = c.code; } partyUI();
}
const makeRoom = mode => enterRoom(async () => {
  if (lob.room.link) { const r = await openLink(mode), k = new Coop(G, COOP, r, '', mode, myName()); k.code = r.code; return k; }
  const c = Array.from({ length: 8 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[random() * 31 | 0]).join(''), r = await lob.room.join('g-' + c), k = new Coop(G, COOP, r, '', mode, myName()); k.code = c; return k;
});
const joinRoom = q => enterRoom(async () => { if (lob.room.link) { const r = await joinLink(q.c), k = new Coop(G, COOP, r, r.hostId, r.mode, myName()); k.code = q.c; return k; } const k = new Coop(G, COOP, await lob.room.join('g-' + q.c), q.peer, q.m, myName()); k.code = q.c; return k; });
function joinCode(v) { const c = cleanCode(v); if (c.length !== 4) { lob.msg = '방 번호는 숫자 4자리입니다.'; partyUI(); return; } joinRoom({ c }); }
function fromLink() { const c = linked() && cleanCode(location.hash.slice(1)); if (!c || c.length !== 4 || G.coop) return; try { history.replaceState(null, '', location.pathname + location.search); } catch { /* the address stays */ } if (G.state !== 'title' && G.state !== 'party') return; openParty(); $('#code').value = c; joinCode(c); }
// The browser threw the page away while another app was open: go back into the same room by itself.
function comeBack() {
  const m = linked() && recall(); if (!m || location.hash.length > 1) { forget(); return false; } openParty(); enterRoom(async () => { const r = m.host ? await openLink(['duel', 'rush'].includes(m.mode) ? m.mode : 'party', m) : await joinLink(m.code, m, () => G.state === 'party'), k = new Coop(G, COOP, r, r.host ? '' : r.hostId, r.mode, myName()); k.code = m.code; return k; });
  lob.msg = '하던 방으로 돌아가는 중입니다.'; uiKey = ''; partyUI(); const t = setInterval(() => { if (lob.busy) return; clearInterval(t); if (G.coop?.host && G.state === 'party') { lob.msg = '방이 그대로 열려 있습니다. 친구가 다시 모이면 시작을 눌러 이어 하세요.'; partyUI(); setTimeout(() => { lob.msg = ''; }, 15000); } }, 300); return true;
}
async function sendLink() {
  const c = G.coop; if (!c?.code) return; const url = location.origin + location.pathname + location.search + '#' + c.code, text = `${c.name} 님이 강철 날개 ${c.duel ? '대결' : c.rush ? '보스 연속전' : '파티'}에 불렀습니다.`;
  if (matchMedia('(pointer: coarse)').matches && navigator.share) { try { await navigator.share({ title: '강철 날개', text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); lob.msg = '링크를 복사했습니다. 친구에게 붙여 넣어 보내세요.'; } catch { lob.msg = '이 주소를 친구에게 보내세요: ' + url; } partyUI(); setTimeout(() => { lob.msg = ''; partyUI(); }, 9000);
}
function leaveRoom() { if (G.coop) { G.coop.leave(); G.coop = null; setMode(''); shownRooms(null); if (!can(G.hero.id)) pickHero(0); } partyUI(); }
const roomReady = () => { const c = G.coop; return !!c?.host && c.size > 1 && G.all && !c.s.friends().some(f => !f.d.i?.r); };
function startRoom() { if (!roomReady()) return; if (!G.coop.duel && !G.coop.rush && runs.all('crew').length) openSlot('crew'); else { if (G.coop.duel) shownRooms(null); startAudio(); sfx('pick'); G.coop.start(0); } }
function partyTick(dt) { if ((uiT -= dt) > 0) return; uiT = .3; partyUI(); if (!$('#slot').hidden && slotFor === 'crew') slotUI(); }
function partyUI() {
  if (G.state !== 'party') return; const c = G.coop, R = lob.room, box = $('#partyList'), rooms = c ? [] : openRooms(), full = c && c.size >= c.max; if (c?.host) { const v = full ? null : { c: c.code, m: c.mode, n: c.size, h: c.name }; if (JSON.stringify(v) !== JSON.stringify(lob.mine)) shownRooms(v); }
  const ppl = c ? [{ n: c.name, h: G.hero.id, me: 1, t: c.duel ? c.mine : undefined, b: c.rush ? A.best().n : undefined, y: X.today(), host: c.host, r: G.all, c: c.skin(c.s.me) }, ...c.s.friends().filter(f => c.host ? c.admit().includes(f.peer) : !c.party || c.party.includes(f.peer)).map(f => ({ n: nick(f.d.i?.n), h: f.d.i?.h, t: c.duel ? c.team(f.peer) : undefined, b: c.rush ? clamp(f.d.i?.b | 0, 0, STAGES.length) : undefined, y: f.d.i?.y, host: f.peer === c.s.hostPeer, r: f.d.i?.r, z: c.s.away(f), c: c.skin(f.peer) }))] : [];
  const key = JSON.stringify([R === undefined ? 0 : R ? 1 : 2, lob.busy, lob.msg, rooms, ppl, c?.mode, c?.sit, !!c?.s.seen.get(c.s.hostPeer)?.d?.w?.u, G.hero.id, G.lvI, R?.connected?.()]); if (key === uiKey) return; uiKey = key;
  $('#partyHead').textContent = c ? c.duel ? ppl.length > 2 ? '팀 대결' : '대결' : c.rush ? '보스 연속전' : '파티' : '친구와 하기'; $('#partyMsg').textContent = lob.msg || (lob.busy && R?.link ? '연결하는 중입니다.' : R?.link && !c ? '친구가 알려 준 번호를 넣거나, 새 방을 만드세요.' : R?.link && c.host && ppl.length < 2 ? '친구에게 이 번호를 알려 주세요. 친구가 들어와야 시작할 수 있습니다.' : R === undefined ? '연결하는 중입니다.' : !R ? '지금 화면에서는 친구와 연결할 수 없습니다. Claude에 로그인한 상태로 링크를 열어 주세요.' : c ? c.host ? ppl.length < 2 ? '친구가 이 화면을 열면 방 목록에 보입니다. 친구가 들어와야 시작할 수 있습니다.' : '모두 모이면 시작하세요.' : c.sit ? '이번 단계가 막 끝났습니다. 방장이 다음 단계를 시작하면 바로 함께 들어갑니다.' : c.s.seen.get(c.s.hostPeer)?.d?.w?.u ? '싸우는 중인 방입니다. 준비되는 대로 바로 들어갑니다.' : '방장이 시작하기를 기다리고 있습니다.' : rooms.length ? '들어갈 방을 고르거나 새로 만드세요.' : '열린 방이 없습니다. 방을 만들고 친구를 초대하세요.');
  $('#heroRow').hidden = !c; if (c) { const K = G.hero.K; faceAt($('#heroRow .face'), G.hero.id); $('#heroRow strong').textContent = K.name; $('#heroRow .who span').textContent = K.sp; for (const q of ['#bHeroL', '#bHeroR']) $(q).disabled = mine().length < 2; }
  box.textContent = ''; for (const q of rooms) { const b = document.createElement('button'), a = document.createElement('strong'), d = document.createElement('span'); a.textContent = q.name + '의 방'; d.textContent = q.m === 'duel' ? `대결 ${q.n}/4명` : `${q.m === 'rush' ? '보스 연속전' : '파티'} ${q.n}/4명${q.g ? ', 싸우는 중' : ''}`; b.append(a, d); b.onclick = () => joinRoom(q); b.disabled = !!lob.busy; box.append(b); }
  if (c?.duel && ppl.length > 2) ppl.sort((p, q) => p.t - q.t); for (const q of ppl) { const b = document.createElement('div'), a = document.createElement('strong'), d = document.createElement('span'); a.textContent = q.n + (q.me ? ' (나)' : ''); const D = dyeOf(q.h, q.c); if (D) { const e = document.createElement('i'); e.style.background = '#' + D.c.toString(16).padStart(6, '0'); e.title = D.name; a.prepend(e); } d.textContent = `${HEROES[q.h]?.name || ''}${D ? ` ${D.name}` : ''}${q.host ? ', 방장' : ''}${q.z ? ', 자리 비움' : q.r ? '' : ', 불러오는 중'}${Array.isArray(q.y) && q.y[0] === dayNo() && q.y[1] > 0 ? `, 오늘의 도전 ${Math.min(1e6, q.y[1] | 0).toLocaleString('ko-KR')}점` : ''}`; const f = document.createElement('i'); f.className = 'face'; if (q.b) d.textContent += `, 연속전 최고 ${q.b}명`; if (c.duel && ppl.length > 2) b.className = 'side' + q.t; faceAt(f, q.h); b.append(f, a, d); box.append(b); }
  $('#lvParty').hidden = !c || c.duel || c.rush; $('#lvParty .seg').hidden = !c?.host; $('#lvParty p').textContent = c?.host ? '' : `난이도: ${LEVELS[G.lvI].name}`; segUI(); $('#nickRow').hidden = !R || (!!c && !(R.link && lob.anon)); $('#codeRow').hidden = !R?.link || !!c; $('#bCode').disabled = !!lob.busy; $('#sideRow').hidden = !c?.duel || ppl.length < 2; if (c?.duel && ppl.length > 1) { const a = [0, 1].map(t => ppl.filter(q => q.t === t).map(q => q.n).join(', ')); $('#sideRow p').textContent = ppl.length < 3 ? '한 명 더 오면 팀 대결이 됩니다 (4명까지).' : `${a[0]} 대 ${a[1]}${ppl.length === 3 ? '. 혼자인 쪽은 피해를 덜 받습니다.' : ''}`; $('#bTeam').hidden = ppl.length < 3; } $('#bLink').hidden = !R?.link || !c?.host || full; $('#roomNo').hidden = !R?.link || !c; $('#roomNo strong').textContent = R?.link && c?.code || ''; $('#makeRow').hidden = !!c || !R; for (const i of ['#bParty', '#bDuel', '#bRushP']) $(i).disabled = !!lob.busy; $('#bGo').hidden = !c?.host; $('#bGo').disabled = !(ppl.length > 1 && ppl.every(q => q.r)); $('#bGo').textContent = ppl.length < 2 ? '친구를 기다리는 중' : ppl.every(q => q.r) ? '시작' : '불러오는 중'; $('#invite').hidden = !R || R.link || (c && !c.host); $('#bLeave').textContent = c ? '방 나가기' : '처음으로';
}
let lock = null; function awake() { // the screen must not switch itself off in the middle of a shared game
  const want = !!G.coop && !document.hidden; if (want && !lock && navigator.wakeLock) { lock = { release() { } }; navigator.wakeLock.request('screen').then(l => { lock = l; l.onrelease = () => { if (lock === l) lock = null; }; }).catch(() => { lock = { release() { } }; }); } else if (!want && lock) { lock.release?.(); lock = null; }
}
let holdAt = 0, holdWas = false; function holdUI() { const c = G.coop, n = c && G.state !== 'pick' && G.state !== 'ended' && G.state !== 'party' ? c.held : '', e = $('#hold'); if (e.hidden !== !n) { e.hidden = !n; if (n) { releaseAll(); $('#hold strong').textContent = c.gap ? '방장을 넘겨받는 중' : `${n} 님을 기다리는 중`; $('#hold p').textContent = c.gap ? '방장이 나갔습니다. 잠시만 기다려 주세요.' : '다른 앱을 보고 있습니다. 돌아오면 바로 이어집니다.'; holdAt = performance.now(); } holdWas = c?.gap > 0; } else if (n && c.gap > 0 !== holdWas) e.hidden = true; $('#bTake').hidden = !(n && c.next && !c.gap && performance.now() - holdAt > 6000); return !!n; }
function bindParty() {
  const ci = $('#code'), full = v => { if (v.length === 4 && !lob.busy && !G.coop) { ci.blur(); joinCode(v); } }; ci.addEventListener('input', () => { const v = cleanCode(ci.value); if (v !== ci.value) ci.value = v; full(v); }); ci.addEventListener('focus', () => ci.select()); ci.addEventListener('paste', e => { const v = cleanCode(e.clipboardData?.getData('text')); e.preventDefault(); if (v) { ci.value = v; full(v); } });
  $('#bFriends').onclick = () => { if (!owned.has(IDS[heroI])) { heroI = max(0, IDS.indexOf(store.get('last', 'hero'))); pickHero(0); } slotWant = ''; openParty(); }; $('#bParty').onclick = () => makeRoom('party'); $('#bDuel').onclick = () => makeRoom('duel'); $('#bRushP').onclick = () => makeRoom('rush'); $('#bTeam').onclick = () => { G.coop?.cross(); sfx('pick'); uiKey = ''; partyUI(); }; $('#bGo').onclick = startRoom; $('#bLeave').onclick = () => G.coop ? leaveRoom() : title(); $('#nick').oninput = e => { store.set('nick', e.target.value.trim() ? nick(e.target.value) : ''); if (G.coop) G.coop.name = myName(); }; $('#bLink').onclick = sendLink; $('#bHeroL').onclick = () => swapHero(-1); $('#bAll').onclick = $('#bAll2').onclick = () => openRoster(); $('#bRosterX').onclick = () => closeRoster(); $('#bRosterNo').onclick = () => closeRoster(true); $('#bHeroR').onclick = () => swapHero(1); $('#codeRow').onsubmit = e => { e.preventDefault(); joinCode($('#code').value); }; addEventListener('hashchange', fromLink);
  let t0 = 0; setInterval(() => { const t = performance.now(), dt = min(2, (t - t0) / 1000); t0 = t; if (document.hidden && G.coop) { if (G.coop.ph === 'lobby') G.coop.tick(dt); else G.coop.s.tick(dt); } awake(); }, 1000); // friends go on seeing us while we are in another app
  document.addEventListener('visibilitychange', () => { if (!G.coop) return; G.coop.sleep(document.hidden); pauseAudio(document.hidden); releaseAll(); awake(); }); $('#bHold').onclick = () => G.coop && title(); $('#bTake').onclick = () => G.coop?.take();
}
// A party is never started by one person: when everybody else has left, the end screen offers a new room in place of the next stage.
// Looked at all the time, because a friend whose line dropped may come back.
const lonely = () => !!G.coop?.host && !G.coop.duel && !G.coop.allies.length; let endWas = null;
let idle = 0; function lonelyUI() {
  const go = $('#bNextLap'), again = $('#bAgain'); if (G.state === 'ended' && G.coop && !G.coop.host) { // the host went to another app at the end screen: the next in line need not wait for ever
    const on = G.coop.next && !!G.coop.held && !G.coop.gap; if (!on) idle = 0; else idle ||= performance.now(); const late = on && performance.now() - idle > 8000; if (go.hidden === late) { go.textContent = '방장 대신 이어하기'; go.hidden = !late; } return;
  }
  if (G.state !== 'ended' || !G.coop?.host) { endWas = null; return; } const a = lonely(); if (a === !!endWas) return;
  if (a) { endWas = [go.textContent, go.hidden, again.hidden, $('#endText').textContent]; go.textContent = '친구와 방 다시 만들기'; go.hidden = false; again.hidden = true; $('#endText').textContent += ' 친구가 모두 나가서 다음 판은 친구가 들어와야 시작할 수 있습니다.'; }
  else { [go.textContent, go.hidden, again.hidden, $('#endText').textContent] = endWas; endWas = null; }
}
// The host has left. name: who took over; without it this phone did.
function heir(name, old, more) {
  uiKey = ''; if (G.state === 'party') { lob.msg = name ? `${name} 님이 방장을 이어받았습니다.` : more ? `${old} 님이 나가서 내가 방장이 되었습니다.` : `${old} 님이 나갔습니다.`; partyUI(); setTimeout(() => { lob.msg = ''; partyUI(); }, 6000); return; }
  if (name) G.toast(`${name} 님이 방장입니다`, '그대로 이어서 합니다', 2600); else G.toast(more ? '내가 방장이 되었습니다' : `${old} 님이 나갔습니다`, more ? `${old} 님 대신 이어받았습니다` : '하던 단계는 끝까지 할 수 있습니다', 3200);
  if (G.state === 'ended') { endWas = null; endButtons(G.result, $('#bNextLap'), $('#bAgain')); const e = $('#endText'), t = ' 방장이 고르면 이어집니다.'; e.textContent = e.textContent.replace(t, '') + (G.coop.host ? '' : t); saveUI('#end'); } if (!$('#pause').hidden) saveUI('#pause');
}
function endButtons(w, go, again) { const c = G.coop, d = c.duel; go.textContent = w ? `${G.tier + 2}단계로 이어하기` : `${G.tier + 1}단계 처음부터 다시`; if (d) go.textContent = '팀 바꿔서 다시'; go.hidden = !c.host || (d ? c.allies.length < 2 : c.rush || !(w || saved())); go.toggleAttribute('data-first', !go.hidden); again.hidden = !c.host; again.textContent = d ? '다시 대결' : c.rush ? '다시 도전' : '1단계부터 새로'; again.className = go.hidden ? 'main' : 'sub'; again.toggleAttribute('data-first', go.hidden); $('#bHome').textContent = '방 나가기'; }
function coopEnd(w, go, again, grew) {
  endWas = null; endButtons(w, go, again); const c = G.coop, d = c.duel;
  const extra = (c.host ? '' : ' 방장이 고르면 이어집니다.') + (G.fresh.length ? ` 새로 합류: ${G.fresh.join(', ')}.` : ''); if (d) { $('#endHead').textContent = w ? '대결 승리' : '대결 패배'; $('#endText').textContent = (c.allies.length > 1 ? c.pals.length ? `${c.pals.map(a => a.name).join(', ')} 님과 한 팀으로 싸웠습니다.` : '혼자서 팀과 맞섰습니다.' : `${c.allies[0]?.name || '친구'} 님과의 대결이 끝났습니다.`) + extra; $('#endText').textContent = $('#endText').textContent.trim(); } else { $('#endHead').textContent = w ? KINDS[G.stage.boss].name + ' 격파' : '모두 쓰러졌습니다'; $('#endText').textContent = (w ? `함께 ${G.tier + 1}단계를 마쳤습니다.` : `${G.roomI + 1}번째 방, ${G.room.name}까지 갔습니다.`) + extra + grew; }
}

// ---------------------------------------------------------------- input
const keys = new Set(); let stick = null, atkPtr = null; function releaseAll() { keys.clear(); stick = null; atkPtr = null; G.input.x = G.input.y = 0; G.input.hold = false; $('#stick').classList.remove('on'); }
function bindInput() {
  const pad = $('#pad'), st = $('#stick'), nub = $('#stick i'); const live = () => G.state === 'play' && !G.cut && !G.fin;
  pad.addEventListener('pointerdown', e => { startAudio(); if (G.fin) { if (G.fin.t > 1.3) G.fin.t = max(G.fin.t, G.fin.T); return; } if (G.cut) { G.cut.t = max(G.cut.t, G.cut.T - .25); return; } if (e.pointerType === 'mouse') { if (live()) { atkPtr = e.pointerId; G.hero.attack(); } return; } if (stick) return; stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; try { pad.setPointerCapture(e.pointerId); } catch { } st.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; nub.style.transform = ''; st.classList.add('on'); });
  pad.addEventListener('pointermove', e => { if (!stick || e.pointerId !== stick.id) return; let x = e.clientX - stick.x, y = e.clientY - stick.y; const d = hypot(x, y), R = 52; if (d > R) { stick.x += x / d * (d - R); stick.y += y / d * (d - R); x *= R / d; y *= R / d; st.style.transform = `translate(${stick.x}px,${stick.y}px)`; } stick.dx = d < 7 ? 0 : x / R; stick.dy = d < 7 ? 0 : y / R; nub.style.transform = `translate(${x}px,${y}px)`; });
  const up = e => { if (stick?.id === e.pointerId) { stick = null; st.classList.remove('on'); } if (atkPtr === e.pointerId) atkPtr = null; }; for (const n of ['pointerup', 'pointercancel']) addEventListener(n, up);
  $('#bAtk').addEventListener('pointerdown', e => { e.preventDefault(); atkPtr = e.pointerId; if (live()) G.hero.attack(); }); $('#bDash').addEventListener('pointerdown', e => { e.preventDefault(); if (live()) G.hero.dash(); }); $('#bSp').addEventListener('pointerdown', e => { e.preventDefault(); if (live()) G.hero.special(); }); $('#bEye').addEventListener('pointerdown', e => { e.preventDefault(); useEye(); });
  for (const n of ['contextmenu', 'selectstart', 'dragstart']) document.addEventListener(n, e => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); }); document.addEventListener('touchmove', e => { if (!e.target.closest?.('.screen')) e.preventDefault(); }, { passive: false });
  addEventListener('keydown', e => { const k = e.code; if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (pages && !$('#story').hidden) { if (k === 'Escape') turnPage(true); else if (!e.repeat && (k === 'Space' || k === 'Enter' || k === 'ArrowRight')) { e.preventDefault(); turnPage(); } return; } if (k === 'Escape' || k === 'KeyP') { if (!$('#leave').hidden) { stay(); return; } if (!$('#slot').hidden) { slotBack(); return; } if (!$('#roster').hidden) { closeRoster(true); return; } if (G.state === 'book') { goBack(); return; } if (G.state === 'title') { if ($('#title').hidden) show('title'); return; } if (G.state === 'party') { title(); return; } if (G.state === 'pause' || G.menu) pause(false); else pause(true); return; } if (k === 'KeyM' && !e.repeat) { mute(); return; } if (G.state === 'title' && !$('#title').hidden && /^Arrow(Left|Right)$/.test(k)) { pickHero(k === 'ArrowLeft' ? -1 : 1); return; } if (G.state === 'book') return; if (G.state === 'pick' && /^Digit[123]$/.test(k)) { $('#cards').children[+k[5] - 1]?.click(); return; } if (G.state !== 'play' && G.state !== 'equip') return; if (/Arrow|Space/.test(k)) e.preventDefault(); if (e.repeat) return; startAudio(); keys.add(k); if (G.cut) { G.cut.t = max(G.cut.t, G.cut.T - .25); return; } if (k === 'KeyJ') G.hero.attack(); if (k === 'Space' || k.startsWith('Shift')) G.hero.dash(); if (k === 'KeyK' || k === 'KeyE') G.hero.special(); if (k === 'KeyF') useEye(); if (G.coop && /^Digit[1-4]$/.test(k)) X.saySend(+k[5] - 1); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { releaseAll(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && !G.coop) pause(true); });
  $('#bPause').onclick = () => pause(true); $('#bResume').onclick = () => pause(false); $('#bQuit').onclick = openLeave; $('#bKeep').onclick = openLeave; $('#bLvStay').onclick = stay; $('#bLvNo').onclick = quit; $('#leaveRow').onsubmit = e => { e.preventDefault(); if ($('#lvRowName').hidden || saveAs($('#leaveName'), $('#leaveText'))) quit(); }; $('#bLvOnly').onclick = () => { if (!saveAs($('#leaveName'), $('#leaveText'))) return; const r = saved(); stay(); if (onTop() === null) G.toast('저장했습니다', `${r.name}, ${where(r)}`, 2200); };
  armed = !!history.state?.sw; document.addEventListener('click', arm, true); addEventListener('popstate', e => { armed = !!e.state?.sw; if (!armed && !location.hash) goBack(); }); $('#bStart').onclick = launch; $('#newRow').onsubmit = e => { e.preventDefault(); slotGo(); }; $('#saveRow').onsubmit = e => { e.preventDefault(); saveAs(); }; $('#bSlotBack').onclick = slotBack; $('#tabRun').onclick = () => openSlot('run'); $('#tabCrew').onclick = () => openSlot('crew'); $('#bToParty').onclick = () => toParty(); $('#bPrev').onclick = () => { startAudio(); pickHero(-1); }; $('#bNext').onclick = () => { startAudio(); pickHero(1); }; $('#bBook').onclick = () => openBook(); $('#bBack').onclick = title; $('#bAgain').onclick = () => { if (G.daily) { X.shareDaily($('#endText')); return; } if (lonely()) return; if (G.coop) { G.coop.start(0); return; } if (G.mode) { G.share?.(); return; } const r = saved(); if (r) openRoster({ r, now: G.hero.id, done: id => resume(r, id), back: () => show('end') }); else begin(); }; $('#bNextLap').onclick = () => G.daily ? X.goDaily() : G.mode && !G.coop ? A.start() : G.coop && !G.coop.host ? G.coop.next && G.coop.take() : lonely() ? remake(saved()?.key) : G.coop?.duel ? G.coop.again() : G.coop ? G.result ? G.coop.start(G.tier + 1, true) : G.coop.load(saved()) : resume(); bindParty(); $('#bHome').onclick = title; $('#bSound').onclick = mute; $('#bSound2').onclick = mute; muteUI(); $('#bSet').onclick = openSet; $('#bBackup').onclick = () => openBackup('pause'); $('#bSlotBk').onclick = () => openBackup('slot'); $('#bkBack').onclick = () => { slotSeen = ''; if (bkFrom === 'slot') { slotUI(); show('slot'); } else openSet(); }; $('#bkCopy').onclick = bkCopy; $('#bkShare').onclick = () => navigator.share({ title: '강철 날개 세이브', text: $('#bkOut').value }).catch(() => { }); $('#bkForm').onsubmit = e => { e.preventDefault(); bkLoad(); }; $('#bkOut').onfocus = e => e.target.select(); $('#bHomeApp').onclick = homeApp; $('#haBack').onclick = openSet; $('#bShop').onclick = openShop; $('#bShopBack').onclick = () => show('title'); $('#bTut').onclick = () => { startAudio(); show(null); practice(title); }; $('#bSkip').onclick = () => tutEnd(); $('#bCap').onclick = () => { caps = null; if (G.cut?.kind === 'tale') G.cut.t = G.cut.T; }; { let at = 0; $('#story').onclick = e => { const n = performance.now(); if (e.target.id === 'bTaleSkip') { turnPage(true); return; } if (n - at < 220) return; at = n; turnPage(); }; } $('#bRoll').onclick = () => reroll?.(); addEventListener('pagehide', bank); bindSegs();
}
let soundOn = store.get('sound', true); function mute() { soundOn = !soundOn; store.set('sound', soundOn); setSound(soundOn); muteUI(); } function muteUI() { setSound(soundOn); for (const id of ['#bSound', '#bSound2']) { $(id).setAttribute('aria-pressed', soundOn); $(id).querySelector('span').textContent = soundOn ? '소리 끄기' : '소리 켜기'; } }
// Rows of choices: the same difficulty and buzz settings appear on the title, in the menu and in the party room.
let buzzOn = clamp(store.get('buzz', 1) | 0, 0, 2);
function openSet() { $('#pauseNo').hidden = true; $('#pause h2').textContent = '설정'; $('#bResume').textContent = '완료'; $('#bQuit').hidden = true; $('#bTut').hidden = $('#bBackup').hidden = false; $('#bHomeApp').hidden = !canHome(); segUI(); $('#saveRow').hidden = true; show('pause'); }
// ---- keeping a copy, and a place on the home screen
let bkFrom = 'pause'; async function openBackup(from) {
  bkFrom = from; const n = runs.all('run').length, m = runs.all('crew').length, o = $('#bkOut'); $('#bkText').textContent = `혼자용 세이브 ${n}개, 파티용 세이브 ${m}개, 도감과 정비소 강화까지 글 한 줄에 담았습니다. 카카오톡 나와의 채팅이나 메모장에 붙여 두세요.`; $('#bkNote').textContent = ''; $('#bkIn').value = ''; $('#bkShare').hidden = !(linked() && navigator.share && matchMedia('(pointer: coarse)').matches); o.value = ''; show('backup'); o.value = await pack(store, runs);
}
function bkSay(t, bad) { const e = $('#bkNote'); e.textContent = t; e.classList.toggle('warn', !!bad); }
async function bkCopy() { const o = $('#bkOut'); let ok = false; try { await navigator.clipboard.writeText(o.value); ok = true; } catch { o.focus(); o.select(); o.setSelectionRange(0, o.value.length); try { ok = document.execCommand('copy'); } catch { /* by hand */ } } bkSay(ok ? '복사했습니다. 잃어버리지 않을 곳에 붙여 넣어 두세요.' : '위의 코드를 길게 눌러 모두 선택한 뒤 복사해 주세요.', !ok); if (ok) sfx('pick'); }
async function bkLoad() {
  let o; try { o = await unfold($('#bkIn').value); } catch (e) { bkSay(e.message, true); return; } const n = bring(o, store, runs); G.perks = store.get('perks', {}); Object.assign(seen, store.get('book', {})); X.reload(); $('#bkIn').value = ''; $('#bkIn').blur(); sfx('win'); recordUI(); contUI();
  const all = o.run.length + o.crew.length; bkSay(n ? `세이브 ${n}개를 불러왔습니다(코드 안: 혼자용 ${o.run.length}개, 파티용 ${o.crew.length}개).${all > n ? ` 나머지 ${all - n}개는 이 폰에 이미 같거나 더 나중 것이 있습니다.` : ''}` : all ? '이 폰에 이미 같거나 더 나중 세이브가 있습니다.' : '코드에 세이브는 없고 기록만 있어서 기록을 합쳤습니다.'); $('#bkOut').value = await pack(store, runs);
}
let ask = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), inApp = /KAKAOTALK|NAVER|Instagram|FBA[NV]|Line\//i.test(navigator.userAgent);
const canHome = () => !!document.querySelector('link[rel=manifest]') && !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && !navigator.standalone;
async function homeApp() {
  if (ask) { const a = ask; ask = null; a.prompt(); try { await a.userChoice; } catch { /* closed */ } return; }
  const L = $('#haSteps'); L.textContent = ''; for (const t of inApp ? ['오른쪽 아래나 위의 메뉴를 누릅니다.', ios ? "'Safari로 열기'를 고릅니다." : "'다른 브라우저로 열기'를 고릅니다.", '열린 화면의 설정에서 이 단추를 다시 누릅니다.'] : ios ? ['Safari 아래쪽의 공유 단추(네모에서 화살표가 올라가는 그림)를 누릅니다.', "'홈 화면에 추가'를 고릅니다.", "오른쪽 위의 '추가'를 누릅니다."] : ['브라우저 오른쪽 위의 점 세 개를 누릅니다.', "'홈 화면에 추가'나 '앱 설치'를 고릅니다."]) { const e = document.createElement('li'); e.textContent = t; L.append(e); }
  $('#haNote').textContent = ios || inApp ? '홈 화면 앱은 세이브를 따로 둡니다. 먼저 세이브 백업에서 코드를 복사한 뒤, 앱에서 붙여 넣어 불러오세요.' : '세이브는 그대로 이어집니다.'; show('homeapp');
}
function setLevel(i) {
  if (G.coop && !G.coop.host) return; const k = LEVELS[i].hp / G.lv.hp; G.lvI = i; store.set('level', i); G.low = min(G.low, i); $('#how').textContent = `${LEVELS[i].name}: ${LEVELS[i].text}.`;
  if (G.state !== 'title' && !G.coop?.duel) for (const e of G.enemies) if (!e.foe && !e.net && e.st !== 'die') { e.maxHp = max(1, Math.round(e.maxHp * k)); e.hp = clamp(Math.round(e.hp * k), 1, e.maxHp); }
  if (G.state === 'title') { recordUI(); contUI(); } uiKey = ''; partyUI(); segUI();
}
function bindSegs() {
  for (const box of document.querySelectorAll('.seg')) { const lv = box.dataset.k === 'level'; (lv ? LEVELS.map(l => l.name) : BUZZ).forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { startAudio(); if (lv) setLevel(i); else { buzzOn = i; store.set('buzz', i); setBuzz(i); segUI(); buzz('big'); } }; box.append(b); }); }
  setBuzz(buzzOn); segUI();
}
function segUI() {
  const guest = !!G.coop && !G.coop.host, duel = !!G.coop?.duel; for (const box of document.querySelectorAll('.seg')) { const lv = box.dataset.k === 'level', on = lv ? G.lvI : canBuzz ? buzzOn : 0; [...box.children].forEach((b, i) => { b.setAttribute('aria-pressed', i === on); b.disabled = lv ? guest : !canBuzz; }); }
  $('#lvRow').hidden = duel || !!G.daily || !!G.mode; $('#lvText').textContent = (guest ? '방장이 정합니다. ' : '') + LEVELS[G.lvI].text + '.'; $('#bzText').textContent = canBuzz ? '' : '이 기기의 브라우저에서는 진동을 쓸 수 없습니다.';
}
function readInput() {
  let x = stick?.dx || 0, y = stick?.dy || 0; const K = (...a) => a.some(k => keys.has(k)); x += K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'); y += K('KeyS', 'ArrowDown') - K('KeyW', 'ArrowUp'); const d = hypot(x, y); if (d > 1) { x /= d; y /= d; } if (G.menu) x = y = 0; if (!G.auto) { G.input.x = x; G.input.y = y; G.input.hold = atkPtr !== null || K('KeyJ'); }
}

// ---------------------------------------------------------------- simulation
function sim(dt) {
  if (G.boss?.rage && !G.hot) setHeat(G.hot = true); else if (!G.boss && G.hot) G.hot = false; G.t += dt; const h = G.hero, play = G.state === 'play', co = G.coop; if (co?.host && co.duel) co.rounds(dt);
  if (play && !G.cut) { G.runT += dt;
    if (G.tut) tutor(dt);
    else if (co && (co.duel || !co.host)) { if (h.pos.z < -G.room.D / 2 + .3) h.pos.z = -G.room.D / 2 + .3; }
    else if (!G.boss && !G.cleared) { const ws = wavesFor(G.stage.waves[G.roomI], G.kind, G.tier, G.lv.lord && G.tier + G.roomI > 0 && 'ABC'[(G.tier + G.roomI) % 3]); if (!G.enemies.length) { if (G.wave >= ws.length) cleared(); else { G.waveT -= dt; if (G.waveT <= 0) { spawnWave(ws[G.wave]); G.wave++; G.waveT = .7; } } } }
    else if (co && G.boss && G.boss.st !== 'die' && G.helped < 2 && G.boss.hp < G.boss.maxHp * [.75, .4][G.helped]) { G.helped++; const n = co.started; spawnWave(['a1', 'a2', 'a2 b1', 'a3 b1'][n - 1], true); G.tell('부하 등장', '보스가 부하를 불렀습니다', 1800); }
    else if (G.cleared && G.pickT > 0) { G.pickT -= dt; if (G.pickT <= 0) co ? co.cleared() : G.mode ? offer(`다음은 ${KINDS[stageOf(G.tier + 1).boss].name}입니다. 장비를 고르세요`, nextRoom) : G.kind === 'rest' ? openGate() : offer(G.roomI === LAST - 1 ? '보스와 싸우기 전에 장비를 고르세요' : '다음 방에 가져갈 장비를 고르세요', openGate); }
    else if (co) { if (h.pos.z < -G.room.D / 2 + .3) h.pos.z = -G.room.D / 2 + .3; }
    else if (G.doors) { const d = inDoor(h.pos); if (d) { G.kind = d.k; nextRoom(); } }
    else if (G.room.gate?.isOpen && h.pos.z < -G.room.D / 2 + .3) nextRoom();
  }
  captions(dt); if ((G.cut?.kind === 'tale' || G.cut?.kind === 'art') && G.boss?.net && G.boss.st !== 'sleep') { if (G.cut.kind === 'art') $('#splash').hidden = true; G.cut = null; caps = null; }
  if (G.cut) { G.cut.t += dt; if (G.cut.t >= G.cut.T) { const c = G.cut; G.cut = null; c.end(); } }
  if (G.state === 'fade') { if (!G.doors) h.pos.z -= dt * 4; G.fadeT -= dt; if (G.fadeT <= 0 && G.ready && (G.mode ? charReady(stageOf(G.tier + 1).boss) : G.roomI + 1 < LAST || charReady(G.stage.boss))) { const to = G.mode ? LAST : G.roomI + 1; if (G.mode) G.tier++; if (co) co.stage(to); else enter(to); arrive(); $('#fade').classList.remove('on'); roomIn(); } }
  if (G.state === 'over' && G.endT > 0) { G.endT -= dt; if (G.endT <= 0) { finish(); G.state = 'ended'; } }
  for (const l of [...G.later]) if ((l.t -= dt) <= 0) { G.later.splice(G.later.indexOf(l), 1); l.f(); }
  if (show3d && isMob(show3d.kind)) { show3d.c.u.uT.value = G.t; poseMob(show3d.kind, show3d.c.J, show3d.c.body, rot, { t: G.t, k: .15, s: 0, c: 0, mv: 0, dt }); } else if (show3d) { const { c, o, kind } = show3d, t = G.t; rot(c.J.torso, .05 + sin(t * 1.8) * .02, 0, 0, .2); rot(c.J.head, 0, sin(t * .8) * .25, 0, .1); if (c.J.armR) { rot(c.J.armR, -.3, 0, -.14, .2); rot(c.J.armL, -.15, 0, .14, .2); } if (c.J.foreR) { rot(c.J.foreR, -.35, 0, 0, .2); rot(c.J.foreL, -.35, 0, 0, .2); } if (c.J.legL || c.J.thighL) legs(c.J, 0, 0, 0, .2); else if (['mage', 'seer', 'witch'].includes(kind)) c.body.position.y = .2 + sin(t * 2) * .07; if (o.w) o.w.rotation.x = -1; if (o.w2) o.w2.rotation.x = -1; if (o.saw) o.saw.children[0].rotation.z += dt * 4; if (o.tail) o.tail.rotation.y = sin(t * 3) * .25; flap(c, t); if (kind === 'storm') { c.J.swirl.rotation.y -= dt * 5; c.body.position.y = .2 + sin(t * 2) * .07; } if (!calm) c.root.rotation.y = .35 + sin(t * .4) * .7; }
  if (G.boss?.st === 'die' && !G.boss.fin && (G.state === 'play' || G.state === 'over')) FIN.begin(G, calm); G.rubble.update(dt); for (const e of G.enemies) if (e.boss && !e.foe && e.kind !== 'tree' && e.st !== 'die') G.rubble.hit(e.pos.x, e.pos.z, e.rad * .85, true);
  h.update(dt); for (const a of G.allies) if (!a.foe) a.update(dt); for (const e of [...G.enemies]) { if (G.wild && e.boss) wild(e, dt); e.update(G.wild && e.boss && !e.net && e.st !== 'die' ? dt * 1.12 : dt); if (e.foe) continue; if (e.pop > 0) { e.pop = max(0, e.pop - dt * 7); const k = sin(min(1, e.pop) * PI) * (e.kind === 'tree' ? .03 : e.boss ? .07 : .17); e.c.root.scale.set(1 + k, 1 - k * .7, 1 + k); } if (e.fire > 0 && e.st !== 'die') { e.fire -= dt; if (random() < .35) G.fx.spark(e.pos.x + (random() - .5) * e.rad * 1.5, .4 + random() * min(3, e.h * .7), e.pos.z + (random() - .5) * e.rad * 1.5, { c: random() > .5 ? 0xff7a2a : 0xffc24a, v: .5, up: 2.4, g: -1, s: .4, t: .5 }); if ((e.fireT = (e.fireT ?? .5) - dt) <= 0) { e.fireT = .5; G.damage(e, h.burn * h.power, { x: e.pos.x, z: e.pos.z + 1 }, 0, 'dot'); } } }
  G.enemies = G.enemies.filter(e => !e.gone); G.pools = G.pools.filter(q => { if (!h.dead && play && h.dashT <= 0 && hypot(h.pos.x - q.x, h.pos.z - q.z) < q.r) h.hurt(7, q); return (q.t -= dt) > 0; }); if ((G.hitT -= dt) <= 0 && G.hits) { G.hits = 0; $('#combo').hidden = true; }
  G.kits = G.kits.filter(k => { k.t += dt; k.m.rotation.y += dt * 1.5; k.m.position.y = .55 + sin(k.t * 3) * .12; if (h.dead || hypot(h.pos.x - k.m.position.x, h.pos.z - k.m.position.z) > 1.2) return !k.used; G.takeKit(k); return false; });
  const b = G.beamT; if (b) { b.t += dt; while (b.n < 7 && b.t > b.n * .09) { b.n++; for (const e of [...G.enemies]) { const dx = e.pos.x - b.x, dz = e.pos.z - b.z, f = dx * sin(b.yaw) + dz * cos(b.yaw), s = Math.abs(dx * cos(b.yaw) - dz * sin(b.yaw)); if (f > -.5 && f < b.L && s < b.w + e.rad) if (e.foe) { if (!b.hitFoe) b.hitFoe = G.damage(e, b.dmg, { x: b.x, z: b.z }, 3, 'beam'); } else G.damage(e, b.dmg, { x: b.x, z: b.z }, 3, b.n === 7); } for (const s of G.shots) if (!s.own) { const dx = s.m.position.x - b.x, dz = s.m.position.z - b.z; if (Math.abs(dx * cos(b.yaw) - dz * sin(b.yaw)) < b.w + .4 && dx * sin(b.yaw) + dz * cos(b.yaw) > 0) s.dead = true; } } if (b.n >= 7) G.beamT = null; }
  for (const s of G.shots) {
    s.t += dt; const p = s.m.position; p.x += sin(s.yaw) * s.v * dt; p.z += cos(s.yaw) * s.v * dt; if (s.kind === 'eye') s.m.children[0].rotation.z += dt * 3; if (s.t > s.T || Math.abs(p.x) > G.room.W / 2 + .6 || Math.abs(p.z) > G.room.D / 2 + .6) { if (s.bounce-- > 0 && s.t <= s.T) { if (Math.abs(p.x) > G.room.W / 2 + .6) { s.yaw = -s.yaw; p.x = Math.sign(p.x) * (G.room.W / 2 + .5); } else { s.yaw = PI - s.yaw; p.z = Math.sign(p.z) * (G.room.D / 2 + .5); } sfx('block'); } else s.dead = true; } if (s.kind === 'axe') s.m.children[0].rotation.y += dt * 15; if (s.kind === 'saw') s.m.children[0].children[0].rotation.z += dt * 18; if (!s.dead && G.rubble.list.length) G.rubble.hit(p.x, p.z, s.r * .7, s.big > 1 || s.kind === 'shell' || s.kind === 'wave');
    if (s.fake) { for (const e of co?.duel && s.foe !== false ? [h] : G.enemies) if (!s.pierce && e.st !== 'die' && hypot(e.pos.x - p.x, e.pos.z - p.z) < (e.rad || .5) + s.r) s.dead = true; }
    else if (s.own) { for (const e of [...G.enemies]) if (!s.hit.has(e) && !s.dead && hypot(e.pos.x - p.x, e.pos.z - p.z) < e.rad + s.r) { s.hit.add(e); if (G.damage(e, s.dmg, { x: p.x - sin(s.yaw), z: p.z - cos(s.yaw) }, 3)) { if (!s.pierce) s.dead = true; s.gun?.landed(e, s); s.pop?.(e.pos); if (s.over) h.gauge = min(100, h.gauge + 2.5); if (s.kind === 'wave' && !e.foe && h.combo('thunder')) G.chain(e, 9 * h.power); sfx('hit'); } } }
    else if (!s.dead && hypot(h.pos.x - p.x, h.pos.z - p.z) < s.r + .42 && h.dashT <= 0 && !h.dead && h.inv <= 0) { h.hurt(s.dmg, { x: p.x - sin(s.yaw), z: p.z - cos(s.yaw) }); s.dead = s.kind !== 'saw'; }
  }
  G.shots = G.shots.filter(s => { if (s.dead) { if (s.soft || s.kind === 'bolt' || s.kind === 'hex' || s.kind === 'shell') G.fx.burst(s.m.position.x, s.m.position.y, s.m.position.z, 5, { c: s.c, v: 3, t: .3 }); G.scene.remove(s.m); return false; } return true; });
  G.fx.update(dt); G.room.update(dt, G.t, h.pos); tickGear(G.t); G.sky.update(G.t, h.pos, hypot(h.vel.x, h.vel.z));
}
function camera(dt) {
  const pal = G.hero.dead && G.coop && G.allies.find(a => !a.dead && !a.away && !a.foe), h = pal ? pal.pos : G.hero.pos, port = W < H, a = W / H; let k = 1 - Math.exp(-dt * 6);
  if (G.state === 'party') { goalL.set(h.x, 1.1, h.z); const t = calm ? 0 : G.t * .2; goalE.set(h.x + sin(t) * 8, 3, h.z + cos(t) * 8); }
  else if (G.sunUp && G.state === 'ended') { G.dawnT += dt; const u = min(1, G.dawnT / 9), q = port ? 1.5 : 1, e = u * u * (3 - 2 * u); G.sunUp.position.y = G.sunUp.userData.y - 5 + e * 5.5; goalL.set(h.x * .6, 3.2 - (port ? 1.6 : 0), h.z - 6); goalE.set(h.x * .6 + 1.6, 1.9, h.z + 6.5 * q); G.scene.fog.near = 30; G.scene.fog.far = 80; k = 1 - Math.exp(-dt * 2); }
  else if (G.state === 'story' && G.boss) { const t = G.t * .1; goalL.set(0, port ? 3.2 : 4.2, h.z - 9); goalE.set(h.x + 1.8 + sin(t) * .8, 1.7, h.z + (port ? 8 : 5.5)); G.scene.fog.near = 16; G.scene.fog.far = 46; k = 1 - Math.exp(-dt * 3); }
  else if (G.state === 'story') { const t = calm ? .35 : .35 + sin(G.t * .2) * .3, d = port ? 8.2 : 6.4; goalL.set(h.x + (port ? 0 : .3), port ? .5 : .75, h.z); goalE.set(h.x + sin(PI + t) * d * (h.yaw > 2 ? 1 : -1), 2, h.z + cos(PI + t) * d); G.scene.fog.near = 14; G.scene.fog.far = 40; k = 1 - Math.exp(-dt * 5); }
  else if (G.state === 'book') { const t = calm ? 0 : G.t * .2, tall = (KINDS[show3d?.kind]?.view || KINDS[show3d?.kind]?.show || 2.3) / 2.4, T2 = 2 * Math.tan(cam.fov * PI / 360), f = clamp($('#book .panel').getBoundingClientRect().top / H, .24, .7), d = port ? 2.75 * tall / f / T2 : 6.2 * tall; goalL.set(port ? 0 : -1.5, port ? 1.28 * tall - (.5 - f / 2) * d * T2 : 1.2 * tall, 5); goalE.set(sin(.1) * d, 2.1, 5 + cos(.1) * d); }
  else if (G.state === 'title') { const t = calm ? 0 : G.t * .25, d = port ? 8.1 : 7.4; goalL.set(h.x + (port ? 0 : -1.8), port ? .85 : 1.45, h.z); goalE.set(h.x + sin(.1 + sin(t) * .55) * d, 2.2, h.z + cos(.1 + sin(t) * .55) * d); }
  else if (G.fin) { const q = FIN.view(G, goalL, goalE, port); k = 1 - Math.exp(-dt * (q === 1 ? 14 : q)); }
  else if (G.cut?.kind === 'equip') { const t = .15 + G.cut.t * .35, d = port ? 8.6 : 7; goalL.set(h.x, 1.4, h.z); goalE.set(h.x + sin(t) * d, 2.3, h.z + cos(t) * d); k = 1 - Math.exp(-dt * 7); }
  else if (G.cut?.kind === 'boss') { const b = G.boss.pos, q = G.cut.t, big = G.boss.kind === 'tree', d = (port ? 15 : 10.5) * (big ? 1 : G.boss.h / 5.6); goalL.set(b.x, big ? 5.4 - q * .2 : G.boss.h * .52, b.z); goalE.set(b.x - 2 + q * .9, 3.2, b.z + d - q * .6); k = 1 - Math.exp(-dt * 4); }
  else {
    const sun = !!G.boss?.D?.heavy, boss = G.boss?.kind === 'tree' || sun, pitch = boss ? (port ? .66 : .56) : (port ? .9 : .84); let d = port ? max(15, 9.6 / (2 * Math.tan(cam.fov * PI / 360) * a)) : max(13.5, 13 / (2 * Math.tan(cam.fov * PI / 360) * a) ); if (boss) d *= port ? 1.06 : 1.25; else if (G.boss) d *= port ? 1.24 : 1.15;
    const lim = max(0, G.room.W / 2 - (port ? 3.6 : 5.5)); goalL.set(max(-lim, min(lim, h.x)), 1, min(h.z - (port ? .2 : .6), G.room.D / 2 - (port ? 6 : 4))); const foe = G.coop?.duel && G.coop.rival(pal || G.hero); if (foe) { const f = foe.pos, q = port ? .38 : .42; d *= port ? 1.12 : 1.2; goalL.x = h.x + (f.x - h.x) * q; goalL.z = h.z + (f.z - h.z) * q; } if (G.boss && !boss) { goalL.x += clamp((G.boss.pos.x - h.x) * .2, -1.5, 1.5); goalL.z += clamp((G.boss.pos.z - h.z) * .25, -2.2, 1); } if (sun) { goalL.x = h.x * .7 + clamp((G.boss.pos.x - h.x) * .4, -2.2, 2.2); goalL.y = 2; } else if (boss) { goalL.x *= .55; goalL.z = goalL.z * .62 + G.boss.pos.z * .3; goalL.y = port ? 1.8 : 2.3; }
    goalE.set(goalL.x, goalL.y + sin(pitch) * d, goalL.z + cos(pitch) * d);
    if (boss) { // fit the hero's feet and the top of the boss into one frame
      const T = Math.tan(cam.fov * PI / 360), p = sun ? port ? .74 : .56 : port ? .6 : .44, s = sin(p), c = cos(p), A = port ? -.34 : -.72, B = sun ? port ? .6 : .66 : port ? .7 : .76, by = sun ? 6.3 : 9.2, bz = sun ? min(G.boss.pos.z, h.z + 1) : G.boss.pos.z, x = goalL.x;
      const ua = c * 0 - s * h.z, wa = -c * h.z, ub = c * by - s * bz, wb = -s * by - c * bz; let cw = ((A * wa - B * wb) - (ua - ub) / T) / (A - B); cw = min(cw, wa - (port ? sun ? 17 : 15 : 12)); if (sun) cw = max(cw, wa - (port ? 24 : 19)); const cu = ua - A * T * (wa - cw);
      d = wa - cw; goalE.set(x, c * cu - s * cw, -s * cu - c * cw); goalL.set(x, goalE.y - s * d, goalE.z - c * d);
    }
    G.scene.fog.near = d + 7; G.scene.fog.far = d + 32;
  }
  if (snapCam) { k = 1; snapCam = false; } look.lerp(goalL, k); eye.lerp(goalE, k); cam.position.copy(eye); cam.lookAt(look);
  if (G.kickA > .001 || cam.zoom !== 1) { G.kickA *= Math.exp(-dt * 11); cam.zoom = G.kickA > .001 ? 1 + G.kickA : 1; cam.updateProjectionMatrix(); }
  G.shakeA *= Math.exp(-dt * 7); if (G.shakeA > .01) { cam.position.x += sin(G.t * 61) * G.shakeA * .35; cam.position.y += sin(G.t * 73 + 1) * G.shakeA * .35; }
}
let hudKey = '', wasCut = false;
function modsUI() { const h = G.hero; $('#mods').innerHTML = [...h.mods].map(m => `<span class="${byId(m).type}${COMBOS.some(c => (c.a === m || c.b === m) && h.combo(c.id)) ? ' duo' : ''}" title="${modOf(m, h.id).name}">${byId(m).icon}${h.rank(m) > 1 ? `<b>${h.rank(m)}</b>` : ''}</span>`).join('') + (h.pact ? `<span class="pact" title="피의 계약">${ROOMS.danger.icon}${h.pact > 1 ? `<b>${h.pact}</b>` : ''}</span>` : ''); }
// the tyrant's blue eye: once in the last fight, after the sun has woken, anyone may hold it up
const eyeable = () => { const b = G.boss; return b?.kind === 'sun' && b.rage && !b.eyed && b.st !== 'die' && !G.mode && G.eyeAt !== b && !G.hero.dead && G.state === 'play' && !G.cut; };
function useEye() { if (!eyeable()) return; G.eyeAt = G.boss; G.buzz('special'); G.fx.pillar(G.hero.pos.x, G.hero.pos.z, 0x8fe8ff, 4); if (G.coop && !G.coop.host) G.coop.s.send(G.coop.s.hostPeer, 'eye'); else G.boss.dazzle(); }
function eyeUI() { const on = eyeable(), e = $('#bEye'); if (e.hidden === on) { e.hidden = !on; if (on && G.eyeTold !== G.boss) { const b = G.eyeTold = G.boss; G.later.push({ t: 2.8, f: () => { if (G.boss === b && !b.eyed) G.toast('푸른 눈이 빛납니다', coarse ? '눈 버튼으로 갑옷을 여세요. 한 번만 됩니다' : 'F로 갑옷을 여세요. 한 번만 됩니다', 3200); } }); } } }
function hud(dt) {
  eyeUI(); D.tick(dt);
  const cut = !!G.cut || G.state === 'equip'; if (cut !== wasCut) document.body.classList.toggle('cut', wasCut = cut);
  const h = G.hero; for (const n of nums) { if (n.t > 0) { n.t -= dt; n.y += dt * 1.6; tmp.set(n.x, n.y, n.z).project(cam); const q = min(1, n.t / .3), pop = 1 + max(0, n.t - .62) * 4; n.el.style.opacity = q; n.el.style.transform = `translate(${(tmp.x * .5 + .5) * W}px,${(-tmp.y * .5 + .5) * H}px) translate(-50%,-50%) scale(${n.s * pop})`; } else if (n.el.style.opacity !== '0') n.el.style.opacity = 0; }
  for (const a of G.allies) { tmp.set(a.pos.x, a.h + .55, a.pos.z).project(cam); const on = (G.state === 'play' || G.state === 'over') && !G.cut && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1; const many = G.allies.length > 1, tag = on && (!a.foe || many); a.tag.hidden = !tag; if (tag) { a.tag.style.transform = `translate(${(tmp.x * .5 + .5) * W}px,${(-tmp.y * .5 + .5) * H}px) translate(-50%,-100%)`; a.bar.style.setProperty('--h', a.hp / a.maxHp); const t = a.away > 1 ? '자리 비움' : a.dead && G.coop?.duel ? '쓰러짐' : a.dead && !a.foe ? a.help > 0 ? `구조 ${a.help}%` : '옆에 서서 구조' : ''; if (a.note.textContent !== t) a.note.textContent = t; } }
  const foe = G.coop?.duel && G.state === 'play' && G.allies.length < 2 ? G.allies[0] : null, b = foe || (G.boss && G.boss.st !== 'sleep' && !G.boss.gone && G.state !== 'ended' ? G.boss : null), key = [h.dead ? h.downT * 10 | 0 : -1, Math.ceil(h.hp), h.gauge | 0, h.charges, h.maxCharges, (h.dashCd * 10 | 0), b ? Math.ceil(b.hp) : -1, b?.tired ? b.dazz ? 2 : 1 : 0].join(); if (key === hudKey) return; hudKey = key;
  $('#hp i').style.transform = `scaleX(${h.hp / h.maxHp})`; $('#hpN').textContent = Math.ceil(h.hp); $('#hp').classList.toggle('low', h.hp <= 30); $('#bSp').style.setProperty('--g', h.gauge / 100); $('#bSp').classList.toggle('full', h.gauge >= 100); $('#bDash').classList.toggle('empty', h.charges < 1); $('#pips').innerHTML = h.maxCharges > 1 ? Array.from({ length: h.maxCharges }, (_, i) => `<i class="${h.charges > i ? 'on' : ''}"></i>`).join('') : '';
  $('#boss').hidden = !b; if (b) { $('#boss i').style.transform = `scaleX(${b.hp / b.maxHp})`; $('#boss em').textContent = b.tired ? b.dazz ? '불씨가 드러났습니다! 피해 2배' : '빈틈! 피해 1.6배' : ''; }
  $('#down').hidden = !(h.dead && G.coop && !G.coop.duel && G.state === 'play'); $('#down i').style.transform = `scaleX(${h.downT / 2.5})`;
}
function arrow() { const on = G.state === 'play' && G.room.gate?.isOpen && !G.cut, e = $('#arrow'); e.hidden = !on; if (on) { tmp.set(0, 2.5, -G.room.D / 2).project(cam); const x = max(40, min(W - 40, (tmp.x * .5 + .5) * W)), y = max(92, min(H - 200, (-tmp.y * .5 + .5) * H)); e.style.transform = `translate(${x}px,${y}px)`; } }
function offscreen() { // little pointers at the edge for enemies the camera cannot see
  let n = 0; if (G.state === 'play' && !G.cut) for (const e of [...G.enemies, ...G.allies.filter(a => !a.foe)]) { const pal = e.kind === 'foe' && !e.foe; if (e.final || (!pal &&  e.st === 'die') || n >= edge.length) continue; tmp.set(e.pos.x, 1, e.pos.z).project(cam); if (Math.abs(tmp.x) < 1.02 && Math.abs(tmp.y) < 1.02) continue; const s = max(Math.abs(tmp.x), Math.abs(tmp.y)), x = tmp.x / s, y = -tmp.y / s, q = edge[n++]; q.hidden = false; q.style.transform = `translate(${(x * .5 + .5) * (W - 36) + 18}px,${(y * .5 + .5) * (H - 36) + 18}px) rotate(${atan2(y * H, x * W)}rad)`; q.classList.toggle('hot', e.st === 'wind'); q.classList.toggle('pal', pal); }
  for (; n < edge.length; n++) edge[n].hidden = true;
}
function lightsOff() { G.room.group.traverse(o => { if (o.isDirectionalLight) o.castShadow = false; }); }
let prev = 0, acc = 0, cnt = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = min(.1, (now - prev) / 1000 || .016); prev = now; if (G.manual) return; step(min(raw, .034)); draw();
  acc += raw; if (++cnt >= 60) { const a = acc / cnt; acc = cnt = 0; if (a > .027 && G.state === 'play') { if (++slowN >= 2) { slowN = 0; if (pr > 1.5) { pr = max(1.5, pr - .35); setRes(); } else if (post.on > 1) post.on = 1; else if (pr > 1) { pr = max(1, pr - .35); setRes(); } else if (post.on) { post.on = 0; G.sky.g.visible = false; } else if (shadowsOn) { shadowsOn = false; lightsOff(); } else if (pr > .7) { pr -= .15; setRes(); } } } else slowN = 0; }
}
let signT = 0;
function step(dt) {
  readInput(); if (G.coop) G.coop.tick(dt); if (G.state === 'party') partyTick(dt); lonelyUI(); if (G.coop && (signT -= dt) <= 0) { signT = .5; if (G.state !== 'party') sign(); if (G.state === 'ended') X.crewTable(); } let s = dt; if (holdUI() || G.state === 'pause') s = 0; else if (G.stopT > 0) { G.stopT -= dt; s = dt * .06; } if (G.slow > 0) { G.slow -= dt; if (!G.coop) s *= .3; } if (G.fin) { if (s) { G.fin.t += dt; if (!G.coop) s = dt * FIN.pace(G.fin); } if (G.fin.t >= G.fin.T) FIN.end(G); } if (s) sim(s); camera(G.state === 'pause' ? 0 : dt); hud(dt); X.wordsTick(dt, cam, W, H); arrow(); offscreen(); doorsUI(dt);
}
window.__game = { X, A, FIN, soundbook, pics, modOf, finish, offerTest: () => offer("다음 방에 가져갈 장비를 고르세요", () => roomIn()), practice, openShop, setDoors, launch, slotGo, openParty, makeRoom, joinRoom, leaveRoom, lobbyState: () => lob, resume, saved, G, step, begin, title, enter, roomIn, openBook, pickHero, setHero, owned, seen, take, byId, render: draw, post: () => post, info: () => renderer.info.render, pause, openGate };
boot().catch(e => { console.error(e); $('#load').hidden = false; $('#bar').hidden = true; $('#load span').textContent = '게임을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.'; });
