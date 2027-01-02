// Playing with friends. The host's page runs the monsters; every page runs its own hero and
// decides for itself whether that hero was hit, so a dodge that looked right is right.
import * as THREE from 'three';
import { Session, r2 } from './net.js';
import { Hero, HEROES, turn, clamp } from './actors.js';
import { KINDS, Minion } from './minions.js';
import { sfx } from './sound.js';
import { unleash } from './specials.js';
import { byId } from './upgrades.js';
import { dye, dyeOf, charReady } from './chars.js';
import { KINDS_OF_ROOM } from './runs.js';
const { sin, cos, min, max, hypot, atan2, abs, random, PI } = Math, $ = s => document.querySelector(s);
const ST = ['rise', 'move', 'wind', 'act', 'stun', 'vanish', 'rush', 'die', 'sleep', 'walk', 'rest', 'slam', 'charge', 'saws', 'shell', 'stabs', 'rain', 'laser', 'stomp', 'call', 'cut', 'wave', 'spikes', 'shade', 'breath', 'tail', 'leap', 'icicle', 'claws', 'lava', 'eyes', 'whirl', 'storms', 'pull', 'axes', 'chop', 'horn', 'prism', 'stars', 'blink', 'rays', 'tide', 'geyser', 'knives', 'clones', 'board', 'roll', 'feathers', 'grasp', 'sweep', 'sting', 'arms', 'crows', 'cage', 'eclipse', 'spiral', 'collapse', 'crush'], KN = Object.keys(KINDS), SH = ['orb', 'eye', 'saw', 'cres', 'ice', 'axe'], FX = ['warnCircle', 'warnLine', 'ring', 'burst', 'slash', 'pillar', 'zap', 'row', 'dusk'];
const RK = KINDS_OF_ROOM, r0 = w => num(w.r, 0, 4) | 0;
const SHOT = { orb: { y: 1.15, r: .32, T: 3, soft: true }, eye: { y: .95, r: .34, T: 5, soft: true }, saw: { y: .8, r: .6, T: 4, bounce: 1 }, cres: { y: 1, r: .55, T: 3 }, ice: { y: 1, r: .36, T: 2.6, soft: true }, axe: { y: .9, r: .6, T: 3.4, bounce: 1 } }, CAP = 64; // added to the number of a captain
const num = (v, a = -1e4, b = 1e4) => { v = +v; return v > a ? v < b ? v : b : a; }; // also turns NaN into a
import { clean } from './saves.js';
import { sigShow } from './sigs.js';
import { modOf } from './upgrades.js';
import { float, quake } from './kit.js';
import { LEVELS } from './options.js';
export const nick = s => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, '').trim().slice(0, 10) || '친구';
export const SAYS = ['살려줘!', '미안!', '기다려!', '고마워!']; // the first is a call for help: red, with a ring on the floor
export const DUEL_OFF = new Set(['bolt', 'blast', 'nano', 'orbit', 'drone', 'trail', 'mine', 'crit', 'phoenix', 'sig']), ARENA = [0, 1, 3, 2, 0];

// A monster that only followed the host's copy starts to think for itself: whatever it was doing is dropped, it takes a breath.
function free(e) {
  if (!e.net) return; e.net = false; if (e.st === 'die') return; if (!e.boss) { e.maxHp = max(e.maxHp, e.hp); e.cd = .9 + random(); if (e.st !== 'rise') { e.st = 'stun'; e.stT = .5; } return; }
  e.kits = min(3, Math.floor(e.hp / e.maxHp * 4)); e.slow = 0; if (e.st === 'sleep') { if (!e.G.cut) e.wake(); return; } e.st = 'rest'; e.stT = 1; e.soft = e.dazz = e.did = e.q = 0; if (e.kind === 'tree') e.tired = 0;
}

