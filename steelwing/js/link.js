// The live room for a page opened by a plain link, with nobody signed in: friends' browsers talk straight to each
// other (WebRTC). The host is the hub and passes everyone's state on. It offers the same calls as the claude.ai room
// that net.js uses: peers(), presence(), leave().
// Phones put a page to sleep while another app is open and cut its connections. So a cut line is not a goodbye: the
// place is kept for five minutes and the guest's page dials again, also after the browser has thrown the page away.
const ABC = 'abcdefghjkmnpqrstuvwxyz', PRE = 'steelwing-v2-', KEY = 'steelwing.link', rand = (n, set) => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => set[v % set.length]).join(''), rnd = n => rand(n, ABC);
export const cleanCode = s => String(s || '').normalize('NFKC').replace(/[^0-9]/g, '').slice(0, 4);
export const linked = () => !window.claude?.use; // claude.ai pages have their own room
export const KEEP = 300, SHUT = 45; // seconds a place is kept: for someone in another app, for a page that was closed
export const recall = () => { try { const m = JSON.parse(sessionStorage.getItem(KEY)); return m && /^\d{4}$/.test(m.code) && /^[a-z]{10}$/.test(m.id) && Date.now() - m.t < KEEP * 1000 ? m : null; } catch { return null; } };
export const forget = () => { try { sessionStorage.removeItem(KEY); } catch { /* no storage */ } };
let lib; const load = () => lib ||= new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = new URL('../vendor/peerjs.min.js', import.meta.url); s.onload = () => ok(); s.onerror = () => { lib = null; no(new Error('연결 기능을 불러오지 못했습니다. 인터넷을 확인해 주세요.')); }; document.head.append(s); });
const opts = () => { const q = new URLSearchParams(location.search).get('peer'); if (!q) return {}; const [host, port] = q.split(':'); return { host, port: +port || 9000, path: '/' }; }; // ?peer=host:port for a server of one's own
const shut = p => { try { p?.destroy(); } catch { /* gone */ } }, silent = '연결 서버가 답하지 않습니다. 잠시 뒤 다시 해 주세요.', wait = ms => new Promise(r => setTimeout(r, ms));

