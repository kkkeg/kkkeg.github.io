// One challenge a day, the same for everybody: the day's number picks the hero, the stage, the rule and every offer.
import { HEROES } from './actors.js';
import { STAGES } from './maps.js';
import { LEVELS } from './options.js';
import { UPGRADES, TOP, COMBOS } from './upgrades.js';
const DAY = 864e5, KST = 9 * 36e5; // the day changes at midnight in Korea, wherever the phone is
export const dayNo = (t = Date.now()) => Math.floor((t + KST) / DAY), dateOf = n => { const d = new Date(n * DAY); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`; };
export const leftToday = () => { const m = Math.ceil((DAY - (Date.now() + KST) % DAY) / 6e4); return m > 60 ? `${m / 60 | 0}시간` : `${m}분`; };
export function dice(s) { let a = 2166136261; for (const c of String(s)) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// pow: what the hero deals; hurt: what they take; the rest goes into the level (options.js) or is read where it matters
export const RULES = [
  { id: 'glass', name: '유리 대포', text: '주는 피해도 받는 피해도 두 배입니다.', pow: 2, hurt: 2 },
  { id: 'wind', name: '바람의 날', text: '돌진이 세 배 빨리 다시 찹니다.', dash: .34 },
  { id: 'star', name: '필살의 날', text: '필살기가 두 배 반 빨리 찹니다.', charge: 2.5 },
  { id: 'crowd', name: '인해전술', text: '적이 훨씬 많이 나오지만 약합니다.', lv: { n: 1.8, hp: .65 } },
  { id: 'rich', name: '보급의 날', text: '방을 비울 때마다 장비를 두 개 고릅니다.', picks: 2, lv: { hp: 1.15 } },
  { id: 'dry', name: '메마른 날', text: '체력이 차지 않습니다. 대신 공격력이 60% 오릅니다.', dry: true, pow: 1.6, lv: { mend: 0 } },
  { id: 'rush', name: '폭주의 날', text: '나도 적도 공격이 훨씬 빨라집니다.', tempo: 1.35, lv: { pace: 1.3 } },
  { id: 'lord', name: '대장의 날', text: '방마다 대장이 나옵니다. 장비를 세 번 다시 뽑을 수 있습니다.', rolls: 3, lv: { lord: true, n: .8 } },
];
for (const q of RULES) q.level = { ...LEVELS[1], ...q.lv, name: q.name };
// every one of them comes up once before any comes back
const turn = (list, n, key) => shuffle(list, dice(key + (n / list.length | 0)))[n % list.length];
const ALL = Object.keys(HEROES), START = 10;
export function plan(n = dayNo()) {
  const r = dice('day' + n), stage = turn(STAGES.map((_, i) => i).filter(i => !STAGES[i].end), n, 's'), boss = STAGES[stage].boss; let hero = turn(ALL, n, 'h'); if (hero === boss) hero = 'hero'; const lvl = { sig: 1 }, rule = turn(RULES, n, 'r');
  const c = COMBOS[r() * COMBOS.length | 0]; lvl[c.a] = lvl[c.b] = 1; for (let k = 3; k < START; k++) { const own = Object.keys(lvl).filter(m => lvl[m] < TOP), out = UPGRADES.filter(u => !lvl[u.id]); if (r() < .4) lvl[own[r() * own.length | 0]]++; else lvl[out[r() * out.length | 0].id] = 1; }
  const maxHp = HEROES[hero].hp + 40 * (lvl.armor || 0) + 40; return { n, hero, stage, boss, rule, date: dateOf(n), kit: { id: hero, mods: Object.keys(lvl), lvl, hp: maxHp, maxHp, boost: 0, gauge: 0, lo: 1, rr: rule.rolls || 1, bond: {} } };
}
// what a run is worth; the parts are shown on the last page
export function worth({ rooms, win, time, kills, hurt }) { const a = [['비운 방', rooms * 1000], ['처치', kills * 15]]; if (win) a.push(['보스 격파', 4000], ['시간', Math.max(0, Math.round(3600 - time * 12))], ['덜 다침', Math.max(0, Math.round(2400 - hurt * 6))]); return { parts: a, sum: a.reduce((s, q) => s + q[1], 0) }; }
