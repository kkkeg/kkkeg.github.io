// Screens, controls, computer opponents and the match flow.
const $ = id => document.getElementById(id), cv = $('game');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('supersteelBfight.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('supersteelBfight.' + k, JSON.stringify(v)); } catch { } } };
const LEVEL = { easy: ['쉬움', .08, .7], normal: ['보통', .38, .9], hard: ['어려움', .72, 1.08], master: ['고수', 1.12, 1.16], hell: ['지옥', 1.4, 1.28] };
const S = { mode: 'load', me: 0, ep: 0, game: 'arcade', diff: LEVEL[store.get('diff')] ? store.get('diff') : 'normal', picks: ['robot', 'k3'], pickN: 0, foes: [], step: 0, round: 1, time: 60, wait: 0, conts: 0, cleared: store.get('cleared', []), rank: store.get('rank', {}), pal: 'robot' };
const thumbs = {};
const MUSIC = { diner: [45, 158, [0, 4, 7, 4, 9, 7, 4, -1, 5, 4, 2, -1]], lake: [48, 148, [0, 2, 4, 7, -1, 4, 9, 7, -1, 5, 4, 2]], cave: [36, 132, [0, -1, 1, 0, -1, 6, 3, -1, 1, 7, 6, -1]], city: [42, 146, [0, 3, 4, -1, 7, 4, 3, -1, 5, 3, 0, -1]], bamboo: [45, 132, [0, -1, 3, 4, -1, 5, 3, -1, 2, 0, -1, 2]], desert: [40, 136, [0, 1, -1, 4, 3, 1, 0, -1, 6, 4, 3, -1]], snow: [41, 140, [0, 3, 5, -1, 7, 6, 5, 3, -1, 4, 2, -1]], throne: [38, 144, [0, -1, 4, 3, 0, 6, -1, 5, 4, -1, 3, 1]], eclipse: [37, 138, [0, 1, 0, -1, 7, 6, -1, 1, 0, 5, 3, -1]], temple: [43, 130, [0, -1, 6, 0, 3, -1, 2, -1, 6, 5, 2, -1]], marsh: [37, 134, [0, -1, 0, 1, 3, -1, 6, 5, -1, 3, 1, -1]], garden: [48, 152, [0, 4, 7, 9, 7, 4, 5, -1, 2, 4, 0, -1]], night: [39, 146, [0, 3, 0, 7, 6, -1, 3, 5, 0, -1, 8, 7]], court: [40, 156, [0, 3, 7, 6, 3, -1, 0, 8, 7, 3, 6, -1]], beach: [42, 150, [0, 3, 5, -1, 7, 5, 3, 0, -1, 4, 5, -1]], storm: [41, 152, [0, 0, 3, 6, -1, 5, 3, -1, 0, 1, 6, -1]], hangar: [43, 146, [0, 4, 7, -1, 4, 0, 5, -1, 4, 2, 0, -1]], lava: [38, 140, [0, -1, 0, 3, -1, 1, 0, -1, 6, 5, 3, 1]], ruin: [40, 150, [0, 0, 7, 0, 3, 5, -1, 4, 0, 0, 7, -1]], gen: [42, 144, [0, 3, 7, 5, 3, -1, 0, 2, 3, -1, 7, -1]], skel: [45, 128, [0, -1, 2, -1, 3, -1, 2, 0, -1, 4, -1, 3]], witch: [43, 122, [3, 1, 4, 1, 5, -1, 2, 6, 5, 3, 5, -1]], tree: [41, 136, [0, 0, 6, -1, 0, 4, -1, 3, 0, 6]], k1: [46, 132, [0, 2, 3, 4, 6, 4, 3, 2]], k2: [44, 142, [0, -1, 7, 6, -1, 4, 3, -1, 6, 4, 2, -1]], k3: [40, 148, [0, 3, 7, 3, 6, 3, 4, 2]] };
const song = (id, boss) => ({ root: MUSIC[id][0], bpm: MUSIC[id][1], pat: MUSIC[id][2], boss });

// ---- HUD ----
const side = f => F.p[0] === f ? 0 : 1, comboT = [0, 0], tagT = [0, 0], sgxT = [0, 0];
const quietUi = () => ['title', 'select', 'online'].includes(S.mode);
const SGS = { gen: '장풍 지우고 강해짐', saber: '장풍 반사 · 받아치기', sniper: '투명 · 빨라짐', burger: '체력 회복', rex: '단단 · 불태우기', forest: '지뢰 설치', titan: '모든 공격 막기', daisy: '느려지는 안개', witch: '장풍 막는 고리', tree: '돌로 굳히기', abyss: '중력 · 느려짐', k2: '장풍 막는 회오리', k3: '상대가 느려짐', eyes: '감시 눈이 공격', ecl: '기력 빼앗기', cube: '방어 깨기', dragon: '체력이 차오름', chi: '셋 중 하나 강화', meg: '체력 쓰고 광란', pri: '얼려 가두기', vik: '체력·기력 깎는 저주', cas: '성벽으로 막기' };
const UI = {
  tag(f, t) { if (quietUi()) return; const i = side(f), e = $('tag' + i); e.textContent = t; e.hidden = false; restart(e); clearTimeout(tagT[i]); tagT[i] = setTimeout(() => e.hidden = true, 1100); },
  combo(f, n = f.combo, dmg = f.comboDmg) { if (quietUi() || n < 2) return; const i = side(f), e = $('combo' + i); e.firstElementChild.textContent = n; e.lastElementChild.textContent = '피해 ' + Math.round(dmg); e.hidden = false; restart(e.firstElementChild); clearTimeout(comboT[i]); comboT[i] = setTimeout(() => e.hidden = true, 1700); },
  explain(f) { if (quietUi()) return; const i = side(f), e = $('sgx' + i); e.textContent = SGS[f.c.id] || ''; e.hidden = false; restart(e); clearTimeout(sgxT[i]); sgxT[i] = setTimeout(() => e.hidden = true, 2400); },
  comboEnd() { },
  bump(f, pow) { if (quietUi() || calm) return; const e = $('hp' + side(f)).parentNode; e.style.setProperty('--b', [2, 3, 5, 9, 13][pow] + 'px'); e.classList.remove('bump'); e.offsetWidth; e.classList.add('bump'); },
  cutin(f, name) { if (quietUi()) return; Snd.say(f.c.id, side(f)); const e = $('cutin'); e.className = side(f) ? 'r' : ''; $('cutImg').src = thumbs[f.c.id]; $('cutName').textContent = name; e.hidden = false; restart(e); setTimeout(() => e.hidden = true, 1080); },
  ko(at, f) { if (quietUi()) { S.wait = 2.4; return; } Snd.music(null); big(at.hp >= HP ? '완벽 승리' : 'K.O.', 1800); S.mode = 'ko'; S.wait = 0; S.winner = at; at.wins++; },
};
const restart = e => { e.style.animation = 'none'; e.offsetWidth; e.style.animation = ''; };
let bigT; function big(t, ms = 1100) { const e = $('big'); e.textContent = t; e.hidden = false; restart(e); clearTimeout(bigT); bigT = setTimeout(() => e.hidden = true, ms); }
function hudStart() { $('bT').hidden = !F.p.some(f => f.mv.gr); F.p.forEach((f, i) => { $('face' + i).parentNode.classList.toggle('me', S.game === 'online' && i === S.me); $('name' + i).textContent = f.c.name; $('face' + i).src = thumbs[f.c.id]; $('win' + i).innerHTML = S.game === 'train' ? '' : [0, 1].map(k => `<i class="${k < f.wins ? 'on' : ''}"></i>`).join(''); }); ['tag0', 'tag1', 'combo0', 'combo1', 'cutin'].forEach(i => $(i).hidden = true); }
function hud() { F.p.forEach((f, i) => { $('hp' + i).style.width = f.hp / HP * 100 + '%'; $('gh' + i).style.width = f.ghost / HP * 100 + '%'; $('mt' + i).style.width = f.meter + '%'; $('mt' + i).parentNode.classList.toggle('full', f.meter >= 100); $('gd' + i).style.width = f.guard + '%'; }); $('time').textContent = F.train ? '∞' : Math.ceil(S.time); $('time').classList.toggle('low', !F.train && S.time < 11); $('bU').classList.toggle('ready', F.p[S.me].meter >= 100); { const w = Math.ceil(F.p[S.me].cdS || 0), s = w ? w + '초' : '고유기', g = $('sgT'); $('fwT').classList.toggle('l', F.p[S.me].d < 0); if (g.textContent !== s) { g.textContent = s; g.classList.toggle('cool', !!w); } } }

// ---- Computer opponent ----
const reach = {}; // forward reach of every striking move, measured from the pose itself
function measure() { for (const id of ORDER) { reach[id] = {}; for (const k in MOVES[id]) { const m = MOVES[id][k]; if (!m.hit) { reach[id][k] = m.far ?? 900; continue; } const f = new Fighter(id, 0, 1); f.st = 'atk'; f.move = m; f.t = m.st; for (let i = 0; i < 30; i++) { f.t = m.st; pose(f, .03); } let r = 0; for (const h of m.hit) r = Math.max(r, tipAt(f, h)[0] + (m.hr || 44)); reach[id][k] = r + 55 + (m.step || 0) * (m.st * .28 + m.act) * .55; } } }
// lv 0..1 sets how quick and careful the opponent is. Above 1 (`x`, 0..0.6) it also times perfect guards,
// launches into full combos on every opening and cashes them in with the super.
function think(f, dt, lv) {
  const x = clamp(lv - 1, 0, .6); lv = Math.min(1, lv);
  const o = f.o, d = Math.abs(o.x - f.x), dir = o.x > f.x ? 1 : -1, R = reach[f.c.id], r = Math.random(), a = f.ai ??= { t: 0, g: 0 }; a.t -= dt; a.g -= dt; f.in.g = a.g > 0; if (!F.live) { f.in = { x: 0, y: 0, g: false }; return; }
  if (f.st === 'atk' && f.landed && !a.link) { a.link = 1; if (r < .3 + lv * .65 + x * .1) { const id = f.move.id, k = x && f.meter >= 100 && id !== 'j1' && id !== 'j2' && f.combo > 1 ? 'u' : x && id === 'j2' && r < x ? 'U' : f.meter >= 100 && lv > .2 && id !== 'j1' ? 'u' : id === 'j1' || id === 'j2' ? 'a' : id === 'up' ? (r < .5 ? 's' : 'b') : id === 'j3' && r < (o.st === 'guard' ? .12 : .3 + lv * .4) ? 'a' : id === 'j4' ? null : id === 'hv' || id === 'j3' || id === 'low' ? 's' : null; if (k) setTimeout(() => f.move && (k === 'U' ? press(f, 'b', 0, 1) : press(f, k, r < .5 ? dir : 0, 0)), 60); } } if (f.st !== 'atk') a.link = 0; if (f.st === 'atk' && f.move.id !== a.last) { a.last = f.move.id; a.link = 0; }
  if (f.st === 'held') { if (!a.es) { a.es = 1; if (r < lv * .32 + x * .5) setTimeout(() => f.st === 'held' && press(f, 'g', 0, 0), 120); } return; } if (f.mv.gr && f.free && d < R.gr && o.y > -2 && r < dt * (o.st === 'guard' ? 2.2 + lv * 3 : .5)) return press(f, 'g', 0, 0);
  if (a.t > 0) return; a.t = (.36 - lv * .27) * (1 - x * .75) * rnd(.7, 1.3); f.in.x = 0; f.in.y = 0; if (!f.free && f.st !== 'guard') { if (f.st === 'jump' && f.dj < 2 && f.vy > -420 && F.ents.some(e => e.by === o && e.hits > 0 && !e.beam && !e.bolt && Math.abs(e.x - f.x) < 330 && (f.x - e.x) * e.vx > 0 && e.y > f.y - 420) && r < .3 + lv * .6) return press(f, 's', dir, 0); if (f.st === 'jump' && f.vy > -200 && d < 260 && r < .75) press(f, r < .4 ? 'a' : 'b', 0, 0); return; }
  const shot = F.ents.find(e => e.by === o && !e.hidden && (e.beam || e.bolt || (Math.abs(e.x - f.x) < 420 && (f.x - e.x) * e.vx > 0))), hot = o.st === 'atk' && o.t < o.move.st + o.move.act && (o.move.on ? d < 700 : d < reach[o.c.id][o.move.id] + 60);
  if (x && hot) { if (a.om !== o.move || o.t < a.ot) a.wait = Math.random() < x * 1.5; a.om = o.move; a.ot = o.t; if (a.wait && !shot && f.st !== 'guard') { if (o.move.st - o.t > .07) { a.t = .01; return; } if (o.t < o.move.st + o.move.act) { a.g = .2; f.in.g = true; return; } } }
  const sg = f.mv.sg, rdy = !f.cdS && !f.bf; if ((shot || hot) && rdy && sg.parry && Math.random() < .12 + lv * .3) return press(f, 's', 0, 1);
  if ((shot || hot) && r < .22 + lv * .68 + x * .12) { if (shot && !shot.beam && !shot.su && Math.random() < .35) { f.in.y = -1; f.in.x = dir; } else { a.g = .22 + rnd(.25); f.in.g = true; } return; }
  a.g = 0; f.in.g = false; const open = o.st === 'crush' || (o.st === 'atk' && o.t > o.move.st + o.move.act) || (x && o.st === 'hit' && o.stunNext); if (o.st === 'down' || o.st === 'rise') { f.in.x = d < 260 ? -dir : 0; return; }
  if (rdy && sg.rg && d >= sg.rg[0] && d <= sg.rg[1] && Math.random() < .07 + lv * .09) return press(f, 's', 0, 1);
  if (f.meter >= 100 && d < 620 && r < (open ? .8 : .1 + lv * .15)) return press(f, 'u', 0, 0); if (x && open && d < R.up && r < .35 + x) return press(f, 'b', 0, 1); if (open && d < R.hv) return press(f, r >= .3 && r < .5 ? 'b' : 'a', dir, r < .3 ? 1 : 0); if (x && open && d < 560 && r < x) return press(f, 's', dir, 0);
  if (d > 440) { if (r < .22 + lv * .1) press(f, 's', 0, 0); else if (r < .4 + lv * .2) dash(f, dir); else f.in.x = dir; }
  else if (d > R.j1 * .92) { if (r < .14) press(f, 's', dir, 0); else if (r < .24) press(f, 's', 0, 0); else if (r < .42 && d < R.hv) press(f, 'b', 0, 0); else if (r < .5) { f.in.y = -1; f.in.x = dir; } else if (r < .58) f.in.x = -dir; else f.in.x = dir; }
  else { if (r < .46 + lv * .1) press(f, 'a', 0, 0); else if (r < .6) press(f, 'a', 0, 1); else if (r < .7) press(f, 'b', 0, 1); else if (r < .8) press(f, 'b', 0, 0); else if (r < .9) { a.g = .3; f.in.g = true; } else f.in.x = -dir; }
}

// ---- Flow ----
function screen(id) { F.end = id === 'result'; ['title', 'select', 'vs', 'pause', 'result', 'online'].forEach(k => $(k).hidden = k !== id); $('ping').hidden = S.game !== 'online'; $('hud').hidden = !['vs', 'intro', 'fight', 'ko', 'pause', 'result'].includes(S.mode) || id === 'vs'; document.body.classList.toggle('playing', ['intro', 'fight', 'ko'].includes(S.mode)); resize(); }
function field(a, b) { F.p = [new Fighter(a, -230, 1), new Fighter(b, 230, -1)]; Object.assign(F, { ents: [], parts: [], co: [], stop: 0, slow: 1, shake: 0, dark: 0, cine: 0, t: 0 }); for (const f of F.p) for (let i = 0; i < 20; i++) pose(f, .1); }
function title() { S.mode = 'title'; F.train = false; F.demo = F.quiet = true; const a = ORDER.slice().sort(() => Math.random() - .5); field('robot', a[0] === 'robot' ? a[1] : a[0]); F.p[0].power = F.p[1].power = .5; F.bg = F.p[1].c.bg; F.live = true; S.wait = 0; screen('title'); Snd.music({ ...song('skel'), bpm: 96 }); camera(0, 1); drawDiff(); }
function drawDiff() { $('diff').innerHTML = Object.entries(LEVEL).map(([k, d]) => `<button data-d="${k}" aria-pressed="${k === S.diff}">${d[0]}</button>`).join(''); }
const need = () => S.game === 'arcade' || S.game === 'online' ? 1 : 2;
function select(game) { Snd.init(); $('ok').disabled = false; S.game = game; S.pickN = 0; F.demo = false; F.quiet = true; F.train = false; S.mode = 'select'; screen('select'); S.cur = S.picks[S.me]; showPick(S.cur); $('grid').querySelector(`[data-c=${S.cur}]`).focus({ preventScroll: true }); }
function showPick(id) { if (S.turned !== id) { S.turned = id; S.spin = S.turnV = 0; }
  S.cur = id; const c = CH[id], m = MOVES[id]; field(id, id); F.p[1].x = 4000; F.live = true; F.bg = c.bg; S.demo = 0; S.wait = .8;
  $('who').textContent = need() === 1 ? '싸울 캐릭터를 고르세요' : S.pickN === 0 ? (S.game === 'train' ? '훈련할 캐릭터를 고르세요' : '1P 캐릭터를 고르세요') : S.game === 'train' ? '훈련 상대를 고르세요' : '2P 캐릭터를 고르세요';
  $('cName').textContent = c.name; $('cKind').textContent = c.kind; $('cLine').textContent = c.line; $('cMoves').innerHTML = [['필살', m.sp], ['앞 + 필살', m.spf], ['아래 + 필살', m.sg], ['초필살', m.su]].map(([k, q]) => `<li><b>${k}</b>${q.name}</li>`).join('');
  $('grid').innerHTML = ORDER.map(k => `<button data-c="${k}" aria-pressed="${k === id}" aria-label="${CH[k].name}"><img src="${thumbs[k]}" alt="">${S.cleared.includes(k) ? `<em class="${S.rank[k] || ''}">${S.rank[k] ? LEVEL[S.rank[k]][0] : '제패'}</em>` : ''}</button>`).join('');
}
function confirmPick() { if ($('ok').disabled) return; if (S.game === 'online') { Snd.play('pick'); Net.choice(S.cur); return; } S.picks[S.pickN++] = S.cur; Snd.play('pick'); if (S.pickN < need()) { showPick(S.picks[1] || 'k3'); return; } if (S.game === 'arcade') { const me = S.picks[0], last = me === 'k3' ? 'robot' : 'k3'; S.foes = ORDER.filter(k => k !== me && k !== last).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).slice(0, 7).map(a => a[1]); S.foes.push(last); S.step = 0; S.conts = 0; } match(); }
function match() { S.ep++; $('rGo').disabled = false; const a = S.picks[0], b = S.game === 'arcade' ? S.foes[S.step] : S.picks[1]; S.mode = 'vs'; F.demo = F.quiet = false; F.train = S.game === 'train'; field(a, b); F.p[0].wins = F.p[1].wins = 0; if (S.game === 'arcade') F.p[1].power = LEVEL[S.diff][2] * (1 + S.step * .022); F.bg = CH[b].bg; F.live = false; S.round = 1; S.wait = 0; $('vsA').textContent = CH[a].name; $('vsB').textContent = CH[b].name; $('vsNote').textContent = S.game === 'arcade' ? `${S.step + 1}번째 상대${S.step === S.foes.length - 1 ? ', 최종전' : ''}` : S.game === 'train' ? '훈련장' : S.game === 'online' ? `내 캐릭터는 ${CH[S.picks[S.me]].name}` : '2인 대전'; screen('vs'); camera(0, 1); Snd.music(song(F.bg, 1)); Snd.play('roar'); }
function beginFight() { S.mode = 'fight'; F.live = true; for (const f of F.p) if (f.st === 'win') f.set('idle'); }
// A touch passes over the entrances, except where a friend is watching them too.
function hurry() { if (S.mode === 'intro' && S.long && !Net.on && S.wait > .25 && S.wait < INTRO * 2) { S.wait = Shot.t = INTRO * 2; } }
addEventListener('pointerdown', hurry); addEventListener('keydown', e => { if (!e.repeat && e.code !== 'Escape') hurry(); });
function timeUp() { const [a, b] = F.p; S.time = 0; F.live = false; S.winner = a.hp >= b.hp ? a : b; S.winner.wins++; S.mode = 'ko'; S.wait = .9; big('시간 종료', 1500); Snd.play('bell'); }
function round() { S.ep++; const [a, b] = F.p; for (const [f, x, d] of [[a, -230, 1], [b, 230, -1]]) { const m = f.meter, w = f.wins; f.reset(x, d); f.meter = m; f.wins = w; f.ai = null; } Object.assign(F, { ents: [], co: [], slow: 1, stop: 0, live: false, dark: 0, cine: 0 }); S.time = 60; S.mode = 'intro'; S.wait = 0; S.said = 0; S.long = !F.train && !calm && S.round === 1 && a.wins + b.wins === 0; hudStart(); screen(null); if (F.train) big('훈련 시작', 900); else if (!S.long) big(a.wins === 1 && b.wins === 1 ? '마지막 라운드' : `라운드 ${S.round}`, 1000); }
function endRound() {
  const [a, b] = F.p, w = S.winner; if (Math.max(a.wins, b.wins) < 2) { S.round++; round(); return; }
  const won = w === F.p[S.me]; S.mode = 'result'; const last = S.game === 'arcade' && won && S.step === S.foes.length - 1; Snd.play(won || S.game === 'versus' ? 'win' : 'hurt');
  $('rHead').textContent = last ? '대회 제패' : S.game === 'versus' ? `${won ? '1P' : '2P'} ${w.c.name} 승리` : won ? '승리' : '패배'; $('rText').textContent = last ? `${a.c.name}, ${LEVEL[S.diff][0]} 난이도에서 여덟 상대를 모두 꺾었습니다.${S.conts ? ` 재도전 ${S.conts}회.` : ' 한 번도 지지 않았습니다.'}` : S.game === 'arcade' ? (won ? `다음 상대는 ${CH[S.foes[S.step + 1]].name}입니다.` : `${b.c.name}에게 졌습니다. 같은 상대에게 바로 다시 도전할 수 있습니다.`) : '한 판 더 하거나 캐릭터를 바꿀 수 있습니다.';
  $('rGo').textContent = last ? '처음 화면' : S.game === 'online' ? '한 판 더' : S.game === 'arcade' ? (won ? '다음 대전' : '재도전') : '한 판 더'; $('rAlt').hidden = $('rHome').hidden = last; S.after = () => { if (S.game === 'online') Net.rematch(); else if (last) title(); else if (S.game === 'arcade') { if (won) S.step++; else S.conts++; match(); } else match(); };
  if (last && (S.diff === 'hell' || (S.diff === 'master' && S.rank[a.c.id] !== 'hell'))) { S.rank[a.c.id] = S.diff; store.set('rank', S.rank); }
  if (last && !S.cleared.includes(a.c.id)) { S.cleared.push(a.c.id); store.set('cleared', S.cleared); } screen('result'); $('rGo').focus({ preventScroll: true });
}
function flow(dt) {
  S.wait += dt; if (Net.on && !Net.host && ['vs', 'intro', 'fight', 'ko', 'result'].includes(S.mode)) return;
  if (S.mode === 'title' || S.mode === 'online') { F.p.forEach(f => { think(f, dt, .55); if (f.hp < 200) f.hp = HP; }); }
  else if (S.mode === 'select') { const f = F.p[0]; if (!f) return; f.x = f.y < 0 ? f.x : f.x * .97; if (f.st === 'idle' && S.wait > .5) { const L = ['j1', 'j2', 'j3', 'j4', 'hv', 'low', 'up']; start(f, L[S.demo++ % L.length]); f.d = 1; S.wait = S.demo % 3 ? .25 : -.5; } f.d = 1; F.live = false; }
  else if (S.mode === 'vs') { if (S.wait > 2.1) round(); }
  else if (S.mode === 'intro') { const T = S.long ? INTRO * 2 : 0; if (S.long) { F.p.forEach((f, i) => { const on = S.wait > INTRO * i + .28 && S.wait < T; if (on && f.st === 'idle') { f.set('win'); sfx('roar'); } else if (!on && f.st === 'win') f.set('idle'); }); if (S.wait > T && S.said === 0) { S.said = -1; big(`라운드 ${S.round}`, 900); } } if (S.wait > T + 1.05 && S.said !== 1) { S.said = 1; big('시작!', 700); sfx('bell'); } if (S.wait > T + 1.4) beginFight(); }
  else if (S.mode === 'fight') { if (!F.train && !(F.cine > 0) && (S.time -= dt) <= 0) timeUp(); if (S.game === 'arcade') think(F.p[1], dt, LEVEL[S.diff][1] + S.step * .034); }
  else if (S.mode === 'ko') { F.slow = S.wait < 1.15 ? .22 : 1; const w = S.winner; F.p.forEach(f => f.in = { x: 0, y: 0, g: false }); if (S.wait > 1.7 && w.free && w.st !== 'win') { w.set('win'); sfx('roar'); hudStart(); } if (S.wait > 3.6) endRound(); }
}

