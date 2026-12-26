'use strict';
/* 온라인 연결.
   모든 참가자는 자기 "상태 객체" 하나만 공개하고, 나머지는 그것을 받아 그린다.
   이벤트(발사·명중)도 번호를 붙여 상태에 넣기 때문에 패킷이 합쳐지거나 빠져도 결과가 맞는다.
   전송 수단은 셋: LocalNet(혼자) / PeerNet(WebRTC, 방장이 중계) / RoomNet(claude.ai 페이지 안). */
const CODE_CHARS = 'abcdefghjkmnpqrstuvwxyz';
const newCode = () => Array.from({ length: 4 }, () => pick(CODE_CHARS)).join('');
const cleanCode = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 4);

class BaseNet {
  constructor() { this.id = 'me'; this.host = true; this.hostId = 'me'; this.code = ''; this.peers = new Map(); this.me = {}; this.onLeft = () => {}; this.onEnd = () => {}; this.dead = false; }
  set(patch) { Object.assign(this.me, patch); }
  recv(id, patch, replace) {
    if (!patch || typeof patch !== 'object') return;
    let p = this.peers.get(id);
    if (!p) this.peers.set(id, p = { st: {}, at: 0 });
    if (replace) p.st = patch; else Object.assign(p.st, patch);
    p.at = performance.now();
  }
  drop(id) { if (this.peers.delete(id)) this.onLeft(id); }
  hostState() { return this.host ? this.me : this.peers.get(this.hostId)?.st; }
  end(why) { if (!this.dead) { this.dead = true; this.close(); this.onEnd(why); } }
  close() { this.dead = true; }
}
class LocalNet extends BaseNet {}

