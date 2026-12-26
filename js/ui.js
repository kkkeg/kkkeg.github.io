'use strict';
// 메뉴·대기실·게임 중 표시
const UI = {
  paused: false, mode: 1,
  init() {
    const nick = $('nick'); nick.value = CFG.name; nick.oninput = () => { CFG.name = nick.value.trim().slice(0, 10); saveCfg(); };
    this.seg($('mode'), v => { this.mode = +v; }); this.mark($('mode'), 1);
    $('create').onclick = () => this.busy('방을 만드는 중…', () => Online.create(), true);
    $('joinForm').onsubmit = e => { e.preventDefault(); this.join($('code').value); };
    this.seg($('solo'), v => { this.name(); Sfx.unlock(); Game.solo(this.mode, +v); }, true);
    $('leave').onclick = $('quit').onclick = $('ovLeave').onclick = () => Game.leave();
    document.querySelectorAll('[data-team]').forEach(b => b.onclick = () => Game.askTeam(+b.dataset.team));
    document.querySelectorAll('#opts .seg').forEach(s => this.seg(s, v => { const k = s.dataset.o; Host.setOpt(k, k === 'wx' ? v : k === 'fill' ? v === '1' : +v); }));
    $('start').onclick = $('again').onclick = () => { Sfx.unlock(); if (Game.net?.host) { Host.start(); Input.lock(); } };
    $('ovLobby').onclick = () => { if (Game.net?.solo) Game.leave(); else Host.toLobby(); };
    $('copy').onclick = () => this.copy();
    $('howBtn').onclick = $('setBtn').onclick = () => this.pause(true);
    $('resume').onclick = () => { this.pause(false); Sfx.unlock(); if (Game.on) Input.lock(); };
    const bind = (id, k, fmt) => { const i = $(id), o = $(id + 'O'), f = () => { if (o) o.textContent = fmt(CFG[k]); }; if (i.type === 'checkbox') { i.checked = CFG[k]; i.onchange = () => { CFG[k] = i.checked; saveCfg(); if (k === 'shadow') Game.setShadow(); }; } else { i.value = CFG[k]; i.oninput = () => { CFG[k] = +i.value; f(); saveCfg(); if (k === 'vol') Sfx.setVol(CFG.vol); }; f(); } };
    bind('sens', 'sens', v => v.toFixed(2)); bind('vol', 'vol', v => Math.round(v * 100)); bind('hold', 'hold'); bind('invert', 'invert'); bind('shadow', 'shadow');
    document.addEventListener('click', e => { if (e.target.closest('button')) Sfx.play('ui'); });
    addEventListener('pointerdown', () => Sfx.unlock(), { capture: true });
    this.reticle(); this.touchMode();
    $('cancel').onclick = () => { this.tok = 0; this.idle(); this.msg(''); this.clearHash(); };
    $('nick2').onchange = () => { const v = $('nick2').value.trim().slice(0, 10); if (!v) { $('nick2').value = CFG.name; return; } CFG.name = $('nick').value = v; saveCfg(); Game.rename(); };
    addEventListener('hashchange', () => { if (!Game.net) this.fromLink(); });
  },
  name() { if (!CFG.name) { CFG.name = pick(['용감한참새', '옥상주민', '노을사수', '골목대장']); $('nick').value = CFG.name; saveCfg(); } },
  seg(box, fn, once) { box.querySelectorAll('button').forEach(b => b.onclick = () => { if (!once) this.mark(box, b.dataset.v); fn(b.dataset.v); }); },
  mark(box, v) { box.querySelectorAll('button').forEach(b => { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); },
  msg(t) { $('msg').textContent = t || ''; },
  toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), 2600); },
  touchMode() { document.body.classList.toggle('touch', Input.touch); if (Game.on) $('touch').hidden = !Input.touch; const k = Input.touch ? [['왼쪽 끌기', '이동'], ['오른쪽 끌기', '시점'], ['발사', '누른 채 끌어도 조준'], ['숨참기', '흔들림 멈춤']] : [['WASD', '이동'], ['마우스', '시점'], ['왼쪽 클릭', '발사'], ['오른쪽 클릭', '조준경'], ['휠 · Z', '4배 / 8배'], ['Shift', '달리기 · 숨참기'], ['C', '앉기'], ['Space', '점프'], ['R', '장전'], ['Tab', '점수판']]; $('keys').replaceChildren(...k.flatMap(([a, b]) => [el('b', '', a), el('span', '', b)])); },

  // 초대 링크(주소 끝 #코드)로 들어오면 바로 방에 연결한다
  fromLink() {
    const c = cleanCode(location.hash.slice(1)); if (c.length !== 4) return; $('code').value = c.toUpperCase();
    if (/KAKAOTALK/i.test(navigator.userAgent) && !this.ext) {   // 카카오톡 안에서 열리면 기본 브라우저로 넘긴다
      this.ext = true; this.msg('브라우저로 여는 중이에요. 열리지 않으면 참가를 누르세요.'); location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); return;
    }
    this.join(c, true);
  },
  clearHash() { if (location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* 주소를 못 바꾸는 환경 */ } },
  idle() { this.loading = false; $('create').disabled = false; $('cancel').hidden = true; },
  // 방장이 잠깐 자리를 비웠을 수 있으니 2분 동안 다시 두드린다
  async knock(code, tok) {
    const t0 = Date.now();
    for (;;) {
      try { return await Online.join(code); } catch (e) {
        if (!e?.gone || Date.now() - t0 > 120000 || this.tok !== tok) throw e;
        this.msg('친구를 기다리는 중이에요. 방이 열리면 바로 들어갑니다.'); await new Promise(r => setTimeout(r, 2500)); if (this.tok !== tok) throw e;
      }
    }
  },
  async busy(text, fn, host) {
    if (this.loading) return; this.name(); this.loading = true; const tok = this.tok = Date.now(); this.msg(text); $('create').disabled = true; $('cancel').hidden = host;
    try {
      const n = await fn(tok); if (this.tok !== tok) return n.close(); this.idle(); this.msg(''); Game.enter(n, host);
    } catch (e) { if (this.tok !== tok) return; this.idle(); if (!host) this.clearHash(); this.msg(e?.message && /[가-힣]/.test(e.message) ? e.message : '연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
  },
  join(c, link) { c = cleanCode(c); if (c.length !== 4) return this.msg('방 코드 4글자를 적어 주세요.'); this.busy(link ? '친구 방에 연결하는 중…' : '방에 들어가는 중…', tok => link ? this.knock(c, tok) : Online.join(c), false); },
  onlineReady() {
    if (Online.kind !== 'room') return;
    Online.lobby.onPeers(ch => {
      const rooms = ch.peers.filter(p => !p.sameTab && p.presence.open && typeof p.presence.open.c === 'string').map(p => p.presence.open).slice(0, 5); $('rooms').hidden = !rooms.length;
      $('roomList').replaceChildren(...rooms.map(r => { const c = cleanCode(r.c), li = el('li', '', `${String(r.n).slice(0, 10)} 님의 ${(MODE[r.m] || MODE[1]).name}`), b = el('button', '', '참가'); b.onclick = () => this.join(c); li.append(b); return li; }));
    }, () => {});
  },
  // 웹 주소로 열었을 때만 초대 링크를 만들 수 있다
  link() { return location.protocol.startsWith('http') && Online.kind === 'peer' ? location.origin + location.pathname + location.search + '#' + Game.net.code : ''; },
  async copy() {
    const c = Game.net.code.toUpperCase(), url = this.link(), text = url ? '맞은편 옥상 한 판! 링크를 열면 바로 연결돼요.' : `맞은편 옥상 한 판! 방 코드 ${c}`;
    if (url && isTouch && navigator.share) { try { await navigator.share({ title: '맞은편 옥상', text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url ? text + '\n' + url : text); this.toast(url ? '초대 링크를 복사했어요. 친구에게 붙여 넣으세요' : '초대 문구를 복사했어요'); } catch { this.toast(url || `방 코드 ${c}를 알려 주세요`); }
  },

  show(where) {   // home | lobby | game
    document.body.classList.toggle('menu', where !== 'game'); $('home').hidden = where !== 'home'; $('lobby').hidden = where !== 'lobby'; $('hud').hidden = where !== 'game'; $('touch').hidden = where !== 'game' || !Input.touch;
    if (where !== 'game') { $('over').hidden = true; $('board').hidden = true; }
  },
  lobby(m, net) {
    const key = JSON.stringify([m.slots, m.opts, net.id, net.peers.size]); if (key === this.lk) return; this.lk = key;
    $('roomCode').textContent = net.code; const url = this.link(); $('copy').textContent = url ? '친구에게 링크 보내기' : '초대 복사'; $('codebox').classList.toggle('web', !!url); if (document.activeElement !== $('nick2')) $('nick2').value = CFG.name;
    const ffa = m.opts.mode === FFA, cap = MODE[m.opts.mode].n; $('teams').classList.toggle('ffa', ffa); document.querySelectorAll('.team').forEach((b, t) => { b.hidden = t >= MODE[m.opts.mode].t; b.querySelector('h2').textContent = ffa ? colorName(t) : TEAM[t].name; b.querySelector('button').textContent = (ffa ? colorName(t) : TEAM[t].name) + (t === 3 ? '로' : '으로'); });
    for (const t of TEAMS(m.opts)) {
      const li = m.slots.filter(s => s.team === t).map(s => { const e = el('li', '', s.name); const tag = s.bot ? '봇' : s.id === net.hostId ? '방장' : s.id === net.id ? '나' : ''; if (tag) e.append(el('small', '', tag)); return e; });
      while (li.length < cap) li.push(el('li', 'empty', '기다리는 중')); $('slots' + t).replaceChildren(...li);
      const mine = m.slots.find(s => s.id === net.id), hum = m.slots.filter(s => s.team === t && !s.bot).length; document.querySelector(`[data-team="${t}"]`).disabled = !mine || mine.team === t || hum >= m.opts.mode; document.querySelector(`[data-team="${t}"]`).style.visibility = mine && mine.team !== t && hum < m.opts.mode ? '' : 'hidden';
    }
    document.querySelectorAll('#opts .seg').forEach(s => { const k = s.dataset.o, v = m.opts[k]; this.mark(s, k === 'fill' ? (v ? 1 : 0) : v); s.querySelectorAll('button').forEach(b => { b.disabled = !net.host; }); });
    $('opts').classList.toggle('ro', !net.host); $('diffOpt').hidden = !m.opts.fill; $('start').hidden = !net.host; const ok = new Set(m.slots.map(s => s.team)).size > 1; $('start').disabled = !ok;
    $('lobbyMsg').textContent = net.host ? (ok ? '' : '친구가 들어오면 시작할 수 있어요. 봇으로 채워도 됩니다.') : '방장이 시작하면 바로 대결이 열려요.';
  },
  pause(on) {
    this.paused = on; $('pause').hidden = !on; $('resume').textContent = Game.on ? (Input.touch ? '계속하기' : '클릭해서 조준 시작') : '닫기'; $('quit').hidden = !Game.on; if (on) Input.unlock();
  },
  // 편 이름: 개인전에서는 그 사람 이름
  sideName(m, t) { return m.opts.mode === FFA ? m.slots.find(s => s.team === t)?.name || colorName(t) : TEAM[t].name; },
  score(m) { return m.opts.mode === FFA ? m.slots.map(s => `${s.name} ${m.sc[s.team]}`).join('  ·  ') : `청팀 ${m.sc[0]} : ${m.sc[1]} 홍팀`; },
  table(m) {
    const t = el('table', 'tbl'), h = el('tr'); const ffa = m.opts.mode === FFA; ['', ...(ffa ? ['승'] : []), '처치', '죽음', '머리'].forEach(x => h.append(el('th', '', x))); t.append(h);
    [...m.slots].sort((a, b) => (ffa ? m.sc[b.team] - m.sc[a.team] : 0) || a.team - b.team).forEach(s => { const r = el('tr'), n = el('td'); n.append(el('span', 'dot d' + s.team), s.name + (s.bot ? ' (봇)' : '')); r.append(n); if (ffa) r.append(el('td', '', String(m.sc[s.team]))); const st = Array.isArray(m.st[s.id]) ? m.st[s.id] : [0, 0, 0]; for (let i = 0; i < 3; i++) r.append(el('td', '', String(fin(st[i])))); t.append(r); }); return t;
  },
  board(on) { $('board').hidden = !on || !Game.on; if (on && Game.m) $('board').replaceChildren(this.table(Game.m)); },
  over(m, my, net) {
    const e = $('over'); e.hidden = false; e.className = m.wt < 0 ? '' : 't' + m.wt; $('ovT').textContent = m.wt < 0 ? '무승부' : m.wt === my ? (m.opts.mode === FFA ? '우승' : '승리') : m.opts.mode === FFA ? `${this.sideName(m, m.wt)} 우승` : '패배'; $('ovS').textContent = m.quit ? '상대가 나가서 경기가 끝났어요.' : m.opts.mode === FFA ? '' : this.score(m);
    $('ovB').replaceChildren(this.table(m)); $('again').hidden = $('ovLobby').hidden = !net.host || (m.quit && !net.solo); if (m.quit && net.host) $('ovLobby').hidden = false; if (net.solo) $('ovLobby').hidden = true; $('ovMsg').textContent = net.host ? '' : '방장이 다음 판을 고르는 중이에요.'; Input.unlock(); this.pause(false);
  },

  reticle() {
    let s = ''; const l = (a, b, c, d, w, k = '#0b0d0e') => s += `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${k}" stroke-width="${w}"/>`;
    for (const q of [1, -1]) { l(q * 2.2, 0, q * 48, 0, .35); l(q * 48, 0, q * 98, 0, 1.7); l(0, q * 2.2, 0, q * 48, .35); l(0, q * 48, 0, q * 98, 1.7); for (let i = 1; i < 6; i++) { l(q * i * 8, -1.4, q * i * 8, 1.4, .35); l(-1.4, q * i * 8, 1.4, q * i * 8, .35); } }
    $('ret').innerHTML = s + '<circle r=".75" fill="#ff2f1c"/>';
  },
  marker(head) { const h = $('hitm'); h.className = head ? 'head' : ''; h.animate([{ opacity: 1, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(1)', offset: .25 }, { opacity: 0, transform: 'scale(1)' }], { duration: head ? 700 : 450 }); },
  hurt(ang) { $('hurt').animate([{ opacity: .9 }, { opacity: 0 }], 700); $('hurtDir').animate([{ opacity: 1, transform: `rotate(${ang}rad)` }, { opacity: 1, transform: `rotate(${ang}rad)`, offset: .6 }, { opacity: 0, transform: `rotate(${ang}rad)` }], 1500); },
  center(t, s = '', ms = 1500) { $('cT').textContent = t; $('cS').textContent = s; $('center').style.opacity = 1; clearTimeout(this.ct); this.ct = setTimeout(() => $('center').style.opacity = 0, ms); },
  feed(a, v, part, d) { const li = el('li'); li.append(el('span', 'c' + a.team, a.name), el('span', '', (part === 2 ? '머리 명중 ' : '') + Math.round(d) + 'm'), el('span', 'c' + v.team, v.name)); $('feed').append(li); while ($('feed').children.length > 4) $('feed').firstChild.remove(); setTimeout(() => li.remove(), 6500); },
  _c: {},
  put(id, v) { if (this._c[id] !== v) { this._c[id] = v; $(id).textContent = v; } },
  hud(G) {
    const m = G.m, me = G.me, hp = fin(m.hp[G.net.id]); const ffa = m.opts.mode === FFA; if (this.fa !== ffa) { this.fa = ffa; $('top').classList.toggle('ffa', ffa); } for (let t = 0; t < 4; t++) this.put('sc' + t, m.sc[t]);
    this.put('time', m.ph === 'play' ? `${Math.floor(Math.max(0, m.tl) / 60)}:${String(Math.floor(Math.max(0, m.tl) % 60)).padStart(2, '0')}` : m.ph === 'count' ? '준비' : '끝'); this.put('rnd', `${m.r}라운드`); $('clock').classList.toggle('hot', m.ph === 'play' && m.tl < REVEAL_SEC);
    const ck = m.slots.map(s => s.id + s.name + (m.hp[s.id] > 0)).join(); if (ck !== this.ck) { this.ck = ck; for (let t = 0; t < 4; t++) { $('sq' + t).hidden = t > 1 && !m.slots.some(s => s.team === t); $('chip' + t).replaceChildren(...m.slots.filter(s => s.team === t).map(s => el('span', m.hp[s.id] > 0 ? '' : 'dead', s.name))); } }
    this.put('hpTx', Math.ceil(hp)); if (this.hpv !== hp) { this.hpv = hp; $('hpBar').style.width = hp + '%'; $('bl').classList.toggle('low', hp < 40); }
    if (this.av !== me.ammo) { this.av = me.ammo; $('ammo').replaceChildren(...Array.from({ length: 5 }, (_, i) => el('i', i < me.ammo ? '' : 'no'))); }
    this.put('wst', me.reload > 0 ? '장전 중' : me.bolt > 0 ? '노리쇠 당기는 중' : me.crouch ? '앉음' : me.rest ? '난간에 거치' : '');
    const fp = G.fp, sc = fp ? me.sc : 0; $('scope').style.opacity = sc > .85 ? 1 : 0; $('cross').style.opacity = fp && sc < .3 && m.ph !== 'over' ? 1 : 0; if (sc > .85) { this.put('dist', isFinite(G.range) ? Math.round(G.range) + 'm' : ''); this.put('zoomTx', me.zoom ? '8배' : '4배'); }
    $('breath').style.opacity = fp && sc > .5 && me.air < 3.95 ? 1 : 0; $('breath').firstChild.style.width = me.air / 4 * 100 + '%'; $('bl').style.opacity = $('br').style.opacity = fp ? 1 : 0;
  },
};
