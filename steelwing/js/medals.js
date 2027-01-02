// What everyone did in a party's run, and the medals for it. `t` is what a friend's page sent:
// damage, kills, rescues, falls, damage taken, damage to the boss, longest combo, finishing moves, last blows, joint moves.
const I = {
  crown: 'M3 7l4.500 4L12 4l4.500 7L21 7l-2 12H5z', sword: 'M21 3l-1 6-9 9-3-3 9-9zM7 14l3 3-2 1 1 2-2 1-2-3-2-2 1-2 2 1z', horn: 'M4 3c0 4 2 6 4 6h8c2 0 4-2 4-6 2 4 1 8-1 10v3l-4 5H9l-4-5v-3C3 11 2 7 4 3zM8 13v2l3 1zm8 0v2l-3 1z', bolt: 'M13 2L4 14h6l-2 8 10-13h-6z',
  cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', skull: 'M12 2a9 9 0 0 0-9 9c0 4 2 5 4 6v4h10v-4c2-1 4-2 4-6a9 9 0 0 0-9-9zM8 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm8 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z', hits: 'M3 5l7 7-7 7zM10 5l7 7-7 7zM18 5h3v14h-3z', star: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z', shield: 'M12 2l9 3v7c0 5-4 8-9 10-5-2-9-5-9-10V5z', up: 'M12 2l9 10h-5v9H8v-9H3z', hand: 'M4 9l5-3 4 2 3-2 4 3v6l-7 5-9-6z',
};
const A = [ // the first ones are the rarest
  ['마지막 일격', 'bolt', t => t[8], 0], ['구조 대장', 'cross', t => t[2], 0], ['최고의 딜러', 'sword', t => t[0], 0], ['보스 사냥꾼', 'horn', t => t[5], 0], ['연속 공격왕', 'hits', t => t[6], 19], ['부하 사냥꾼', 'skull', t => t[1], 4], ['강철 몸', 'shield', t => t[3] ? -1 : 1e6 - t[4], 0], ['필살기 장인', 'star', t => t[7], 2], ['오뚝이', 'up', t => t[3], 1],
];
export const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${I[k]}"/></svg>`;
// gives every row its medals (two at most) and marks the best of the party; the order is the same on every page
export function medals(all) {
  for (const q of all) { q.t = Array.from({ length: 10 }, (_, i) => +q.t[i] || 0); q.won = []; } all.sort((p, q) => q.t[0] - p.t[0] || (p.n < q.n ? -1 : 1)); const sum = i => Math.max(1, all.reduce((a, q) => a + q.t[i], 0)), D = sum(0), K = sum(1), take = [];
  for (const [name, ic, f, low] of A) { const v = all.map(q => f(q.t)), m = Math.max(...v); if (m > low && v.filter(x => x === m).length === 1) take.push([all[v.indexOf(m)], name, ic]); }
  const score = q => q.t[0] / D * 100 + q.t[1] / K * 20 + q.t[2] * 12 - q.t[3] * 8 + q.t[8] * 5, best = [...all].sort((p, q) => score(q) - score(p))[0]; for (const q of all) q.best = q === best;
  for (const max of [1, 2]) for (const a of take) if (!a[3] && a[0].won.length < max) { a[0].won.push([a[1], a[2]]); a[3] = 1; } for (const q of all) if (!q.won.length) q.won.push(['든든한 동료', 'hand']); return all;
}