// ---- Input ----
const K = {}, touch = { x: 0, y: 0, g: false }, tap = [{}, {}];
const MAPS = { one: { KeyA: [0, 'l'], KeyD: [0, 'r'], KeyW: [0, 'u'], KeyS: [0, 'd'], ArrowLeft: [0, 'l'], ArrowRight: [0, 'r'], ArrowUp: [0, 'u'], ArrowDown: [0, 'd'], KeyJ: [0, 'a'], KeyK: [0, 'b'], KeyL: [0, 's'], KeyI: [0, 'su'], Space: [0, 'g'], KeyZ: [0, 'a'], KeyX: [0, 'b'], KeyC: [0, 's'], KeyV: [0, 'su'] }, two: { KeyA: [0, 'l'], KeyD: [0, 'r'], KeyW: [0, 'u'], KeyS: [0, 'd'], KeyF: [0, 'a'], KeyG: [0, 'b'], KeyH: [0, 's'], KeyT: [0, 'su'], KeyR: [0, 'g'], ArrowLeft: [1, 'l'], ArrowRight: [1, 'r'], ArrowUp: [1, 'u'], ArrowDown: [1, 'd'], KeyK: [1, 'a'], KeyL: [1, 'b'], Semicolon: [1, 's'], KeyO: [1, 'su'], KeyP: [1, 'g'] } };
const hold = [{}, {}], active = () => S.mode === 'fight' || S.mode === 'intro';
function held1(i) { const h = hold[i], t = i === 0 ? touch : { x: 0, y: 0, g: false }; return { x: clamp((h.r ? 1 : 0) - (h.l ? 1 : 0) + t.x, -1, 1), y: clamp((h.d ? 1 : 0) - (h.u ? 1 : 0) + t.y, -1, 1), g: !!h.g || t.g }; }
function sync(i) { const f = F.p[i]; if (!f) return; if (S.game === 'online') { if (i === 0) { const v = held1(0); if (Net.host) Object.assign(f.in, v); else Net.steer(v); } else if (Net.host) { Object.assign(f.in, Net.inp); if (performance.now() - Net.jumpAt < 80) f.in.y = -1; } return; } if (i === 1 && S.game !== 'versus') return; Object.assign(f.in, held1(i)); }
const far = () => Net.on && !Net.host;
function dirTap(i, d) { const now = performance.now(), q = tap[i]; if (q.d === d && now - q.t < 260) { if (far()) Net.send({ c: 'dash', d }); else F.p[i] && dash(F.p[i], d); q.t = 0; } else { q.d = d; q.t = now; } }
function act(i, k) { const f = F.p[far() ? 1 : i]; if (S.mode !== 'fight' || !f) return; const key = k === 'su' ? 'u' : k; if (far()) { const v = held1(0); Net.steer(v); Net.send({ c: 'act', k: key, x: v.x, y: v.y }); } else { sync(i); press(f, key); } if (i === 0 && k === 'su' && f.meter < 100) Snd.play('move'); }
addEventListener('keydown', e => {
  if (e.code === 'Escape' || (e.code === 'KeyP' && S.game !== 'versus')) { if (S.mode === 'online' || (S.mode === 'select' && S.game === 'online')) { Net.close(); title(); } else if (S.mode === 'select') title(); else pause($('pause').hidden); return; }
  if (S.mode === 'select' && ['ArrowLeft', 'ArrowRight'].includes(e.code)) { e.preventDefault(); if ($('ok').disabled) return; const i = (ORDER.indexOf(S.cur) + (e.code === 'ArrowRight' ? 1 : ORDER.length - 1)) % ORDER.length; Snd.play('move'); showPick(ORDER[i]); $('grid').children[i].focus({ preventScroll: true }); return; }
  if (S.mode === 'select' && e.code === 'Enter' && document.activeElement !== $('back')) { e.preventDefault(); if (!e.repeat) confirmPick(); return; }
  if (!active()) return; const m = MAPS[S.game === 'versus' ? 'two' : 'one'][e.code]; if (!m) return; e.preventDefault(); if (e.repeat) return; const [i, k] = m; if ('lrudg'.includes(k)) { hold[i][k] = 1; if (k === 'l' || k === 'r') dirTap(i, k === 'r' ? 1 : -1); } else act(i, k);
});
addEventListener('keyup', e => { const m = MAPS[S.game === 'versus' ? 'two' : 'one'][e.code]; if (m) delete hold[m[0]][m[1]]; }); addEventListener('blur', () => { hold[0] = {}; hold[1] = {}; });
const pad = $('pad'), nub = $('nub'); let padId = null, lastDir = 0;
function padMove(e) { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = e.clientX - r.left - R, y = e.clientY - r.top - R; const d = Math.hypot(x, y), k = Math.min(1, R * .62 / (d || 1)); nub.style.transform = `translate(${x * k}px,${y * k}px)`; const nx = d > R * .24 && Math.abs(x) > d * .38 ? Math.sign(x) : 0, ny = d > R * .3 && Math.abs(y) > d * .5 ? Math.sign(y) : 0; if (nx !== lastDir) { if (nx && active()) dirTap(0, nx); lastDir = nx; } touch.x = nx; touch.y = ny; }
pad.addEventListener('pointerdown', e => { e.preventDefault(); padId = e.pointerId; try { pad.setPointerCapture(padId); } catch { } padMove(e); }); pad.addEventListener('pointermove', e => { if (e.pointerId === padId) padMove(e); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => pad.addEventListener(n, e => { if (e.pointerId !== padId) return; padId = null; lastDir = 0; touch.x = touch.y = 0; nub.style.transform = ''; }));
for (const [id, k] of [['bA', 'a'], ['bB', 'b'], ['bS', 's'], ['bU', 'su'], ['bT', 'g']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); act(0, k); });
$('bG').addEventListener('pointerdown', e => { e.preventDefault(); touch.g = true; try { $('bG').setPointerCapture(e.pointerId); } catch { } }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => $('bG').addEventListener(n, () => touch.g = false));
const setTouch = () => { if (!document.documentElement.classList.contains('touch')) { document.documentElement.classList.add('touch'); resize(); } }; if (matchMedia('(pointer:coarse)').matches) setTouch(); addEventListener('touchstart', setTouch, { passive: true, once: true });
document.addEventListener('contextmenu', e => e.preventDefault());
let held; function pause(p) {
  const net = S.game === 'online' && Net.on; if (p && (active() || S.mode === 'ko')) { const c = F.p[S.me].c, m = MOVES[c.id]; $('pHead').textContent = net ? c.name + ' 기술' : '일시정지'; $('list').innerHTML = [['약 4번', '주먹 - 주먹 - 앞차기 - 돌려차기'], ['강', '무기나 주먹으로 크게 치는 강공격'], ['아래 + 약', '옆차기'], ['아래 + 강', '띄우기, 맞히면 공중 콤보'], ['점프 중 약 / 강', '공중 공격'], ['점프 중 필살', '한 번 더 뛴다. 두 번 누르면 3단 점프'], ['앞으로 두 번', '돌진'], ['방어', '맞기 직전에 누르면 퍼펙트 가드'], ...(MOVES[c.id].gr ? [['가까이에서 잡기', '방어도 뚫는다 (약 + 강을 같이 눌러도 됨)']] : []), ['잡혔을 때 잡기', '바로 누르면 풀려난다'], ['필살', m.sp.name], ['앞 + 필살', m.spf.name], ['아래 + 필살', m.sg.name + ' (고유기). ' + m.sg.tip], ['초필살', m.su.name + ' (게이지 가득)']].map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join(''); $('keys').textContent = S.game === 'versus' ? '1P: WASD 이동, F 약, G 강, H 필살, T 초필살, R 방어 / 2P: 방향키 이동, K 약, L 강, ; 필살, O 초필살, P 방어' : 'WASD나 방향키 이동, J 약, K 강, L 필살, I 초필살, 스페이스 방어'; $('pNote').hidden = !net; $('quit').textContent = net ? '대전 나가기' : '처음 화면'; if (net) $('pause').hidden = false; else { held = S.mode; S.mode = 'pause'; screen('pause'); Snd.pause(true); } $('resume').focus({ preventScroll: true }); }
  else if (!p && net) $('pause').hidden = true; else if (!p && S.mode === 'pause') { S.mode = held; Snd.pause(false); screen(null); }
}
$('bPause').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('quit').onclick = $('rHome').onclick = () => { Snd.pause(false); Net.close(); title(); }; $('rAlt').onclick = () => { if (S.game === 'online') { Net.send({ c: 'choose' }); Net.choose(); } else select(S.game); }; $('rGo').onclick = () => S.after(); $('back').onclick = () => { Net.close(); title(); }; $('ok').onclick = confirmPick;
$('m3d').onclick = () => { const n = Post.ok ? 3 : 2, now = Post.on ? 2 : Solid.on ? 1 : 0; quality((now + n - 1) % n); store.set('look', Post.on ? 2 : Solid.on ? 1 : 0); };
$('mArcade').onclick = () => select('arcade'); $('mVersus').onclick = () => select('versus'); $('mTrain').onclick = () => select('train');
$('grid').onclick = e => { const b = e.target.closest('button'); if (!b || $('ok').disabled) return; Snd.play('move'); showPick(b.dataset.c); $('grid').querySelector(`[data-c=${S.cur}]`).focus({ preventScroll: true }); };
$('diff').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.diff = b.dataset.d; store.set('diff', S.diff); drawDiff(); $('diff').querySelector('[aria-pressed=true]').focus(); };
document.querySelectorAll('.snd').forEach(b => b.onclick = () => { Snd.init(); Snd.mute(Snd.on); store.set('mute', !Snd.on); sndUi(); }); function sndUi() { document.querySelectorAll('.snd').forEach(b => { b.textContent = Snd.on ? '소리 켜짐' : '소리 꺼짐'; b.setAttribute('aria-pressed', Snd.on); }); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (S.game !== 'online') pause(true); Snd.pause(true); } else if (S.mode !== 'pause') Snd.pause(false); });

