// Two friends who let their finishing moves go within a few seconds of each other set off one great move together.
// Nothing extra is sent: every page sees who cast and when, and each caster's own page deals its own share.
import { HEROES } from './actors.js';
import { sfx } from './sound.js';
const { sin, cos, max, hypot, atan2, random, PI } = Math, WINDOW = 4, ORDER = Object.keys(HEROES);
const WORDS = {
  hero: ['강철의', '빛기둥'], flame: ['타오르는', '불기둥'], silver: ['은빛', '땅울림'], blade: ['푸른', '검진'], azure: ['하늘의', '깃털 비'], crimson: ['붉은', '포격'], titan: ['용암의', '강타'], ranger: ['꿰뚫는', '저격'], bolt: ['번쩍이는', '천둥'], soldier: ['쏟아지는', '폭격'], robo: ['질주하는', '돌격'],
  tree: ['뿌리 깊은', '가시 숲'], viking: ['휘도는', '도끼 춤'], horned: ['마왕의', '난무'], mage: ['별빛', '별똥비'], rust: ['녹슨', '톱날'], shark: ['밀려오는', '해일'], dragon: ['얼어붙은', '숨결'], hood: ['소리 없는', '칼춤'], beast: ['사나운', '발톱'], storm: ['휘몰아치는', '회오리'], toy: ['째깍거리는', '폭죽'], pup: ['배고픈', '상어 떼'], duck: ['새까만', '왕오리'],
  prophet: ['심연의', '촉수'], chimera: ['뒤섞인', '혼돈'], spider: ['얽어매는', '거미줄'], tyrant: ['자수정', '심판'], seer: ['여섯 겹', '예언'], witch: ['불길한', '까마귀 떼'], king: ['어둠의', '암흑별'], sun: ['검은 불꽃의', '일식'],
};
export function duoName(ids) { const s = [...ids].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)), a = s[0], b = s[s.length - 1]; return a === b ? '겹쳐진 ' + (WORDS[a]?.[1] || '빛') : (WORDS[a]?.[0] || '빛나는') + ' ' + (WORDS[b]?.[1] || '빛'); }

