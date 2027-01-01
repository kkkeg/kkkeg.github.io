// The live room for a page opened by a plain link, with nobody signed in: friends' browsers talk straight to each
// other (WebRTC). The host is the hub and passes everyone's state on. It offers the same calls as the claude.ai room
// that net.js uses: peers(), presence(), leave().
const ABC = 'abcdefghjkmnpqrstuvwxyz', PRE = 'steelwing-v1-', rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => ABC[v % 23]).join('');
export const cleanCode = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 5);
export const linked = () => !window.claude?.use; // claude.ai pages have their own room
let lib; const load = () => lib ||= new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = new URL('../vendor/peerjs.min.js', import.meta.url); s.onload = () => ok(); s.onerror = () => { lib = null; no(new Error('연결 기능을 불러오지 못했습니다. 인터넷을 확인해 주세요.')); }; document.head.append(s); });
const opts = () => { const q = new URLSearchParams(location.search).get('peer'); if (!q) return {}; const [host, port] = q.split(':'); return { host, port: +port || 9000, path: '/' }; }; // ?peer=host:port for a server of one's own

export class LinkRoom {
  constructor(code, host) { Object.assign(this, { code, host, id: rnd(10), hostId: '', mine: {}, P: new Map(), conns: new Map(), snap: [], dead: false }); if (host) this.hostId = this.id; this.shot(); this.timer = setInterval(() => this.flush(), 33); this.bye = () => { for (const c of this.conns.values()) this.put(c, { x: this.id }); }; addEventListener('pagehide', this.bye); }
  peers() { return this.snap; }
  connected() { return !this.dead; }
  shot() { this.snap = [{ peer: this.id, sameTab: true, kind: 'viewer', presence: this.mine }, ...[...this.P].map(([peer, presence]) => ({ peer, sameTab: false, kind: 'viewer', presence }))]; }
  async presence(patch) { this.mine = { ...this.mine, ...patch }; this.dirty = true; this.shot(); }
  put(c, m) { try { if (c.open) c.send(m); } catch { /* closing */ } }
  flush() {
    if (this.dead || !this.dirty) return; this.dirty = false; for (const c of this.conns.values()) if (c.dataChannel?.bufferedAmount > 24000) this.dirty = true; else this.put(c, { p: this.id, s: this.mine }); // a slow friend skips ahead to the latest state
  }
  drop(id) { const c = this.conns.get(id); this.conns.delete(id); try { c?.close(); } catch { /* closed */ } if (!this.P.delete(id)) return; this.shot(); if (this.host) for (const o of this.conns.values()) this.put(o, { x: id }); }
  accept(c) { // host: a friend knocks
    let id = ''; if (this.conns.size >= 8) { c.on('open', () => c.close()); return; }
    c.on('data', d => {
      if (this.dead || !d || typeof d !== 'object') return;
      if (!id) { if (typeof d.hi !== 'string' || !/^[a-z]{10}$/.test(d.hi) || d.hi === this.id || this.conns.has(d.hi)) return; id = d.hi; this.conns.set(id, c); this.put(c, { ok: this.id, m: this.mode, s: this.mine }); for (const [k, s] of this.P) this.put(c, { p: k, s }); this.P.set(id, {}); this.shot(); return; }
      if (d.x) return this.drop(id); if (!this.conns.has(id) || !d.s || typeof d.s !== 'object' || JSON.stringify(d.s).length > 4200) return;
      this.P.set(id, d.s); this.shot(); for (const [k, o] of this.conns) if (k !== id && !(o.dataChannel?.bufferedAmount > 24000)) this.put(o, { p: id, s: d.s });
    });
    const bye = () => { if (id) this.drop(id); }; c.on('close', bye); c.on('error', bye); c.on('iceStateChanged', s => { if (s === 'failed') bye(); });
  }
  heard(d) { // guest: word from the host
    if (this.dead || !d || typeof d !== 'object') return; if (typeof d.x === 'string') return d.x === this.hostId ? this.drop(d.x) : (this.P.delete(d.x), this.shot());
    if (typeof d.p === 'string' && d.p !== this.id && d.s && typeof d.s === 'object' && (this.P.has(d.p) || this.P.size < 8)) { this.P.set(d.p, d.s); this.shot(); }
  }
  keep() { // the same code must go on working after a visit to another app
    const p = this.peer; let hid = 0; this.alive = setInterval(() => { if (!this.dead && p.disconnected && !p.destroyed) try { p.reconnect(); } catch { /* next time */ } }, 2000);
    this.vis = () => { if (document.hidden) hid = Date.now(); else if (hid && Date.now() - hid > 8000 && !p.destroyed && !p.disconnected) p.disconnect(); }; document.addEventListener('visibilitychange', this.vis);
  }
  async leave() { if (this.dead) return; this.bye(); this.dead = true; clearInterval(this.timer); clearInterval(this.alive); removeEventListener('pagehide', this.bye); if (this.vis) document.removeEventListener('visibilitychange', this.vis); setTimeout(() => { try { this.peer?.destroy(); } catch { /* gone */ } }, 250); }
}
const silent = '연결 서버가 답하지 않습니다. 잠시 뒤 다시 해 주세요.';
export async function openLink(mode) {
  await load(); for (let i = 0; ; i++) {
    const r = new LinkRoom(rnd(5), true); r.mode = mode;
    const e = await new Promise(ok => { const p = r.peer = new window.Peer(PRE + r.code, opts()), to = setTimeout(() => ok('slow'), 12000), end = v => { clearTimeout(to); ok(v); }; p.on('open', () => end('')); p.on('error', x => end(x.type)); p.on('connection', c => r.accept(c)); });
    if (!e) { r.keep(); return r; } r.leave(); if (e !== 'unavailable-id' || i > 4) throw new Error(silent);
  }
}
export async function joinLink(code) {
  await load(); const r = new LinkRoom(code, false);
  const e = await new Promise(ok => {
    const p = r.peer = new window.Peer(opts()); let met = false; const end = v => { clearTimeout(to); ok(v); }, to = setTimeout(() => end(met ? '방장과 연결하지 못했습니다. 방장이 게임 화면을 열어 둔 상태에서 다시 눌러 주세요. 회사나 학교 와이파이라면 휴대폰 데이터로 바꿔 보세요.' : silent), 16000);
    p.on('error', x => end(x.type === 'peer-unavailable' ? '그 방을 찾지 못했습니다. 방장이 게임 화면을 열고 있는지 확인해 주세요.' : silent));
    p.on('open', () => { met = true; const c = p.connect(PRE + code, { reliable: true, serialization: 'json' }); const lost = () => r.hostId && r.drop(r.hostId); c.on('open', () => c.send({ hi: r.id })); c.on('data', d => { if (!r.hostId) { if (typeof d?.ok !== 'string') return; r.hostId = d.ok; r.mode = d.m === 'duel' ? 'duel' : 'party'; r.conns.set(d.ok, c); r.P.set(d.ok, d.s && typeof d.s === 'object' ? d.s : {}); r.shot(); end(''); } else r.heard(d); }); c.on('close', lost); c.on('iceStateChanged', s => { if (s === 'failed') lost(); }); });
  });
  if (e) { r.leave(); throw new Error(e); } return r;
}
