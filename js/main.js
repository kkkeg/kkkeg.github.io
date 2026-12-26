'use strict';
// 게임 루프, 내 캐릭터, 카메라
const Game = {
  on: false, net: null, m: null, ents: new Map(), fp: false, range: Infinity, evSeen: 0, rk: '', t: 0,
  me: { x: 0, y: 12, z: 26, vx: 0, vy: 0, vz: 0, ground: true, yaw: 0, pitch: 0, crouch: false, scoped: false, sc: 0, zoom: 0, ammo: 5, bolt: 0, reload: 0, air: 4, n: 0, shots: [], eye: 1.6, c: 0, kick: 0, kickY: 0, step: 0, ph: 0 },

  init() {
    const cv = $('cv'), r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; if (isTouch) { r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; }
    this.dpr = Math.min(devicePixelRatio || 1, isTouch ? 1.6 : 2); r.setPixelRatio(this.dpr);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(72, 1, .06, 900);
    this.vs = new THREE.Scene(); this.vc = new THREE.PerspectiveCamera(52, 1, .01, 10); this.vs.add(new THREE.HemisphereLight('#eef4ff', '#b7a595', 3.4)); const l = new THREE.DirectionalLight('#fff0d8', 3); l.position.set(-2, 3, 1.5); this.vs.add(l);
    this.gun = new THREE.Group(); const mat = getBodyMat(); getCharGeo(); this.gun.add(new THREE.Mesh(charGeo.rifle, mat)); this.boltM = new THREE.Mesh(boltGeo(), mat); this.boltM.position.set(.02, .04, .09); this.gun.add(this.boltM); this.hands = TEAM.map((_, t) => t).map(t => {   // 앞손은 총열 덮개, 뒷손은 손잡이를 쥔다
      const g = new THREE.Group(), geo = getCharGeo().t[t].fore, down = new THREE.Vector3(0, -1, 0);
      for (const [x, y, z, ex, ey, ez] of [[.005, -.075, -.27, -.2, -.3, .1], [.015, -.1, .13, .16, -.32, .3]]) { const o = new THREE.Mesh(geo, mat), h = new THREE.Vector3(x, y, z), e = new THREE.Vector3(ex, ey, ez), d = h.clone().sub(e).normalize(); o.quaternion.setFromUnitVectors(down, d); o.position.copy(h).addScaledVector(d, -.28); o.scale.set(.85, 1, .85); g.add(o); }
      this.gun.add(g); return g;
    }); this.vs.add(this.gun);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ffd98a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); this.flash.position.set(0, .03, -1); this.flash.visible = false; this.gun.add(this.flash);
    this.slug = new THREE.Group(); const sg = new THREE.Mesh(partGeo([[cy(.02, .02, .07, 12), 0, 0, 0, '#c98a4a', Math.PI / 2], [new THREE.ConeGeometry(.02, .06, 12), 0, 0, -.065, '#d99a58', -Math.PI / 2]]), mat); this.slug.add(sg); this.slug.visible = false; this.scene.add(this.slug);
    Fx.init(this.scene); this.flash.material.map = Fx.puffs[0].s.material.map; World.build(this.scene, 'sunset');
    // 첫 화면에 세워 둘 두 사람
    this.poseA = new Avatar(this.scene, 0); this.poseB = new Avatar(this.scene, 1);
    addEventListener('resize', () => this.size()); this.size(); Input.init(cv); UI.init(); UI.show('home'); Online.init(); UI.fromLink();
    let last = performance.now(); const loop = now => { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; this.pace(raw); this.frame(clamp(raw, .001, .05)); }; requestAnimationFrame(loop);
    // 방장이 탭을 가려도 경기는 계속 흐르게 한다
    let hid = performance.now(); setInterval(() => { const n = performance.now(), d = (n - hid) / 1000; hid = n; if (document.hidden && this.net) { if (this.net.host) for (let k = Math.min(d, 2); k > 0; k -= .05) Host.tick(Math.min(k, .05)); if (this.on) this.publish(true); } }, 200);
  },
  size() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = this.vc.aspect = w / h; this.vc.updateProjectionMatrix(); },
  pace(dt) { if (document.hidden || dt > .3) return; this.avg = damp(this.avg ?? .016, dt, .8, dt); this.pt = (this.pt || 0) + dt; if (this.pt > 3) { this.pt = 0; if (this.avg > .027 && this.dpr > .7) { this.dpr = Math.max(.7, this.dpr * .82); this.r.setPixelRatio(this.dpr); this.size(); } } },
  setShadow() { World.sun.castShadow = CFG.shadow; },

  // ───── 입장과 퇴장
  solo(mode, diff) { const n = new LocalNet(); n.solo = true; this.enter(n, true, { mode, win: 3, wx: pick(['sunset', 'day', 'snow']), fill: true, diff }); Host.start(); Input.lock(); },
  enter(net, host, opts) {
    this.net = net; this.m = null; this.rk = ''; this.evSeen = 0; UI.lk = ''; net.onEnd = why => { this.leave(); UI.msg(why); };
    net.set({ n: CFG.name }); if (host) { Host.open(net, opts || { mode: UI.mode, win: 3, wx: 'sunset', fill: UI.mode !== 1, diff: 1 }); if (!net.solo) this.ad(); }
    UI.show('lobby');
  },
  ad() { const m = Host.m; Online.advertise(m && m.ph === 'lobby' && m.slots.filter(s => !s.bot).length < MODE[m.opts.mode].t * MODE[m.opts.mode].n ? { c: this.net.code, n: CFG.name, m: m.opts.mode } : null); },
  rename() { if (!this.net) return; this.net.set({ n: CFG.name }); if (this.net.host) { const s = Host.m.slots.find(s => s.id === this.net.id); if (s) s.name = CFG.name; Host.push(); this.ad(); } },
  leave() {
    UI.clearHash();
    const n = this.net; this.net = null; if (n) { n.onEnd = () => {}; if (n.host) { Host.m = null; Host.bots.clear(); if (!n.solo) Online.advertise(null); } n.close(); }
    this.on = false; this.m = null; this.clearEnts(); Input.unlock(); UI.pause(false); UI.show('home'); UI.msg(''); this.slug.visible = false; this.poses(true);
  },
  askTeam(t) { if (this.net.host) Host.setTeam(this.net.id, t); else this.net.set({ tm: [t, (this.tmN = (this.tmN || 0) + 1)] }); },
  clearEnts() { for (const e of this.ents.values()) e.av.dispose(); this.ents.clear(); }, poses(v) { this.poseA.root.visible = this.poseB.root.visible = v; if (!v) this.poseA.glint.visible = this.poseB.glint.visible = false; },

  // ───── 경기 상태 받기
  sync() {
    const raw = this.net.hostState()?.m; if (!raw || raw === this.raw) return; this.raw = raw; const m = readMatch(raw); if (!m) return; const old = this.m; this.m = m;
    if (m.full.includes(this.net.id)) { this.leave(); UI.msg('방이 가득 찼어요.'); return; }
    if (m.ph === 'lobby') { if (this.on) { this.on = false; this.clearEnts(); Input.unlock(); UI.pause(false); this.poses(true); this.slug.visible = false; this.rk = ''; } UI.show('lobby'); if (this.net.host && !this.net.solo) this.ad(); World.build(this.scene, m.opts.wx, m.opts.mode === FFA); UI.lobby(m, this.net); return; }
    if (old?.ph === 'lobby' && this.net.host && !this.net.solo) this.ad();
    if (!m.slots.some(s => s.id === this.net.id)) { if (!this.on) { UI.lk = ''; UI.lobby(m, this.net); UI.lk = ''; $('lobbyMsg').textContent = '경기가 진행 중이에요. 끝나면 함께할 수 있어요.'; } return; }
    if (!this.on) { this.on = true; UI.show('game'); this.poses(false); World.build(this.scene, m.opts.wx, m.opts.mode === FFA); this.cam.clearViewOffset(); if (!Input.touch && !Input.locked) { if (this.net.host) setTimeout(() => { if (this.on && !Input.locked && !Input.free) UI.pause(true); }, 700); else UI.pause(true); } }
    this.roster(); const rk = m.g + '-' + m.r; if (rk !== this.rk) { this.rk = rk; this.round(); }
    for (const e of m.ev) if (e[0] > this.evSeen) { this.evSeen = e[0]; this.event(e); }
    for (const e of this.ents.values()) e.alive = fin(m.hp[e.id]) > 0;
    if (m.ph !== this.pp) { const was = this.pp; this.pp = m.ph; this.phase(m, was); }
  },
  roster() {
    const ids = new Set(this.m.slots.map(s => s.id)); for (const [id, e] of this.ents) if (!ids.has(id)) { e.av.dispose(); this.ents.delete(id); }
    for (const s of this.m.slots) { let e = this.ents.get(s.id); if (e && e.team !== s.team) { e.av.dispose(); e = null; } if (!e) this.ents.set(s.id, e = { id: s.id, team: s.team, x: 0, y: -50, z: 0, yaw: 0, pitch: 0, crouch: false, scoped: false, alive: true, buf: [], sn: -1, mvx: 0, mvz: 0, av: new Avatar(this.scene, s.team) }); e.name = s.name; e.bot = s.bot; }
    this.team = this.m.slots.find(s => s.id === this.net.id).team;
  },
  round() {
    const m = this.m, sps = World.spawns[this.team], sp = sps[clamp(fin(m.sp[this.net.id]) | 0, 0, sps.length - 1)], me = this.me; World.resetBreaks(); Fx.clear(); this.kill = null; this.bc = null; this.slug.visible = false; $('over').hidden = true;
    Object.assign(me, { x: sp.x, y: sp.y, z: sp.z, vx: 0, vy: 0, vz: 0, yaw: sp.yaw, pitch: 0, crouch: false, scoped: false, sc: 0, ammo: 5, bolt: 0, reload: 0, air: 4, gasp: 0, kick: 0, kickY: 0 }); Input.dx = Input.dy = 0; Input.fire = false;
    this.pp = 'count'; this.tick3 = 4; UI.center(`${m.r}라운드`, m.r === 1 ? (m.opts.mode === FFA ? `마지막까지 살아남으세요. ${m.opts.win}번 먼저 이기면 우승` : `${m.opts.win}번 먼저 이기면 승리`) : UI.score(m), 2000); this.r.shadowMap.needsUpdate = true;
  },
  phase(m) {
    if (m.ph === 'play') { UI.center('시작!', '', 900); Sfx.play('go'); this.hot = false; }
    if (m.ph === 'end') { this.me.scoped = false; const k = this.kill, w = m.wt, show = () => { if (this.m?.ph !== 'end') return; UI.center(w < 0 ? '무승부' : `${UI.sideName(m, w)} 승리`, k ? '' : '시간 종료: 남은 인원과 체력으로 판정', 2600); Sfx.play(w === this.team ? 'win' : 'lose'); }; if (k) { this.bc = { t: 0, ...k }; setTimeout(show, 1900); } else show(); }
    if (m.ph === 'over') { this.bc = null; UI.over(m, this.team, this.net); Sfx.play(m.wt === this.team ? 'win' : 'lose'); }
  },
  event([, a, v, part, hp, ox, oy, oz, ex, ey, ez]) {
    const A = this.ents.get(a), V = this.ents.get(v); if (!A || !V) return; const d = Math.hypot(ex - ox, ey - oy, ez - oz);
    if (v === this.net.id) { UI.hurt(-angDiff(anglesTo(ox - this.me.x, 0, oz - this.me.z).yaw, this.me.yaw)); Sfx.play('hurt'); this.me.kick += .02; }
    if (a === this.net.id && hp > 0) UI.toast(`${PART[part]} 명중`);
    if (hp <= 0) { UI.feed(A, V, part, d); this.kill = { o: { x: ox, y: oy, z: oz }, e: { x: ex, y: ey, z: ez }, v, part }; V.alive = false; if (a === this.net.id) { UI.marker(part === 2); Sfx.play('head'); if (part === 2) UI.toast(`머리 명중 ${Math.round(d)}m`); } if (v === this.net.id) { this.me.scoped = false; UI.toast(`${A.name}에게 당했어요 (${Math.round(d)}m)`); } }
  },

  // ───── 조작
  action(a) {
    const me = this.me; if (!this.fp || UI.paused) return;
    if (a === 'scope') this.setScope(!me.scoped); if (a === 'zoom') { if (me.scoped) this.setZoom(1 - me.zoom); }
    if (a === 'reload' && me.ammo < 5 && !me.reload && me.bolt <= 0) { me.reload = 2.4; me.scoped = false; Sfx.play('reload'); }
    if (a === 'crouch') { if (!me.crouch) me.crouch = true; else if (!World.overlap(me.x, me.y + .01, me.z, STAND_H)) me.crouch = false; }
  },
  setScope(on) { const me = this.me; if (on && (me.reload > 0 || !this.fp)) return; if (me.scoped !== on) { me.scoped = on; Sfx.play('scope'); } },
  setZoom(z) { if (this.me.zoom !== z) { this.me.zoom = z; Sfx.play('scope'); } },
  fire(o, d) {
    const me = this.me; if (me.bolt > 0 || me.reload > 0) return; if (me.ammo <= 0) { Sfx.play('dry'); this.action('reload'); return; }
    me.ammo--; me.bolt = 1.3; if (me.sc < .85) { const s = .055 * (1 - me.sc * .5), a = anglesTo(d.x, d.y, d.z); d = dirOf(a.yaw + gauss() * s, a.pitch + gauss() * s); }
    const h = castShot(o, d, [...this.ents.values()].filter(e => e.team !== this.team && e.alive)), s = packShot(++me.n, o, h); me.shots = [...me.shots.slice(-1), s]; this.net.set({ s: me.shots });
    Fx.shot(o, h, h.n, h.id ? this.ents.get(h.id).team : null, true); Sfx.play('shot'); setTimeout(() => { if (this.on) Sfx.play(me.ammo ? 'bolt' : 'dry'); }, 120); if (h.id) { UI.marker(h.part === 2); Sfx.play('hit'); } else if (h.t < 420) Sfx.play('thud', h);
    me.kick += me.sc > .5 ? .03 : .045; me.kickY += rand(-.008, .008); me.recoil = 1; this.fl = .05; this.ents.get(this.net.id).av.kick = 1; if (this.net.host) Host.shot(this.net.id, s);
  },
  player(dt) {
    const me = this.me, m = this.m, live = m.ph === 'play', act = this.fp && !UI.paused, I = Input;
    // 시점
    const fov = this.cam.fov, sens = .0021 * CFG.sens * (fov / 72); let fr = 1;
    if (I.touch && this.aimE) fr = .5;   // 터치에서는 상대 근처에서 조준이 천천히 움직인다
    if (act) { me.yaw -= I.dx * sens * fr; me.pitch = clamp(me.pitch - I.dy * sens * fr * (CFG.invert ? -1 : 1), -1.45, 1.45); } I.dx = I.dy = 0;
    // 숨 참기
    const sh = act && I.shift(); me.gasp = Math.max(0, (me.gasp || 0) - dt); const hold = sh && me.scoped && me.air > 0 && !me.gasp; if (hold) { me.air -= dt; if (me.air <= 0) { me.air = 0; me.gasp = 2.2; } if ((me.hb = (me.hb || 0) - dt) <= 0) { me.hb = .85; Sfx.play('heart'); } } else me.air = Math.min(4, me.air + dt * .9); me.hold = hold;
    // 이동
    let [ax, az] = act && live ? I.axes() : [0, 0]; const l = Math.hypot(ax, az); if (l > 1) { ax /= l; az /= l; } const run = sh && !me.scoped && !me.crouch && az < -.3 && me.reload <= 0; const auto = I.touch && !me.scoped && !me.crouch && az < -.9 && !me.reload;
    const sp = me.crouch ? 2.1 : me.scoped ? 1.9 : run || auto ? 6.3 : 4.3, s = Math.sin(me.yaw), c = Math.cos(me.yaw), wx = (ax * c + az * s) * sp, wz = (-ax * s + az * c) * sp, k = me.ground ? 12 : 3; me.vx = damp(me.vx, wx, k, dt); me.vz = damp(me.vz, wz, k, dt); if (Math.abs(me.vx) + Math.abs(me.vz) < .02) me.vx = me.vz = 0;
    if (act && live && I.k.Space && me.ground) { if (me.crouch) { this.action('crouch'); I.k.Space = false; } else { me.vy = 6; me.ground = false; } }
    const h = me.crouch ? CROUCH_H : STAND_H, y0 = me.y; World.move(me, dt, h); me.dy = damp((me.dy || 0) + (me.ground && Math.abs(me.y - y0) < .5 ? y0 - me.y : 0), 0, 14, dt); const v = Math.hypot(me.vx, me.vz); me.run = run || auto;
    if (me.ground && v > 1 && (me.step += v * dt) > 2.1) { me.step = 0; if (!me.crouch) Sfx.play('step'); } me.ph += v * dt * 2.6; me.c = damp(me.c, me.crouch ? 1 : 0, 13, dt);
    // 총
    if (me.bolt > 0) me.bolt -= dt; if (me.reload > 0 && (me.reload -= dt) <= 0) { me.reload = 0; me.ammo = 5; } if (me.ammo === 0 && me.bolt <= 0 && !me.reload && act && live) this.action('reload');
    me.sc = clamp(me.sc + (me.scoped ? dt : -dt) / .2, 0, 1); me.kick = damp(me.kick, 0, 5.5, dt); me.kickY = damp(me.kickY, 0, 5.5, dt); me.recoil = damp(me.recoil || 0, 0, 8, dt);
    // 난간에 총을 걸치면 흔들림이 준다
    const ey = me.y + eyeH(me.c), fw = dirOf(me.yaw, 0), ov = World.solids.find(q => q.shoot && me.x + fw.x * .75 > q.x0 && me.x + fw.x * .75 < q.x1 && me.z + fw.z * .75 > q.z0 && me.z + fw.z * .75 < q.z1 && q.y1 < ey - .05 && q.y1 > ey - .65); me.rest = !!ov && v < .6;
    const base = me.scoped ? .0052 * (me.crouch ? .55 : 1) * (me.rest ? .5 : 1) * (1 + v * .8) * (me.ground ? 1 : 3) * (me.gasp ? 2 : 1) * (hold ? .06 : 1) : 0; me.sw = damp(me.sw || 0, base, 6, dt); const t = this.t;
    const yaw = me.yaw + (Math.sin(t * .83) + Math.sin(t * 1.71 + 1) * .5) * me.sw * .8 + me.kickY, pitch = clamp(me.pitch + (Math.sin(t * 1.13 + 2) + Math.sin(t * 2.3) * .35) * me.sw * .7 + me.kick, -1.5, 1.5), d = dirOf(yaw, pitch), o = { x: me.x, y: ey + me.dy, z: me.z };
    if (I.fire && act && live) this.fire(o, d); I.fire = false;
    this.range = World.ray(o, d, 420); this.aimE = null; let best = .012; for (const e of this.ents.values()) if (e.team !== this.team && e.alive) { const hb = hitBody(o, d, e, this.range); if (hb) this.range = hb.t; const a = anglesTo(e.x - o.x, e.y + (e.crouch ? .7 : 1.3) - o.y, e.z - o.z), q = Math.hypot(angDiff(a.yaw, yaw), a.pitch - pitch); if (q < Math.max(best, .02 * fov / 20)) this.aimE = e; }
    const E = this.ents.get(this.net.id); Object.assign(E, { x: me.x, y: me.y, z: me.z, yaw, pitch, crouch: me.crouch, scoped: me.sc > .8, reload: me.reload > 0, mvx: me.vx, mvz: me.vz }); return { o, yaw, pitch };
  },
  publish(force) {
    const t = performance.now(); if (!force && t - (this.pub || 0) < 48) return; this.pub = t; const e = this.ents.get(this.net.id); if (e) this.net.set({ p: [Math.round(t), r2(this.me.x), r2(this.me.y), r2(this.me.z), r4(e.yaw), r4(e.pitch), (e.crouch ? 1 : 0) | (e.scoped ? 2 : 0) | (e.reload ? 4 : 0), r2(this.me.vx), r2(this.me.vz)] });
  },
  // 다른 사람: 약간 과거 시점을 보간해 부드럽게 그린다
  remote(e, dt) {
    let p, s; if (e.bot && this.net.host) { const b = Host.bots.get(e.id); if (!b) return; Object.assign(e, { x: b.x, y: b.y, z: b.z, yaw: b.yaw, pitch: b.pitch, crouch: b.crouch, scoped: b.scoped, reload: b.reload, mvx: b.vx, mvz: b.vz }); s = b.shots; }
    else {
      const src = e.bot ? this.net.hostState()?.b?.[e.id] : this.net.peers.get(e.id)?.st; p = src?.p; s = src?.s; const now = performance.now();
      if (Array.isArray(p) && p !== e.lp && p.length >= 9 && p.every(x => typeof x === 'number' && isFinite(x))) { e.lp = p; const off = now - p[0]; if (e.off === undefined || Math.abs(off - e.off) > 4000) { e.off = off; e.buf = []; e.jit = 40; } else { e.jit = Math.max((off - e.off), e.jit * .985); e.off = Math.min(off, e.off + .4); } e.buf.push(p); if (e.buf.length > 30) e.buf.shift(); }
      const B = e.buf; if (B.length) {
        const rt = now - e.off - clamp(e.jit * 1.2 + 55, 70, 320); let i = B.length - 1; while (i > 0 && B[i][0] > rt) i--; const a = B[i], b = B[i + 1] || a, jump = Math.hypot(b[1] - a[1], b[3] - a[3]) > 4, k = b === a ? 0 : jump ? 1 : clamp((rt - a[0]) / Math.max(1, b[0] - a[0]), 0, 1);
        e.x = lerp(a[1], b[1], k); e.y = lerp(a[2], b[2], k); e.z = lerp(a[3], b[3], k); e.yaw = a[4] + angDiff(b[4], a[4]) * k; e.pitch = lerp(a[5], b[5], k); e.crouch = !!(b[6] & 1); e.scoped = !!(b[6] & 2); e.reload = !!(b[6] & 4); e.mvx = b[7]; e.mvz = b[8];
      }
    }
    if (!Array.isArray(s)) return; if (e.sn < 0) { e.sn = Math.max(0, ...s.map(x => fin(x?.[0]))); return; }
    for (const x of s) if (Array.isArray(x) && x[0] > e.sn && x.slice(0, 7).every(v => typeof v === 'number' && isFinite(v))) {
      e.sn = x[0]; const o = { x: x[1], y: x[2], z: x[3] }, h = { x: x[4], y: x[5], z: x[6] }, V = this.ents.get(x[7]), dx = h.x - o.x, dy = h.y - o.y, dz = h.z - o.z, L = Math.hypot(dx, dy, dz) || 1, w = V ? null : World.ray(o, { x: dx / L, y: dy / L, z: dz / L }, L + 1, true);
      Fx.shot(o, h, w && isFinite(w.t) ? w.n : null, V ? V.team : null, false); e.av.kick = 1; Sfx.play('shot', o); const M = this.me, my = M.y + 1.4, t = clamp(((M.x - o.x) * dx + (my - o.y) * dy + (M.z - o.z) * dz) / (L * L), 0, 1); if (x[7] !== this.net.id && e.team !== this.team && Math.hypot(o.x + dx * t - M.x, o.y + dy * t - my, o.z + dz * t - M.z) < 2.6) Sfx.play('whiz'); if (!V && Math.hypot(h.x - M.x, h.z - M.z) < 14) Sfx.play('thud', h);
    }
  },

  // ───── 매 프레임
  frame(dt) {
    this.t += dt; const cam = this.cam; const halt = this.net?.solo && UI.paused; if (this.net?.host && !halt) Host.tick(dt); if (this.net) this.sync();   // 혼자 연습할 때는 일시정지로 경기가 멈춘다
    let fov = 72, view = null; this.fp = false;
    if (this.on && this.m) {
      const m = this.m; if (!halt) m.tl -= dt; const mine = this.ents.get(this.net.id); this.fp = mine.alive && !this.bc && m.ph !== 'over'; const p = this.player(dt);
      for (const e of this.ents.values()) if (e !== mine) this.remote(e, dt); if (!this.net.solo) this.publish();
      if (m.ph === 'count') { const n = Math.ceil(m.tl); if (n < this.tick3 && n > 0 && n <= 3) { this.tick3 = n; Sfx.play('tick'); } }
      if (m.ph === 'play' && m.tl < REVEAL_SEC && !this.hot) { this.hot = true; UI.center('위치 노출', '이제 서로의 위치가 보입니다', 1800); Sfx.play('tick'); }
      if (this.fp) { cam.position.set(p.o.x, p.o.y, p.o.z); cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); const z = this.me.zoom ? 9 : 19, k = this.me.sc; fov = lerp(72, z, k * k * (3 - 2 * k)); if (this.me.run) fov += 4; this.bcv = null; } else this.deadCam(dt);
      const vic = this.bc && this.bc.t < 1.25 ? this.bc.v : null;
      for (const e of this.ents.values()) { e.av.root.visible = !(e === mine && this.fp); const al = e.alive; if (e.id === vic) e.alive = true; e.av.update(dt, e, this.fp ? cam.position : null); e.alive = al; }
      Sfx.lis = { x: cam.position.x, z: cam.position.z, yaw: this.fp ? this.me.yaw : cam.rotation.y }; this.viewModel(dt); UI.hud(this); if (!this.fp && this.bc) fov = 50; view = this.fp && this.me.sc < .85;
    } else this.menuCam();
    this.fov = view === null ? fov : this.fp ? fov : damp(this.fov || 60, fov, 8, dt); if (view === null) this.fov = 46; if (Math.abs(cam.fov - this.fov) > .001) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    World.tick(dt, this.t, cam.position); Fx.tick(dt); if (this.on) this.marks(); else $('marks').replaceChildren(), this.mk = null;
    const r = this.r; if (isTouch && (this.fc = (this.fc || 0) + 1) % 3 === 0) r.shadowMap.needsUpdate = true; r.clear(); r.render(this.scene, cam); if (view) { r.clearDepth(); r.render(this.vs, this.vc); }
  },
  viewModel(dt) {
    const me = this.me, g = this.gun, v = Math.hypot(me.vx, me.vz), b = Math.min(1, v / 4), k = me.sc, q = me.reload > 0 ? Math.sin(clamp((2.4 - me.reload) / 2.4, 0, 1) * Math.PI) : 0; me.rn = damp(me.rn || 0, me.run && v > 3 ? 1 : 0, 9, dt); this.hands.forEach((h, i) => { h.visible = i === this.team; });
    const nar = clamp(this.vc.aspect / 1.5, .45, 1); g.position.set(lerp(.21 * nar + .01, 0, k) + Math.sin(me.ph) * .012 * b, lerp(-.225, -.115, k) - Math.abs(Math.cos(me.ph)) * .014 * b - q * .1 - me.rn * .05, lerp(-.56, -.32, k) + (me.recoil || 0) * .11); g.rotation.set((me.recoil || 0) * .09 - q * .55 - me.rn * .25, q * .35 + me.rn * .7 + lerp(.045, 0, k), q * .25 + me.rn * .15);
    const t = me.bolt > 0 ? 1.3 - me.bolt : 9, op = clamp((t - .28) / .12, 0, 1) * (1 - clamp((t - 1) / .12, 0, 1)), pl = clamp((t - .4) / .16, 0, 1) * (1 - clamp((t - .74) / .18, 0, 1)); this.boltM.rotation.z = op * 1; this.boltM.position.z = .09 + pl * .1; if (k < .5) { g.rotation.z += op * .1; g.rotation.x += op * .05; } this.fl = (this.fl || 0) - dt; this.flash.visible = this.fl > 0; if (this.fl > 0) this.flash.scale.setScalar(rand(.35, .6));
  },
  deadCam(dt) {
    const cam = this.cam, V = this._v ??= new THREE.Vector3(), L = this._l ??= new THREE.Vector3(), b = this.bc; this.slug.visible = false;
    const put = (x, y, z, lx, ly, lz) => { const d = { x: x - lx, y: y - ly, z: z - lz }, l = Math.hypot(d.x, d.y, d.z) || 1; d.x /= l; d.y /= l; d.z /= l; const t = Math.min(l, World.ray({ x: lx, y: ly, z: lz }, d, l) - .25); cam.position.set(lx + d.x * t, ly + d.y * t, lz + d.z * t); cam.lookAt(lx, ly, lz); };
    if (b) {   // 총알 카메라: 마지막 한 발을 따라간다
      b.t += dt; const dx = b.e.x - b.o.x, dy = b.e.y - b.o.y, dz = b.e.z - b.o.z, l = Math.hypot(dx, dy, dz) || 1, u = { x: dx / l, y: dy / l, z: dz / l };
      if (b.t < 1.25) { const q = b.t / 1.25, k = q < .35 ? q * .5 : .175 + Math.pow((q - .35) / .65, 1.5) * .825, x = b.o.x + dx * k + u.x * .9 * (1 - k), y = b.o.y + dy * k + u.y * .9 * (1 - k), z = b.o.z + dz * k + u.z * .9 * (1 - k), a = lerp(1.1, .28, clamp(q * 1.4, 0, 1)), R = lerp(.42, 1.1, q); this.slug.visible = true; this.slug.position.set(x, y, z); this.slug.lookAt(x - u.x, y - u.y, z - u.z); this.slug.children[0].rotation.z = b.t * 40; const c = Math.cos(a), s = Math.sin(a); cam.position.set(x - (u.x * c - u.z * s) * R, y - u.y * R + .12, z - (u.z * c + u.x * s) * R); cam.lookAt(x + u.x * 1.2, y + u.y * 1.2, z + u.z * 1.2); }
      else { if (!b.done) { b.done = true; const T = this.ents.get(b.v)?.team ?? 0; Fx.burst(b.e, { x: u.x, y: .4, z: u.z }, [TEAM[T].color, '#fff', TEAM[T].dark], 26, 2.4); Sfx.play('hit'); } const a = Math.atan2(-u.x, -u.z) + .5 + (b.t - 1.25) * .16; put(b.e.x + Math.sin(a) * 4, b.e.y + .9, b.e.z + Math.cos(a) * 4, b.e.x, b.e.y - .2, b.e.z); }
      return;
    }
    const me = this.ents.get(this.net.id), al = [...this.ents.values()].find(e => e !== me && e.alive && (e.team === this.team || this.m.opts.mode === FFA)); this.dt = me.alive ? 0 : (this.dt || 0) + dt;
    if (al && this.dt > 1.8) { const d = dirOf(al.yaw, al.pitch * .5), y = al.y + (al.crouch ? 1.15 : 1.75); V.set(al.x - d.x * 2.8 - d.z * -.6, y + .45, al.z - d.z * 2.8 + d.x * -.6); L.set(al.x + d.x * 6, y + d.y * 6, al.z + d.z * 6); put(V.x, V.y, V.z, al.x, y, al.z); cam.lookAt(L); }
    else { const a = me.yaw + .6 + this.t * .1; put(me.x + Math.sin(a) * 3.4, me.y + 2.2, me.z + Math.cos(a) * 3.4, me.x, me.y + .7, me.z); }
  },
  menuCam() {
    const w = innerWidth, h = innerHeight, port = w < 761 && h > w, cam = this.cam, t = this.t; cam.setViewOffset(w, h, port ? -w * .22 : -Math.min(400, w * .45) / 2, port ? h * .4 : 0, w, h);
    const D = World.D || 0; Object.assign(this._a ??= { alive: true, mvx: 0, mvz: 0, crouch: false }, { x: 1.5, y: 10.8, z: 18.35 + D, yaw: .16 + Math.sin(t * .4) * .03, pitch: .035, scoped: true }); Object.assign(this._b ??= { alive: true, mvx: 0, mvz: 0, crouch: false }, { x: -8.8, y: 12, z: -19.6 - D, pitch: -.02, scoped: true });
    cam.position.set(3.4 + Math.sin(t * .17) * .25, 12.75, 21.6 + D); cam.lookAt(-.4, 12.2, 10 + D); this._b.yaw = Math.atan2(-(cam.position.x + 8.8), -(cam.position.z + 19.6 + D)) + Math.sin(t * .5) * .16; const d = 1 / 60; this.poseA.update(d, this._a, null); this.poseB.update(d, this._b, cam.position);
  },
  // 아군 이름표와 노출된 적 위치
  marks() {
    const box = $('marks'), m = this.m, V = this._m ??= new THREE.Vector3(); this.mk ??= new Map(); const w = innerWidth, h = innerHeight, rev = m.ph === 'play' && m.tl < REVEAL_SEC, seen = new Set();
    for (const e of this.ents.values()) {
      const ally = e.team === this.team, foe = !ally && rev; if (e.id === this.net.id || !e.alive || !(ally || foe) || !this.fp) continue; V.set(e.x, e.y + (e.crouch ? 1.35 : 2), e.z).project(this.cam); if (V.z > 1 || Math.abs(V.x) > 1.05 || Math.abs(V.y) > 1.05) continue; seen.add(e.id);
      let s = this.mk.get(e.id); if (!s) { s = el('span', foe ? 'foe' : 'c' + e.team); box.append(s); this.mk.set(e.id, s); } const tx = foe ? Math.round(Math.hypot(e.x - this.me.x, e.z - this.me.z)) + 'm' : e.name; if (s.textContent !== tx) s.textContent = tx; s.style.transform = `translate(${(V.x + 1) / 2 * w}px,${(1 - V.y) / 2 * h}px) translate(-50%,-100%)`;
    }
    for (const [id, s] of this.mk) if (!seen.has(id)) { s.remove(); this.mk.delete(id); }
  },
};
(async () => {
  // 간판 글꼴을 잠깐 기다렸다가 시작한다
  try { await Promise.race([Promise.all([document.fonts.load('40px "Do Hyeon"', '달빛노래방행복슈퍼'), document.fonts.load('40px "Do Hyeon"', '장군철물중앙약국은하세탁황금치킨청춘사진관별만화')]), new Promise(r => setTimeout(r, 2500))]); } catch { /* 글꼴 없이 진행 */ }
  try { Game.init(); } catch (e) { console.error(e); $('msg').textContent = '이 브라우저에서 3D 화면을 열 수 없어요. 최신 크롬이나 사파리로 열어 주세요.'; }
})();