export function duo({ G, $, faceAt, store }) {
  let T = 0, casts = [], J = null, hideAt = 0, toldRun = -1, wasOn = false; const on = () => !!G.coop && !G.coop.duel && G.state === 'play';
  // called when a finishing move is let go, by this hero or by a friend
  function cast(u) {
    if (!on()) return; const id = u.peer || ''; if (!id) G.tally.s++; casts = casts.filter(c => T - c.t < WINDOW && c.id !== id); const mates = [...casts]; casts.push({ id, t: T, u }); if (!mates.length) return;
    let fresh; if (J && J.room === G.room && !J.ids.includes(id) && mates.some(c => J.ids.includes(c.id))) { J.ids.push(id); J.who.push(u); fresh = [id]; } else { const m = mates[mates.length - 1]; J = { ids: [m.id, id], who: [m.u, u], room: G.room }; fresh = [m.id, id]; }
    const q = { who: [...J.who], real: fresh.includes(''), n: J.ids.length, room: G.room }; if (q.real) { G.tally.j++; store.set('duo', 1); } banner(q); G.later.push({ t: .3, f: () => play(q) });
  }
  function banner(q) {
    const e = $('#duo'), F = e.querySelectorAll('.face'); F.forEach((f, i) => { const u = q.who[i]; f.hidden = !u; if (u) { faceAt(f, u.id); f.style.setProperty('--c', '#' + u.K.beam.toString(16).padStart(6, '0')); } });
    e.querySelector('small').textContent = q.n > 2 ? `${q.n}명 합동 필살기` : '합동 필살기'; e.querySelector('strong').textContent = duoName(q.who.map(u => u.id)); $('#toast').classList.remove('on'); e.hidden = false; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); hideAt = T + 1.9; sfx('charge'); G.buzz('special');
  }
  // the boss if there is one, otherwise the thick of the crowd, otherwise halfway between the two
  function centre(q) {
    const b = G.boss; if (b && !b.gone && b.st !== 'die' && b.st !== 'sleep') return { x: b.pos.x, z: b.pos.z }; const L = G.enemies.filter(e => !e.foe && e.st !== 'die' && e.st !== 'rise'); let best = null, m = 0;
    for (const e of L) { const n = L.filter(o => hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 6).length; if (n > m) { m = n; best = e; } } if (best) return { x: best.pos.x, z: best.pos.z }; return { x: (q.who[0].pos.x + q.who[1].pos.x) / 2, z: (q.who[0].pos.z + q.who[1].pos.z) / 2 };
  }
  function play(q) {
    const here = () => G.room === q.room && (G.state === 'play' || G.state === 'over'); if (!here()) return; const F = G.fx, c = centre(q), C = q.who.map(u => u.K.beam), k = C.length, at = (t, f) => G.later.push({ t, f: () => { if (here()) f(); } });
    for (const u of q.who) { const dx = c.x - u.pos.x, dz = c.z - u.pos.z, L = hypot(dx, dz); F.ring(u.pos.x, u.pos.z, 2.6, u.K.beam, .5); if (L > 1) F.beam(u.pos.x, 1.3, u.pos.z, atan2(dx, dz), .8, L, u.K.beam, .55); } sfx('laser');
    for (let i = 0; i < 8; i++) at(.05 + i * .075, () => { const r = 6.4 - i * .68; for (let j = 0; j < max(3, k); j++) { const a = i * .55 + j * PI * 2 / max(3, k), x = c.x + sin(a) * r, z = c.z + cos(a) * r; F.burst(x, .5, z, 5, { c: C[j % k], v: 1.4, up: 5, g: 0, s: .5 }); if (i % 3 === 2) F.ring(x, z, 1.5, C[j % k], .35); } });
    at(.7, () => {
      sfx('boom'); sfx('rumble'); G.shake(1); G.glare(.25); G.kick(.1); F.crack(c.x, c.z, C[0], 5.5); C.forEach((x, i) => { F.ring(c.x, c.z, 8.5 - i * 1.8, x, .55 + i * .12); F.pillar(c.x + sin(i * PI * 2 / k) * .9, c.z + cos(i * PI * 2 / k) * .9, x, 9); F.burst(c.x, 1, c.z, 26, { c: x, v: 13, up: 6, s: .42 }); });
      for (let j = 0; j < 6; j++) { const a = j * PI / 3 + .2; for (const r of [2.6, 5.2]) F.pillar(c.x + sin(a) * r, c.z + cos(a) * r, C[j % k], r === 2.6 ? 3.6 : 2.2); } blow(q, c, 7.5, q.n > 2 ? 100 : 80);
    });
    at(1.05, () => { G.shake(.6); C.forEach((x, i) => F.ring(c.x, c.z, 10.5 - i, x, .6)); for (let j = 0; j < 8; j++) { const a = j * PI / 4; F.burst(c.x + sin(a) * 5.5, .4, c.z + cos(a) * 5.5, 6, { c: C[j % k], v: 4, up: 7, s: .4 }); } sfx('boom'); blow(q, c, 8.5, 30); });
  }
  function blow(q, c, r, n) {
    for (const s of G.shots) if (!s.own && hypot(s.m.position.x - c.x, s.m.position.z - c.z) < r + 2) s.dead = true; if (!q.real) return; const h = G.hero, m = h.step('core', [1, 1.43, 1.6, 1.8]) * h.step('big', [1, 1.15, 1.22, 1.3]) * (.5 + .5 * h.K.pow);
    for (const e of [...G.enemies]) if (!e.foe && e.st !== 'die' && hypot(e.pos.x - c.x, e.pos.z - c.z) - (e.rad || .5) < r) { G.damage(e, n * m, c, 8, true); e.slow = max(e.slow || 0, 1.6); }
  }
  // the button calls out while a friend's move is still in the air
  function tick(dt) {
    T += dt; if (hideAt && T > hideAt) { hideAt = 0; $('#duo').hidden = true; } const h = G.hero, full = h.gauge >= 100 && !h.dead && h.spT <= 0, go = on() && !G.cut && full && (casts.some(c => c.id && T - c.t < WINDOW - .6) || G.allies.some(a => a.spT > 0 && !a.dead));
    if (go !== wasOn) { wasOn = go; const b = $('#bSp'); b.classList.toggle('duo', go); b.querySelector('small').textContent = go ? '합동!' : '필살'; if (go) { G.buzz('kill'); sfx('gate'); } }
    if (on()) for (const a of G.allies) if (a.tag.classList.contains('full') !== !!a.full) a.tag.classList.toggle('full', !!a.full);
    if (full && on() && !G.cut && !store.get('duo', 0) && toldRun !== G.coop.run && G.allies.some(a => a.full && !a.dead && !a.away)) { toldRun = G.coop.run; G.toast('친구도 필살기가 찼습니다', '4초 안에 함께 쓰면 합동 필살기가 나갑니다', 3600); }
  }
  return { cast, tick, clear() { casts = []; J = null; hideAt = 0; $('#duo').hidden = true; } };
}
