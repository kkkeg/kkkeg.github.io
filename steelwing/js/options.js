// The player's choices: how hard the monsters are, and whether the phone buzzes with each blow.
// hp: monsters' health; dmg: what their blows take; n: how many come; pace: how soon they strike again; mend: health back after a room
export const LEVELS = [
  { name: '쉬움', text: '적이 약하고, 방을 비우면 체력이 많이 찹니다', hp: .75, dmg: .6, n: 1, pace: .8, mend: 60 },
  { name: '보통', text: '처음 설계한 그대로의 난이도입니다', hp: 1, dmg: 1, n: 1, pace: 1, mend: 40 },
  { name: '어려움', text: '적이 늘고, 더 아프고 잦게 공격합니다', hp: 1.2, dmg: 1.35, n: 1.3, pace: 1.2, mend: 30 },
  { name: '악몽', text: '적이 훨씬 많고, 몇 대만 맞아도 쓰러집니다', hp: 1.35, dmg: 1.55, n: 1.45, pace: 1.3, mend: 25 },
  { name: '지옥', text: '두 번째 방부터 늘 대장이 나오고, 체력이 거의 차지 않습니다', hp: 1.55, dmg: 1.85, n: 1.6, pace: 1.45, mend: 12, lord: true },
];
export const BUZZ = ['끔', '약하게', '강하게'];
export const canBuzz = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches;
// name: [rank, pattern in ms]; a weaker buzz never cuts a stronger one short
const P = { hit: [1, [16]], big: [2, [34]], dash: [1, [12]], kill: [2, [26]], block: [3, [18, 30, 18]], hurt: [4, [60]], special: [5, [45, 35, 110]], down: [6, [130, 60, 220]], boss: [6, [70, 50, 70, 50, 70, 50, 260]] };
let force = 1, rank = 0, until = 0;
export const setBuzz = v => { force = v; if (!v && canBuzz) navigator.vibrate(0); };
export function buzz(k) {
  if (!force || !canBuzz) return; const [r, p] = P[k], now = performance.now(); if (now < until + 25 && r <= rank) return;
  const q = p.map((v, i) => i % 2 ? v : Math.round(v * (force === 2 ? 1.7 : 1))); rank = r; until = now + q.reduce((a, b) => a + b, 0); try { navigator.vibrate(q); } catch { }
}
