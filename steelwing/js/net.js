// A small reliable link between friends on top of the page's live room.
// Everything travels as presence (any visitor may set it): latest state wins, and one-off
// events sit in a numbered queue until every friend has acknowledged them.
let asked; export const lobby = () => asked ||= (async () => { try { return (await window.claude?.use?.('room')) || null; } catch { return null; } })();
const enc = new TextEncoder(), size = o => enc.encode(JSON.stringify(o)).length, LIMIT = 3800;
export const r2 = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v;

export class Session {
  constructor(room, hostPeer) { Object.assign(this, { room, hostPeer, q: [], seq: 0, seen: new Map(), state: {}, acc: 0, beat: 0, t: 0, closed: false, onEvent() { }, onLost() { } }); }
  get me() { return this.room.peers().find(p => p.sameTab)?.peer || ''; }
  get host() { return !this.hostPeer || this.hostPeer === this.me; }
  // friends who are here and still talking; a frozen tab drops out after `patience` seconds
  friends() { return [...this.seen.values()].filter(s => s.quiet < 12); }
  send(to, type, ...args) { this.q.push({ n: ++this.seq, t: this.t, e: [this.seq, to ? to.slice(0, 5) : 0, type, ...args.map(r2)] }); if (this.q.length > 240) this.q.shift(); }
  tick(dt) {
    if (this.closed) return; this.t += dt; const me = this.me, acks = {};
    for (const p of this.room.peers()) {
      if (p.sameTab || p.kind !== 'viewer') continue; const d = p.presence; if (!d || typeof d.b !== 'number') continue;
      let s = this.seen.get(p.peer); const ev = Array.isArray(d.e) ? d.e : [];
      if (!s) { s = { peer: p.peer, last: ev.reduce((m, e) => Math.max(m, +e?.[0] || 0), 0), quiet: 0, beat: -1 }; this.seen.set(p.peer, s); }
      s.quiet += dt; s.d = d; if (d.b !== s.beat) { s.beat = d.b; s.quiet = 0; s.fresh = true; }
      for (const e of ev) { if (!Array.isArray(e) || !(e[0] > s.last)) continue; s.last = e[0]; if (e[1] && e[1] !== me.slice(0, 5)) continue; try { this.onEvent(s, e[2], e.slice(3)); } catch (x) { console.warn('event', e[2], x); } if (this.closed) return; }
      acks[p.peer] = s.last;
    }
    for (const [k, s] of this.seen) if (!(k in acks)) { acks[k] = s.last; s.away = (s.away || 0) + dt; if (s.away > 3) this.seen.delete(k); } else s.away = 0; // short reconnects are normal
    this.acc += dt; if (this.acc < .066) return; this.acc = 0;
    const all = this.friends(); this.q = this.q.filter(o => this.t - o.t < 4 && (!all.length || all.some(s => !((s.d.a?.[me] || 0) >= o.n))));
    const out = { ...this.state, a: acks, b: this.beat = (this.beat + 1) % 1e6 }; let left = LIMIT - size(out); const e = []; for (const o of this.q) { const z = o.z ||= size(o.e) + 1; if ((left -= z) < 0) break; e.push(o.e); } out.e = e;
    this.bytes = Math.max(this.bytes || 0, LIMIT - Math.max(0, left)); this.room.presence(out).catch(() => { });
  }
  close() { if (this.closed) return; this.closed = true; this.room.leave?.().catch(() => { }); }
}
