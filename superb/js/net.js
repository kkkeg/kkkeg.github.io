// Phone against phone. The room's host runs the fight; the guest sends its controls and draws
// what the host reports. `ctl` is ordered and reliable (inputs, events), `st` is fast and lossy (positions).
const ONE_TRY = /webrtc|negotiation|connection-closed/; // one failed attempt, not the end of the search
const Net = {
  get gap() { return this.ctl && this.ctl.relay ? 75 : 30; },
  repAt: 0, on: false, host: false, lost: true, away: false, code: '', rtt: 0, heard: 0, snapAt: 0, seq: 0, seen: 0, pick: [null, null], again: [false, false], inp: { x: 0, y: 0, g: false }, jumpAt: -9, sent: '',
  ID: 'supersteelb-fight24-', ok: typeof RTCPeerConnection === 'function' && typeof Peer === 'function',

  // ---- Lobby ----
  open() { Snd.init(); S.mode = 'online'; screen('online'); this.lobby(true); if (!this.ok) this.say('이 화면에서는 폰끼리 연결할 수 없습니다. 크롬이나 사파리에서 직접 열어 주세요.'); },
  lobby(menu) { $('oMenu').hidden = !menu; $('oRoom').hidden = menu; this.say(''); }, say(t) { $('oText').textContent = t; },
  link() { return /^https?:$/.test(location.protocol) ? location.href.split('#')[0] + '#r' + this.code : ''; },
  make(code) {
    if (!this.ok) return; this.close(); let kept; try { kept = JSON.parse(sessionStorage.getItem('sbRoom')); } catch { } const fresh = String(Math.floor(1e5 + Math.random() * 9e5)); this.code = code || (kept && Date.now() - kept.t < 6e5 ? kept.c : fresh); try { sessionStorage.setItem('sbRoom', JSON.stringify({ c: this.code, t: Date.now() })); } catch { } this.host = true; this.lobby(false); $('oCode').textContent = this.code; $('oInvite').hidden = false; this.say('방을 여는 중입니다');
    const p = this.peer = new Peer(this.ID + this.code, this.opts()); this.byway(() => Relay.host(this.code, () => !this.on, c => this.attach(c))); this.wakeful();
    p.on('open', () => { try { sessionStorage.setItem('sbRoom', JSON.stringify({ c: this.code, t: Date.now() })); } catch { } if (!this.on) this.waiting(); });
    p.on('connection', c => { if (this.on) { c.on('open', () => { c.send({ c: 'full' }); setTimeout(() => c.close(), 500); }); return; } const old = this.ctl; this.attach(c); if (old) old.close(); });
    p.on('error', e => { if (p !== this.peer || this.on) return; if (e.type === 'unavailable-id') { if (kept && kept.c === this.code) { this.waiting(); this.reT = setTimeout(() => { if (p === this.peer && !this.on) this.make(this.code); }, 6000); } else this.make(fresh); } else if (e.type !== 'peer-unavailable' && !ONE_TRY.test(e.type)) this.trouble(e); });
    p.on('disconnected', () => this.revive(p));
  },
  join(code) {
    if (!this.ok) return; code = String(code).replace(/\D/g, ''); if (code.length !== 6) { this.say('방 번호 여섯 자리를 입력해 주세요.'); return; } this.close(); this.code = code; this.host = false; this.lobby(false); $('oCode').textContent = code; $('oInvite').hidden = true; this.say('방을 찾는 중입니다'); this.tries = 0;
    const born = performance.now(); clearInterval(this.watch); this.watch = setInterval(() => { if (this.on || p !== this.peer) { clearInterval(this.watch); return; } const q = performance.now() - born; if (q > 24e3) this.say('아직 친구 폰에 닿지 못했습니다. 방 만든 친구가 다른 앱이 아닌 이 게임 화면을 켜 두고 있는지, 방 번호가 맞는지 확인해 주세요. 계속 찾고 있습니다.'); else if (q > 7e3 && !this.absent) this.say('바로 닿지 않아 중계 서버를 거쳐 잇는 중입니다'); }, 1000); this.absent = false; this.wakeful();
    const p = this.peer = new Peer(this.opts()), dial = () => { if (p !== this.peer || this.on || p.destroyed) return; if (p.disconnected) this.revive(p); if (++this.tries > 200) { this.fail(); return; } const c = p.connect(this.ID + code, { reliable: true, serialization: 'json' }); if (!c) return; const old = this.ctl; this.ctl = null; old && old.close(); this.attach(c); clearTimeout(this.redial); this.redial = setTimeout(dial, 12000); };
    this.later = setTimeout(() => { if (p === this.peer && !this.on) this.byway(() => Relay.guest(code, c => { if (p === this.peer && !this.on) { const old = this.ctl; this.attach(c); if (old) old.close(); } }, () => { if (p === this.peer && !this.on) { this.fail(); this.say('이미 두 명이 대전 중인 방입니다.'); } })); }, globalThis.RELAY_AFTER ?? 3500);
    p.on('open', () => { if (!this.on && !this.tries) dial(); }); p.on('disconnected', () => this.revive(p));
    p.on('error', e => { if (p !== this.peer || this.on) return; if (e.type === 'peer-unavailable') { this.absent = true; this.say('아직 방이 열려 있지 않습니다. 방 만든 친구가 게임 화면을 켜 두면 자동으로 들어갑니다.'); clearTimeout(this.redial); this.redial = setTimeout(dial, 2500); } else if (!ONE_TRY.test(e.type)) this.trouble(e); });
  },
  // A second way in, through a broker, stays open beside the direct one until the game starts.
  byway(f) { if (this.road) this.road.stop(); try { this.road = f(); } catch { this.road = null; } },
  // The meeting server is out of reach: go on as long as the broker may still answer.
  trouble(e) { const p = this.peer; clearTimeout(this.giveUp); this.giveUp = setTimeout(() => { if (p === this.peer && !this.on && !(this.road && this.road.up)) this.fail(e); }, 9000); if (this.host) this.waiting(); },
  waiting() { this.say(this.link() ? '초대 링크를 보낸 뒤 꼭 이 화면으로 돌아와 켜 두세요. 친구가 들어오면 바로 시작됩니다.' : '친구에게 방 번호를 알려 준 뒤 꼭 이 화면으로 돌아와 켜 두세요. 친구가 번호를 넣으면 바로 시작됩니다.'); },
  async wakeful() { try { if (!this.lamp || this.lamp.released) this.lamp = await navigator.wakeLock.request('screen'); } catch { } },
  opts() { return { debug: 0, ...(globalThis.PEER_OPTS || {}) }; },
  revive(p) { if (p !== this.peer || p.destroyed || this.on) return; clearTimeout(this.reT); this.reT = setTimeout(() => { if (p === this.peer && p.disconnected && !p.destroyed && !document.hidden) try { p.reconnect(); } catch { } }, 800); },
  fail(e) { this.close(); this.lobby(true); this.say(e && /network|server|socket/.test(e.type) ? '연결 서버에 닿지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.' : e && e.type === 'browser-incompatible' ? '이 브라우저는 폰끼리 연결을 지원하지 않습니다. 크롬이나 사파리로 열어 주세요.' : '친구와 연결하지 못했습니다. 방 번호를 확인하고, 둘 다 같은 와이파이에서 다시 시도해 보세요.'); },
  attach(c) {
    this.ctl = c;
    if (c.relay) { this.st = c.state; c.on('data', m => { if (this.ctl !== c) return; try { if (m && m.c === 'st') { if (!this.host) this.snap(JSON.parse(m.s)); } else this.hear(m); } catch (e) { console.warn(e); } }); this.start(); return; }
    c.on('open', () => { if (this.ctl !== c || this.on || this.road && this.road.near) return; clearTimeout(this.redial); const ch = this.st = c.peerConnection.createDataChannel('st', { negotiated: true, id: 200, ordered: false, maxRetransmits: 0 }); ch.onmessage = e => { try { if (!this.host) this.snap(JSON.parse(e.data)); } catch { } }; this.start(); });
    c.on('data', m => { if (this.ctl !== c) return; try { this.hear(m); } catch (e) { console.warn(e); } }); c.on('close', () => { if (this.ctl === c) { if (this.on) this.gone(); else this.ctl = null; } }); c.on('error', () => { });
  },
  start() { this.on = true; clearTimeout(this.redial); clearTimeout(this.later); clearTimeout(this.giveUp); clearInterval(this.watch); if (!this.ctl.relay && this.road) { this.road.stop(); this.road = null; } this.away = false; this.heard = performance.now(); S.me = this.host ? 0 : 1; S.ep = 0; this.seen = 0; clearInterval(this.beat); this.beat = setInterval(() => { this.send({ c: 'ping', t: performance.now() }); const q = performance.now() - this.heard; if (q > (this.away ? 9e4 : 15e3)) this.gone(); }, 1000); this.choose(); },
  choose() { this.pick = [null, null]; this.again = [false, false]; select('online'); },
  close() { clearInterval(this.beat); clearInterval(this.watch); for (const t of ['redial', 'reT', 'later', 'giveUp']) clearTimeout(this[t]); const p = this.peer, c = this.ctl, w = this.road; this.road = null; try { this.lamp && this.lamp.release(); } catch { } this.lamp = null; this.on = false; this.ctl = this.st = this.peer = null; this.away = false; S.me = 0; note(''); $('pause').hidden = true; if (c) try { c.send({ c: 'bye' }); } catch { } if (w) w.stop(); if (c && c.relay) c.close(); if (p) setTimeout(() => p.destroy(), 300); },
  gone() { if (!this.on) return; this.close(); try { sessionStorage.removeItem('sbRoom'); } catch { } Snd.music(null); S.mode = 'online'; screen('online'); this.lobby(true); this.say('상대방과 연결이 끊어졌습니다.'); },
  send(m) { const c = this.ctl; if (c && c.open) try { c.send(m); } catch { } },

  // ---- Messages ----
  hear(m) {
    this.heard = performance.now(); if (!m || typeof m !== 'object') return; const me = S.me, you = 1 - me, H = this.host;
    if (m.c === 'ping') this.send({ c: 'pong', t: m.t }); else if (m.c === 'pong') this.rtt = Math.round(performance.now() - m.t);
    else if (m.c === 'full') { this.fail(); this.say('이미 두 명이 대전 중인 방입니다.'); } else if (m.c === 'bye') this.gone();
    else if (m.c === 'away') { this.away = !!m.v; note(this.away ? '상대방이 잠시 화면을 벗어났습니다' : ''); }
    else if (m.c === 'pick' && CH[m.id]) { this.pick[you] = m.id; this.ready(); }
    else if (m.c === 'again') { this.again[you] = true; if (S.mode === 'result') $('rText').textContent = '상대방이 한 판 더 하고 싶어 합니다.'; this.ready(); } else if (m.c === 'choose') { if (S.mode === 'result' || S.mode === 'select') this.choose(); }
    else if (m.c === 'in' && H) { const c = v => clamp(Math.round(+v || 0), -1, 1); this.inp = { x: c(m.x), y: c(m.y), g: !!m.g }; if (m.y < 0) this.jumpAt = performance.now(); }
    else if (m.c === 'act' && H && S.mode === 'fight' && 'absug'.includes(m.k)) press(F.p[1], m.k, clamp(+m.x || 0, -1, 1), clamp(+m.y || 0, -1, 1)); else if (m.c === 'dash' && H && active()) dash(F.p[1], m.d > 0 ? 1 : -1);
    else if (m.c === 'ev' && !H) for (const [n, ...a] of m.l) { const o = WIRE[n]; if (o) o[n.replace('UI.', '')](...a.map(v => v && v.p !== undefined ? F.p[v.p ? 1 : 0] : v)); }
  },
  choice(id) { this.pick[S.me] = id; this.send({ c: 'pick', id }); $('who').textContent = '상대방이 고르는 중입니다'; $('ok').disabled = true; this.ready(); },
  rematch() { this.again[S.me] = true; this.send({ c: 'again' }); $('rGo').disabled = true; $('rText').textContent = '상대방의 대답을 기다리는 중입니다.'; this.ready(); },
  ready() { if (!this.host) return; if (S.mode === 'select' && this.pick[0] && this.pick[1]) duel(...this.pick); else if (S.mode === 'result' && this.again[0] && this.again[1]) duel(...S.picks); },

  // ---- Fight state, host to guest ----
  flush() { if (this.q.length) { this.send({ c: 'ev', l: this.q }); this.q = []; } }, q: [],
  report() {
    this.flush(); const ch = this.st; if (!ch || ch.readyState !== 'open' || ch.bufferedAmount > 40000 || !['intro', 'fight', 'ko', 'result'].includes(S.mode)) return; const n = v => Math.round(v * 100) / 100;
    ch.send(JSON.stringify([S.ep, ++this.seq, n(S.time), n(F.cine), F.cineBy === F.p[1] ? 1 : 0, n(F.stop), F.slow, n(F.dark), n(F.shake),
      F.p.map(f => [n(f.x), n(f.y), n(f.vx), n(f.vy), f.d, f.st, n(f.t), f.move ? f.move.id : 0, n(f.hp), n(f.ghost), n(f.guard), n(f.meter), n(f.hit), n(Math.min(9, f.gt)), Object.keys(f.hide).join(), f.stun > 0 ? 1 : 0, f.bf ? [f.bf.k, n(f.bf.t)] : 0, f.cs ? [f.cs.k, n(f.cs.t)] : 0, n(f.cdS)]),
      F.ents.filter(e => e.k !== 'none').map(e => { const o = { id: e.id, x: n(e.x), y: n(e.y), vx: n(e.vx), vy: n(e.vy), t: n(e.t), life: n(e.life) }; for (const k of ['k', 'd', 'q', 'w', 'ang', 'col', 'warn', 'spike', 'star', 'beam', 'bolt', 'back']) if (e[k] !== undefined) o[k] = e[k]; return o; })]));
  },
  snap(m) {
    if (m[0] !== S.ep || m[1] <= this.seen || !F.p[1]) return; this.seen = m[1]; this.snapAt = performance.now(); let by; [, , S.time, F.cine, by, F.stop, F.slow, F.dark] = m; F.cineBy = F.p[by ? 1 : 0]; F.shake = Math.max(F.shake, m[8]);
    m[9].forEach((v, i) => { const f = F.p[i], far = Math.abs(v[0] - f.x) + Math.abs(v[1] - f.y) > 170, k = far ? 1 : .55, mv = f.mv[v[7]] || null, fresh = v[5] !== f.st || mv !== f.move; f.x += (v[0] - f.x) * k; f.y = v[1] === 0 ? 0 : f.y + (v[1] - f.y) * k; [, , f.vx, f.vy, f.d, f.st] = v; if (fresh || Math.abs(v[6] - f.t) > .07) f.t = v[6]; if (fresh) f.trail = {}; f.move = mv; if (f.st === 'atk' && !mv) f.st = 'idle'; [f.hp, f.ghost, f.guard, f.meter, f.hit, f.gt] = v.slice(8, 14); f.hide = {}; for (const h of String(v[14]).split(',')) if (h) f.hide[h] = 1; f.bf = v[16] ? { k: v[16][0], t: v[16][1] } : null; f.cs = v[17] ? { k: v[17][0], t: v[17][1] } : null; f.cdS = v[18] || 0; });
    const old = new Map(F.ents.map(e => [e.id, e])); F.ents = m[10].map(e => Object.assign(old.get(e.id) || {}, e));
  },
  // The guest's clock between two reports: carry everything on along its last known course.
  coast(dt) {
    F.clock += dt; if (performance.now() - this.snapAt > 300) dt = 0; if (F.cine > 0) { F.cine -= dt; F.cineBy && pose(F.cineBy, dt); stepParts(dt); return; } if (F.stop > 0) { F.stop -= dt; stepParts(dt * .4); return; } dt *= F.slow;
    for (const f of F.p) { f.t += dt; f.gt += dt; f.hit *= Math.exp(-dt * 13); f.x = clamp(f.x + f.vx * dt, 50 - STAGE_W, STAGE_W - 50); if (f.y < 0 && f.st !== 'held') { f.vy += (f.st === 'fly' ? 2300 : 3150) * dt; f.y = Math.min(0, f.y + f.vy * dt); } if (f.st === 'atk' && dt) attackFx(f); pose(f, dt); } holdOn();
    for (const e of F.ents) { e.t += dt; e.x += (e.vx || 0) * dt; e.y += (e.vy || 0) * dt; if (dt && TRAIL[e.k]) TRAIL[e.k](e); } F.ents = F.ents.filter(e => e.t < e.life + .1); stepParts(dt);
  },
  // Controls of this phone
  steer(v) { if (this.host) return; const s = v.x + ',' + v.y + ',' + v.g; if (s !== this.sent) { this.sent = s; this.send({ c: 'in', ...v }); } },
  tick(now) { if (!this.on) return; if (['intro', 'fight', 'ko'].includes(S.mode)) { if (!this.away && !this.host && now - this.snapAt > 1500) note('연결을 기다리는 중입니다'); else if (!this.away) note(''); $('ping').textContent = this.rtt ? (this.ctl && this.ctl.relay ? '중계 ' : '지연 ') + this.rtt + 'ms' : ''; } },
};
let noteNow = ''; function note(t) { if (t === noteNow) return; noteNow = t; $('note').textContent = t; $('note').hidden = !t; }
function duel(a, b) { S.picks = [a, b]; Net.again = [false, false]; match(); }

