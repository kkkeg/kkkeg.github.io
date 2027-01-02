'use strict';
/* 친구 휴대폰끼리 잇기. 먼저 직접 연결(PeerJS)을 해 보고, 안 되면 중계 서버(relay.js)로 돌아가요. */
window.Net = (() => {
  const ID = 'teacher-sneak-v1-', LETTERS = 'abcdefghjkmnpqrstuvwxyz', SIZE = 5;
  const opts = () => window.PEER_OPTS || {};
  const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(SIZE)), n => LETTERS[n % LETTERS.length]).join('');
  const clean = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, SIZE);
  // 직접 연결이든 중계든 똑같이 쓰게 감싸기
  const wrap = c => ({
    relay: !!c.relay,
    on: (k, f) => c.on(k, f),
    send(m) { try { if (c.open) c.send(m); } catch (e) {} },
    get busy() { return c.relay ? c.line.busy > 6000 : ((c.dataChannel && c.dataChannel.bufferedAmount) || 0) > 60000; },
    close() { try { c.close(); } catch (e) {} },
  });

  function host({ ready, join }) {
    let peer, relay, code, told = false, dead = false, tries = 0, hid = 0;
    const tell = () => { if (!told && !dead) { told = true; ready(code); } };
    const openRelay = () => { if (!relay && !dead) relay = Relay.host(code, () => true, c => join(wrap(c))); };
    const start = () => {
      code = newCode(); const p = peer = new Peer(ID + code, opts());
      p.on('open', () => { if (p === peer) { openRelay(); tell(); } });
      p.on('error', e => { if (e.type === 'unavailable-id' && !told && !relay && tries++ < 5) { p.destroy(); start(); } });
      p.on('connection', c => c.on('open', () => join(wrap(c))));
    };
    start(); setTimeout(openRelay, 4000);
    // 카톡에 링크를 보내고 돌아와도 같은 코드로 계속 받기
    const alive = setInterval(() => { if (relay && relay.up) tell(); if (peer.disconnected && !peer.destroyed) try { peer.reconnect(); } catch (e) {} }, 1000);
    const vis = () => { if (document.hidden) hid = Date.now(); else { if (relay) relay.wake(); if (hid && Date.now() - hid > 8000 && !peer.destroyed && !peer.disconnected) peer.disconnect(); } };
    document.addEventListener('visibilitychange', vis);
    return { stop() { dead = true; clearInterval(alive); document.removeEventListener('visibilitychange', vis); if (relay) relay.stop(); peer.destroy(); } };
  }

  function join(code, open) {
    let peer, relay, over = false, redial, again;
    const quit = keep => { over = true; clearInterval(redial); clearTimeout(again); clearTimeout(later); if (relay && keep !== 'relay') relay.stop(); if (peer && keep !== 'peer') peer.destroy(); };
    const win = (c, how) => { if (over) { try { c.close(); } catch (e) {} return; } quit(how); open(wrap(c)); };
    const start = () => {
      const p = peer = new Peer(opts());
      const dial = () => { if (over || p !== peer || !p.open) return; const c = p.connect(ID + code, { reliable: true, serialization: 'json' }); if (c) c.on('open', () => win(c, 'peer')); };
      p.on('open', dial); clearInterval(redial); redial = setInterval(dial, 5000);
      p.on('error', e => { if (over || e.type === 'peer-unavailable') return; clearTimeout(again); again = setTimeout(() => { if (!over) { p.destroy(); start(); } }, 3000); });
    };
    const later = setTimeout(() => { if (!over) relay = Relay.guest(code, c => win(c, 'relay'), () => {}); }, window.RELAY_AFTER ?? 3500);
    start();
    return { stop: () => quit() };
  }
  return { host, join, clean, SIZE };
})();