export class LinkRoom {
  constructor(code, host, old) {
    Object.assign(this, { code, host, id: old?.id || rnd(10), tok: old?.tok || rnd(12), hostId: old?.hostId || '', mine: {}, P: new Map(), conns: new Map(), lost: new Map(), snap: [], last: Date.now(), dead: false, sure: true }); if (host) this.hostId = this.id; this.shot(); this.timer = setInterval(() => this.flush(), 33);
    this.nap = () => { this.note(); for (const c of this.conns.values()) this.put(c, { p: this.id, s: { ...this.mine, z: 2 } }); }; addEventListener('pagehide', this.nap);
  }
  peers() { return this.snap; }
  connected() { return !this.dead; }
  note() { if (!this.dead && this.up) try { sessionStorage.setItem(KEY, JSON.stringify({ code: this.code, host: this.host, id: this.id, tok: this.tok, hostId: this.hostId, mode: this.mode, t: Date.now() })); } catch { /* no storage */ } }
  shot() { this.snap = [{ peer: this.id, sameTab: true, kind: 'viewer', presence: this.mine }, ...[...this.P].map(([peer, presence]) => ({ peer, sameTab: false, kind: 'viewer', presence }))]; }
  async presence(patch) { this.mine = { ...this.mine, ...patch }; this.dirty = true; this.shot(); }
  put(c, m) { try { if (c.open) c.send(m); } catch { /* closing */ } }
  flush() {
    if (this.dead || !this.dirty) return; this.dirty = false; for (const c of this.conns.values()) if (c.dataChannel?.bufferedAmount > 24000) this.dirty = true; else this.put(c, { p: this.id, s: this.mine }); // a slow friend skips ahead to the latest state
  }
  // someone said goodbye, or has been away for too long
  drop(id) { const c = this.conns.get(id); this.conns.delete(id); this.lost.delete(id); try { c?.close(); } catch { /* closed */ } if (!this.P.delete(id)) return; this.shot(); if (this.host) for (const o of this.conns.values()) this.put(o, { x: id }); }
  // only the line is gone; the friend may be back in a moment
  cut(id, c) { if (this.conns.get(id) !== c) return; this.conns.delete(id); this.lost.set(id, Date.now()); try { c.close(); } catch { /* closed */ } }
  accept(c) { // host: a friend knocks, or comes back
    let id = ''; const bye = () => { if (id) this.cut(id, c); };
    c.on('data', d => {
      if (this.dead || !d || typeof d !== 'object') return;
      if (!id) {
        if (typeof d.hi !== 'string' || !/^[a-z]{10}$/.test(d.hi) || d.hi === this.id || (!this.P.has(d.hi) && this.P.size >= 8)) return c.close(); id = d.hi; const old = this.conns.get(id); this.conns.set(id, c); this.lost.delete(id); try { old?.close(); } catch { /* closed */ }
        this.put(c, { ok: this.id, m: this.mode, s: this.mine }); for (const [k, s] of this.P) if (k !== id) this.put(c, { p: k, s }); if (!this.P.has(id)) this.P.set(id, {}); this.shot(); return;
      }
      if (this.conns.get(id) !== c) return; if (d.x) return this.drop(id); if (!d.s || typeof d.s !== 'object' || JSON.stringify(d.s).length > 4200) return;
      this.P.set(id, d.s); this.shot(); for (const [k, o] of this.conns) if (k !== id && !(o.dataChannel?.bufferedAmount > 24000)) this.put(o, { p: id, s: d.s });
    });
    c.on('close', bye); c.on('error', bye); c.on('iceStateChanged', s => { if (s === 'failed') bye(); });
  }
  listen() { // host: answer under this room's number
    return new Promise(ok => { const p = new window.Peer(PRE + this.code, { ...opts(), token: this.tok }), to = setTimeout(() => ok('slow'), 12000), end = v => { clearTimeout(to); ok(v); }; shut(this.peer); this.peer = p; p.on('open', () => end('')); p.on('error', x => end(x.type)); p.on('connection', c => this.accept(c)); });
  }
  heard(d) { // guest: word from the host
    this.last = Date.now(); if (this.dead || !d || typeof d !== 'object') return; if (typeof d.x === 'string') { if (d.x === this.id) return; if (d.x === this.hostId) return this.drop(d.x); this.P.delete(d.x); this.shot(); return; }
    if (typeof d.p === 'string' && d.p !== this.id && d.s && typeof d.s === 'object' && (this.P.has(d.p) || this.P.size < 8)) { this.P.set(d.p, d.s); this.shot(); }
  }
  dial(ms) { // guest: call the host; the old line stays until the new one answers
    return new Promise(ok => {
      const p = new window.Peer(opts()); let met = false, done = false; const end = v => { if (done) return; done = true; clearTimeout(to); if (v || this.dead) setTimeout(() => shut(p)); else { const o = this.peer; this.peer = p; setTimeout(() => shut(o)); } ok(v); };
      const to = setTimeout(() => end(met ? '방장과 연결하지 못했습니다. 방장이 게임 화면을 열어 둔 상태에서 다시 눌러 주세요. 회사나 학교 와이파이라면 휴대폰 데이터로 바꿔 보세요.' : silent), ms);
      p.on('error', x => end(x.type === 'peer-unavailable' ? '그 방을 찾지 못했습니다. 방장이 게임 화면을 열고 있는지 확인해 주세요.' : silent));
      p.on('open', () => {
        if (met || done) return; met = true; const c = p.connect(PRE + this.code, { reliable: true, serialization: 'json' }); if (!c) return; const lost = () => this.hostId && this.cut(this.hostId, c); c.on('open', () => c.send({ hi: this.id }));
        c.on('data', d => { if (done) { if (this.conns.get(this.hostId) === c) this.heard(d); return; } if (typeof d?.ok !== 'string' || (this.hostId && this.hostId !== d.ok)) return; this.hostId = d.ok; this.mode = d.m === 'duel' ? 'duel' : 'party'; this.conns.set(d.ok, c); this.lost.delete(d.ok); this.P.set(d.ok, d.s && typeof d.s === 'object' ? d.s : {}); this.shot(); this.last = Date.now(); this.dirty = true; end(''); }); c.on('close', lost); c.on('error', lost); c.on('iceStateChanged', s => { if (s === 'failed') lost(); });
      });
    });
  }
  keep() { // the same number must go on working after a visit to another app
    this.up = true; this.note(); let hid = 0, next = 0, n = 0;
    this.alive = setInterval(async () => {
      if (this.dead) return; if (++n % 4 === 0) this.note(); const now = Date.now(), p = this.peer; for (const [k, t] of this.lost) if (now - t > (this.P.get(k)?.z === 2 ? SHUT : KEEP) * 1000) this.drop(k);
      if (this.host) { if (now < next) return; if (p.destroyed) { next = now + 4000; this.listen(); } else if (p.disconnected) { next = now + 1500; try { p.reconnect(); } catch { /* next time */ } } return; }
      if (this.busy || document.hidden || now < next || !this.P.has(this.hostId)) return; if (this.conns.get(this.hostId)?.open && now - this.last < 5000) { this.tries = 0; return; }
      this.busy = true; await this.dial(9000); this.busy = false; this.tries = Math.min(6, (this.tries || 0) + 1); next = Date.now() + 500 * this.tries;
    }, 500);
    this.vis = () => { if (document.hidden) { hid = Date.now(); this.note(); return; } const away = hid ? Date.now() - hid : 0; hid = 0; next = 0; if (away < 4000) return; if (!this.host) this.last = Math.min(this.last, Date.now() - 4000); else if (this.peer && !this.peer.destroyed && !this.peer.disconnected) this.peer.disconnect(); }; document.addEventListener('visibilitychange', this.vis);
  }
  async leave() { if (this.dead) return; for (const c of this.conns.values()) this.put(c, { x: this.id }); this.dead = true; if (this.up) forget(); clearInterval(this.timer); clearInterval(this.alive); removeEventListener('pagehide', this.nap); if (this.vis) document.removeEventListener('visibilitychange', this.vis); setTimeout(() => shut(this.peer), 250); }
}
// `old` is what recall() gave: the same room again after the page was reloaded
export async function openLink(mode, old) {
  await load(); for (let i = 0; ; i++) {
    const r = new LinkRoom(old?.code || rand(4, '0123456789'), true, old); r.mode = mode; const e = await r.listen(); if (!e) { r.keep(); return r; } r.leave(); if (e !== 'unavailable-id' || i > 14) { forget(); throw new Error(silent); } if (old) await wait(3000);
  }
}
export async function joinLink(code, old, still = () => true) {
  await load(); const r = new LinkRoom(code, false, old); let e; for (let i = 0; i < (old ? 20 : 1); i++) { if (i) await wait(2500); if (!still()) { e = '취소했습니다.'; break; } e = await r.dial(16000); if (!e) break; }
  if (e) { r.leave(); forget(); throw new Error(e); } r.keep(); return r;
}
