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
    Object.assign(this, { code, host, id: old?.id || rnd(10), tok: old?.tok || rnd(12), hostId: old?.hostId || '', root: old?.root || '', heirs: [], posts: new Map(), turn: 0, missed: 0, mine: {}, P: new Map(), conns: new Map(), lost: new Map(), snap: [], last: Date.now(), dead: false, sure: true }); if (host) { this.hostId = this.id; this.root ||= this.id; } this.shot(); this.timer = setInterval(() => this.flush(), 33);
    this.nap = () => { this.note(); for (const c of this.conns.values()) this.put(c, { p: this.id, s: { ...this.mine, z: 2 } }); }; addEventListener('pagehide', this.nap);
  }
  peers() { return this.snap; }
  connected() { return !this.dead; }
  note() { if (!this.dead && this.up) try { sessionStorage.setItem(KEY, JSON.stringify({ code: this.code, host: this.host, id: this.id, tok: this.tok, hostId: this.hostId, root: this.root, mode: this.mode, t: Date.now() })); } catch { /* no storage */ } }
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
        this.put(c, { ok: this.id, r: this.root, m: this.mode, s: this.mine }); for (const [k, s] of this.P) if (k !== id) this.put(c, { p: k, s }); if (!this.P.has(id)) this.P.set(id, {}); this.shot(); return;
      }
      if (this.conns.get(id) !== c) return; if (d.x) return this.drop(id); if (!d.s || typeof d.s !== 'object' || JSON.stringify(d.s).length > 4200) return;
      this.P.set(id, d.s); this.shot(); for (const [k, o] of this.conns) if (k !== id && !(o.dataChannel?.bufferedAmount > 24000)) this.put(o, { p: id, s: d.s });
    });
    c.on('close', bye); c.on('error', bye); c.on('iceStateChanged', s => { if (s === 'failed') bye(); });
  }
  get main() { return PRE + this.code; }
  listen(at = this.main) { // host: answer under this room's number, or under one's own name after taking the room over
    return new Promise(ok => { const p = new window.Peer(at, { ...opts(), token: this.tok }), to = setTimeout(() => ok('slow'), 12000), end = v => { clearTimeout(to); ok(v); }; shut(this.posts.get(at)); this.posts.set(at, p); p.on('open', () => end('')); p.on('error', x => end(x.type)); p.on('connection', c => this.accept(c)); });
  }
  // The host has left and this page goes on as the hub. It answers under its own name at once, and under the room's number as
  // soon as that is free; the other friends try both.
  claim() {
    if (this.host || this.dead) return; const old = this.hostId; this.turn++; this.host = true; this.hostId = this.id; for (const c of this.conns.values()) try { c.close(); } catch { /* closed */ } this.conns.clear(); this.P.delete(old); this.lost.clear(); for (const k of this.P.keys()) this.lost.set(k, Date.now() - (KEEP - 40) * 1000);
    shut(this.peer); this.peer = null; this.shot(); this.dirty = true; this.note(); this.listen(this.main + '-' + this.id); this.listen();
  }
  // where the room may be found: its number, and the friends who may have taken it over
  spots() { return [...this.heirs.filter(k => k !== this.id).map(k => this.main + '-' + k), this.main]; }
  heard(d) { // guest: word from the host
    this.last = Date.now(); if (this.dead || !d || typeof d !== 'object') return; if (typeof d.x === 'string') { if (d.x === this.id) return; if (d.x === this.hostId) { this.bye = true; this.tries = 0; return this.drop(d.x); } this.P.delete(d.x); this.shot(); return; }
    if (typeof d.p === 'string' && d.p !== this.id && d.s && typeof d.s === 'object' && (this.P.has(d.p) || this.P.size < 8)) { this.P.set(d.p, d.s); this.shot(); }
  }
  dial(ms, at = this.main) { // guest: call the host; the old line stays until the new one answers
    return new Promise(ok => { const turn = this.turn;
      const p = new window.Peer(opts()); let met = false, done = false; const end = v => { if (done) return; done = true; clearTimeout(to); if (!v) this.missed = 0; else if (met && at === this.main) this.missed = (this.missed || 0) + 1; if (v || this.dead || turn !== this.turn) setTimeout(() => shut(p)); else { const o = this.peer; this.peer = p; setTimeout(() => shut(o)); } ok(v); };
      const to = setTimeout(() => end(met ? '방장과 연결하지 못했습니다. 방장이 게임 화면을 열어 둔 상태에서 다시 눌러 주세요. 회사나 학교 와이파이라면 휴대폰 데이터로 바꿔 보세요.' : silent), ms);
      p.on('error', x => end(x.type === 'peer-unavailable' ? '그 방을 찾지 못했습니다. 방장이 게임 화면을 열고 있는지 확인해 주세요.' : silent));
      p.on('open', () => {
        if (met || done || turn !== this.turn) return; met = true; const c = p.connect(at, { reliable: true, serialization: 'json' }); if (!c) return; const lost = () => this.hostId && this.cut(this.hostId, c); c.on('open', () => c.send({ hi: this.id }));
        c.on('data', d => { if (done) { if (this.conns.get(this.hostId) === c) this.heard(d); return; } if (typeof d?.ok !== 'string' || d.ok === this.id || turn !== this.turn || (this.hostId && this.hostId !== d.ok && !(this.root && d.r === this.root))) return; const was = this.hostId; if (this.host) { this.host = false; this.lost.clear(); this.posts.forEach(shut); this.posts.clear(); } else if (was && was !== d.ok) { const o = this.conns.get(was); this.conns.delete(was); this.lost.delete(was); this.P.delete(was); try { o?.close(); } catch { /* closed */ } } this.root = d.r || d.ok; this.hostId = d.ok; this.mode = ['duel', 'rush'].includes(d.m) ? d.m : 'party'; this.conns.set(d.ok, c); this.lost.delete(d.ok); this.P.set(d.ok, d.s && typeof d.s === 'object' ? d.s : {}); this.shot(); this.last = Date.now(); this.dirty = true; end(''); }); c.on('close', lost); c.on('error', lost); c.on('iceStateChanged', s => { if (s === 'failed') lost(); });
      });
    });
  }
  keep() { // the same number must go on working after a visit to another app
    this.up = true; this.note(); let hid = 0, next = 0, n = 0;
    this.alive = setInterval(async () => {
      if (this.dead) return; if (++n % 4 === 0) this.note(); const now = Date.now(); for (const [k, t] of this.lost) if (now - t > (this.P.get(k)?.z === 2 ? SHUT : KEEP) * 1000) this.drop(k);
      if (this.host) {
        for (const [at, p] of this.posts) { if (now < (p.next || 0)) continue; if (p.destroyed) { p.next = now + 4000; if (p.due) this.listen(at); p.due = true; } else if (p.disconnected) { p.next = now + 1500; try { p.reconnect(); } catch { /* next time */ } } }
        // nobody is on the line any more though nobody said goodbye: perhaps a friend has taken over while this phone was away
        if ([...this.conns.values()].some(c => c.open) || !this.P.size || document.hidden) { this.alone = now; return; } if (this.busy || now - (this.alone || now) < 5000 || now < next || !this.heirs.length) return; const at = this.spots(); if (this.posts.get(this.main)?.open) at.pop(); else at.unshift(at.pop()); this.tries = (this.tries || 0) + 1; this.busy = true; await this.dial(9000, at[this.tries % at.length]); this.busy = false; next = Date.now() + 1000; return;
      }
      const gone = !this.P.has(this.hostId); if (this.busy || document.hidden || now < next || (gone && !this.heirs.some(k => k !== this.id))) return; if (this.conns.get(this.hostId)?.open && now - this.last < 5000) { this.tries = this.missed = 0; return; }
      const at = this.spots(); this.busy = true; await this.dial(gone ? 7000 : 9000, gone ? at[(this.tries || 0) % at.length] : this.tries % 2 && at.length > 1 ? at[(this.tries >> 1) % (at.length - 1)] : this.main); this.busy = false; this.tries = (this.tries || 0) + 1; next = Date.now() + (gone ? 400 : 500 * Math.min(6, this.tries));
    }, 500);
    this.vis = () => { if (document.hidden) { hid = Date.now(); this.note(); return; } const away = hid ? Date.now() - hid : 0; hid = 0; next = 0; if (away < 4000) return; if (!this.host) this.last = Math.min(this.last, Date.now() - 4000); else for (const p of this.posts.values()) if (!p.destroyed && !p.disconnected) p.disconnect(); }; document.addEventListener('visibilitychange', this.vis);
  }
  async leave() { if (this.dead) return; for (const c of this.conns.values()) this.put(c, { x: this.id }); this.dead = true; if (this.up) forget(); clearInterval(this.timer); clearInterval(this.alive); removeEventListener('pagehide', this.nap); if (this.vis) document.removeEventListener('visibilitychange', this.vis); setTimeout(() => { shut(this.peer); this.posts.forEach(shut); }, 250); }
}
// `old` is what recall() gave: the same room again after the page was reloaded
export async function openLink(mode, old) {
  await load(); for (let i = 0; ; i++) {
    const r = new LinkRoom(old?.code || rand(4, '0123456789'), true, old); r.mode = mode; const e = await r.listen(); if (!e) { r.keep(); return r; } r.leave(); if (old && e === 'unavailable-id') { const q = new LinkRoom(old.code, false, { ...old, hostId: '' }); q.mode = mode; if (!await q.dial(7000)) { q.keep(); return q; } q.leave(); } if (e !== 'unavailable-id' || i > 14) { forget(); throw new Error(silent); } if (old) await wait(3000);
  }
}
export async function joinLink(code, old, still = () => true) {
  await load(); const r = new LinkRoom(code, false, old); let e; for (let i = 0; i < (old ? 20 : 1); i++) { if (i) await wait(2500); if (!still()) { e = '취소했습니다.'; break; } e = await r.dial(16000); if (!e) break; }
  if (e) { r.leave(); forget(); throw new Error(e); } r.keep(); return r;
}
