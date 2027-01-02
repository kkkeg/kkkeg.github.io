// A small reliable link between friends on top of the page's live room.
// Everything travels as presence (any visitor may set it): latest state wins, and one-off
// events sit in a numbered queue until every friend has acknowledged them.
let asked; export const lobby = () => asked ||= (async () => { try { return (await window.claude?.use?.('room')) || null; } catch { return null; } })();
import { KEEP, SHUT } from './link.js';
const enc = new TextEncoder(), size = o => enc.encode(JSON.stringify(o)).length, LIMIT = 3800;
export const r2 = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v;

export class Session {
  constructor(room, hostPeer) { Object.assign(this, { room, hostPeer, q: [], seq: Math.max(0, Math.floor((Date.now() - 1798e9) / 50)) /* goes on rising after a reload */, seen: new Map(), state: {}, acc: 0, beat: 0, t: 0, closed: false, onEvent() { }, onLost() { } }); }
  get me() { return this.room.peers().find(p => p.sameTab)?.peer || ''; }
  get host() { return !this.hostPeer || this.hostPeer === this.me; }
  // Friends who are here. Someone in another app keeps their place for a few minutes; away() tells who that is.
  friends() { return [...this.seen.values()].filter(s => s.quiet < (s.d?.z === 2 ? SHUT : KEEP)); }
  away(s) { return !s || !!s.d?.z || s.quiet > 3; }
  sleep(z) { this.state.z = z; if (this.closed) return; this.room.presence({ z, b: this.beat = (this.beat + 1) % 1e6 }).catch(() => { }); this.room.flush?.(); }
  send(to, type, ...args) { this.q.push({ n: ++this.seq, t: this.t, e: [this.seq, to ? to.slice(0, 5) : 0, type, ...args.map(r2)] }); if (this.q.length > 240) this.q.shift(); }
  tick(dt) {
    if (this.closed) return; this.t += dt; const me = this.me, acks = {};
    for (const p of this.room.peers()) {
      if (p.sameTab || p.kind !== 'viewer') continue; const d = p.presence; if (d?.bye) { if (p.peer === this.hostPeer) this.bye = true; this.seen.delete(p.peer); continue; } if (!d || typeof d.b !== 'number') continue;
      let s = this.seen.get(p.peer); const ev = Array.isArray(d.e) ? d.e : [];
      if (!s) { s = { peer: p.peer, last: ev.reduce((m, e) => Math.max(m, +e?.[0] || 0), 0), quiet: 0, beat: -1 }; this.seen.set(p.peer, s); }
      s.quiet += dt; s.d = d; if (d.b !== s.beat) { s.beat = d.b; s.quiet = 0; s.fresh = true; }
      for (const e of ev) { if (!Array.isArray(e) || !(e[0] > s.last)) continue; s.last = e[0]; if (e[1] && e[1] !== me.slice(0, 5)) continue; try { this.onEvent(s, e[2], e.slice(3)); } catch (x) { console.warn('event', e[2], x); } if (this.closed) return; }
      acks[p.peer] = s.last;
    }
    for (const [k, s] of this.seen) if (!(k in acks)) { acks[k] = s.last; s.quiet += dt; s.out = (s.out || 0) + dt; if (s.out > (this.room.sure ? .3 : s.d?.z === 2 ? SHUT : KEEP)) this.seen.delete(k); } else s.out = 0; // a phone in another app drops off the list and comes back
    this.acc += dt; if (this.acc < .066) return; this.acc = 0;
    const all = this.friends(); this.q = this.q.filter(o => this.t - o.t < 4 && (!all.length || all.some(s => !((s.d.a?.[me] || 0) >= o.n))));
    const out = { z: 0, bye: 0, ...this.state, a: acks, b: this.beat = (this.beat + 1) % 1e6 }; let left = LIMIT - size(out); const e = []; for (const o of this.q) { const z = o.z ||= size(o.e) + 1; if ((left -= z) < 0) break; e.push(o.e); } out.e = e;
    this.bytes = Math.max(this.bytes || 0, LIMIT - Math.max(0, left)); this.room.presence(out).catch(() => { });
  }
  close() { if (this.closed) return; this.closed = true; const go = () => this.room.leave?.().catch(() => { }); if (this.room.sure) return go(); this.room.presence({ bye: 1 }).catch(() => { }); setTimeout(go, 250); }
}