// Everything the host shows or plays once is repeated on the guest. Nested calls travel with the outer one.
const WIRE = {}; let nest = 0;
function wire(o, names, pre = '') { for (const n of names) { const fn = o[n]; WIRE[pre + n] = o; o[n] = function (...a) { if (Net.on && Net.host && !nest) Net.q.push([pre + n, ...a.map(v => v === F.p[0] ? { p: 0 } : v === F.p[1] ? { p: 1 } : v)]); nest++; try { return fn.apply(this, a); } finally { nest--; } }; } }
wire(window, ['sfx', 'splash', 'smash', 'impact', 'burst', 'dustAt', 'blast', 'flash', 'flameFx', 'blinkFx', 'guardFx', 'airRing', 'duel', 'round', 'beginFight', 'timeUp', 'endRound', 'big', 'hudStart']); wire(UI, ['tag', 'combo', 'cutin', 'ko', 'explain'], 'UI.');
document.addEventListener('visibilitychange', () => { if (Net.on) Net.send({ c: 'away', v: document.hidden }); else if (!document.hidden && Net.peer && Net.peer.disconnected) Net.revive(Net.peer); if (!document.hidden && Net.peer) { if (Net.road) Net.road.wake(); Net.wakeful(); } });
addEventListener('pagehide', () => { if (Net.on) Net.send({ c: 'away', v: true }); });

