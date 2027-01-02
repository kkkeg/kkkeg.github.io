// Awakened bosses: the same lord in other colours, with moves it never had, and one trap of its own that goes on
// under everything else it does. Only the page that moves the monsters runs this; the marks are seen by everyone.
import { clamp } from './actors.js';
const { sin, cos, PI, random, atan2, hypot, abs } = Math;
const on = b => b.G.live && b.st !== 'die' && !b.gone, late = (b, t, f) => b.G.later.push({ t, f: () => { if (on(b)) f(); } }), cx = (G, x, m = 1) => clamp(x, -G.room.W / 2 + m, G.room.W / 2 - m), cz = (G, z, m = 1) => clamp(z, -G.room.D / 2 + m, G.room.D / 2 - m);
const pop = (b, x, z, r, T, c, d) => { const { G } = b; G.wx.warnCircle(x, z, r, T, c, () => { if (!on(b)) return; G.wx.pillar(x, z, c, 3 + r); G.wx.burst(x, .3, z, 12, { c, v: 6, up: 5 }); G.cry('hit'); G.area(x, z, r + .1, d); }); };
const ray = (b, x, z, a, w, L, T, c, d) => { const { G } = b; G.wx.warnLine(x, z, a, w, L, T, c, () => { if (!on(b)) return; G.wx.row(x, z, a, L, c, 4); G.lane(x, z, a, w, L, d); }); };
const orb = (b, x, z, yaw, c, v = 5.6, d = 9) => b.G.shoot({ kind: 'orb', x, y: 1, z, yaw, v, r: .33, dmg: d, T: 4, soft: true, c });
const TRAP = {
  // rings of sparks with three holes each
  nova(b, c) { const { G } = b; for (let i = 0; i < 3; i++) late(b, .3 + i * .75, () => { const p = b.pos, o = random() * 6.28; G.cry('swing'); G.wx.ring(p.x, p.z, 2.4, c, .3); for (let k = 0; k < 27; k++) if (k % 9 > 1) orb(b, p.x + sin(o + k / 27 * PI * 2) * 1.2, p.z + cos(o + k / 27 * PI * 2) * 1.2, o + k / 27 * PI * 2, c); }); },
  // stones out of the sky, each splits into four sparks
  rain(b, c) { const { G } = b; G.cry('roar'); for (let i = 0; i < 9; i++) late(b, .2 + i * .22, () => { const h = G.aim(b).pos, a = random() * 6.28, r = i % 3 ? 2 + random() * 4 : 0, x = cx(G, h.x + sin(a) * r), z = cz(G, h.z + cos(a) * r); pop(b, x, z, 1.5, .95, c, 12); if (i % 2) late(b, .95, () => { for (let k = 0; k < 4; k++) orb(b, x, z, k * PI / 2 + i, c, 4.6, 8); }); }); },
  // three long cuts through where you stand, then three more between them
  cross(b, c) { const { G } = b, o = random() * 3; for (let j = 0; j < 2; j++) late(b, .2 + j * .95, () => { const h = G.aim(b).pos, x = h.x, z = h.z; G.cry('charge'); for (let k = 0; k < 3; k++) { const a = o + j * PI / 6 + k * PI / 3; ray(b, x - sin(a) * 9, z - cos(a) * 9, a, 1.3, 18, .95, c, 12); } late(b, .95, () => { G.quake(.3); G.cry('heavy'); }); }); },
  // a curtain from one side, then one from the far end, with a hole in each
  wall(b, c) { const { G } = b, { W, D } = G.room, s = random() < .5 ? 1 : -1; late(b, .3, () => { const n = 12, q = 1 + random() * (n - 3) | 0; G.cry('swing'); for (let k = 0; k < n; k++) if (k < q || k > q + 1) orb(b, s * (W / 2 - .4), -D / 2 + (k + .5) * D / n, -s * PI / 2, c, 5.2, 11); }); late(b, 1.5, () => { const n = 10, q = 1 + random() * (n - 3) | 0; G.cry('swing'); for (let k = 0; k < n; k++) if (k < q || k > q + 1) orb(b, -W / 2 + (k + .5) * W / n, -D / 2 + .5, 0, c, 5.2, 11); }); },
  // closes in around you; one side stays open
  snare(b, c) { const { G } = b, h = G.aim(b).pos, x = h.x, z = h.z, o = random() * 6.28; G.cry('cast'); [[4.6, 11], [2.6, 7]].forEach(([r, n], i) => late(b, .1 + i * .4, () => { for (let k = 2; k < n; k++) { const a = o + k / n * PI * 2; if (abs(x + sin(a) * r) < G.room.W / 2 && abs(z + cos(a) * r) < G.room.D / 2) pop(b, x + sin(a) * r, z + cos(a) * r, 1.25, .9, c, 12); } })); late(b, .95, () => pop(b, x, z, 2, .85, c, 16)); },
  // a double of the blow on the far side of you, and a cut that joins the two
  twin(b, c) { const { G } = b; for (let i = 0; i < 2; i++) late(b, .15 + i * 1.1, () => { const h = G.aim(b).pos, a = random() * 6.28, r = 3.1; G.cry('charge'); for (const s of [1, -1]) pop(b, cx(G, h.x + sin(a) * r * s), cz(G, h.z + cos(a) * r * s), 2.5, .9, c, 15); const q = a + PI / 2; late(b, .45, () => ray(b, h.x - sin(q) * 8, h.z - cos(q) * 8, q, 1.5, 16, .8, c, 12)); }); },
  // stripes of the floor, first one way, then the other
  grid(b, c) { const { G } = b, { W, D } = G.room, o = random() * 2 | 0; late(b, .15, () => { G.cry('cast'); const n = 7, w = W / n; for (let k = o; k < n; k += 2) ray(b, -W / 2 + (k + .5) * w, -D / 2, 0, w * .8, D, 1.05, c, 12); }); late(b, 1.15, () => { G.cry('cast'); const n = 8, w = D / n; for (let k = 1 - o; k < n; k += 2) ray(b, -W / 2, -D / 2 + (k + .5) * w, PI / 2, w * .8, W, 1.05, c, 12); }); },
  // guns in all four corners
  corners(b, c) { const { G } = b, { W, D } = G.room; for (let i = 0; i < 4; i++) late(b, .25 + i * .5, () => { const x = (i % 2 ? 1 : -1) * (W / 2 - .6), z = (i > 1 ? 1 : -1) * (D / 2 - .8), h = G.aim(b), a = atan2(h.pos.x + h.vel.x * .3 - x, h.pos.z + h.vel.z * .3 - z); G.wx.ring(x, z, 1.8, c, .3); G.cry('shot'); for (let k = -2; k <= 2; k++) orb(b, x, z, a + k * .17, c, 7.4, 10); }); },
  // small bombs that lie about for a while
  mines(b, c) { const { G } = b; for (let i = 0; i < 6; i++) late(b, .1 + i * .12, () => { const h = G.aim(b).pos, a = i * 1.05 + random() * .6, r = i ? 2.4 + random() * 3.4 : 0, x = cx(G, h.x + sin(a) * r), z = cz(G, h.z + cos(a) * r); pop(b, x, z, 1.15, 1.7, c, 12); late(b, 1.7, () => { for (let k = 0; k < 6; k++) orb(b, x, z, k * PI / 3 + i, c, 5, 8); }); }); },
  // blows that run after you along the floor
  chase(b, c) { const { G } = b; let x = b.pos.x, z = b.pos.z; for (let i = 0; i < 9; i++) late(b, .1 + i * .26, () => { const h = G.aim(b).pos, dx = h.x - x, dz = h.z - z, d = hypot(dx, dz) || 1, s = Math.min(d, 2); x = cx(G, x + dx / d * s); z = cz(G, z + dz / d * s); pop(b, x, z, 1.35, .72, c, 12); }); },
};
// trap, its name, what to do about it, and the moves this boss takes over from others
export const WILD = {
  tree: ['chase', '뛰쫓는 뿌리', '뿌리가 따라옵니다. 멈추지 마세요'], toy: ['grid', '줄무늬 바닥', '불이 꺼진 줄로 옮겨 다니세요', 'whirl', 'feathers'], viking: ['corners', '네 귀퉁이 포격', '구석에서 포탄이 날아옵니다', 'whirl', 'lava'], pup: ['nova', '세 겹 물결', '물결의 빈틈으로 빠져나가세요', 'whirl', 'cut'], horned: ['cross', '마왕의 검진', '길 사이의 틈에 서세요', 'collapse', 'feathers'],
  mage: ['mines', '별 폭탄', '터지기 전에 멀리 떨어지세요', 'spiral', 'sweep'], prophet: ['snare', '촉수 울타리', '열린 쪽으로 빠져나가세요', 'stars', 'collapse'], rust: ['corners', '고철 포대', '구석에서 포탄이 날아옵니다'], chimera: ['mines', '독 주머니', '터지기 전에 멀리 떨어지세요', 'spiral', 'rush'], shark: ['wall', '물의 장막', '장막의 빈틈을 찾으세요', 'whirl', 'grasp'],
  tyrant: ['cross', '감시자의 선', '길 사이의 틈에 서세요', 'sweep', 'collapse'],
  spider: ['snare', '거미줄 울타리', '열린 쪽으로 빠져나가세요', 'roll', 'knives'], dragon: ['rain', '얼음 운석', '떨어진 자리에서 조각이 튑니다', 'storms', 'feathers'], seer: ['twin', '겹친 예언', '두 원의 바깥으로 나가세요', 'sweep', 'spiral'], hood: ['cross', '그림자 검진', '길 사이의 틈에 서세요', 'cut', 'crows'], witch: ['wall', '깃털 장막', '장막의 빈틈을 찾으세요', 'feathers', 'rays'],
  beast: ['rain', '불타는 운석', '떨어진 자리에서 조각이 튑니다', 'sting', 'chop'], storm: ['chase', '쫓는 벼락', '벼락이 따라옵니다. 멈추지 마세요', 'spiral', 'arms'], king: ['twin', '어둠의 쌍둥이', '두 원의 바깥으로 나가세요', 'collapse', 'cut'], sun: ['nova', '세 겹 불꽃 고리', '고리의 빈틈으로 빠져나가세요', 'sweep', 'arms'],
};
export const WAKE = .78; // an awakened boss is furious almost from the start
export function wild(b, dt) {
  const w = WILD[b.kind], { G } = b; if (!w || b.net || !on(b) || b.st === 'sleep' || G.cut || G.state !== 'play') return; if ((b.trapT = (b.trapT ?? 4) - dt) > 0) return; if (b.st === 'rest' && b.soft && b.trapT > -2) return;
  b.trapT = (b.rage ? 6.4 : 7.6) + random() * 1.2; if (!b.trapped) { b.trapped = true; G.tell(w[1], w[2], 2600); } TRAP[w[0]](b, b.K?.col ?? 0xff4a2a);
}
