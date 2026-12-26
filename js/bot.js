'use strict';
// AI 저격수. 방장(또는 혼자 연습할 때 내 기기)에서만 계산한다.
const DIFF = [
  { name: '쉬움', react: 1.7, sig: .0105, head: .1 },
  { name: '보통', react: 1.1, sig: .0058, head: .3 },
  { name: '어려움', react: .65, sig: .003, head: .55 },
];
class Bot {
  constructor(slot) { this.id = slot.id; this.team = slot.team; this.n = 0; this.shots = []; this.spawn(World.spawns[this.team][0]); }
  spawn(sp) {
    Object.assign(this, { x: sp.x, y: sp.y, z: sp.z, vx: 0, vy: 0, vz: 0, ground: true, yaw: sp.yaw, pitch: 0, crouch: false, scoped: false, ammo: 5, bolt: 0, reload: false, mode: 'idle', t: 0, path: null, see: null, aimT: 0, look: 0, ex: 0, ey: 0, hp: 100, stuck: 0, seen: null, look0: null });
    this.face = ROT[this.team];
  }
  relocate() {
    const all = World.peeks[this.team]; let best = null, bs = 1e9;
    for (let i = 0; i < 9 && all.length; i++) { const c = pick(all), s = Math.hypot(c.x - this.x, c.z - this.z) * .6 + rand(16); if (s < bs) { bs = s; best = c; } }
    this.path = World.path(this.team, this, best); this.pi = 0; this.mode = this.path ? 'go' : 'hide'; this.t = 1; this.stuck = 0;
  }
  tick(dt, hp, live, foes, hurry, diff) {
    const D = DIFF[diff] || DIFF[1]; this.vx = this.vz = 0;
    if (hp <= 0) { this.scoped = false; this.vy = 0; return; }
    if (this.bolt > 0 && (this.bolt -= dt) <= 0 && this.reload) { this.reload = false; this.ammo = 5; }
    if (!live) { this.scoped = false; this.crouch = false; World.move(this, dt, STAND_H); return; }
    if (hp < this.hp) { this.hp = hp; if (this.mode !== 'go') { this.mode = 'hide'; this.t = rand(.6, 1.4); this.moveNext = true; } }
    if (this.mode === 'idle') this.relocate();
    if (this.mode === 'go') {
      this.crouch = false; this.scoped = false; const c = this.path[this.pi];
      if (!c) { this.mode = 'hide'; this.t = rand(.4, 1.6); }
      else {
        const dx = c.x - this.x, dz = c.z - this.z, l = Math.hypot(dx, dz);
        if (l < .3) this.pi++;
        else { this.vx = dx / l * 5.4; this.vz = dz / l * 5.4; const px = this.x, pz = this.z; this.turn(Math.atan2(-dx, -dz), 0, 9, dt); const wx = this.vx, wz = this.vz; World.move(this, dt, STAND_H); if (Math.hypot(this.x - px, this.z - pz) < dt * 1.5) { if ((this.stuck += dt) > .7) this.relocate(); } else this.stuck = 0; this.vx = wx; this.vz = wz; return; }
      }
    } else if (this.mode === 'hide') {
      this.crouch = true; this.scoped = false; this.turn(this.face, 0, 6, dt);
      if ((this.t -= dt * (hurry ? 2 : 1)) <= 0 && this.bolt <= 0) { if (this.moveNext && Math.random() < .75) { this.moveNext = false; this.relocate(); } else { this.moveNext = false; this.mode = 'peek'; this.t = rand(2.8, 5.5); this.aimT = 0; this.see = null; this.sweep = rand(TAU); if (World.ffa) this.watch(foes); } }
    } else if (this.mode === 'peek') {
      this.crouch = false; this.scoped = true; this.look -= dt;
      if (this.look <= 0) { this.look = .12; const old = this.see; this.see = this.spot(foes, old); if (this.see && (!old || old.e !== this.see.e)) { this.aimT = 0; this.need = D.react * rand(.75, 1.35); this.ex = gauss() * .03; this.ey = gauss() * .018; this.wantHead = Math.random() < D.head; } }
      if (this.see) {
        const e = this.see.e, low = e.crouch, hy = e.y + (low ? .92 : 1.56), ty = e.y + (low ? .58 : 1.12), y = (this.wantHead || !this.see.body) ? hy : ty;
        const a = anglesTo(e.x - this.x, y - (this.y + 1.6), e.z - this.z); this.aimT += dt; const k = Math.exp(-dt * 2.6 / D.react); this.ex *= k; this.ey *= k; this.turn(a.yaw + this.ex, a.pitch + this.ey, 9, dt); this.seen = { x: e.x, y, z: e.z };
        if (this.aimT > this.need && this.bolt <= 0 && Math.abs(angDiff(this.yaw, a.yaw)) < .03) this.fire(a, e, D, foes);
      } else {
        this.sweep += dt * .7; const o = this.seen || this.look0 || { x: this.x * .3, y: 12.4, z: this.team ? 22 : -22 }, a = anglesTo(o.x - this.x, o.y - (this.y + 1.6), o.z - this.z);
        this.turn(a.yaw + Math.sin(this.sweep) * (this.seen ? .16 : .42), a.pitch, 2.4, dt);
        if ((this.t -= dt) <= 0) { this.mode = 'hide'; this.t = rand(.7, 2); this.moveNext = !hurry && Math.random() < .5; this.seen = null; }
      }
    }
    World.move(this, dt, this.crouch ? CROUCH_H : STAND_H);
  }
  // 개인전: 살아 있는 상대의 옥상 중 한 곳을 골라 살핀다
  watch(foes) {
    if (!foes.length) return; const [x, z] = rotXZ(pick(foes).team, rand(-14, 16), 24 + World.D);
    this.look0 = { x, y: 12.6, z }; this.face = anglesTo(x - this.x, 0, z - this.z).yaw;
  }
  turn(y, p, k, dt) { this.yaw += angDiff(y, this.yaw) * (1 - Math.exp(-k * dt)); this.pitch = damp(this.pitch, p, k, dt); }
  spot(foes, old) {
    const o = { x: this.x, y: this.y + 1.6, z: this.z }; let best = null, bd = 1e9;
    for (const e of foes) {
      const a = anglesTo(e.x - o.x, 0, e.z - o.z); if (Math.abs(angDiff(a.yaw, this.yaw)) > 1) continue;
      const head = World.clear(o, { x: e.x, y: e.y + (e.crouch ? .95 : 1.6), z: e.z }), body = World.clear(o, { x: e.x, y: e.y + (e.crouch ? .55 : 1.12), z: e.z });
      if (!head && !body) continue; const d = Math.hypot(e.x - o.x, e.z - o.z) - (old?.e === e ? 25 : 0) - (e.scoped ? 10 : 0); if (d < bd) { bd = d; best = { e, head, body }; }
    }
    return best;
  }
  fire(a, e, D, foes) {
    const mv = Math.hypot(e.mvx || 0, e.mvz || 0) > 1 ? 2 : 1, d = dirOf(a.yaw + gauss() * D.sig * mv, a.pitch + gauss() * D.sig * .9), o = { x: this.x, y: this.y + 1.6, z: this.z };
    const h = castShot(o, d, foes); this.shots = [...this.shots.slice(-1), packShot(++this.n, o, h)]; Host.shot(this.id, this.shots[this.shots.length - 1]);
    this.bolt = 1.35 * rand(1, 1.3); this.aimT = 0; this.need = D.react * rand(.3, .8); this.ex = gauss() * .012; this.ey = .02; this.wantHead = Math.random() < D.head;
    if (--this.ammo <= 0) { this.bolt = 2.6; this.reload = true; this.mode = 'hide'; this.t = 1.8; } else if (Math.random() < .5) { this.mode = 'hide'; this.t = rand(.9, 2); this.moveNext = Math.random() < .55; }
  }
  pack(t) { return [t, r2(this.x), r2(this.y), r2(this.z), r4(this.yaw), r4(this.pitch), (this.crouch ? 1 : 0) | (this.scoped ? 2 : 0) | (this.reload ? 4 : 0), r2(this.vx), r2(this.vz)]; }
}

// 한 발의 경로를 계산한다. 벽·상대 중 먼저 닿는 쪽이 맞는다.
function castShot(o, d, foes) {
  const w = World.ray(o, d, 420, true); let t = Math.min(w.t, 420), hit = null, part = 0;
  for (const e of foes) { const h = hitBody(o, d, e, t); if (h) { t = h.t; hit = e.id; part = h.part; } }
  return { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t, t, id: hit, part, n: hit ? null : (w.t < 420 ? w.n : null) };
}
const packShot = (n, o, h) => [n, r2(o.x), r2(o.y), r2(o.z), r2(h.x), r2(h.y), r2(h.z), h.id || 0, h.part];
