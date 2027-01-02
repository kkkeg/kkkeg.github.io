// Pages and small things around the fights: the day's challenge, goals and colours, a party's result table, quick words.
import * as THREE from 'three';
import { HEROES, STARS } from './actors.js';
import { STAGES } from './maps.js';
import { KINDS } from './minions.js';
import { dyeOf } from './chars.js';
import { UPGRADES, modOf, COMBOS } from './upgrades.js';
import { plan, dayNo, dateOf, leftToday, worth, dice } from './daily.js';
import { FEATS, prize, shelfOf } from './feats.js';
import { GLOWS } from './glow.js';
import { eul } from './arena.js';
import { SAYS } from './coop.js';
import { medals, icon } from './medals.js';
import { sfx } from './sound.js';
const { min, max } = Math, hex = c => '#' + c.toString(16).padStart(6, '0'), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };

export function extras({ G, $, store, show, faceAt, wearKit, start, recolor, painted, tryOn }) {
  const shelf = shelfOf(store), fmt = n => Math.round(n).toLocaleString('ko-KR');
  // ---------------------------------------------------------------- goals
  const queue = []; let busy = false; function next() { if (G.fin || (G.boss?.st === 'die' && !G.boss.fin)) { busy = true; setTimeout(next, 400); return; } const q = queue.shift(), e = $('#feat'); if (!q) { busy = false; return; } busy = true; e.querySelector('strong').textContent = q[0]; e.querySelector('span').textContent = q[1]; e.hidden = false; void e.offsetWidth; e.classList.add('on'); sfx('win'); setTimeout(() => { e.classList.remove('on'); setTimeout(() => { e.hidden = true; next(); }, 350); }, 3400); }
  const tellOf = (a, b) => { queue.push([a, b]); if (busy) return; if (G.boss && G.state === 'play') { busy = true; setTimeout(next, 600); } else next(); };
  const reach = quiet => { const a = shelf.check(store.get('book', {})); if (!a.length) return; if (quiet || a.length > 2) tellOf(`업적 ${a.length}개 달성`, '시작 화면의 업적에서 받은 것을 볼 수 있습니다'); else for (const f of a) tellOf(`업적 달성: ${f.name}`, `받은 것: ${prize(f.win)}`); store.set('feat!', 1); };
  const paints = store.get('paint', {}), paint = id => paints[id] === 4 ? shelf.woke(id) ? 4 : 0 : min(paints[id] | 0, shelf.bodies()), glow = () => shelf.glows().includes(store.get('glow', 0)) ? store.get('glow', 0) : 0;
  const dress = (id, i) => { paints[id] = i; store.set('paint', paints); };
  function openFeats() {
    store.set('feat!', 0); { const w = $('#dyeWho'), x = w.scrollLeft; w.textContent = ''; for (const k of painted()) { const b = el('button'), f = el('i', 'face'); faceAt(f, k); b.type = 'button'; b.append(f); b.setAttribute('aria-label', HEROES[k].name); b.setAttribute('aria-pressed', k === G.hero.id); b.onclick = () => { sfx('pick'); tryOn(k); openFeats(); }; w.append(b); } w.scrollLeft = x; if (!x) requestAnimationFrame(() => w.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' })); } const id = G.hero.id, n = shelf.bodies(), box = $('#featList'), o = { book: store.get('book', {}), st: shelf.st }, chip = (row, name, c, on, lock, f) => { const b = el('button', lock ? 'lock' : ''), i = el('i'); i.style.background = c; b.append(i, name); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', name + (lock ? `, 잠김. ${lock}` : '')); b.onclick = () => { if (lock) { $('#featNote').textContent = lock; return; } sfx('pick'); f(); recolor(); openFeats(); }; row.append(b); };
    const from = w => { const f = FEATS.find(w); return `'${f.name}' 업적으로 열립니다: ${f.text}`; };
    $('#featNote').textContent = `${HEROES[id].name}의 색입니다. 잠긴 색을 누르면 여는 방법이 나옵니다.`; const A = $('#bodyRow'), B = $('#glowRow'); A.textContent = B.textContent = '';
    for (let i = 0; i < 5; i++) { const d = dyeOf(id, i); if (i === 4 && !d) break; chip(A, d ? d.name : '원래', d ? hex(d.c) : 'linear-gradient(135deg,#eef1f2,#6d8190)', paint(id) === i, i === 4 ? shelf.woke(id) ? '' : `각성한 ${eul(HEROES[id].name)} 이기면 열립니다` : i > n ? from(f => f.win.body === i) : '', () => dress(id, i)); }
    const open = shelf.glows(); GLOWS.forEach((g, i) => chip(B, g ? g.name : '원래', !g ? 'linear-gradient(135deg,#eef1f2,#6d8190)' : g.rain ? 'conic-gradient(#f44,#fc4,#4f8,#4cf,#a6f,#f44)' : hex(g.c), glow() === i, g && !open.includes(i) ? from(f => f.win.glow === i) : '', () => store.set('glow', i)));
    const y = box.scrollTop; box.textContent = ''; $('#featN').textContent = `${shelf.got.size} / ${FEATS.length}`; for (const f of [...FEATS].sort((p, q) => shelf.got.has(p.id) - shelf.got.has(q.id))) { const v = min(f.goal, f.get(o)), done = shelf.got.has(f.id), d = el('div', done ? 'goal done' : 'goal'), b = el('div', 'bar2'), i = el('i'); i.style.transform = `scaleX(${done ? 1 : v / f.goal})`; b.append(i); d.append(el('strong', '', f.name), el('em', '', prize(f.win)), el('span', '', f.text), el('small', '', done ? '달성' : `${v} / ${f.goal}`), b); box.append(d); }
    box.scrollTop = y; show('feats');
  }
  // ---------------------------------------------------------------- the day's challenge
  const log = () => { const o = store.get('day', {}); return o.n === dayNo() ? o : { n: dayNo(), best: 0, tries: 0, win: false }; };
  const today = () => { const o = log(); return o.best ? [o.n, o.best] : undefined; };
  function openDaily() {
    const p = plan(), o = log(), ready = G.ready && p; $('#dayDate').textContent = p.date; faceAt($('#dayFace'), p.hero); $('#dayHero').textContent = HEROES[p.hero].name; $('#dayBoss').textContent = `${STAGES[p.stage].name}, 보스 ${KINDS[p.boss].name}`; $('#dayRule strong').textContent = p.rule.name; $('#dayRule span').textContent = p.rule.text;
    $('#dayBest').textContent = o.best ? `오늘 내 최고 기록 ${fmt(o.best)}점${o.win ? '' : ' (보스는 아직)'}, ${o.tries}번 도전` : '오늘은 아직 도전하지 않았습니다.'; $('#dayLeft').textContent = `모두 같은 영웅, 장비, 규칙으로 겨룹니다. 몇 번이든 도전할 수 있고, 새 도전은 ${leftToday()} 뒤에 열립니다.`; $('#bDayShare').hidden = !o.best; show('daily'); return ready;
  }
  function goDaily() { const p = plan(); G.daily = p; G.rule = p.rule; start(p); }
  let last = null;
  function endDaily(win) { // the last page of a challenge
    const p = G.daily, rooms = win ? 4 : G.roomI + (G.cleared ? 1 : 0), w = worth({ rooms, win, time: G.runT, kills: G.kills, hurt: G.tally.t }), o = p.n === dayNo() ? log() : { n: p.n, best: 0, tries: 0, win: false }, best = w.sum > o.best; if (win && !o.win && store.get('dayWon', 0) !== p.n) { store.set('dayWon', p.n); shelf.add('day'); } last = { n: p.n, sum: w.sum, win };
    store.set('day', { ...o, best: max(o.best, w.sum), tries: o.tries + 1, win: o.win || win }); $('#endHead').textContent = win ? '오늘의 도전 성공' : '오늘의 도전'; $('#endText').textContent = `${fmt(w.sum)}점. ${best ? o.best ? '오늘 내 최고 기록을 넘었습니다.' : '오늘의 첫 기록입니다.' : `오늘 내 최고 기록은 ${fmt(o.best)}점입니다.`}`;
    return w.parts.map(([k, v]) => [k, fmt(v) + '점']).concat([['규칙', p.rule.name], ['영웅', HEROES[p.hero].name]]);
  }
  const shareDaily = note => { const o = log(), p = plan(); return send(note, '강철 날개 오늘의 도전', `강철 날개 ${p.date} 오늘의 도전 (${HEROES[p.hero].name}, ${p.rule.name}): ${fmt(o.best)}점${o.win ? ', 보스 격파!' : ''} 나를 이겨 보세요.`); };
  async function send(note, title, text) {
    const url = document.querySelector('link[rel=manifest]') ? location.origin + location.pathname : '';
    if (matchMedia('(pointer: coarse)').matches && navigator.share) { try { await navigator.share({ title, text, ...(url ? { url } : {}) }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text + (url ? ' ' + url : '')); note.textContent = '복사했습니다. 친구에게 붙여 넣어 보내세요.'; } catch { note.textContent = text; }
  }
  // the same offers for the same room, whoever plays and however often
  const roll = tag => G.daily ? dice(`${G.daily.n}/${G.roomI}/${tag}`) : Math.random;
  // ---------------------------------------------------------------- what everyone did in this stage
  let shown = '';
  function crewTable() {
    const c = G.coop, box = $('#endCrew'), on = !!c && !c.duel, y = G.tally; if (!on) { box.hidden = true; return; } const all = [{ me: true, n: c.name, h: G.hero.id, c: c.skin(c.s.me), t: [y.d, y.k, y.r, y.x, y.t, y.b, y.c, y.s, y.f, y.j].map(Math.round) }, ...[...c.tallies.values()].slice(0, 5).map(q => ({ ...q }))]; if (all.length < 2) { box.hidden = true; return; } box.hidden = false;
    const key = JSON.stringify(all); if (key === box.dataset.key) return; box.dataset.key = key; const run = c.run + '/' + G.tier + '/' + G.result, first = run !== shown; shown = run; medals(all); const top = max(1, ...all.map(q => q.t[0])), joint = max(...all.map(q => q.t[9])); box.textContent = ''; box.classList.toggle('go', first);
    const head = el('div', 'crewHead'); head.append(el('b', '', '우리 팀 결과'), el('span', '', joint ? `합동 필살기 ${joint}번` : '합동 필살기는 아직 없습니다')); box.append(head);
    all.sort((p, q) => q.best - p.best).forEach((q, n) => { // the best of the party stands on top
      const d = el('div', 'mate2' + (q.me ? ' me' : '') + (q.best ? ' best' : '')), f = el('i', 'face'), b = el('div', 'bar2'), i = el('i'), y = dyeOf(q.h, q.c), m = el('div', 'won'), t = el('strong', '', q.n + (q.me ? ' (나)' : '')); d.style.setProperty('--i', n); faceAt(f, q.h); i.style.transform = `scaleX(${q.t[0] / top})`; if (y) i.style.background = hex(y.c); b.append(i);
      for (const [name, ic] of q.won) { const w = el('span'); w.innerHTML = icon(ic); w.append(name); m.append(w); } const e = el('em'); if (q.best) { e.innerHTML = icon('crown'); e.append('최고의 영웅'); } d.append(f, t, e, b, el('small', '', `피해 ${fmt(q.t[0])}, 처치 ${q.t[1]}, 구조 ${q.t[2]}`), m); box.append(d);
    });
  }
  // ---------------------------------------------------------------- quick words over a hero's head
  const words = new Map(), V = new THREE.Vector3(); let sayAt = 0; function said(peer, i) { const a = peer ? G.allies.find(q => q.peer === peer) : G.hero; if (!a) return; let w = words.get(peer); if (!w) { w = { e: el('div', 'say') }; words.set(peer, w); $('#tags').append(w.e); } w.e.textContent = SAYS[i]; w.e.className = 'say' + (i ? '' : ' hot') + (peer ? '' : ' me'); w.t = 3; w.a = a; w.e.hidden = false; w.e.style.animation = 'none'; void w.e.offsetWidth; w.e.style.animation = ''; if (peer) { sfx(i ? 'pick' : 'gate'); G.buzz('kill'); } if (!i && G.state === 'play') G.fx.ring(a.pos.x, a.pos.z, 3.4, 0xff7a5a, .7); }
  function saySend(i) { const c = G.coop, t = performance.now(); sayUI(false); if (!c || t - sayAt < 700) return; sayAt = t; c.s.send(0, 'sy', i); said('', i); }
  function sayUI(on = $('#sayList').hidden) { const c = G.coop; $('#sayList').hidden = !on || !c; $('#bSay').setAttribute('aria-expanded', !$('#sayList').hidden); }
  SAYS.forEach((t, i) => { const b = el('button', '', t); b.type = 'button'; b.addEventListener('pointerdown', e => { e.preventDefault(); saySend(i); }); $('#sayList').append(b); });
  function wordsTick(dt, cam, W, H) { // also shown at the edge of the screen for a friend out of sight
    if ($('#bSay').hidden !== !G.coop) { $('#bSay').hidden = !G.coop; sayUI(false); } for (const [k, w] of words) { if ((w.t -= dt) <= 0 || !G.coop || w.a.gone) { w.e.remove(); words.delete(k); continue; } V.set(w.a.pos.x, (w.a.h || 2.5) + .9, w.a.pos.z).project(cam); w.e.hidden = !!G.cut || (G.state !== 'play' && G.state !== 'over' && G.state !== 'wait'); const x = max(62, min(W - 62, (V.x * .5 + .5) * W)), y = max(104, min(H - 210, (-V.y * .5 + .5) * H - (k ? 24 : 0))); w.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; }
  }
  // after a boss has fallen; `hits` is how often this hero was struck in that fight
  function beaten(hits) {
    const h = G.hero; if (G.coop?.duel || G.mode) return; if (G.coop) shelf.add('crew'); if (hits <= 5 && !h.dead) shelf.add('calm'); if (!G.daily) { shelf.who(h.id); if (G.runT - (G.t0 || 0) < 240) shelf.add('quick'); } if (min(G.lvI, G.low) >= 2 && !G.daily) shelf.add('hard');
  }
  const kitSeen = () => { const h = G.hero; if (G.coop?.duel || G.tut || G.daily || G.mode) return; shelf.top('sig', h.rank('sig')); shelf.top('duo', COMBOS.filter(c => h.combo(c.id)).length); };
  const reload = () => { Object.assign(shelf.st, store.get('st', {})); for (const k of store.get('feats', [])) shelf.got.add(k); Object.assign(paints, store.get('paint', {})); reach(true); }; // after a backup was brought in
  return { dress, send, reload, plan: () => plan(), shelf, reach, paint, glow, openFeats, openDaily, goDaily, endDaily, shareDaily, today, roll, crewTable, said, sayUI, saySend, wordsTick, beaten, kitSeen, tellOf };
}