class Ally extends Hero {
  constructor(G, id, peer, name, foe) {
    super(G, id); Object.assign(this, { peer, name, foe, rad: .5, h: this.K.h, kind: 'foe', st: 'move', actN: -1, nx: 0, nz: 0, nyaw: 0, nvx: 0, nvz: 0, age: 0 }); G.scene.add(this.c.root); this.ringM.material.color.set(foe ? 0xff4a30 : 0x58e08a);
    const t = this.tag = document.createElement('div'); t.className = 'tag' + (foe ? ' foe' : ''); const b = document.createElement('b'); b.textContent = name; this.bar = document.createElement('i'); this.note = document.createElement('em'); t.append(b, this.bar, this.note); $('#tags').append(t);
  }
  remove() { super.remove(); this.tag.remove(); this.gone = true; }
  hit() { this.flash = 1; }
  wear(i) { if ((this.skin || 0) === i) return; dye(this, i); const d = dyeOf(this.id, i); this.tag.style.color = d ? '#' + new THREE.Color(d.c).lerp(new THREE.Color(1, 1, 1), .45).getHexString() : ''; }
  // s: x z yaw vx vz act actN hp maxHp flags
  sync(s, mods) {
    if (!Array.isArray(s)) return; const key = mods.join(); if (key !== this.key) { this.key = key; this.mods = new Set(mods); this.looks(); this.ringM.material.color.set(this.foe ? 0xff4a30 : 0x58e08a); }
    this.nx = num(s[0]) / 100; this.nz = num(s[1]) / 100; this.nyaw = num(s[2]) / 100; this.nvx = num(s[3], -2500, 2500) / 100; this.nvz = num(s[4], -2500, 2500) / 100; this.age = 0; this.hp = num(s[7], 0); this.maxHp = num(s[8], 1); const f = num(s[9], 0);
    const dead = !!(f & 1); if (dead && !this.dead) { this.deadT = 0; this.atk = this.spT = this.dashT = 0; sfx('kill'); } this.dead = dead; this.st = dead ? 'die' : 'move'; this.inv = f & 2 ? .3 : 0; this.guard = f & 4 ? 0 : 1; this.full = !!(f & 8) && !dead; this.help = num(s[10], 0, 100);
    if (s[6] !== this.actN) { const first = this.actN < 0; this.actN = s[6]; const a = num(s[5], 0, 5); if (first || dead) return; if (a >= 1 && a <= 3) { this.atk = a; this.atkD = [0, .34, .32, .5][a] / this.tempo; this.atkT = .04; this.hitDone = false; } else if (a === 4) { this.atk = 0; this.dashT = .22; this.ghostT = 0; sfx('dash', this.id, .7); this.land(.3); } else if (a === 5) { this.atk = 0; this.spT = 1.25; this.spDone = false; sfx('charge'); this.G.say(this.pos, this.K.sp, '#' + this.K.beam.toString(16).padStart(6, '0'), 1); } }
    if (hypot(this.nx - this.pos.x, this.nz - this.pos.z) > 4) this.pos.set(this.nx, 0, this.nz);
  }
  strike() {
    if (this.atk === 3 && this.has('quake')) quake(this, false);
    if (this.K.gunner) { this.fire(false); if (this.atk === 3 && this.has('wave')) this.G.shoot({ own: true, fake: true, x: this.pos.x, y: 1, z: this.pos.z, yaw: this.yaw, v: 13, r: 1.05, dmg: 0, T: .85, pierce: true, kind: 'wave', c: this.slashC }); return; } if (this.K.salvo && this.atk === 3) this.salvo(this.yaw, false);
    const G = this.G, n = this.atk, big = n === 3, x = this.pos.x, z = this.pos.z; G.fx.slash(x, 1.15, z, this.yaw, (this.reach + (big ? .35 : 0)) * 1.05, n === 2 ? -1 : 1, big ? 0 : n === 2 ? -.22 : .22, this.slashC, big ? .3 : .22); sfx('swing', this.id, .7); G.rubble.hit(x + sin(this.yaw) * this.reach * .55, z + cos(this.yaw) * this.reach * .55, this.reach * .62, big); if (big) this.stamp(x, z);
    if (big && this.has('wave')) G.shoot({ own: true, fake: true, x, y: 1, z, yaw: this.yaw, v: 13, r: 1.05, dmg: 0, T: .85, pierce: true, kind: 'wave', c: this.slashC });
  }
  update(dt) { this.G.by = this; this.live(dt); this.G.by = null; } // `by`: whose shots these are
  live(dt) {
    const G = this.G; this.t += dt; this.age += dt; this.flash = max(0, this.flash - dt * 6); const q = min(1, dt * 13), a = min(this.age, .16); this.pos.x += (this.nx + this.nvx * a - this.pos.x) * q; this.pos.z += (this.nz + this.nvz * a - this.pos.z) * q; this.yaw = turn(this.yaw, this.nyaw, q); this.vel.set(this.nvx, 0, this.nvz);
    if (this.dashT > 0) { this.dashT -= dt; G.rubble.hit(this.pos.x, this.pos.z, .75, this.heft > .6); if ((this.ghostT -= dt) <= 0) { this.ghostT = .05; G.fx.ghost(this.c, this.has('wings') ? 0x40e0a0 : this.K.col[1]); } }
    if (this.atk) { this.atkT += dt; const k = this.atkT / this.atkD; if (!this.hitDone && k > (this.atk === 3 ? .46 : .36)) { this.hitDone = true; this.strike(); } if (k >= 1) this.atk = 0; }
    if (this.spT > 0) { this.spT -= dt; if (this.spT < .75 && !this.spDone) { this.spDone = true; unleash(G, this, false); if (!this.foe) G.mate(this); } }
    if (this.K.shells && G.state === 'play' && !this.dead && (this.shT -= dt) <= 0) { const e = this.foe ? G.coop.rival(this) : G.nearest(this.pos, 11), ok = e && !e.dead && hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 11; this.shT = ok ? this.K.shells : .3; if (ok) this.salvo(atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z), false); }
    if (this.has('cannon') && G.state === 'play' && !this.dead && (this.gunT -= dt) <= 0) { const e = this.foe ? G.coop.rival(this) : G.nearest(this.pos, 12); if (e && !e.dead && hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 12) { this.gunT = 1.35; this.recoil = 1; for (const s of [1, -1]) { const x = this.pos.x + cos(this.yaw) * .32 * s, z = this.pos.z - sin(this.yaw) * .32 * s; G.shoot({ own: true, fake: true, x, y: 1.9, z, yaw: atan2(e.pos.x - x, e.pos.z - z), v: 15, r: .4, dmg: 0, T: 1.1, kind: 'bolt', c: 0x7af0ff }); } } else this.gunT = .3; }
    float(this, dt); if (this.kit?.np && !this.foe && G.state === 'play' && !this.dead && (this.kit.podT -= dt) <= 0) { const e = G.nearest(this.pos, 10); this.kit.podT = e ? .8 : .3; if (e) { const yaw = this.kit.look = atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z); G.shoot({ own: true, fake: true, x: this.pos.x, y: 2, z: this.pos.z, yaw, v: 18, r: .38, dmg: 0, T: .8, kind: 'bolt', c: 0x8dffb0 }); } }
    this.pose(dt, 0); this.c.root.position.copy(this.pos); this.c.root.rotation.y = this.yaw; this.c.u.uFlash.value = this.flash * .7; this.core.material.opacity = .45;
  }
}

