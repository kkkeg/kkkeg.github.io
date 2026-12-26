'use strict';
/* 경기 진행(방장 전용). 상태 m을 net에 공개하면 모두가 같은 화면을 본다.
   ph: lobby → count(준비) → play → end(라운드 결과) → … → over */
const BOT_NAMES = ['옥탑이', '비둘기', '장독대', '김장군', '별빛이', '고양이'];
const ROUND_SEC = 100, REVEAL_SEC = 25;
const Host = {
  net: null, m: null, bots: new Map(), last: new Map(), diedAt: {}, tmSeen: {}, pushT: 0, evN: 0,

  open(net, opts) {
    this.net = net; this.bots.clear(); this.last.clear(); this.tmSeen = {}; this.evN = 0;
    this.m = { ph: 'lobby', g: 0, r: 0, sc: [0, 0, 0, 0], tl: 0, opts, slots: [{ id: net.id, name: CFG.name, team: 0, bot: 0 }], hp: {}, sp: {}, st: {}, ev: [], wt: -1, full: [] };
    net.onLeft = id => this.left(id); this.reconcile(); this.push();
  },
  push() { this.net.set({ m: JSON.parse(JSON.stringify(this.m)) }); this.pushT = 0; },
  count(t, bots = true) { return this.m.slots.filter(s => s.team === t && (bots || !s.bot)).length; },

  setOpt(k, v) {
    const o = this.m.opts; o[k] = v;
    if (k === 'mode') {   // 사람을 새 편성에 다시 앉힌다. 자리가 모자라면 늦게 온 사람부터 빠진다
      if (!this.net.solo) o.fill = v !== 1; const hum = this.m.slots.filter(s => !s.bot); this.m.slots = [];
      for (const s of hum) { const ts = TEAMS(o).filter(t => this.count(t) < MODE[v].n); if (!ts.length) continue; if (!ts.includes(s.team)) s.team = ts[0]; this.m.slots.push(s); }
    }
    this.reconcile(); this.push();
  },
  // 접속자와 자리를 맞추고, 빈자리는 봇으로 채운다
  reconcile() {
    const m = this.m, cap = MODE[m.opts.mode].n, before = JSON.stringify([m.slots, m.full]); m.full = [];
    m.slots = m.slots.filter(s => s.bot || s.id === this.net.id || this.net.peers.has(s.id));
    for (const [id, p] of this.net.peers) {
      if (typeof p.st.n !== 'string') continue; const name = p.st.n.slice(0, 10) || '손님', s = m.slots.find(s => s.id === id);
      if (s) s.name = name;
      else { const t = TEAMS(m.opts).reverse().sort((a, b) => this.count(a, false) - this.count(b, false)).find(t => this.count(t, false) < cap); if (t === undefined) m.full.push(id); else m.slots.push({ id, name, team: t, bot: 0 }); }
      const tm = p.st.tm; if (Array.isArray(tm) && tm[1] !== this.tmSeen[id]) { this.tmSeen[id] = tm[1]; this.setTeam(id, fin(tm[0]) | 0, true); }
    }
    for (const t of TEAMS(m.opts)) {
      const need = m.opts.fill ? cap - this.count(t, false) : 0; let b = m.slots.filter(s => s.bot && s.team === t);
      while (b.length > need) m.slots.splice(m.slots.indexOf(b.pop()), 1);
      while (b.length < need) { const used = m.slots.map(s => s.name), s = { id: 'b' + (++this.evN) + t, name: pick(BOT_NAMES.filter(n => !used.includes(n))), team: t, bot: 1 }; m.slots.push(s); b.push(s); }
    }
    return before !== JSON.stringify([m.slots, m.full]);
  },
  setTeam(id, t, quiet) { const s = this.m.slots.find(s => s.id === id); if (!s || s.team === t || !TEAMS(this.m.opts).includes(t) || this.count(t, false) >= MODE[this.m.opts.mode].n) return; s.team = t; if (!quiet) { this.reconcile(); this.push(); } },
  canStart() { return TEAMS(this.m.opts).filter(t => this.count(t)).length > 1; },

  start() {
    const m = this.m; if (!this.canStart()) return; World.build(Game.scene, m.opts.wx, m.opts.mode === FFA);
    m.g++; m.r = 0; m.sc = [0, 0, 0, 0]; m.wt = -1; m.quit = 0; m.st = {}; m.slots.forEach(s => m.st[s.id] = [0, 0, 0]); this.bots.clear(); m.slots.filter(s => s.bot).forEach(s => this.bots.set(s.id, new Bot(s))); this.next();
  },
  next() {
    const m = this.m; m.r++; m.ph = 'count'; m.tl = 3.6; m.wt = -1; m.hp = {}; m.sp = {}; m.ev = []; this.diedAt = {}; this.endAt = 0;
    for (const t of TEAMS(m.opts)) { const o = World.spawns[t].map((_, i) => i).sort(() => Math.random() - .5); m.slots.filter(s => s.team === t).forEach((s, i) => { m.hp[s.id] = 100; m.sp[s.id] = o[i]; this.bots.get(s.id)?.spawn(World.spawns[t][o[i]]); }); }
    this.push();
  },
  toLobby() { this.m.ph = 'lobby'; this.m.quit = 0; this.m.ev = []; this.bots.clear(); this.reconcile(); this.push(); },
  // 아직 누군가 살아 있는 편들
  standing() { return TEAMS(this.m.opts).filter(t => this.alive(t).length); },
  alive(t) { return this.m.slots.filter(s => s.team === t && this.m.hp[s.id] > 0); },

  left(id) {
    const m = this.m, s = m.slots.find(s => s.id === id); this.last.delete(id); if (!s) return;
    if (m.ph === 'lobby') { this.reconcile(); this.push(); return; }
    UI.toast(`${s.name} 님이 나갔어요`);
    if (m.opts.mode !== 1 && m.ph !== 'over') {   // 여럿이 하는 경기에서는 봇이 이어받는다
      const e = Game.ents.get(id), nid = 'b' + (++this.evN) + s.team, b = new Bot({ id: nid, team: s.team }); if (e) Object.assign(b, { x: e.x, y: e.y, z: e.z });
      s.id = nid; s.bot = 1; s.name = pick(BOT_NAMES.filter(n => !m.slots.some(x => x.name === n))); m.hp[nid] = m.hp[id]; m.st[nid] = m.st[id]; m.sp[nid] = m.sp[id]; delete m.hp[id]; this.bots.set(nid, b);
    } else {
      m.slots.splice(m.slots.indexOf(s), 1);
      if (m.ph !== 'over' && !this.count(s.team)) { m.ph = 'over'; m.wt = 1 - s.team; m.quit = 1; }
    }
    this.push();
  },

  shot(id, s) {
    const m = this.m; if (m.ph !== 'play') return; const a = m.slots.find(x => x.id === id), v = m.slots.find(x => x.id === s[7]); if (!a || !v || a.team === v.team || !(m.hp[v.id] > 0)) return;
    if (!(m.hp[id] > 0) && performance.now() - (this.diedAt[id] || 0) > 450) return;   // 거의 동시에 쏜 총알은 인정
    const part = clamp(fin(s[8]) | 0, 0, 2); m.hp[v.id] = Math.max(0, m.hp[v.id] - DMG[part]);
    m.ev = [...m.ev.slice(-6), [++this.evN, id, v.id, part, m.hp[v.id], ...s.slice(1, 7).map(x => fin(x))]];
    if (m.hp[v.id] <= 0) { this.diedAt[v.id] = performance.now(); m.st[id][0]++; m.st[v.id][1]++; if (part === 2) m.st[id][2]++; if (this.standing().length < 2) this.endAt ||= performance.now() + 420; }
    this.push();
  },
  finish(w) { const m = this.m; m.ph = 'end'; m.wt = w; if (w >= 0) m.sc[w]++; m.tl = 5.6; this.push(); },

  tick(dt) {
    const m = this.m; if (!m) return;
    for (const [id, p] of this.net.peers) {
      const s = p.st.s; if (!Array.isArray(s)) continue;
      for (const x of s) if (Array.isArray(x) && x[0] > (this.last.get(id) ?? 0)) { if (m.ph === 'play') this.shot(id, x); this.last.set(id, x[0]); }
    }
    if (m.ph === 'lobby') { if (this.reconcile()) this.push(); return; }
    if (m.ph === 'over') {   // 나갔던 친구가 링크로 다시 들어오면 대기실로 돌아간다
      if (m.quit && [...this.net.peers].some(([id, p]) => typeof p.st.n === 'string' && !m.slots.some(s => s.id === id))) this.toLobby(); return;
    }
    const live = m.ph === 'play';
    if (this.bots.size) {
      const all = [...Game.ents.values()].filter(e => m.hp[e.id] > 0), out = {}, t = performance.now();
      for (const [id, b] of this.bots) { b.tick(dt, m.hp[id] ?? 0, live, all.filter(e => e.team !== b.team), m.tl < REVEAL_SEC, m.opts.diff); }
      if (!this.net.solo && t - (this.bt || 0) > 48) { this.bt = t; for (const [id, b] of this.bots) out[id] = { p: b.pack(Math.round(t)), s: b.shots }; this.net.set({ b: out }); }
    }
    m.tl -= dt; this.pushT += dt;
    if (live) {
      if (this.endAt && performance.now() > this.endAt) { const s = this.standing(); this.finish(s.length === 1 ? s[0] : -1); }
      else if (m.tl <= 0 && !this.endAt) {   // 시간 종료: 생존자 수 → 남은 체력
        const v = t => this.alive(t).length * 1000 + this.alive(t).reduce((s, x) => s + m.hp[x.id], 0), all = TEAMS(m.opts).map(v); this.finish(topOne(all));
      }
    } else if (m.tl <= 0) {
      if (m.ph === 'count') { m.ph = 'play'; m.tl = ROUND_SEC; this.push(); }
      else if (Math.max(...m.sc) >= m.opts.win || m.r >= MODE[m.opts.mode].t * (m.opts.win - 1) + 5) { m.ph = 'over'; m.wt = topOne(m.sc); this.push(); }
      else this.next();
    }
    if (this.pushT > 1) this.push();
  },
};

