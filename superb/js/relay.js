// The way round when two phones cannot reach each other directly (two mobile networks, strict wifi):
// both talk to a public message broker (MQTT over a secure web socket) that passes the moves on.
const Relay = (() => {
  const HOSTS = globalThis.RELAY_HOSTS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  const enc = new TextEncoder(), dec = new TextDecoder(), rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(36).padStart(2, '0')).join('');
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (type, ...parts) => { const n = parts.reduce((s, p) => s + p.length, 0), len = []; let r = n; do { let d = r % 128; r = r >> 7; if (r) d |= 128; len.push(d); } while (r); const out = new Uint8Array(1 + len.length + n); out[0] = type; out.set(len, 1); let at = 1 + len.length; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

  // One broker: keeps itself connected until stop().
  function line(url, topics, hear) {
    let ws, up = false, dead = false, buf = new Uint8Array(0), beat, again, id = 1;
    const put = (...a) => { try { ws.send(packet(...a)); return true; } catch { return false; } };
    const dial = () => {
      if (dead) return; clearTimeout(again); buf = new Uint8Array(0); try { ws = new WebSocket(url, 'mqtt'); } catch { return; } const me = ws, slow = setTimeout(() => me.close(), 9000); ws.binaryType = 'arraybuffer';
      ws.onopen = () => put(0x10, str('MQTT'), [4, 2, 0, 50], str('ssb' + rnd()));
      ws.onmessage = e => { if (me !== ws || dead) return; const d = new Uint8Array(e.data), b = new Uint8Array(buf.length + d.length); b.set(buf); b.set(d, buf.length); buf = b; read(slow); };
      ws.onclose = () => { clearTimeout(slow); if (me !== ws) return; up = false; clearInterval(beat); if (!dead) again = setTimeout(dial, 1500); }; ws.onerror = () => { };
    };
    const read = slow => {
      for (;;) {
        let i = 1, n = 0, m = 1, d; do { if (i >= buf.length || i > 4) return; d = buf[i++]; n += (d & 127) * m; m *= 128; } while (d & 128); if (buf.length < i + n) return;
        const type = buf[0] >> 4, b = buf.slice(i, i + n); buf = buf.slice(i + n);
        if (type === 2) { if (b[1]) { ws.close(); return; } clearTimeout(slow); up = true; for (const t of topics) sub(t); clearInterval(beat); beat = setInterval(() => put(0xc0), 25000); }
        else if (type === 3) { const l = b[0] * 256 + b[1]; try { hear(dec.decode(b.slice(2, 2 + l)), JSON.parse(dec.decode(b.slice(2 + l))), api); } catch (e) { console.warn(e); } }
      }
    };
    const sub = t => { id = id % 65000 + 1; put(0x82, [id >> 8, id & 255], str(t), [0]); };
    const api = { kick() { ws.close(); }, get up() { return up; }, get busy() { return ws ? ws.bufferedAmount : 0; }, say: (t, m) => up && put(0x30, str(t), enc.encode(JSON.stringify(m))), listen(t) { if (!topics.includes(t)) { topics.push(t); if (up) sub(t); } }, wake() { if (!dead && (!ws || ws.readyState > 1)) dial(); }, stop() { dead = true; clearTimeout(again); clearInterval(beat); const w = ws; setTimeout(() => { try { w && w.close(); } catch { } }, 400); } };
    dial(); return api;
  }

  // Behaves like a direct connection: open, send, close, on('data' | 'close').
  function pipe(l, to) { const on = {}; const c = { relay: true, open: true, line: l, on(k, f) { on[k] = f; }, emit(k, v) { on[k] && on[k](v); }, send(m) { l.say(to, m); }, close() { c.open = false; }, get state() { return { get readyState() { return c.open && l.up ? 'open' : 'closed'; }, get bufferedAmount() { return l.busy > 6000 ? 1e6 : 0; }, send(s) { l.say(to, { c: 'st', s }); } }; } }; return c; }

  // The room's side: answers whoever knocks. free(sid) says whether the seat is empty, take(pipe) starts the game.
  function host(room, free, take) {
    const base = 'supersteelb22/' + room + '/', pipes = {};
    const lines = HOSTS.map(u => line(u, [base + 'door'], (t, m, l) => {
      if (t === base + 'door') { const s = String(m.sid || ''); if (!/^[a-z0-9]{12,40}$/.test(s)) return; if (!pipes[s] && !free()) { l.say(base + s + '/g', { hs: 'full' }); return; } l.listen(base + s + '/h'); l.say(base + s + '/g', { hs: 'hi' }); return; }
      const s = t.slice(base.length, -2); if (m.hs === 'go') { if (pipes[s]) { if (pipes[s].line === l) l.say(base + s + '/g', { hs: 'ok' }); return; } if (!free()) { l.say(base + s + '/g', { hs: 'full' }); return; } const c = pipes[s] = pipe(l, base + s + '/g'); l.say(base + s + '/g', { hs: 'ok' }); take(c); }
      else if (pipes[s] && pipes[s].open && pipes[s].line === l) pipes[s].emit('data', m);
    }));
    return { get up() { return lines.some(l => l.up); }, wake() { lines.forEach(l => l.wake()); }, stop() { lines.forEach(l => l.stop()); } };
  }

  // The friend's side: knocks on every broker and keeps the first one that answers.
  function guest(room, take, full) {
    const base = 'supersteelb22/' + room + '/', sid = rnd(), me = base + sid + '/g', to = base + sid + '/h'; let won = null, c = null, over = false;
    const lines = HOSTS.map(u => line(u, [me], (t, m, l) => {
      if (over) return; if (m.hs === 'full') { if (!c) { over = true; full(); } } else if (m.hs === 'hi') { if (!won) won = l; if (won === l && !c) l.say(to, { hs: 'go' }); }
      else if (m.hs === 'ok') { if (won === l && !c) { c = pipe(l, to); lines.forEach(x => x !== l && x.stop()); clearInterval(knock); take(c); } } else if (c && c.open && won === l) c.emit('data', m);
    }));
    let n = 0; const knock = setInterval(() => { if (won && ++n % 6 === 0) won = null; lines.forEach(l => won ? l === won && l.say(to, { hs: 'go' }) : l.say(base + 'door', { sid })); }, 900);
    return { get up() { return lines.some(l => l.up); }, wake() { lines.forEach(l => l.wake()); }, get near() { return !!won && !c && !over; }, stop() { over = true; clearInterval(knock); lines.forEach(l => l.stop()); } };
  }
  return { host, guest };
})();