// ───── WebRTC (PeerJS). 방장이 별 모양으로 중계한다.
const PEER_PREFIX = 'okssang-snipe-v1-';
class PeerNet extends BaseNet {
  constructor() { super(); this.conns = new Map(); this.dirty = {}; this.relay = {}; this.timer = setInterval(() => this.flush(), 40); }
  static opts() {
    const q = new URLSearchParams(location.search).get('peer');   // 자체 서버를 쓸 때: ?peer=호스트:포트
    if (!q) return {};
    const [host, port] = q.split(':');
    return { host, port: +port || 9000, path: '/' };
  }
  static create() {
    return new Promise((ok, no) => {
      let tries = 0;
      const attempt = () => {
        const n = new PeerNet(), code = newCode();
        const peer = n.peer = new Peer(PEER_PREFIX + code, PeerNet.opts());
        const to = setTimeout(() => { n.close(); no(new Error('연결 서버가 응답하지 않아요. 인터넷 연결을 확인해 주세요.')); }, 12000);
        peer.on('open', id => { if (n.ready) return; clearTimeout(to); n.id = n.hostId = id; n.code = code; n.ready = true; n.keepAlive(); ok(n); });
        peer.on('error', e => {
          if (n.ready) return;
          clearTimeout(to); n.close();
          if (e.type === 'unavailable-id' && tries++ < 5) attempt();
          else no(new Error('방을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
        });
        peer.on('connection', c => n.accept(c));
      };
      attempt();
    });
  }
  static join(code) {
    return new Promise((ok, no) => {
      const n = new PeerNet(); n.host = false; n.code = code; n.hostId = PEER_PREFIX + code;
      const peer = n.peer = new Peer(PeerNet.opts());
      const fail = (m, gone) => { clearTimeout(to); if (!n.ready) { n.close(); no(Object.assign(new Error(m), { gone })); } };
      const to = setTimeout(() => fail('방에 연결하지 못했어요. 코드를 확인하거나 다른 네트워크에서 시도해 주세요.'), 15000);
      peer.on('error', e => e.type === 'peer-unavailable' ? fail('그 코드의 방이 없어요.', true) : fail('방에 연결하지 못했어요.'));
      peer.on('open', id => {
        n.id = id;
        const c = peer.connect(n.hostId, { reliable: true, serialization: 'json' });
        c.on('open', () => { clearTimeout(to); n.ready = true; n.conns.set(n.hostId, c); ok(n); });
        c.on('data', d => n.fromHost(d));
        c.on('close', () => n.end('방장과 연결이 끊겼어요.'));
        c.on('iceStateChanged', s => { if (s === 'failed') n.end('방장과 연결이 끊겼어요.'); });
      });
    });
  }
  // 방장 전용: 링크를 보내려고 다른 앱에 다녀와도 같은 코드로 손님을 계속 받는다
  keepAlive() {
    const p = this.peer; let hid = 0;
    this.alive = setInterval(() => { if (!this.dead && p.disconnected && !p.destroyed) try { p.reconnect(); } catch { /* 다음 번에 다시 */ } }, 2000);
    this.vis = () => {   // 오래 멈춰 있던 소켓은 열린 척하므로 새로 연결한다
      if (document.hidden) hid = Date.now(); else if (hid && Date.now() - hid > 8000 && !p.destroyed && !p.disconnected) p.disconnect();
    };
    document.addEventListener('visibilitychange', this.vis);
  }
  accept(c) {
    c.on('open', () => {
      this.conns.set(c.peer, c); this.recv(c.peer, {});
      const all = { [this.id]: this.me };
      for (const [id, p] of this.peers) all[id] = p.st;
      c.send({ a: all });
    });
    c.on('data', d => { if (d && d.u && this.conns.has(c.peer)) { this.recv(c.peer, d.u); this.relay[c.peer] = Object.assign(this.relay[c.peer] || {}, d.u); } });
    const bye = () => this.bye(c.peer);
    c.on('close', bye); c.on('error', bye);
    c.on('iceStateChanged', s => { if (s === 'failed') bye(); });
  }
  bye(id) {
    const c = this.conns.get(id); if (!c) return; this.conns.delete(id); try { c.close(); } catch { /* 이미 닫힘 */ }
    this.drop(id); for (const o of this.conns.values()) o.send({ x: id });
  }
  fromHost(d) {
    this.heard = performance.now(); if (!d || typeof d !== 'object') return;
    if (d.a) for (const id in d.a) if (id !== this.id) this.recv(id, d.a[id]);
    if (typeof d.x === 'string') this.drop(d.x);
  }
  set(patch) { Object.assign(this.me, patch); Object.assign(this.dirty, patch); }
  flush() {
    const now = performance.now(), gap = now - (this.lastFlush ?? now); this.lastFlush = now;
    if (this.dead || !this.conns.size) { this.dirty = {}; return; }
    // 조용히 끊긴 상대를 찾는다. 내 화면이 잠깐 멈췄던 경우는 시간을 다시 잰다
    if (gap > 2500) { this.heard = now; for (const p of this.peers.values()) p.at = now; }
    if (this.host) { for (const id of [...this.conns.keys()]) if (now - (this.peers.get(id)?.at ?? now) > 10000) this.bye(id); }
    else if (now - (this.heard ??= now) > 12000) return this.end('방장과 연결이 끊겼어요.');
    if (now - (this.beat || 0) > 1000) { this.beat = now; this.dirty.hb = (this.dirty.hb || 0) + 1; }
    const mine = Object.keys(this.dirty).length ? this.dirty : null; this.dirty = {};
    if (!this.host) { if (mine) this.conns.get(this.hostId)?.send({ u: mine }); return; }
    const rel = this.relay; this.relay = {}; if (mine) rel[this.id] = mine;
    if (!Object.keys(rel).length) return;
    for (const [id, c] of this.conns) {
      const { [id]: _, ...rest } = rel;
      if (c.open && Object.keys(rest).length) c.send({ a: rest });
    }
  }
  close() { this.dead = true; clearInterval(this.timer); clearInterval(this.alive); document.removeEventListener('visibilitychange', this.vis); try { this.peer?.destroy(); } catch { /* 이미 닫힘 */ } }
}

// ───── claude.ai에 게시된 페이지 안에서 쓰는 연결
class RoomNet extends BaseNet {
  static async open(lobby, code, host) {
    const n = new RoomNet(); n.host = host; n.code = code;
    const r = n.room = await lobby.join('g-' + code).catch(e => { throw new Error(/not_granted|not_permitted|revoked/.test(e?.code) ? (Online.kind = 'none', Online.blocked()) : '연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); });
    n.offs = [
      r.onPeers(ch => n.sync(ch), () => n.end('연결이 끊겼어요.')),
      r.onConnection(on => { n.up = on; if (!on) { clearTimeout(n.down); n.down = setTimeout(() => { if (!n.up) n.end('인터넷 연결이 끊겼어요.'); }, 9000); } }),
    ];
    if (host) await r.presence({ host: 1 });
    else await r.presence({ hello: 1 });
    const t0 = performance.now();
    while (performance.now() - t0 < 9000) {
      const me = r.peers().find(p => p.isMe && p.sameTab);
      if (me) n.id = me.peer;
      if (me && host) { n.hostId = n.id; n.sync({ peers: r.peers(), left: [] }); return n; }
      const h = r.peers().find(p => p.presence.host === 1 && !p.sameTab);
      if (me && h) { n.hostId = h.peer; n.sync({ peers: r.peers(), left: [] }); return n; }
      await new Promise(f => setTimeout(f, 120));
    }
    n.close();
    throw new Error(host ? '방을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.' : '그 코드의 방이 없어요.');
  }
  sync(ch) {
    if (this.dead) return;
    for (const p of ch.peers) if (!p.sameTab && p.kind === 'viewer') {
      const old = this.peers.get(p.peer);
      if (!old || old.st !== p.presence) this.recv(p.peer, p.presence, true);
    }
    for (const p of ch.left) {
      if (p.peer === this.hostId && !this.host) return this.end('방장이 나갔어요.');
      this.drop(p.peer);
    }
  }
  set(patch) { Object.assign(this.me, patch); if (!this.dead) this.room.presence(patch).catch(() => {}); }
  close() { this.dead = true; clearTimeout(this.down); this.offs?.forEach(f => f()); this.room?.leave().catch(() => {}); }
}

// 어느 방식으로 접속할지 고르는 창구
const Online = {
  lobby: null, kind: 'peer',
  async init() {
    if (!window.claude?.use) return;
    this.kind = 'room-wait';
    this.lobby = await window.claude.use('room').catch(() => null);
    this.kind = this.lobby ? 'room' : 'none';
    UI.onlineReady();
  },
  blocked() { return this.kind === 'room-wait' ? '온라인 연결을 준비하는 중이에요. 잠시 뒤 다시 눌러 주세요.' : 'claude.ai 공개 링크에서는 친구와 연결할 수 없어요. 이 페이지에 직접 초대받은 계정으로 로그인하거나, 봇과 연습을 해 보세요.'; },
  async create() {
    if (this.kind === 'room') return RoomNet.open(this.lobby, newCode(), true);
    if (this.kind === 'peer') return PeerNet.create();
    throw new Error(this.blocked());
  },
  async join(code) {
    if (this.kind === 'room') return RoomNet.open(this.lobby, code, false);
    if (this.kind === 'peer') return PeerNet.join(code);
    throw new Error(this.blocked());
  },
  // 같은 페이지를 연 사람들에게 열린 방을 알린다
  advertise(info) { this.lobby?.presence({ open: info }).catch(() => {}); },
};