export class Coop {
  constructor(G, X, room, hostPeer, mode, name) {
    X.setMode?.(mode === 'rush' ? 'rush' : ''); Object.assign(this, { G, X, mode, duel: mode === 'duel', rush: mode === 'rush', side: new Map(), name, run: 0, pn: 0, k: 0, ph: 'lobby', go: 0, score: {}, allies: [], vol: [], kid: 0, eid: 0, winner: '', gen: 0, heirs: [], gap: 0, met: new Set(), tallies: new Map() }); const s = this.s = new Session(room, hostPeer); this.host = !hostPeer; s.onEvent = (...a) => this.event(...a); G.allies = this.allies; G.tier = 0;
  }
  get max() { return 4; }
  // ---- two sides of a duel. Two players face each other; three or four make teams, and whoever is alone takes less.
  // The host keeps the list, 0 or 1 for each, in the order host, then `q`; a guest reads it.
  team(p) { const w = this.host ? null : this.s.seen.get(this.s.hostPeer)?.d?.w, a = this.host ? [this.s.me, ...this.admit()].map(q => this.side.get(q) ?? 0) : w?.m, q = this.host ? [this.s.me, ...this.admit()] : [this.s.hostPeer, ...(Array.isArray(w?.q) ? w.q : [])], i = q.indexOf(p); return Array.isArray(a) && i >= 0 ? a[i] ? 1 : 0 : p === this.s.hostPeer || (this.host && p === this.s.me) ? 0 : 1; }
  get mine() { return this.team(this.s.me); }
  get foes() { return this.allies.filter(a => a.foe); }
  get pals() { return this.allies.filter(a => !a.foe); }
  rival(h) { const mine = h.foe ? [this.G.hero, ...this.pals] : this.foes, d = a => hypot(a.pos.x - h.pos.x, a.pos.z - h.pos.z); return mine.filter(a => !a.dead).sort((a, b) => d(a) - d(b))[0] || mine[0]; }
  // everybody gets a side as they come in; the smaller team is filled first
  sides() { const all = [this.s.me, ...this.admit()], S = this.side; for (const p of [...S.keys()]) if (!all.includes(p)) S.delete(p); for (const p of all) if (!S.has(p)) { const n = [0, 0]; for (const v of S.values()) n[v]++; S.set(p, n[1] < n[0] ? 1 : 0); } for (const t of [0, 1]) if (all.length > 1 && !all.some(p => S.get(p) === t)) S.set(all[all.length - 1], t); }
  cross(p = this.s.me) { // change over; if the other team is full, or this one would be empty, somebody comes back the other way
    if (!this.duel || this.ph !== 'lobby') return; if (!this.host) { this.s.send(this.s.hostPeer, 'tm'); return; } this.sides(); const S = this.side, t = S.get(p); if (t === undefined) return; const a = [...S.keys()].filter(q => S.get(q) === t), b = [...S.keys()].filter(q => S.get(q) !== t); if (b.length > 1 || a.length < 2) { const q = b[b.length - 1]; if (q === undefined) return; S.set(q, t); } S.set(p, 1 - t);
  }
  again() { // another match with other partners: three ways to split four people, tried in turn
    const all = [this.s.me, ...this.admit()].filter(p => p === this.s.me || this.allies.some(a => a.peer === p)), n = all.length, t = this.mixT = (this.mixT | 0) + 1; if (n > 2) { const S = this.side, now = all.map(p => S.get(p)).join(); for (let i = 0; i < n; i++) { all.forEach((p, k) => S.set(p, n === 3 ? +(k !== (t + i) % 3) : +(k !== 0 && k !== 1 + (t + i) % 3))); const q = all.map(p => S.get(p)).join(); if (q !== now && q !== now.replace(/\d/g, d => 1 - d)) break; } } this.start(0);
  }
  get size() { return (this.host ? this.admit().length : this.s.friends().length) + 1; }
  admit() { const fr = this.s.friends().map(f => f.peer); if (this.ph === 'lobby') { this.adm = (this.adm || []).filter(p => fr.includes(p)); for (const p of fr) if (this.adm.length < this.max - 1 && !this.adm.includes(p)) this.adm.push(p); } return this.adm || []; }
  // Somebody who comes when the fight is already on is let in as soon as their page has loaded everything. Someone who has gone for good makes room.
  late() {
    if (this.duel || !this.run || !this.adm) return; const fr = this.s.friends(), here = p => fr.some(f => f.peer === p); for (const f of fr) { if (this.adm.includes(f.peer) || !f.d.i?.r || !Array.isArray(f.d.s)) continue; if (this.adm.length >= this.max - 1) { const i = this.adm.findIndex(p => !here(p)); if (i < 0) return; this.adm.splice(i, 1); } this.adm.push(f.peer); this.party = [this.s.me, ...this.adm]; }
  }
  // pieces a newcomer should bring: as many as the others have on average
  get share() { const a = [this.G.hero.pieces, ...this.allies.filter(q => q.pcs >= 0).map(q => q.pcs)]; return Math.floor(a.reduce((m, n) => m + n, 0) / a.length); }
  // More friends, more trouble: the crowd grows first and each monster only gets a little tougher, so that
  // crowd x toughness stays near +75% a friend. A boss is alone, so all of it goes into the boss, who calls helpers instead.
  get boss() { return this.duel ? 1 : 1 + .72 * (this.started - 1); }
  get tough() { return this.duel ? 1 : 1 + .24 * (this.started - 1); }
  get crowd() { return this.duel ? 1 : 1 + .38 * (this.started - 1); }
  // ---- sending
  cast(type, ...a) { if (this.host) this.s.send(0, type, ...a); }
  fx(i, a) { this.cast('fx', i, ...a.filter(v => typeof v !== 'function').map(v => v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, r2(x)])) : v)); }
  shot(o) { if (this.host && !o.own) { const k = SH.indexOf(o.kind); this.vol.push(k, o.x * 10 | 0, o.z * 10 | 0, o.yaw * 100 | 0, o.v * 10 | 0, o.dmg, o.c); } }
  wound(e, n, kb, kx, kz, frost) { this.s.send(this.s.hostPeer, 'hit', e.id, n, kb, kx, kz, frost ? 1 : 0); }
  strike(foe, n, from, big) { if (foe.dead || foe.inv > 0) return false; const h = this.G.hero; this.s.send(foe.peer, 'duel', n * (big === 'beam' ? 2.2 : .68), foe.pos.x, foe.pos.z, from.x, from.z, h.has('frost') || h.K.chill ? 1 : 0); this.G.fx.impact(foe.pos.x, 1.3, foe.pos.z, h.slashC, !!big); this.G.combo(); return true; }
  tick(dt) {
    const G = this.G, h = G.hero, s = this.s; if (this.vol.length) { for (let i = 0; i < this.vol.length; i += 70) this.cast('sh', this.vol.slice(i, i + 70)); this.vol.length = 0; }
    s.state.i = { n: this.name, h: h.id, m: [...h.mods], k: this.k, r: G.all ? 1 : 0, o: this.host ? 1 : 0, v: this.sids, p: h.pieces, c: this.X.paint(h.id), g: this.X.glow(), t: this.ph === 'lobby' ? undefined : [Math.round(G.tally.d), G.tally.k, G.tally.r, G.tally.x, Math.round(G.tally.t), Math.round(G.tally.b), G.tally.c, G.tally.s, G.tally.f, G.tally.j], y: this.ph === 'lobby' ? this.X.today() : undefined, b: this.ph === 'lobby' && this.rush ? this.X.best() : undefined };
    if (this.ph !== 'lobby') this.sids = undefined; else if (!this.sids || (this.sidT -= dt) <= 0) { this.sidT = 3; this.sids = this.duel || this.rush ? [] : this.X.sids(); } // the parties this phone has a save of
    if (!this.duel && this.host && document.activeElement?.id === 'saveName') h.inv = max(h.inv, .4); // typing a name in the middle of a fight
    s.state.s = [h.pos.x * 100 | 0, h.pos.z * 100 | 0, atan2(sin(h.yaw), cos(h.yaw)) * 100 | 0, h.vel.x * 100 | 0, h.vel.z * 100 | 0, h.act, h.actN, Math.ceil(h.hp), h.maxHp, (h.dead ? 1 : 0) | (h.inv > 0 ? 2 : 0) | (h.guard <= 0 ? 4 : 0) | (h.gauge >= 100 ? 8 : 0), h.downT / 2.5 * 100 | 0];
    if (this.host) { this.late(); if (this.duel) this.sides(); this.paint(); s.room.heirs = this.admit(); }
    if (this.host) s.state.w = { h: this.gen, f: G.wave, u: this.run, x: this.skins, p: this.ph, q: this.admit(), r: G.roomI, t: G.tier, d: G.lvI, k: RK.indexOf(G.kind), o: G.doors ? G.doors.map(q => RK.indexOf(q.k)) : [], n: this.pn, g: G.state === 'fade' ? 2 : this.go, c: G.cleared ? 1 : 0, z: this.started || 1, y: this.keep ? 1 : 0, i: this.sid, nm: this.nm, l: this.kit || 0, a: this.run && !this.duel ? this.share : 0, j: this.skip ? 1 : 0, m: this.duel ? [s.me, ...this.admit()].map(p => this.side.get(p) ?? 0) : undefined, s: this.score, v: this.winner, e: this.ph === 'lobby' || this.duel ? [] : G.enemies.map(e => [e.id, KN.indexOf(e.kind) + (e.elite ? CAP : 0), e.pos.x * 100 | 0, e.pos.z * 100 | 0, atan2(sin(e.yaw), cos(e.yaw)) * 100 | 0, ST.indexOf(e.st), e.pack()]) };
    if (s.state.z && !document.hidden) s.state.z = 0; s.tick(dt); if (s.closed) return; const fr = s.friends(); if (!this.duel) this.claims(fr);
    if (!this.host) { const o = s.seen.get(s.hostPeer); this.hostGone = (this.hostGone || 0) + dt; if (o && fr.includes(o)) this.hostGone = 0; const w = o?.d?.w; if (w && Array.isArray(w.q)) { this.party = [s.hostPeer, ...w.q]; this.out = w.q.includes(s.me) || (w.u && !G.all) ? 0 : (this.out || 0) + dt; if (this.out > 4 || (this.out && this.duel && !this.run && w.u)) return this.X.leave(w.u && this.duel ? '이미 시작한 방입니다' : '방이 가득 찼습니다'); } if (this.duel || !this.joined) { if (this.hostGone > (this.joined ? .5 : 6)) return this.X.leave(this.joined ? '방장이 방을 나갔습니다' : '방장과 연결하지 못했습니다'); } else if (this.orphan(o, fr, dt)) return; if (o) this.joined = true; }
    dye(h, this.skin(s.me)); for (const a of this.allies) a.wear(this.skin(a.peer));
    if (this.ph !== 'lobby') { this.sinceRun = this.was === this.run ? (this.sinceRun || 0) + dt : 0; if (this.was !== this.run) { this.was = this.run; this.tallies.clear(); }
      for (const a of [...this.allies]) if (!fr.some(f => f.peer === a.peer)) { this.allies.splice(this.allies.indexOf(a), 1); G.enemies = G.enemies.filter(e => e !== a); const on = !this.duel || (this.foes.length && this.ph !== 'won'); a.remove(); G.toast(`${a.name} 님이 나갔습니다`, on ? '남은 사람끼리 이어갑니다' : ''); if (this.duel && !this.foes.length) return this.X.leave(`${a.name} 님이 나갔습니다`); }
      for (const f of fr) { const i = f.d.i; if (!i || !Array.isArray(f.d.s) || (this.party && !this.party.includes(f.peer))) continue; const id = HEROES[i.h] ? i.h : 'hero'; const foe = this.duel && this.team(f.peer) !== this.mine; let a = this.allies.find(q => q.peer === f.peer); if (a && (a.id !== id || !!a.foe !== foe)) { G.enemies = G.enemies.filter(e => e !== a); a.remove(); this.allies.splice(this.allies.indexOf(a), 1); a = null; } if (!a && charReady(id)) { a = new Ally(G, id, f.peer, nick(i.n), foe); this.allies.push(a); const old = this.met.has(f.peer); this.met.add(f.peer); if (!old && !this.duel && this.sinceRun > 4) { G.toast(`${a.name} 님이 합류했습니다`, '', 1800); sfx('gate'); } } if (a) { a.picked = +i.k || 0; a.pcs = num(i.p ?? -1, -1, 99); a.light(num(i.g, 0, 20) | 0); if (Array.isArray(i.t)) this.tallies.set(f.peer, { n: a.name, h: id, c: a.skin | 0, t: i.t.slice(0, 10).map(v => num(v, 0, 1e7)) }); const was = a.away || 0; a.away = s.away(f) ? was + dt : 0; if (was <= 1 && a.away > 1) { a.told = true; if (!this.duel) G.toast(`${a.name} 님이 자리를 비웠습니다`, '돌아오면 바로 이어서 합니다', 2200); } else if (!a.away && a.told) { a.told = false; if (!this.duel) G.toast(`${a.name} 님이 돌아왔습니다`, '', 1600); } if (f.fresh) { a.sync(f.d.s, (Array.isArray(i.m) ? i.m : []).filter(m => byId(m))); } if (a.foe && !G.enemies.includes(a)) G.enemies.push(a); } f.fresh = false; }
      if (this.host) this.lead(dt); else this.follow(s.seen.get(s.hostPeer)?.d?.w, dt);
      if (!this.duel) this.rescue(dt);
    } else if (!this.host) this.follow(s.seen.get(s.hostPeer)?.d?.w, dt);
  }
  // ---- the host has gone: the party goes on. Everybody keeps the same list of who comes next, made while the host was still
  // there, so nobody has to ask: the first of them becomes the host, the others look for that page.
  orphan(o, fr, dt) {
    const s = this.s, now = performance.now(); if (o && o.d?.b !== this.hostBeat) { this.hostBeat = o.d.b; this.heardAt = now; } const quiet = (now - (this.heardAt ||= now)) / 1000, here = o && fr.includes(o), missed = s.room.missed ?? 2, shut = o && (o.d?.z === 2 ? quiet > 12 : quiet > 60 && this.run && missed > 1); /* missed: the server answers this phone, but the host does not, so it is not this phone that is cut off */ if (here && o.quiet < 1 && !o.d.z) { this.heirs = (this.party || []).filter(p => p !== s.hostPeer && (p === s.me || fr.some(f => f.peer === p && !s.away(f)))); this.last = o.d.w || this.last; this.hostName = o.d.i?.n; } s.room.heirs = this.heirs;
    if (!(this.hostGone > .5 || shut)) { this.gap = this.gapAt = 0; if (here && o.quiet < 1) this.woke = 0; return false; } this.gapAt ||= now; this.gap = (now - this.gapAt) / 1000 + .01; const n = this.heirs.indexOf(s.me), rank = n >= 0 ? n : this.heirs.length + max(0, (this.party || []).indexOf(s.me) - 1); if (this.gap > rank * 14 + (this.woke || 0)) { this.take(); return true; } return false;
  }
  get next() { return !this.host && !this.duel && this.heirs[0] === this.s.me && (this.s.room.missed ?? 1) > 0; }
  // this page becomes the host, from the last thing the old one said
  take() {
    if (this.host || this.duel) return; const s = this.s, G = this.G, old = s.hostPeer, bye = s.bye || s.room.bye, w = this.last || {}, fr = s.friends(), who = nick(s.seen.get(old)?.d?.i?.n || this.hostName), all = [s.me, ...(this.party || []).filter(p => p !== s.me)], ids = p => p === s.me ? G.hero.id : s.seen.get(p)?.d?.i?.h;
    this.skinOf = new Map(all.map(p => [p, { h: ids(p), i: this.skin(p) }])); this.host = true; s.hostPeer = ''; this.gen = num(w.h, 0) + 1; this.gap = this.hostGone = 0; s.room.claim?.(); this.party = all; this.adm = all.filter(p => p !== s.me && (p === old ? !bye : fr.some(f => f.peer === p)));
    if (this.run) {
      this.started = clamp(this.adm.filter(p => p !== old).length + 1, 1, 4); this.pn = max(num(w.n, 0), this.want || 0); this.sid = this.sid || String(w.i || ''); this.kit = 0; this.winner = ''; const same = r0(w) === G.roomI && (!this.rush || num(w.t, 0) === G.tier), late = G.state === 'pick' || G.state === 'wait' || G.state === 'equip';
      this.ph = w.p === 'won' || w.p === 'lost' ? w.p : late ? 'pick' : 'play'; if (this.k > this.pn) this.pn = this.k; this.go = this.ph === 'play' && G.cleared && num(w.g, 0) ? 1 : 0; G.wave = same ? num(w.f ?? 99, 0, 99) | 0 : 0; G.waveT = .9; G.pickT = G.cleared && this.ph === 'play' && !this.go ? 1 : 0;
      if (this.go && !G.doors && !G.room.gate?.isOpen) this.X.openGate(); if (same && !G.boss && !G.cleared && RK[w.k]) G.kind = RK[w.k]; G.eid = max(G.eid | 0, 0, ...G.enemies.map(e => +e.id || 0), ...G.kits.map(k => +k.id || 0)) + 1; G.enemies.forEach(free); if (G.boss) { if (G.boss.id < 0) G.boss.id = ++G.eid; G.helped = G.boss.hp < G.boss.maxHp * .4 ? 2 : G.boss.hp < G.boss.maxHp * .75 ? 1 : 0; } G.hero.inv = max(G.hero.inv, 1.5);
    }
    this.X.heir('', who, this.adm.some(p => p !== old));
  }
  // somebody else says they are the host now: they win if they took over later than the one this page knows
  claims(fr) {
    const s = this.s, me = s.me; for (const f of fr) { const w = f.d?.w, g = w && typeof w === 'object' ? num(w.h, 0, 1e4) : 0; if (!g || f.peer === s.hostPeer || !(g > this.gen || (g === this.gen && this.host && f.peer < me)) || (!this.host && this.party && !this.party.includes(f.peer)) || (Array.isArray(w.q) && !w.q.includes(me))) continue; this.yield(f, g); return; }
  }
  yield(f, g) {
    const s = this.s, G = this.G, was = this.host; this.gen = g; s.hostPeer = f.peer; s.bye = s.room.bye = false; this.hostGone = this.gap = 0; this.joined = true; this.out = 0; this.last = f.d.w; if (was) { this.host = false; s.state.w = null; this.want = this.pn; this.rm = this.rush ? G.roomI + 10 * G.tier : G.roomI; this.pick0 = true; G.enemies.forEach(e => { if (!e.foe) { e.net = true; e.nx = e.pos.x; e.nz = e.pos.z; e.nyaw = e.yaw; } }); for (const q of G.shots) if (!q.own) q.dead = true; } G.hero.inv = max(G.hero.inv, 1.5); this.X.heir(nick(f.d.i?.n), '', true);
  }
  // ---- colours: who wears which, kept for as long as they stay with the same hero. The host decides, so all see the same.
  paint() {
    const was = this.skinOf || new Map(), now = this.skinOf = new Map(), G = this.G, hero = p => p === this.s.me ? G.hero.id : this.s.seen.get(p)?.d?.i?.h || was.get(p)?.h, all = [this.s.me, ...this.admit()], used = new Set();
    for (const p of all) { const h = hero(p), q = was.get(p); if (q && q.h === h && !used.has(h + q.i)) { used.add(h + q.i); now.set(p, q); } }
    for (const p of all) if (!now.has(p)) { const h = hero(p); let i = num(p === this.s.me ? this.X.paint(h) : this.s.seen.get(p)?.d?.i?.c, 0, 4) | 0; if (used.has(h + i)) i = 0; while (i < 3 && used.has(h + i)) i++; used.add(h + i); now.set(p, { h, i }); }
    this.skins = all.map(p => now.get(p).i);
  }
  skin(p) { const w = this.host ? null : this.s.seen.get(this.s.hostPeer)?.d?.w, a = this.host ? this.skins : w?.x, q = this.host ? [this.s.me, ...this.admit()] : [this.s.hostPeer, ...(Array.isArray(w?.q) ? w.q : [])], i = Array.isArray(a) ? a[q.indexOf(p)] : 0; return [1, 2, 3, 4].includes(i) ? i : 0; }
  // The fight stands still while the host, whose page moves the monsters, or the opponent in a duel is in another app.
  get held() { if (this.ph === 'lobby') return ''; if (this.duel) return this.allies.find(a => a.away > .5)?.name || ''; if (this.host) return ''; const o = this.s.seen.get(this.s.hostPeer); if (o && o.d?.i) this.hostName = o.d.i.n; return this.gap > 0 ? '새 방장' : o && this.s.away(o) ? nick(o.d?.i?.n) : ''; }
  // this page goes out of sight, or comes back
  sleep(hidden) { this.s.sleep(hidden ? 1 : 0); if (hidden || this.ph === 'lobby') return; const G = this.G; G.hero.inv = max(G.hero.inv, 2); this.woke = 14; this.heardAt = performance.now(); /* a friend may have become the host meanwhile: look for that first */ if (!this.host) for (const q of G.shots) q.dead = true; }
  rescue(dt) { // a fallen hero gets up when a friend stands next to them
    const h = this.G.hero; if (!h.dead || this.G.state !== 'play') return; const near = this.allies.some(a => !a.dead && !a.away && hypot(a.pos.x - h.pos.x, a.pos.z - h.pos.z) < 2); h.downT = max(0, h.downT + (near ? dt : -dt * .5)); if (h.downT >= 2.5) { for (const a of this.allies) if (!a.dead && !a.away && hypot(a.pos.x - h.pos.x, a.pos.z - h.pos.z) < 2) this.s.send(a.peer, 'rs'); h.revive(); }
  }
  down() { }
  // ---- host
  trim() { const fr = this.s.friends(); this.adm = this.admit().filter(p => fr.some(f => f.peer === p)); } // those who left are not counted in the next stage
  start(tier = 0, keep = false, nm = '') {
    if (!keep) this.nm = nm; this.trim(); this.started = this.size; this.party = [this.s.me, ...this.admit()]; if (!keep) this.score = {}; this.keep = keep; this.run++; this.pn++; this.ph = 'pick'; this.go = 0; this.winner = ''; this.kit = 0; this.skip = false; if (!keep || !this.sid) this.sid = random().toString(36).slice(2, 8); this.fresh(tier, keep); this.stage(this.duel ? ARENA[0] : this.rush ? 3 : 0); this.pickHero = keep && !this.duel; this.ask();
  }
  // go on from the party's save: everyone puts their own kit back on
  load(r) {
    if (!r) return; this.nm = r.name || ''; this.trim(); this.started = this.size; this.party = [this.s.me, ...this.admit()]; this.score = {}; this.keep = false; this.run++; this.pn++; this.ph = 'pick'; this.go = 0; this.winner = ''; this.sid = r.key; this.kit = max(1, r.mods.reduce((a, m) => a + (r.lvl?.[m] || 1), 0) + (+r.boost || 0)); this.skip = !r.pick; this.G.tier = r.tier; this.X.wearKit(r); this.stage(r.room); this.pickHero = true; this.ask();
  }
  fresh(tier, keep) { if (!keep) this.X.plain(); const G = this.G, h = G.hero; G.tier = tier; G.fresh = []; if (!keep) { h.reset(); h.looks(); G.kills = 0; G.runT = 0; G.offered = new Set(); this.X.fresh(); } else { h.dead = false; h.hp = h.maxHp; } }
  stage(i) { if (this.host && this.run && !this.duel) this.started = max(this.started || 1, 1 + this.s.friends().filter(f => this.adm.includes(f.peer)).length); // enter a room and take a place beside (or across from) the others
    const G = this.G, h = G.hero; this.X.enter(i); this.allies.forEach(a => { a.st = 'move'; }); const n = this.party || [this.s.me, this.s.hostPeer], all = [...new Set([...n, this.s.me])].sort(), me = all.indexOf(this.s.me); if (this.duel) { const top = !!this.mine, team = all.filter(p => this.team(p) === this.mine); h.pos.set((team.indexOf(this.s.me) - (team.length - 1) / 2) * 2.4, 0, top ? -G.room.D / 2 + 4.5 : G.room.D / 2 - 4.5); h.yaw = top ? 0 : PI; h.hp = h.maxHp; h.dead = false; h.gauge = 0; h.charges = h.maxCharges; h.inv = 0; h.guard = 0; } else h.pos.x = (me - (all.length - 1) / 2) * 1.5;
  }
  ask() { if (this.pickHero) { this.pickHero = false; this.X.choose(() => this.ask()); return; } if (this.skip) { this.k = this.host ? this.pn : this.want; this.X.hold(); this.G.toast('친구를 기다리는 중', '', 60000); return; } const d = this.duel, r = Object.values(this.score).reduce((a, b) => a + b, 0) + 1; const first = this.rush && !this.G.tier && !this.G.cleared; this.X.offer(d ? `${r}번째 대결에 쓸 장비를 고르세요` : this.rush ? this.G.cleared ? '다음 보스와 싸울 장비를 고르세요' : '보스 연속전에 가져갈 장비를 고르세요' : this.G.cleared ? this.G.roomI === 2 ? '보스와 싸우기 전에 장비를 고르세요' : '다음 방에 가져갈 장비를 고르세요' : this.G.tier ? `${this.G.tier + 1}단계에 가져갈 장비를 고르세요` : '출격 전에 장비를 하나 고르세요', () => { this.k = this.host ? this.pn : this.want; this.G.state = 'wait'; this.G.toast('친구를 기다리는 중', '모두 고르면 시작합니다', 60000); }, first ? 3 : undefined); }
  cleared() { this.skip = this.G.kind === 'rest'; this.ph = 'pick'; this.pn++; this.ask(); } // called once the room is clean
  squad() { return [this.G.hero, ...this.allies]; }
  lead(dt) {
    const G = this.G;
    if (this.ph === 'pick' && G.state === 'wait' && this.allies.every(a => a.picked >= this.pn || (!this.duel && a.away > 5))) { this.ph = 'play'; if (G.cleared && this.rush) { this.go = 0; G.toast('', '', 1); this.X.nextRoom(); } else if (G.cleared && !this.duel) { this.go = 1; this.X.openGate(); } else { this.go = 0; this.X.roomIn(); } return; }
    if (this.ph !== 'play' || G.state !== 'play' || G.cut) return; const sq = this.squad();
    if (this.duel) { const up = [0, 1].map(t => sq.some(a => !a.dead && this.team(a.peer || this.s.me) === t)); if (!up[0] || !up[1]) { this.ph = 'rest'; this.T = 2.6; const id = up[0] ? '0' : up[1] ? '1' : ''; if (id) this.score[id] = (this.score[id] || 0) + 1; this.verdict(id); } return; }
    if (!(this.rush && G.cleared) && sq.every(a => a.dead || a.away > 40)) { this.ph = 'lost'; G.lose(); return; }
    if (this.go && G.doors) { for (const a of sq) { const d = !a.dead && this.X.inDoor(a.pos); if (d) { this.go = 0; G.kind = d.k; this.X.nextRoom(); break; } } }
    else if (this.go && sq.some(a => a.pos.z < -G.room.D / 2 + .5)) { this.go = 0; this.X.nextRoom(); }
  }
  get points() { const t = this.mine; return [num(this.score[t] || 0, 0), num(this.score[1 - t] || 0, 0)]; }
  verdict(id) { const me = String(this.mine), [a, b] = this.points; this.G.toast(!id ? '무승부' : id === me ? '이번 판 승리' : '이번 판 패배', `${a} : ${b}`, 2400); sfx(id === me ? 'win' : 'lose'); }
  rounds(dt) { // host: between two duel rounds
    if (this.ph !== 'rest' || (this.T -= dt) > 0) return; const w = Object.keys(this.score).find(k => this.score[k] >= 2); if (w) { this.winner = w; this.ph = 'won'; this.end(w === String(this.mine)); return; } this.ph = 'pick'; this.pn++; this.stage(ARENA[Object.values(this.score).reduce((a, b) => a + b, 0) % ARENA.length]); this.ask();
  }
  stats() { const me = this.s.me, h = this.G.hero, n = m => [...m].map(x => modOf(x, h.id).name).join(', ') || '없음', many = this.allies.length > 1; void me; return [['점수', this.points.join(' : ')], ['내 장비', n(h.mods)], ...this.pals.map(a => [a.name, n(a.mods)]), ...(this.foes.length ? this.foes.map(a => [many ? `상대 ${a.name}` : '상대 장비', n(a.mods)]) : [['상대 장비', '없음']])]; }
  end(win) { const G = this.G; G.state = 'over'; G.result = win; G.endT = .6; sfx(win ? 'win' : 'lose'); }
  // ---- guests
  follow(w, dt) {
    const G = this.G; if (w && typeof w === 'object') { G.lvI = num(w.d ?? 1, 0, LEVELS.length - 1) | 0; this.doors = Array.isArray(w.o) ? w.o.map(i => RK[i]).filter(Boolean).slice(0, 2) : []; if (r0(w) !== G.roomI || G.state !== 'play') G.kind = RK[w.k] || 'fight'; } if (!w || typeof w !== 'object') return; if (!w.u) { if (this.run) { Object.assign(this, { run: 0, pn: 0, k: 0, ph: 'lobby', want: undefined, rm: -1 }); this.X.lobby('방장이 다시 들어왔습니다. 시작을 누르면 이어집니다.'); } return; } const p = w.p, n = num(w.n, 0), r = clamp(num(w.r, 0, 4) | 0, 0, 4), T = num(w.t, 0, 99) | 0, at = this.rush ? r + 10 * T : r, here = () => this.rush ? G.roomI + 10 * G.tier : G.roomI, go = () => { if (this.rush) G.tier = T; this.stage(r); }; /* in a boss rush the room is always the same one and the stage changes */ this.started = num(w.z, 1, 4); this.score = w.s && typeof w.s === 'object' ? w.s : {};
    if (w.u !== this.run) { if (!G.all) return; const first = !this.run; if (first && !this.duel && (p === 'won' || p === 'lost' || !(Array.isArray(w.q) && w.q.includes(this.s.me)))) { this.sit = p === 'won' || p === 'lost'; return; } this.sit = false; this.run = w.u; this.ph = 'pick'; this.rm = -1; this.keep = !!w.y; this.sid = String(w.i || '').slice(0, 8); this.nm = clean(w.nm); const q = this.X.crew(this.sid), mine = !!q, t = num(w.t, 0, 99) | 0, kit = num(w.l, 0, 60) || (first && !this.duel && !(p === 'pick' && !t && !w.c && (this.rush || !r)) ? max(0, (num(w.a, 0, 60) | 0) - (mine && q.tier === t ? 1 : 0)) : 0); if (kit || (first && mine && !this.duel)) { G.tier = t; this.X.wearKit(mine ? q : null, kit); } else this.fresh(t, this.keep && !first); this.pickHero = !this.duel && p === 'pick' && (!!num(w.l, 0, 60) || (mine && !!kit) || (this.keep && !first)); this.stage(r); this.rm = at; if (p === 'play') { this.k = this.want = n; this.X.hold(); } }
    if (!this.duel && clean(w.nm) !== this.nm) { this.nm = clean(w.nm); this.X.named(this.nm); }
    if (p === 'pick' && this.k < n && this.want !== n && (G.state === 'play' || G.state === 'over' || G.state === 'ended' || G.state === 'title' || this.want === undefined || G.state === 'party' || G.state === 'wait')) { if (this.duel ? this.pick0 : at !== here()) go(); this.rm = at; this.pick0 = true; this.want = n; this.skip = !!w.j; this.ph = 'pick'; if (w.c && !this.duel && !G.cleared) this.X.cleared(); this.ask(); }
    if (p === 'play') { if (at !== this.rm && this.k < n && !this.duel && (G.state === 'play' || G.state === 'wait')) { this.rm = at; go(); G.kind = RK[w.k] || 'fight'; this.want = n; this.skip = !!w.j; this.ask(); } // was away while the others chose and went on
      else if (at !== this.rm && (G.state === 'play' || G.state === 'fade' || G.state === 'wait')) { this.rm = at; go(); G.kind = RK[w.k] || 'fight'; this.X.arrive(); this.X.fade(); this.X.roomIn(); } else if (G.state === 'wait') { this.ph = 'play'; if (w.g) this.X.openGate(); else this.X.roomIn(); } this.ph = 'play'; if (w.c && !G.cleared && G.state === 'play') this.X.cleared(); }
    if (p === 'rest' && this.ph === 'play') { this.ph = 'rest'; const [a, b] = this.points, old = this.own || 0, o2 = this.opp || 0; this.own = a; this.opp = b; this.verdict(a > old ? String(this.mine) : b > o2 ? 'x' : ''); }
    if ((p === 'won' || p === 'lost') && this.ph !== p) { this.ph = p; this.own = this.opp = 0; this.winner = String(w.v || ''); if (this.duel) this.end(this.winner === String(this.mine)); else if (p === 'won') G.win(); else G.lose(); }
    if (this.duel || at !== here() || !Array.isArray(w.e) || G.state === 'party') return; const live = new Set();
    for (const q of w.e.slice(0, 24)) {
      if (!Array.isArray(q)) continue; const id = q[0], k = num(q[1], 0, CAP * 2), kind = KN[k % CAP], st = ST[q[5]], d = q[6]; if (!kind || !st || !Array.isArray(d)) continue; live.add(id); const x = num(q[2]) / 100, z = num(q[3]) / 100, yaw = num(q[4]) / 100; let e = this.G.enemies.find(o => o.id === id);
      if (!e) { if (KINDS[kind].boss) { e = G.boss; if (!e || e.kind !== kind || e.gone) continue; } else { if (st === 'die') continue; e = new Minion(G, kind, x, z, k >= CAP); e.nx = x; e.nz = z; e.nyaw = yaw; G.enemies.push(e); } e.id = id; e.net = true; }
      e.sync(st, d, x, z, yaw);
    }
    for (const e of G.enemies) if (e.net && !live.has(e.id) && e.st !== 'die') { if (e.boss) { if (w.c || p === 'won') { e.st = 'die'; e.stT = 2.6; } } else { e.st = 'die'; e.stT = .4; } }
  }
  // ---- things friends tell us
  event(from, type, a) {
    const G = this.G, h = G.hero, host = from.peer === this.s.hostPeer;
    if (type === 'hit' && this.host && !this.duel) { const e = G.enemies.find(o => o.id === a[0]); if (e && e.hp > 0) { if (a[5]) e.slow = 1.6; G.fx.impact(e.pos.x, min(1.7, e.h * .5), e.pos.z, 0x9fe8ff, false); G.wound(e, num(a[1], 0, 400), num(a[2], 0, 12), num(a[3], -1, 1), num(a[4], -1, 1), from.peer); } return; }
    if (type === 'eye' && this.host) { this.X.eye(); return; }
    if (type === 'tm' && this.host) { this.cross(from.peer); return; }
    if (type === 'duel' && this.duel) { const q = this.allies.find(o => o.peer === from.peer); if (q && !q.foe) return; const n = num(a[0], 0, 60) * (this.foes.length > 1 + this.pals.length ? .6 : 1); let r = 0; if (hypot(h.pos.x - num(a[1]), h.pos.z - num(a[2])) < 2.8 && this.ph === 'play') { const g = h.guard, ok = h.hurt(n, { x: num(a[3]), z: num(a[4]) }); r = ok ? h.took : g !== h.guard ? -1 : 0; if (ok && a[5]) h.cold = 1.3; } this.s.send(from.peer, 'res', r); return; }
    if (type === 'res' && this.duel) { const f = this.allies.find(o => o.peer === from.peer); if (!f) return; const n = num(a[0], -1, 200); if (n > 0) { f.hit(); G.say(f.pos, Math.round(n), '#ffffff', 1.1); sfx('hit'); if (h.K.drain) h.heal(1.5); } else if (n < 0) G.say(f.pos, '막힘', '#9ff4ff'); return; }
    if (type === 'kt') { const k = G.kits.find(q => q.id === a[0]); if (k) G.takeKit(k, false); return; }
    if (type === 'sy') { const i = num(a[0], 0, SAYS.length - 1) | 0; this.X.said(from.peer, i); return; }
    if (type === 'rs') { G.tally.r++; this.X.saved(); return; }
    if (type === 'sg') { const q = this.allies.find(o => o.peer === from.peer); if (q && !this.duel && !document.hidden && r0(from.d?.w || { r: G.roomI }) === G.roomI && G.state === 'play') sigShow(q, a.slice(0, 5).map(v => num(v, -60, 60))); return; }
    if (!host || (document.hidden && !['kit', 'kill', 'limb'].includes(type))) return; // nothing to see or hear while away
    if (type === 'sh') { const v = a[0]; if (Array.isArray(v)) for (let i = 0; i + 6 < v.length; i += 7) { const kind = SH[v[i]]; if (kind && G.shots.length < 200) G.shoot({ kind, ...SHOT[kind], x: num(v[i + 1]) / 10, z: num(v[i + 2]) / 10, yaw: num(v[i + 3]) / 100, v: num(v[i + 4], 0, 200) / 10, dmg: num(v[i + 5], 0, 60), c: num(v[i + 6], 0, 0xffffff) }); } sfx('shot'); return; }
    if (type === 'fx') { const f = FX[a[0]], b = a.slice(1); if (f && G.fx.live.length < 300) { if (f === 'burst') b[3] = num(b[3], 0, 60); G.fx[f](...b); } return; }
    if (type === 'ar') { G.smite(num(a[0]), num(a[1]), num(a[2], 0, 12), num(a[3], 0, 60), { x: num(a[4]), z: num(a[5]) }, !!a[6]); return; }
    if (type === 'ln') { G.lane(...a.slice(0, 6).map(v => num(v)), true); return; }
    if (type === 'bl') { G.blot(a.slice(2, 8).map(v => num(v)), num(a[0], 0, 4), num(a[1], 0, 60), true); return; }
    if (type === 'pl') { G.pool(num(a[0]), num(a[1]), num(a[2], 0, 4), num(a[3], 0, 6), num(a[4], 0, 0xffffff), true); return; }
    if (type === 'limb') { G.boss?.limb?.(num(a[0]), num(a[1])); return; }
    if (type === 'cry') { if (typeof a[0] === 'string' && a[0].length < 12) sfx(a[0], 'foe'); return; }
    if (type === 'qk') { G.shake(num(a[0], 0, 1)); return; }
    if (type === 'tell') { G.toast(String(a[0]).slice(0, 30), String(a[1] || '').slice(0, 50), num(a[2], 500, 4000)); return; }
    if (type === 'hush') { G.hush(true); return; }
    if (type === 'kit') { G.drop(num(a[0]), num(a[1]), a[2]); return; }
    if (type === 'kill') { const kind = KN[num(a[0], 0, KN.length - 1) | 0], e = { pos: { x: num(a[1]), z: num(a[2]) }, kind, fire: G.enemies.find(o => o.kind === kind && hypot(o.pos.x - num(a[1]), o.pos.z - num(a[2])) < 2)?.fire, boss: !!KINDS[kind].boss, h: KINDS[kind].h || 4, rad: .5 }; G.fell(e); if (a[3] === this.s.me.slice(0, 5)) G.slain(e); }
  }
  leave() { this.s.close(); for (const a of this.allies) a.remove(); this.G.enemies = this.G.enemies.filter(e => e.kind !== 'foe'); this.allies.length = 0; this.G.allies = []; $('#tags').textContent = ''; }
}