// ---- Loop ----
// Solid figures cost more to draw: a phone that cannot keep up first gets a smaller picture, then flat figures.
const Q = { n: 0, sum: 0, cut: 1 };
function quality(n) { Solid.on = n > 0 && Solid.ok; Post.on = n > 1 && Post.ok; Q.cut = 1; Q.n = Q.sum = Q.bad = 0; solidUi(); resize(); }
function solidUi() { $('m3d').textContent = '화질: ' + (Post.on ? '최고' : Solid.on ? '보통' : '가볍게'); $('m3d').hidden = !Solid.ok; $('turnTip').hidden = !Solid.on; Hero.told(); }
// Says so when the bodies are not there, instead of silently showing flat pictures.
Hero.told = () => { const n = Hero.ok ? Hero.left.length : Hero.ids.length, e = $('miss3d'); e.hidden = !n; e.textContent = n ? '3D 캐릭터 ' + n + '명을 다시 불러오는 중입니다. 계속 나오면 게임을 닫았다가 다시 열어 주세요' : ''; };
function watch(dt) { if (!Solid.on || document.hidden || dt <= 0) return; Q.n++; Q.sum += dt; if (Q.n < 150) return; const ms = Q.sum / Q.n * 1000; Q.n = Q.sum = 0; if (ms < 27) { Q.bad = 0; return; } if (++Q.bad < 2) return; Q.bad = 0; if (Post.on && (Q.cut < .85 || ms > 38)) { if (store.get('look', null) !== 2) { quality(1); return; } } if (Q.cut > .55) { Q.cut = Math.max(.5, Q.cut * (ms > 38 ? .6 : .8)); resize(); } else if (ms > 38 && store.get('look', null) === null) { Solid.on = false; solidUi(); Q.cut = 1; resize(); } }
function resize() { const w = cv.clientWidth || 1, h = cv.clientHeight || 1; let d = Math.min(devicePixelRatio || 1, 2); if (w * h * d * d > 3e6) d = Math.sqrt(3e6 / (w * h)); d *= Solid.on ? Q.cut : 1; const W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } F.W = w; F.H = h; }
function tick(dt) { if (S.mode === 'pause' || (Net.on && Net.away && ['vs', 'intro', 'fight', 'ko'].includes(S.mode))) return; if (active() || S.mode === 'ko') { sync(0); sync(1); } flow(dt); if (far() && ['vs', 'intro', 'fight', 'ko', 'result'].includes(S.mode)) Net.coast(dt); else stepFight(dt); camera(dt); F.shake *= Math.exp(-dt * 8); F.flash *= Math.exp(-dt * 7); }
function paint() {
  scene(); const L = LOOK[F.bg] || {}, sel = S.mode === 'select'; Post.end({ wet: L.wet && (sel ? [L.wet[0], L.wet[1], L.wet[2], Math.max(.5, L.wet[3])] : L.wet), lo: L.lo, hi: L.hi, glow: .42 * (1 - .75 * Math.min(1, F.flash)), t: F.clock });
}
function scene() {
  F.frame = (F.frame || 0) + 1;
  if (S.mode === 'select') { const f = F.p[0]; f.spin = S.spin; f.all = Solid.on; const port = F.H > F.W, tall = f.c.tall ? port ? Math.max(1.22, f.c.tall / 560) : Math.max(1.13, f.c.tall / 610) : 1, vw = tall * (port ? 640 * Math.min(1, F.W / F.H * 1.7) : 640 * F.W / F.H); F.cam.x = port ? f.c.tall ? 22 : 0 : vw * .2; F.cam.w = vw; const [vh, top] = view(vw, F.cam.x, port ? .52 : .9); F.focus = .6; drawBg(F.bg, vw, vh, top, .6); weather(F.bg, 0, vw, vh, top); GL.fx('glow', f.x, 4, 420, 80, 0, [0, 0, 0], .95); GL.fx('glow', f.x, -230, 900, 900, 0, LIGHT[f.c.col], .4, 1); if (Solid.on) drawFighter(f, { shadow: 1 }); Hero.swirl(f, 0); drawFighter(f); drawTrail(f); Hero.swirl(f, 1); GL.flush(); return; }
  drawFight(); if (['intro', 'fight', 'ko'].includes(S.mode)) hud();
}
// Turning the figure with a finger while choosing.
S.spin = 0; S.turnV = 0; { let id = null, x = 0; const box = $('select'); box.addEventListener('pointerdown', e => { if (id !== null || e.target.closest('button,#grid') || !Solid.on) return; id = e.pointerId; x = e.clientX; S.turnV = 0; S.held = 1; S.turnT = performance.now(); try { box.setPointerCapture(id); } catch { } }); box.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const d = (e.clientX - x) / Math.min(innerWidth, 700) * 6.8, t = performance.now(), q = Math.max(8, t - S.turnT) / 1000; x = e.clientX; S.turnT = t; S.wait = -1.5; S.spin += d; S.turnV += (d / q - S.turnV) * .4; }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => box.addEventListener(n, e => { if (e.pointerId === id) { id = null; S.held = 0; if (performance.now() - S.turnT > 90) S.turnV = 0; S.turnV = clamp(S.turnV, -7, 7); } })); }
let lastT = 0; function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, (now - lastT) / 1000 || 0); lastT = now; if (S.mode === 'select' && !S.held) { S.spin += S.turnV * dt; S.turnV *= Math.exp(-dt * 4); S.spin -= Math.round(S.spin / TAU) * TAU; } watch(dt); if (F.auto || S.mode === 'load') return; const n = Math.max(1, Math.ceil(dt / .0175)); for (let i = 0; i < n; i++) tick(dt / n); if (Net.on) { if (Net.host) { Net.flush(); if (now - Net.repAt > Net.gap || !Net.repAt) { Net.repAt = now; Net.report(); } } Net.tick(now); } paint(); }
async function url(n) { if (window.PACK && PACK[n]) return PACK[n]; const u = `img/${n}.webp`; try { const r = await fetch(u); if (!r.ok) throw 0; return URL.createObjectURL(await r.blob()); } catch { return u; } }
// The light of a stage is taken from its picture.
function mood(id, i) { const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data, a = [0, 0, 0]; for (let k = 0; k < 256; k++) if (k % 4 < 3) a[k % 4] += d[k] / 16320; const m = Math.max(...a, .05), n = a.map(v => v / m); F.env[id] = { sky: n.map(v => .5 * (.72 + .28 * v) + .05), rim: n.map(v => .5 * Math.pow(v, 1.6) + .08) }; }
const Bg = {
  at: {}, busy: {}, kept: [], shown: '',
  get(id) { return this.at[id] || (this.at[id] = url('bg_' + id)); },
  want(id) {
    if (GL.tex['bg_' + id]) return; return this.busy[id] || (this.busy[id] = (async () => {
      try {
        const i = new Image(); i.src = await this.get(id); await i.decode(); GL.upload('bg_' + id, i); mood(id, i); if (Post.ok) soften(id, i); this.kept.push(id);
        while (this.kept.length > 3) { const k = this.kept.findIndex(x => x !== this.shown && x !== F.bg && x !== id); if (k < 0) break; const [x] = this.kept.splice(k, 1); GL.drop('bg_' + x); GL.drop('bb_' + x); }
      } catch { delete this.at[id]; await new Promise(r => setTimeout(r, 1500)); }
      delete this.busy[id];
    })());
  },
  pick(id) { if (GL.tex['bg_' + id]) return this.shown = id; if (LOOK[id]) this.want(id); return this.shown; },
  async rest() { for (const id in LOOK) { await this.get(id); await new Promise(r => setTimeout(r, 60)); } },
};
async function boot() {
  try { await Promise.race([document.fonts.load('96px "Black Han Sans"', '3'), new Promise(r => setTimeout(r, 1500))]); } catch { }
  resize(); if (!GL.init(cv)) { $('loadText').textContent = '이 브라우저에서는 WebGL을 켤 수 없어 게임을 실행하지 못합니다. 다른 브라우저로 열어 주세요.'; return; }
  { Solid.setup(); if (Solid.ok) Post.setup(); const q = location.search, a = store.get('solid', true) ? 2 : 0; quality(/[?&]flat/.test(q) ? 0 : /[?&]plain/.test(q) ? 1 : store.get('look', a)); }
  artwork(); const imgs = ['live', ...(Solid.ok ? [...RELIEFS.map(a => 'z_' + a), ...BACKS.map(a => 'b_' + a), ...Object.keys(LOFTS).map(a => 's_' + a)] : []), ...Object.entries(RIG).flatMap(([k, r]) => Object.keys(r.parts).map(p => k + '_' + p)), 'meghead', 'bro', 'chiskull', 'voidorb', 'redorb', 'daisyfx', 'bigburger', 'beast', 'dragon', 'serpent', 'pillar']; let done = 0; const all = imgs.length + ORDER.length + Hero.ids.length, tk = () => $('loadBar').style.width = ++done / all * 100 + '%';
  try { await Promise.all([...imgs.map(async n => { const i = new Image(); i.src = await url(n); await i.decode(); GL.upload(n, i); tk(); }), ...ORDER.map(async k => { thumbs[k] = await url('t_' + k); tk(); }), Hero.load(tk), Bg.want('city')]); Bg.shown = 'city'; Bg.rest(); } catch { $('loadText').textContent = '그림을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'; return; }
  Hero.told(); measure(); Snd.mute(store.get('mute', false)); sndUi(); new ResizeObserver(resize).observe(cv); $('load').hidden = true; title(); invited(); requestAnimationFrame(frame);
}
