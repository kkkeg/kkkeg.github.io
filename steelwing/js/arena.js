// Boss rush (all of them, one after another) and awakened bosses (one at a time), with their pages. Neither touches a save.
import { HEROES } from './actors.js';
import { STAGES } from './maps.js';
import { KINDS } from './minions.js';
import { LEVELS } from './options.js';
import { dyeOf } from './chars.js';
import { sfx } from './sound.js';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, hex = c => '#' + c.toString(16).padStart(6, '0'), N = STAGES.length;
export const WILD_AT = 10; // from here on the bosses of the rush are awakened
// some take to their new moves better than others; their health evens it out (measured with a bot)
const EVEN = { toy: 1.4, viking: 1.25, horned: 1.25, prophet: 1.35, rust: 1.3, shark: 1.3, spider: 1.35, hood: 1.4, witch: 1.05, sun: .48, seer: .72, tyrant: 1.15, mage: .76, pup: .76, storm: .7, beast: .85, dragon: .82, tree: .88, king: .95, chimera: .95 };
// what the two modes do to the numbers (see options.js); deep: how much a blow takes, up: how much a boss can take
export const MODES = {
  rush: { rolls: 2, picks: 3, mend: .22, level: { ...LEVELS[2], name: '보스 연속전', dmg: 1.2, hp: 1, mend: 0 }, deep: t => .15 + t * .2, up: t => .62 + t * .135 },
  wild: { rolls: 3, picks: 6, mend: 0, level: { ...LEVELS[2], name: '각성 보스', dmg: 1, hp: 1, mend: 0 }, deep: t => .35 + t * .015, up: t => (.88 + t * .008) * (EVEN[STAGES[t].boss] || 1) },
};
const last = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0; }; export const eul = w => w + (last(w) ? '을' : '를'), wa = w => w + (last(w) ? '과' : '와');
export const clock = s => `${s / 60 | 0}분 ${String(s % 60 | 0).padStart(2, '0')}초`;