if (typeof Peer !== 'function') $('mOnline').hidden = true;
$('mOnline').onclick = () => Net.open(); $('oMake').onclick = () => Net.make(); $('oBack').onclick = () => { Net.close(); title(); }; $('oCancel').onclick = () => { Net.close(); Net.lobby(true); };
$('oForm').onsubmit = e => { e.preventDefault(); Snd.init(); $('oInput').blur(); Net.join($('oInput').value); };
$('oInvite').onclick = async () => {
  const url = Net.link(), text = `초강철 B 마왕 대격투 한 판 하자! 방 번호 ${Net.code}`, all = url ? text + '\n' + url : text; if (navigator.share) { try { await navigator.share(url ? { text, url } : { text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  let done = false; try { await navigator.clipboard.writeText(all); done = true; } catch { const t = document.createElement('textarea'); t.value = all; document.body.append(t); t.select(); try { done = document.execCommand('copy'); } catch { } t.remove(); } Net.say(done ? '초대 글을 복사했습니다. 카카오톡이나 문자에 붙여 넣어 보내세요.' : '복사하지 못했습니다. 방 번호를 직접 알려 주세요.');
};
function invited() { const m = /^#r(\d{6})$/.exec(location.hash); if (!m) return; Net.open(); $('oInput').value = m[1]; if (Net.ok) Net.say('초대받은 방입니다. 들어가기를 누르면 바로 연결됩니다.'); history.replaceState(null, '', location.href.split('#')[0]); } addEventListener('hashchange', () => { if (S.mode === 'title' || S.mode === 'online') invited(); });