// 혼자 가장 높은 값의 위치. 공동 1위면 -1
const topOne = a => { const x = Math.max(...a), i = a.indexOf(x); return a.lastIndexOf(x) === i ? i : -1; };

// 받은 경기 상태를 믿을 수 있는 형태로 정리한다
function readMatch(m) {
  if (!m || typeof m !== 'object' || !Array.isArray(m.slots) || !m.opts) return null; const o = m.opts;
  return {
    ph: String(m.ph), g: fin(m.g), r: fin(m.r), tl: fin(m.tl), wt: clamp(fin(m.wt, -1) | 0, -1, 3), quit: m.quit, sc: [0, 1, 2, 3].map(i => fin(m.sc?.[i])),
    opts: { mode: MODE[o.mode] ? o.mode : 1, win: clamp(fin(o.win, 3), 1, 9), wx: WEATHER[o.wx] ? o.wx : 'sunset', fill: !!o.fill, diff: clamp(fin(o.diff, 1) | 0, 0, 2) },
    slots: m.slots.slice(0, 4).map(s => ({ id: String(s.id), name: String(s.name).slice(0, 10), team: clamp(fin(s.team) | 0, 0, 3), bot: !!s.bot })),
    hp: m.hp || {}, sp: m.sp || {}, st: m.st || {}, ev: Array.isArray(m.ev) ? m.ev.filter(Array.isArray) : [], full: Array.isArray(m.full) ? m.full : [],
  };
}