export function arena({ G, $, store, show, faceAt, ready, chosen, go, shelf, reach, beatIt, share }) {
  let boss = ''; const best = () => store.get('rush', { n: 0, t: 0 }), crewBest = () => store.get('rushCrew', { n: 0, t: 0 }), woke = id => shelf.woke(id), met = id => !!store.get('book', {})[id], row = (box, lit, now = -1) => { box.textContent = ''; STAGES.forEach((s, i) => { const f = el('i', 'face' + (lit(i, s.boss) ? '' : ' off') + (i === now ? ' now' : '') + (i >= WILD_AT && box.id !== 'wildList' ? ' woke' : '')); faceAt(f, s.boss); f.title = lit(i, s.boss) ? KINDS[s.boss].name : ''; box.append(f); }); };
  const line = o => o.n ? `${o.n >= N ? `${N}명 모두 격파` : `${o.n}명 격파`}${o.t ? `, ${clock(o.t)}` : ''}` : '아직 기록 없음';
  const who = k => { const id = chosen(); faceAt($(`#${k} .mine .face`), id); $(`#${k} .mine strong`).textContent = HEROES[id].name; };
  // ---- pages
  function dares() { G.mode = ''; const o = best(), n = STAGES.filter(s => woke(s.boss)).length; $('#rushLine').textContent = o.n ? `최고 기록: ${line(o)}` : '보스 스무 명과 쉬지 않고 싸웁니다'; $('#wildLine').textContent = n ? `각성 보스 ${n} / ${N}명 격파` : '이긴 보스가 더 강해져 돌아옵니다'; show('dares'); }
  function rush() { G.mode = 'rush'; who('rush'); $('#rushBest').textContent = `혼자: ${line(best())}`; $('#rushCrew').textContent = `파티: ${line(crewBest())}`; const n = Math.max(best().n, crewBest().n); row($('#rushRow'), i => i < n); show('rush'); wait('#bRushGo', () => ready(STAGES[0].boss) && ready(chosen()), '도전하기'); }
  function wild(id = boss) {
    G.mode = 'wild'; if (!met(id)) id = STAGES.find(s => met(s.boss) && !woke(s.boss))?.boss || STAGES.find(s => met(s.boss))?.boss || ''; boss = id; who('wild'); const box = $('#wildList'), y = box.scrollTop; box.textContent = '';
    for (const { boss: k } of STAGES) { const has = met(k), b = el('button', (has ? '' : 'lock') + (woke(k) ? ' won' : '')), f = el('i', 'face'); b.type = 'button'; faceAt(f, k); b.append(f, el('span', '', has ? KINDS[k].name : '???')); b.setAttribute('aria-pressed', k === id); b.setAttribute('aria-label', has ? KINDS[k].name + (woke(k) ? ', 이겼습니다' : '') : '아직 이기지 못한 보스'); b.onclick = () => { if (!has) { $('#wildText').textContent = '보통 모습을 먼저 한 번 이겨야 도전할 수 있습니다.'; return; } sfx('pick'); wild(k); }; box.append(b); }
    box.scrollTop = y; const d = id && dyeOf(id, 4); $('#wildText').textContent = !id ? '아직 이긴 보스가 없습니다. 보스를 한 번 이기면 각성한 모습에 도전할 수 있습니다.' : woke(id) ? `이미 이겼습니다. ${d.name} 색은 업적 화면에서 입힐 수 있습니다.` : `이기면 ${KINDS[id].name}의 ${d.name} 색이 열립니다.`; $('#wildDye').hidden = !id; if (d) $('#wildDye').style.background = hex(d.c); show('wild'); if (!y) box.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' }); wait('#bWildGo', () => !!boss && ready(boss) && ready(chosen()), '도전하기', !id);
  }
  let timer = 0; function wait(b, ok, text, never) { const e = $(b), look = () => { const y = ok(); e.disabled = !y; e.textContent = y || never ? text : '불러오는 중'; if (y || never || e.closest('.screen').hidden) clearInterval(timer); }; clearInterval(timer); timer = setInterval(look, 200); look(); }
  const back = () => G.mode === 'rush' ? rush() : G.mode === 'wild' ? wild() : dares();
  const start = () => go(G.mode, G.mode === 'wild' ? STAGES.findIndex(s => s.boss === boss) : 0);
  // ---- the last page. win: everything that stood in the way has fallen
  function end(win) {
    const c = G.coop, rows = []; let share0 = ''; if (G.mode === 'rush') {
      const n = G.tier + (win || G.cleared ? 1 : 0), key = c ? 'rushCrew' : 'rush', o = store.get(key, { n: 0, t: 0 }), up = n > o.n || (n === o.n && n && G.runT < o.t); if (up) store.set(key, { n, t: Math.round(G.runT), h: G.hero.id }); shelf.top(c ? 'rushCrew' : 'rush', n); reach();
      $('#endHead').textContent = win ? '보스 연속전 완주' : `보스 ${n}명 격파`; $('#endText').textContent = win ? `보스 ${N}명을 쉬지 않고 모두 쓰러뜨렸습니다.` : `${n + 1}번째 ${G.boss?.name || KINDS[G.stage.boss].name}에게 막혔습니다. 체력이 ${Math.ceil(G.boss.hp / G.boss.maxHp * 100)}% 남아 있었습니다.`; $('#endText').textContent += !n ? '' : up ? o.n ? ' 최고 기록을 넘었습니다.' : ' 첫 기록입니다.' : ` 최고 기록은 ${o.n}명입니다.`;
      rows.push(['기록', `${n} / ${N}명`], ['시간', clock(G.runT)], [c ? '함께한 친구' : '영웅', c ? c.allies.map(a => a.name).join(', ') || '없음' : G.hero.K.name]); row($('#endRow'), i => i < n, win ? -1 : n); $('#endRow').hidden = false; share0 = `강철 날개 보스 연속전${c ? ` (${c.allies.length + 1}명 파티)` : ''}: ${win ? `보스 ${N}명을 모두 쓰러뜨렸습니다!` : `보스 ${n}명 격파!`} ${clock(G.runT)}. 나를 이겨 보세요.`;
    } else {
      const id = G.stage.boss, first = win && !woke(id), d = dyeOf(id, 4); if (win) { shelf.wake(id); if (first) beatIt(id); reach(); } $('#endHead').textContent = win ? '각성 보스 격파' : '각성 보스에게 졌습니다'; $('#endText').textContent = first ? `${KINDS[id].name}의 ${d.name} 색을 얻어서 바로 입혔습니다. 색은 업적 화면에서 바꿀 수 있습니다.` : win ? `각성한 ${eul(KINDS[id].name)} 다시 이겼습니다.` : `체력이 ${Math.ceil(G.boss.hp / G.boss.maxHp * 100)}% 남아 있었습니다.`;
      rows.push(['보스', KINDS[id].name], ['시간', clock(G.runT)], ['영웅', G.hero.K.name]); share0 = `강철 날개에서 각성한 ${eul(KINDS[id].name)} ${clock(G.runT)}에 이겼습니다.`;
    }
    return { rows, share: () => share(share0), canShare: G.mode === 'rush' || win };
  }
  return { dares, rush, wild, back, start, end, best, pick: k => { boss = k; } };
}
