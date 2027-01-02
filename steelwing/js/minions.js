// Everything that attacks in groups, plus the scrap robot that guards the third room.
import * as THREE from 'three';
import { makeChar } from './chars.js';
import { halo } from './world.js';
import { sfx } from './sound.js';
import { rot, turn, clamp, blade, ring, dressTree } from './actors.js';
import { wear, held, tail } from './gear.js';
import { makeMob, poseMob } from './mobs.js';
const { sin, cos, PI, min, max, abs, atan2, hypot, random } = Math;

// name/elite: labels; near: distance at which a melee kind starts its attack
export const KINDS = {
  viking: { name: '해골 바이킹', boss: true, show: 2.6, gain: 1.9, rim: 0xffb27a, col: 0xff8a3a, text: '해골 함대의 선장. 도끼를 던지고 땅을 내려찍습니다. 뿔나팔을 불면 부하가 옵니다.' },
  mage: { name: '무지개 마법사', boss: true, show: 2.6, gain: 1.5, rim: 0xc98cff, col: 0xb06cff, text: '별의 탑 주인. 구슬을 소용돌이로 뿌리고 별을 떨어뜨립니다. 가까이 가면 순간이동합니다.' },
  shark: { name: '상어 인간', boss: true, show: 2.7, gain: 1.9, rim: 0xc8f4ff, col: 0x38c8d8, text: '심해의 왕. 연달아 돌진하고 해일을 일으킵니다. 해일은 틈으로 빠져나가세요.' },
  hood: { name: '두건 암살자', boss: true, show: 2.6, gain: 2.5, rim: 0xa58cff, col: 0x9a6cff, text: '그림자 숲의 주인. 등 뒤에서 나타나고 분신이 사방에서 벱니다.' },
  rust: { name: '고철 로봇', boss: true, show: 2.7, h: 3.9, gain: 1.7, col: 0xff8a3a, text: '고철장의 주인. 돌진하다 벽에 박으면 멈춰 서서 빈틈이 생깁니다.' },
  tree: { name: '눈알 나무 괴물', boss: true, show: 3.1, h: 8.6, col: 0xff4a2a, text: '둥지의 주인. 가시, 눈알, 광선을 씁니다. 체력이 절반 아래면 졸개를 부릅니다.' },
  horned: { name: '마왕', boss: true, show: 2.6, gain: 1.8, rim: 0xff8a6a, col: 0xff3a22, text: '마왕성의 악당. 칼을 들고 순식간에 파고듭니다. 붉은 길에서 비켜나세요.' },
  dragon: { name: '뼈 용', boss: true, show: 2.7, gain: 1.1, rim: 0x9fe0ff, col: 0x6fd0ff, text: '얼음 무덤의 주인. 얼음 숨결을 쓸어 뿌리고 높이 뛰어올라 덮칩니다.' },
  beast: { name: '붉은 눈 마수', boss: true, show: 2.6, gain: 2.3, rim: 0xff8a5a, col: 0xff5a1a, text: '분화구의 주인. 발톱을 연달아 휘두르고 바닥에 용암을 남깁니다.' },
  storm: { name: '회오리 왕', boss: true, show: 2.7, gain: 1, rim: 0xbfe4ff, col: 0x6ac0ff, text: '하늘의 왕. 몸을 돌리며 쫓아오고, 화가 나면 주변을 빨아들입니다.' },
  toy: { name: '태엽 왕', boss: true, show: 2.6, gain: 1.15, rim: 0xffc0d8, col: 0xff6aa8, text: '장난감 공장의 주인. 꽃다발을 들고 웃지만 바닥의 절반을 한꺼번에 터뜨립니다. 불이 안 켜진 칸으로 피하세요.' },
  pup: { name: '아기 상어', boss: true, show: 2.3, gain: 1.15, rim: 0xc8f4ff, col: 0x4fc8ff, text: '해변의 대장. 몸을 말아 벽에 튕기며 굴러다닙니다. 다 구르고 나면 어지러워서 멈춥니다.' },
  prophet: { name: '촉수 교주', boss: true, show: 2.7, gain: 1.5, rim: 0xa8ffd0, col: 0x5affb0, text: '가라앉은 예배당의 교주. 발밑에서 촉수가 따라 올라옵니다. 멈추지 말고 계속 움직이세요.' },
  tyrant: { name: '자수정 폭군', boss: true, show: 2.7, gain: 2.3, rim: 0xc08cff, col: 0xb05aff, text: '조각을 세상에 뿌린 장군. 뿔에 달린 눈 여덟 개로 바깥쪽부터 광선을 좁혀 옵니다. 안쪽에 서 있다가 마지막 굵은 광선만 옆으로 피하세요.' },
  chimera: { name: '합성 괴수', boss: true, show: 2.6, gain: 1.3, rim: 0x8affd0, col: 0x3affb0, text: '독 분지의 실패작. 세 갈래 광선을 풍차처럼 돌립니다. 광선과 같은 방향으로 도세요.' },
  spider: { name: '거미 왕', boss: true, show: 2.6, gain: 2, rim: 0xff8a9a, col: 0xff3a5a, text: '거미 둥지의 왕. 낫 같은 꼬리로 연달아 내려찍고, 찍은 자리에는 독이 남습니다.' },
  seer: { name: '여섯 팔 예언자', boss: true, show: 2.6, gain: 1.3, rim: 0xe08cff, col: 0xd05aff, text: '예언의 제단 주인. 여섯 팔로 세 방향씩 번갈아 내려칩니다. 방금 맞은 자리가 다음 안전한 자리입니다.' },
  witch: { name: '까마귀 마녀', boss: true, show: 2.6, gain: 1.4, rim: 0xd08cff, col: 0xa84aff, text: '까마귀 성의 마녀. 양쪽에서 까마귀 떼를 부릅니다. 줄 사이의 빈틈으로 지나가세요.' },
  king: { name: '암흑 왕', boss: true, show: 2.7, gain: 1.9, rim: 0xffc86a, col: 0x9a5aff, text: '마지막 왕. 어둠의 검으로 둘레를 가둔 뒤 한가운데를 내려칩니다. 가두기 전에 빈 곳으로 빠져나가세요.' },
  sun: { name: '검은 태양신', boss: true, show: 2.5, view: 3, gain: 1, rim: 0xffb060, col: 0xff7a1a, text: '모든 것의 끝. 죽은 태양을 등에 진 신입니다. 일식이 시작되면 빛기둥 안만 안전합니다.' },
};
// The small fry. role: how it fights; fire: what it throws
Object.assign(KINDS, {
  can: { role: 'melee', name: '녹슨 깡통 병정', h: 2.1, rad: .5, hp: 88, spd: 2.9, dmg: 9, near: 1.55, rim: 0xffb27a, col: 0xff6a2a, text: '배에 입이 찢어진 깡통. 톱니 뚜껑 도끼를 내려칩니다.' },
  mush: { role: 'mage', name: '포자 시체버섯', h: 1.9, rad: .5, hp: 66, spd: 1.9, dmg: 7, rim: 0xa8ff6a, col: 0x8aff3a, fire: { n: 5, gap: .36, v: 4.8, T: 2.2, c: [0x9aff3a, 0xc8ff6a] }, text: '독 포자를 다섯 갈래로 뿜습니다. 포자는 칼로 벨 수 있습니다.' },
  bomb: { role: 'bomb', name: '해골 폭탄', h: 1.75, rad: .5, hp: 50, spd: 3.9, dmg: 17, rim: 0xffb06a, col: 0xff7a2a, text: '달려와 몸을 터뜨립니다. 먼저 베면 그 폭발에 옆의 적이 다칩니다.' },
  crab: { role: 'melee', name: '약탈자 게', h: 1.9, rad: .65, hp: 108, spd: 2.7, dmg: 11, near: 1.7, rim: 0xff9a7a, col: 0xff4a2a, text: '바이킹 투구를 쓴 게. 커다란 집게로 내려찍습니다.' },
  parrot: { role: 'mage', name: '해골 앵무새', h: 1.9, rad: .45, hp: 60, spd: 2.8, dmg: 7, rim: 0x8affc0, col: 0x5affa0, fire: { n: 1, seq: 3, v: 8, T: 2.4, c: [0x5affa0] }, text: '날아다니며 저주 구슬을 세 발 연달아 쏩니다.' },
  barrel: { role: 'rush', name: '저주받은 술통', h: 1.9, rad: .6, hp: 125, spd: 2.4, dmg: 13, rim: 0xffb07a, col: 0xff7a3a, text: '몸을 눕혀 굴러옵니다. 붉은 길에서 비켜나세요.' },
  armor: { role: 'melee', name: '빈 갑옷', h: 2.25, rad: .5, hp: 100, spd: 2.8, dmg: 10, near: 1.65, rim: 0xff8a8a, col: 0xff3a2a, text: '주인 없는 갑옷. 안에서 붉은 눈만 빛납니다.' },
  candle: { role: 'mage', name: '울부짖는 촛대', h: 2, rad: .45, hp: 64, spd: 2, dmg: 8, rim: 0x8affe0, col: 0x3ad0ff, fire: { n: 3, gap: .2, v: 7.2, T: 2.4, kind: 'ice', c: [0x3ad0ff] }, text: '녹아내린 얼굴로 푸른 불꽃을 쏩니다.' },
  bat: { role: 'blade', name: '흡혈 박쥐', h: 1.8, rad: .45, hp: 66, spd: 3.6, dmg: 10, rim: 0xff6a7a, col: 0xff2a3a, text: '어둠에 숨었다가 등 뒤에서 물어뜯습니다.' },
  chess: { role: 'rush', name: '악몽의 체스 말', h: 2.05, rad: .58, hp: 135, spd: 2.5, dmg: 13, rim: 0xff8a7a, col: 0xff4a3a, text: '갈라진 흑요석 말. 한 줄로 곧게 돌진합니다.' },
  book: { role: 'mage', name: '눈뜬 마도서', h: 2, rad: .5, hp: 66, spd: 2.2, dmg: 7, rim: 0xff8aa0, col: 0xff3a4a, fire: { n: 8, gap: .785, v: 5, T: 2.4, c: [0xff3a4a, 0xb06aff] }, text: '책장 사이로 이빨이 돋았습니다. 사방으로 저주를 흩뿌립니다.' },
  cat: { role: 'blade', name: '저주받은 고양이', h: 1.95, rad: .42, hp: 74, spd: 3.7, dmg: 11, rim: 0xd0ff8a, col: 0xa8ff3a, text: '웃음만 남기고 사라졌다가 등 뒤에서 할큅니다.' },
  crane: { role: 'melee', name: '도살 집게', h: 2.2, rad: .6, hp: 120, spd: 2.5, dmg: 12, near: 1.7, rim: 0xffb07a, col: 0xff6a2a, text: '폐차를 부수던 기계. 이제는 아무거나 부숩니다.' },
  drone: { role: 'mage', name: '감시자', h: 1.9, rad: .45, hp: 62, spd: 2.7, dmg: 7, rim: 0xff9a7a, col: 0xff4a2a, fire: { n: 2, gap: .14, seq: 2, v: 9, T: 2, c: [0xff6a2a] }, text: '붉은 외눈으로 쫓아와 빠른 탄을 두 번 쏩니다.' },
  dog: { role: 'rush', name: '강철 사냥개', h: 1.9, rad: .6, hp: 115, spd: 3, dmg: 13, rim: 0xff8a7a, col: 0xff3a2a, text: '톱니 턱으로 물려고 달려듭니다. 헛물면 잠깐 비틀거립니다.' },
  turtle: { role: 'melee', name: '심해의 파수꾼', h: 2.2, rad: .6, hp: 125, spd: 2.3, dmg: 12, near: 1.9, rim: 0x8affe8, col: 0x3affe0, text: '가시 등딱지를 진 창병. 삼지창이 길어 멀리까지 닿습니다.' },
  jelly: { role: 'mage', name: '심연 해파리', h: 2.05, rad: .5, hp: 68, spd: 1.9, dmg: 8, rim: 0x8affe8, col: 0x3affd0, fire: { n: 4, gap: .42, v: 5.2, T: 2.6, c: [0x3affd0, 0xff6ab8] }, text: '해골 얼굴을 숨긴 해파리. 전기 구슬을 네 갈래로 쏩니다.' },
  puffer: { role: 'bomb', name: '가시 포식어', h: 1.8, rad: .55, hp: 58, spd: 3.3, dmg: 17, rim: 0xc8ff8a, col: 0xa8ff3a, text: '다가와 부풀어 터집니다. 먼저 베면 그 폭발에 옆의 적이 다칩니다.' },
  snow: { role: 'melee', name: '굶주린 눈사람', h: 2.15, rad: .55, hp: 105, spd: 2.6, dmg: 11, near: 1.7, rim: 0xa8e8ff, col: 0x6fd0ff, text: '입이 두 개인 눈사람. 얼음 철퇴를 휘두릅니다.' },
  ice: { role: 'mage', name: '얼음 망령', h: 2.05, rad: .48, hp: 66, spd: 2.2, dmg: 8, rim: 0xa8e8ff, col: 0x6fd0ff, fire: { n: 3, gap: .17, v: 8.4, T: 2.2, kind: 'ice', c: [0x8fe4ff] }, text: '날카로운 고드름 세 개를 한꺼번에 날립니다.' },
  peng: { role: 'rush', name: '얼음송곳 펭귄', h: 1.95, rad: .52, hp: 110, spd: 2.5, dmg: 13, rim: 0xa8e8ff, col: 0x6fd0ff, text: '배를 깔고 미끄러져 옵니다. 배에도 입이 있습니다.' },
  pump: { role: 'melee', name: '썩은 호박 허수아비', h: 2.2, rad: .5, hp: 100, spd: 3.1, dmg: 11, near: 1.65, rim: 0xffb07a, col: 0xff9a2a, text: '속이 타오르는 허수아비. 낫을 크게 휘두릅니다.' },
  lamp: { role: 'mage', name: '갇힌 해골 등불', h: 2.1, rad: .45, hp: 66, spd: 2.3, dmg: 8, rim: 0x8affd0, col: 0x5affb0, fire: { n: 3, gap: .32, v: 6.2, T: 3, c: [0x5affb0] }, text: '등불 속 해골이 도깨비불을 세 갈래로 보냅니다.' },
  fox: { role: 'blade', name: '금 간 여우 가면', h: 2.1, rad: .45, hp: 80, spd: 3.6, dmg: 12, rim: 0xff8aa0, col: 0xff3a5a, text: '가면 아래로 이빨이 보입니다. 연기처럼 사라져 등을 노립니다.' },
  imp: { role: 'melee', name: '피뿔 도깨비', h: 2.15, rad: .55, hp: 112, spd: 3, dmg: 12, near: 1.65, rim: 0xff9a5a, col: 0xff5a1a, text: '가시 방망이를 든 도깨비. 떼로 몰려옵니다.' },
  magma: { role: 'mage', name: '끓는 용암귀', h: 1.8, rad: .6, hp: 78, spd: 1.7, dmg: 9, rim: 0xffb04a, col: 0xff7a1a, fire: { lob: true }, text: '발밑으로 용암을 던집니다. 떨어진 자리는 잠시 뜨겁습니다.' },
  boar: { role: 'rush', name: '용암 멧돼지', h: 1.95, rad: .68, hp: 145, spd: 2.7, dmg: 14, rim: 0xff9a5a, col: 0xff6a1a, text: '갈라진 등에서 불이 새어 나옵니다. 길게 돌진합니다.' },
  beetle: { role: 'rush', name: '흑갑충', h: 2.05, rad: .6, hp: 145, spd: 2.5, dmg: 14, rim: 0xc0ff8a, col: 0x8aff2a, text: '뿔을 앞세워 돌진합니다. 배에 숨긴 입이 벌어집니다.' },
  cloud: { role: 'mage', name: '뇌운 해골', h: 1.95, rad: .55, hp: 70, spd: 2.2, dmg: 9, rim: 0xa8d0ff, col: 0x8fc8ff, fire: { bolt: 2 }, text: '머리 위로 벼락을 두 번 떨어뜨립니다. 푸른 원에서 나오세요.' },
  mantis: { role: 'blade', name: '처형 사마귀', h: 2.2, rad: .48, hp: 84, spd: 3.6, dmg: 13, rim: 0xff9a8a, col: 0xff3a2a, text: '톱날 팔로 목을 노립니다. 사라진 자리를 오래 보지 마세요.' },
});

let sawGeo;
function saw() {
  if (!sawGeo) { const s = new THREE.Shape(), n = 18; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + .75) / n * 2 * PI; s[i ? 'lineTo' : 'moveTo'](cos(a) * .8, sin(a) * .8); s.lineTo(cos(b) * 1, sin(b) * 1); } sawGeo = new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: false }).translate(0, 0, -.04); }
  const g = new THREE.Group(), m = new THREE.Mesh(sawGeo, new THREE.MeshLambertMaterial({ color: 0xaeb4ba, emissive: 0x2a2d30 })), h = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .16, 14).rotateX(PI / 2), new THREE.MeshLambertMaterial({ color: 0x6a5142 })); m.castShadow = true; g.add(m, h); return g;
}
// weapons and the bits that only the side view shows
export function dress(kind, c) {
  const px = 1 / c.s, J = c.J, o = {}; for (const a of ['armR', 'armL']) if (J[a]) J[a].rotation.order = 'YXZ';
  const arm = (part, w, p) => { w.scale.setScalar(px * c.k); w.position.set(...p); J[part].add(w); return w; }; c.k = c.k || 1;
  wear(kind, c); const hold = (part, w, p) => { w.position.set(...p); J[part].add(w); return w; };
  if (kind === 'viking') o.w = hold('foreR', held('scimitar', .78, .3, [9, -12, 46, 0x6d4a2c]), [-32, -170, 4]);
  if (kind === 'horned') o.w = arm('foreR', blade(1.75, .26, 0xe0382a, 0xff5a3a, 0xc01c10, 0x4a3a34), [-35, -195, 5]);
  if (kind === 'dragon') { o.tail = tail([[0, 0, -40], [0, -120, -130], [0, -290, -260], [0, -400, -430], [0, -420, -600], [0, -350, -720]], 48, 0xb9a890, 0x4fb8ff, 9); o.tail.position.set(0, -50, -20); J.torso.add(o.tail); }
  if (kind === 'beast') { o.tail = tail([[0, 0, -40], [0, -60, -130], [0, -210, -250], [0, -340, -390], [0, -330, -560], [0, -210, -660]], 46, 0x3a3742, 0xe0342a, 9); o.tail.position.set(0, -40, -30); J.torso.add(o.tail); }
  if (kind === 'hood') { o.w = hold('foreR', held('scythe', .8, .35, [9, -30, 330, 0x4a3c34]), [-32, -165, 4]); J.foreL.add(o.w2 = new THREE.Group()); }
  if (kind === 'shark') {
    const skin = new THREE.MeshLambertMaterial({ color: 0x46525f }), red = new THREE.MeshLambertMaterial({ color: 0xa5483f, side: THREE.DoubleSide }), fin = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.quadraticCurveTo(-w * .1, h * .7, -w * .62, h); s.quadraticCurveTo(w * .35, h * .75, w / 2, 0); return new THREE.ExtrudeGeometry(s, { depth: 7, bevelEnabled: false }).translate(0, 0, -3.5); };
    const pts = [[0, 0, -45], [0, -70, -110], [0, -165, -180], [0, -215, -270], [0, -205, -345]].map(p => new THREE.Vector3(...p)), cv = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(cv, 14, 46, 8), p = g.attributes.position, u = g.attributes.uv, q = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const k = u.getX(i); cv.getPointAt(k, q); const f = 1 - k * .8; p.setXYZ(i, q.x + (p.getX(i) - q.x) * f, q.y + (p.getY(i) - q.y) * f, q.z + (p.getZ(i) - q.z) * f); } g.computeVertexNormals();
    const fish = o.tail = new THREE.Group(), t = new THREE.Mesh(g, skin); fish.add(t); for (const s of [1, -1]) { const f = new THREE.Mesh(fin(70, s > 0 ? 150 : 110), skin); f.rotation.set(0, -PI / 2, 0); f.rotation.x = s > 0 ? -.6 : PI + .5; f.position.set(0, -205, -335); fish.add(f); } J.torso.add(fish); fish.traverse(m => { m.castShadow = true; });
    for (const [y, z, w, h, r] of [[350, -75, 110, 150, .9], [260, -105, 100, 120, 1.15], [180, -85, 80, 90, 1.3]]) { const f = new THREE.Mesh(fin(w, h), red); f.rotation.set(0, -PI / 2, 0); f.rotation.x = 0; const a = new THREE.Group(); a.add(f); a.rotation.x = -r; a.position.set(0, y, z); f.castShadow = true; J.torso.add(a); }
  }
  if (kind === 'rust') { const s = o.saw = saw(); s.scale.setScalar(86); s.rotation.y = PI / 2; s.position.set(-22, -218, 0); J.foreR.add(s); }
  if (kind === 'tree') dressTree(c);
  if (kind === 'toy') o.w = hold('foreR', held('toySword', 1.5), [-18, -190, 4]);
  if (kind === 'duck') o.w = arm('foreR', blade(1.7, .25, 0x3a141a, 0xff3a2a, 0xa01410, 0x1c1216), [-30, -212, 4]);
  if (kind === 'pup') { const m = new THREE.MeshLambertMaterial({ color: 0x3f8fc4 }), fin = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.quadraticCurveTo(-w * .1, h * .7, -w * .62, h); s.quadraticCurveTo(w * .35, h * .75, w / 2, 0); return new THREE.ExtrudeGeometry(s, { depth: 16, bevelEnabled: true, bevelSize: 5, bevelThickness: 5, bevelSegments: 2 }).translate(0, 0, -8); }; o.tail = new THREE.Group(); for (const [h, r] of [[150, -.9], [110, -2.2]]) { const f = new THREE.Mesh(fin(90, h), m), a = new THREE.Group(); f.rotation.y = -PI / 2; f.castShadow = true; a.add(f); a.rotation.x = r; a.position.set(0, 0, -50); o.tail.add(a); } o.tail.position.set(0, 60, -110); J.torso.add(o.tail); }
  return o;
}
export function legs(J, s, c, amt, k) {
  if (J.legL) { rot(J.legL, -s * .65 * amt, 0, 0, k); rot(J.legR, s * .65 * amt, 0, 0, k); return; }
  rot(J.thighL, -s * .7 * amt - .05, 0, .02, k); rot(J.thighR, s * .7 * amt + .05, 0, -.02, k); rot(J.shinL, max(0, c) * amt + .08, 0, 0, k); rot(J.shinR, max(0, -c) * amt + .08, 0, 0, k);
}

export class Minion {
  constructor(G, kind, x, z, elite) {
    const K = this.K = KINDS[kind], s = elite ? 1.5 : 1; Object.assign(this, { G, kind, elite, pos: new THREE.Vector3(x, 0, z), kb: new THREE.Vector3(), yaw: 0, t: random() * 9, st: 'rise', stT: .7, cd: .6 + random(), flash: 0, phase: 0, slow: 0, h: K.h * (elite ? s : .87), rad: K.rad * s, speed: elite ? K.spd * .85 : K.spd + random() * .4, dmg: Math.round(K.dmg * (elite ? 1.7 : 1)) });
    const T = this.T = G.trick;
    this.maxHp = this.hp = Math.round(K.hp * (elite ? 5.5 : 1) * (G.scale || 1) * G.lv.hp); const c = this.c = makeMob(kind, this.h, G.stage?.tint ? K.col : K.rim, .5, elite); if (G.stage?.tint) c.mat.color.setRGB(...G.stage.tint); if (T?.id === 'plate') this.plate = elite ? 4 : 2; this.mark = ring(elite ? 0xffb02a : 0xff4a30, this.rad * 1.5); c.root.add(this.mark); G.scene.add(c.root); this.J = c.J;
    this.yaw = atan2(G.hero.pos.x - x, G.hero.pos.z - z); c.u.uDis.value = 1; sfx('cast'); G.fx.ring(x, z, 1.8 * s, K.col, .7);
  }
  remove() { this.G.scene.remove(this.c.root); this.c.mat.dispose(); }
  hit(k, kx, kz) { this.flash = 1; if (this.T?.id === 'blink' && !this.net && !this.elite && !this.blinked && this.hp > 0 && this.st !== 'rise') return this.slip(); const m = this.elite ? .25 : 1; this.kb.x += kx * k * m; this.kb.z += kz * k * m; if (this.st === 'rise' || this.elite) return; if (!['wind', 'rush', 'vanish'].includes(this.st) || (k > 8 && this.st === 'wind')) { this.st = 'stun'; this.stT = .26; } }
  slip() { const { G, pos: p } = this, a = random() * 6.28; this.blinked = true; G.wx.burst(p.x, 1, p.z, 14, { c: this.T.col, v: 3, g: -1, t: .6 }); p.x += sin(a) * 3.4; p.z += cos(a) * 3.4; G.bound(p, this.rad); this.c.u.uDis.value = .9; G.wx.burst(p.x, 1, p.z, 14, { c: this.T.col, v: 3, g: -1, t: .6 }); G.cry('dash'); this.st = 'move'; this.cd = .5 + random() * .6; }
  strikeAt(dist, r, T) { const { G, pos: p, yaw: a } = this; this.tx = p.x + sin(a) * dist; this.tz = p.z + cos(a) * dist; this.tr = r; G.wx.warnCircle(this.tx, this.tz, r, T, this.K.col); }
  swat(pad = .3) { this.G.area(this.tx, this.tz, this.tr + pad, this.dmg, this.pos); this.trail(this.tx, this.tz); }
  // the stage's own trick; only the page that runs the monsters decides when
  trail(x, z) { const G = this.G; if (this.T?.id === 'fire' && G.pools.length < 7) G.pool(x, z, this.elite ? 1.5 : .95, 2.2, 0xff6a1a); }
  omen() { const { G, T } = this; if (T?.id !== 'bolt' || random() > (this.elite ? .9 : .4)) return; const h = G.aim(this), x = h.pos.x + h.vel.x * .25, z = h.pos.z + h.vel.z * .25, r = 1.25; G.wx.warnCircle(x, z, r, .95, T.col); G.later.push({ t: .95, f: () => { G.wx.zap(x, z, T.col); G.wx.ring(x, z, r + .5, T.col, .3); G.cry('zap'); G.area(x, z, r, 9); } }); }
  blast() { const { G, pos: p } = this, r = this.elite ? 3.2 : 2.3; G.wx.ring(p.x, p.z, r + .6, this.K.col, .45); G.wx.burst(p.x, .8, p.z, 26, { c: this.K.col, v: 9, up: 3, s: .4 }); G.wx.pillar(p.x, p.z, this.K.col, 2.6); G.quake(.35); G.cry('boom'); return r; }
  fall() {
    const { G, T, pos: p } = this; if (this.K.role === 'bomb') { const r = this.blast(); for (const e of [...G.enemies]) if (e !== this && !e.foe && hypot(e.pos.x - p.x, e.pos.z - p.z) < r + e.rad) { const dx = e.pos.x - p.x, dz = e.pos.z - p.z, d = hypot(dx, dz) || 1; e.flash = 1; G.wound(e, Math.round(60 * (G.scale || 1)), 7, dx / d, dz / d); } }
    if (T?.id === 'shard') { const o = random() * 1.5; for (let i = 0; i < (this.elite ? 8 : 4); i++) G.shoot({ kind: 'orb', x: p.x, y: 1.15, z: p.z, yaw: o + i * PI / (this.elite ? 4 : 2), v: 5.5, r: .32, dmg: 7, T: 1.8, c: T.col, soft: true }); G.cry('shot'); }
    if (T?.id === 'tide') { let n = 0; for (const e of G.enemies) if (e !== this && !e.boss && !e.foe && e.st !== 'die' && hypot(e.pos.x - p.x, e.pos.z - p.z) < 5) { n++; e.hp = min(e.maxHp, e.hp + e.maxHp * .22); G.wx.burst(e.pos.x, 1, e.pos.z, 10, { c: T.col, v: 2, up: 3, g: -1 }); } if (n) G.wx.ring(p.x, p.z, 5, T.col, .6); }
    if (T?.id !== 'curse') return; const x = p.x, z = p.z, r = this.elite ? 2.6 : 1.6, d = this.elite ? 15 : 9; G.wx.warnCircle(x, z, r, 1, T.col); G.later.push({ t: 1, f: () => { G.wx.pillar(x, z, T.col, this.elite ? 4 : 2.4); G.wx.burst(x, .5, z, 18, { c: T.col, v: 7, up: 2 }); G.cry('shot'); G.area(x, z, r, d); } }); }
  begin(d) { // pick the wind-up for this kind; returns nothing, sets st/stT
    const { G, pos: p, K } = this, role = K.role; this.st = 'wind'; if (!K.fire?.bolt) this.omen();
    if (role === 'mage') { this.stT = .85; G.cry('cast'); }
    else if (role === 'bomb') { this.stT = .8; G.wx.warnCircle(p.x, p.z, this.elite ? 3.2 : 2.3, .8, K.col); G.cry('charge'); }
    else if (role === 'rush') { this.stT = this.elite ? .8 : .75; this.len = this.elite ? 9 : 6.5; this.ly = this.yaw; G.wx.warnLine(p.x, p.z, this.yaw, this.rad * 2.4, this.len, this.stT, 0xff4a30); G.cry('cast'); }
    else if (role === 'blade') { this.st = 'vanish'; this.stT = .45; G.wx.burst(p.x, 1, p.z, 16, { c: K.col, v: 3, g: -1, t: .6 }); G.cry('dash'); }
    else if (this.elite) { this.stT = .95; this.strikeAt(1.8, 2.7, .95); } else { this.stT = .55; this.strikeAt(1.1, 1.15, .55); }
  }
  act(d) {
    const { G, pos: p, K } = this, role = K.role; this.st = 'act'; this.stT = .34;
    if (role === 'bomb') { const r = this.blast(); G.area(p.x, p.z, r, this.dmg, p, true); this.hp = 0; this.st = 'die'; this.stT = .12; return; }
    if (role === 'mage') {
      const f = K.fire, h = G.aim(this), n = this.elite ? 2 : 1; this.cd = 2.3 + random();
      if (f.lob) { for (let i = 0; i < n; i++) { const x = h.pos.x + h.vel.x * .3 + (i ? random() * 4 - 2 : 0), z = h.pos.z + h.vel.z * .3 + (i ? random() * 4 - 2 : 0); G.wx.warnCircle(x, z, 1.5, .8, K.col); G.later.push({ t: .8, f: () => { if (!G.live) return; G.wx.burst(x, .4, z, 16, { c: K.col, v: 6, up: 5 }); G.cry('rumble'); G.area(x, z, 1.6, this.dmg); if (G.pools.length < 7) G.pool(x, z, 1.3, 2.6, K.col); } }); } G.cry('shot'); }
      else if (f.bolt) { for (let i = 0; i < f.bolt * n; i++) G.later.push({ t: i * .32, f: () => { if (!G.live || this.st === 'die') return; const q = G.aim(this), x = q.pos.x + q.vel.x * .3, z = q.pos.z + q.vel.z * .3, r = 1.35; G.wx.warnCircle(x, z, r, .85, K.col); G.later.push({ t: .85, f: () => { if (!G.live) return; G.wx.zap(x, z, K.col); G.wx.ring(x, z, r + .5, K.col, .3); G.cry('zap'); G.area(x, z, r + .1, this.dmg); } }); } }); }
      else for (let s = 0; s < (f.seq || 1) * n; s++) G.later.push({ t: s * .17, f: () => { if (!G.live || this.st === 'die' || this.gone) return; for (let i = 0; i < f.n; i++) G.shoot({ x: p.x + sin(this.yaw) * .8, y: 1.15, z: p.z + cos(this.yaw) * .8, yaw: this.yaw + (i - (f.n - 1) / 2) * (f.gap || 0), v: f.v, r: .32, dmg: this.dmg, T: f.T, kind: f.kind || 'orb', c: f.c[i % f.c.length], soft: true }); G.cry('shot'); } });
    }
    else if (role === 'rush') { this.st = 'rush'; this.stT = this.len / 15; this.bit = false; G.cry('dash'); }
    else if (this.elite) { G.wx.ring(this.tx, this.tz, 3.2, 0xff7a3a, .5); G.wx.burst(this.tx, .2, this.tz, 26, { c: 0xffa05a, v: 7, up: 2 }); G.quake(.4); G.cry('rumble'); this.swat(.2); this.cd = 1.5; }
    else { G.wx.slash(p.x, .95, p.z, this.yaw, role === 'blade' ? 1.7 : 2, 1, .2, this.K.col, .2); G.cry('swing'); this.swat(); this.cd = role === 'blade' ? 2.4 + random() : 1 + random() * .7; }
  }
  update(dt) {
    if (this.net) return this.mirror(dt); const G = this.G, h = G.aim(this), J = this.J, p = this.pos, dx = h.pos.x - p.x, dz = h.pos.z - p.z, d = hypot(dx, dz) || 1, k = min(1, dt * 12), kind = this.K.role, mad = this.T?.id === 'rage' && this.hp < this.maxHp * .5, cold = (this.slow > 0 ? .5 : 1) * (mad ? 1.5 : 1), u = this.c.u;
    u.uT.value = this.t += dt; if (mad && random() < .25) G.fx.spark(p.x + (random() - .5) * .8, .5 + random() * 1.4, p.z + (random() - .5) * .8, { c: 0xff4a2a, v: .5, up: 2, g: -1, s: .3, t: .5 }); this.stT -= dt; this.cd -= dt * cold * G.lv.pace; this.slow -= dt; this.flash = max(0, this.flash - dt * 7); u.uFlash.value = this.flash * .85; if (cold < 1 && random() < .15) G.fx.spark(p.x, .4 + random() * 1.2, p.z, { c: 0xbfeaff, v: 1, g: 1, s: .2 });
    let mv = 0, mx = 0, mz = 0; const face = (q = 7) => { this.yaw = turn(this.yaw, atan2(dx, dz), min(1, dt * q)); }; this.mark.visible = this.st !== 'die' && this.st !== 'vanish'; 
    if (this.st === 'die') { const q = 1 - max(0, this.stT) / .6; u.uDis.value = q; this.c.body.rotation.x = -q * 1.2; if (this.stT <= 0) { this.gone = true; this.remove(); } }
    else if (this.st === 'rise') { u.uDis.value = max(0, this.stT / .7); if (this.stT <= 0) { u.uDis.value = 0; this.st = 'move'; } }
    else if (this.st === 'stun') { u.uDis.value = 0; if (this.stT <= 0) this.st = 'move'; }
    else if (h.dead) { u.uDis.value = 0; }
    else if (this.st === 'move') {
      face();
      if (u.uDis.value > 0) u.uDis.value = max(0, u.uDis.value - dt * 4);
      if (kind === 'mage') { const want = d < 5 ? -1 : d > 7.5 ? 1 : 0, sd = sin(this.t * .7) > 0 ? 1 : -1; mx = dx / d * want + dz / d * .55 * sd; mz = dz / d * want - dx / d * .55 * sd; mv = 1; if (this.cd <= 0 && d < 11) this.begin(d); }
      else if (kind === 'bomb') { if (d < (this.elite ? 2.4 : 1.7)) this.begin(d); else { const sd = sin(this.t * 3) * .5; mx = dx / d + dz / d * sd; mz = dz / d - dx / d * sd; mv = 1; } }
      else if (kind === 'rush') { if (this.cd <= 0 && d < (this.len || 6.5)) this.begin(d); else if (d > 3) { mx = dx / d; mz = dz / d; mv = 1; } }
      else if (kind === 'blade') { const sd = sin(this.t * .9) > 0 ? 1 : -1; if (this.cd <= 0 && d < 9) this.begin(d); else { const want = d < 4 ? -.7 : d > 6 ? 1 : 0; mx = dx / d * want + dz / d * .7 * sd; mz = dz / d * want - dx / d * .7 * sd; mv = 1; } }
      else if (d > (this.elite ? 2.6 : this.K.near)) { mx = dx / d; mz = dz / d; mv = 1; } else if (this.cd <= 0) this.begin(d);
    }
    else if (this.st === 'vanish') { u.uDis.value = min(.97, u.uDis.value + dt * 4); if (this.stT <= 0) { const a = h.yaw + PI + (random() - .5) * 1.2; p.set(h.pos.x + sin(a) * 1.5, 0, h.pos.z + cos(a) * 1.5); G.bound(p, this.rad); this.yaw = atan2(h.pos.x - p.x, h.pos.z - p.z); this.st = 'wind'; this.stT = .62; this.strikeAt(1, 1.2, .62); G.wx.burst(p.x, 1, p.z, 14, { c: this.K.col, v: 3, g: -1 }); } }
    else if (this.st === 'wind') { u.uDis.value = max(0, u.uDis.value - dt * 5); if (kind === 'mage') { face(5); if (random() < .5) G.fx.spark(p.x + sin(this.yaw) * .8, 1.5, p.z + cos(this.yaw) * .8, { c: this.K.col, v: 1, g: -1, s: .25, t: .35 }); } if (this.stT <= 0) this.act(d); }
    else if (this.st === 'rush') { p.x += sin(this.ly) * 15 * dt; p.z += cos(this.ly) * 15 * dt; G.fx.spark(p.x, .3, p.z, { c: this.K.col, v: 2, up: 2, s: .3 }); this.bite(); if (random() < dt * 9) this.trail(p.x, p.z); if (this.stT <= 0) { this.st = 'stun'; this.stT = this.bit ? .35 : 1; this.cd = 1.5 + random(); } }
    else if (this.st === 'act' && this.stT <= 0) this.st = 'move';
    for (const e of G.enemies) if (e !== this) { const ax = p.x - e.pos.x, az = p.z - e.pos.z, q = hypot(ax, az) || .01, m = this.rad + e.rad + .25; if (q < m) { p.x += ax / q * (m - q) * .25; p.z += az / q * (m - q) * .25; } }
    p.x += (mx * this.speed * cold * mv + this.kb.x) * dt; p.z += (mz * this.speed * cold * mv + this.kb.z) * dt; this.kb.multiplyScalar(max(0, 1 - dt * 8)); G.bound(p, this.rad); this.c.root.position.copy(p); this.c.root.rotation.y = this.yaw;
    if (this.st !== 'die') this.pose(mv, k, dt);
  }
  bite() { const h = this.G.hero, p = this.pos; if (!this.bit && !h.dead && hypot(h.pos.x - p.x, h.pos.z - p.z) < this.rad + .75) { this.bit = true; h.hurt(this.dmg, p); } }
  // on a friend's screen: follow what the host's copy does
  pack() { return [this.hp, this.plate || 0]; }
  sync(st, [hp, pl], x, z, yaw) { const p = this.pos; this.nx = x; this.nz = z; this.nyaw = yaw; this.hp = hp; if (this.plate) this.plate = pl | 0; if (hypot(x - p.x, z - p.z) > 3.5) p.set(x, 0, z); if (st !== this.st) { this.st = st; this.stT = { rise: .7, die: .6 }[st] ?? .5; if (st === 'rush') this.bit = false; } }
  mirror(dt) {
    const p = this.pos, u = this.c.u, q = min(1, dt * 13), ox = p.x, oz = p.z; u.uT.value = this.t += dt; this.stT -= dt; this.slow -= dt; this.flash = max(0, this.flash - dt * 7); u.uFlash.value = this.flash * .85;
    p.x += (this.nx - p.x) * q; p.z += (this.nz - p.z) * q; this.yaw = turn(this.yaw, this.nyaw, q); const mv = this.st === 'move' ? min(1, hypot(p.x - ox, p.z - oz) / dt / 2) : 0, S = this.st;
    u.uDis.value = S === 'die' ? min(1, 1 - this.stT / .6) : S === 'rise' ? max(0, this.stT / .7) : S === 'vanish' ? min(.97, u.uDis.value + dt * 4) : max(0, u.uDis.value - dt * 5); this.mark.visible = S !== 'die' && S !== 'vanish'; 
    if (S === 'rush') this.bite(); this.c.root.position.copy(p); this.c.root.rotation.y = this.yaw; if (S === 'die') { this.c.body.rotation.x = -u.uDis.value * 1.2; if (this.stT <= 0) { this.gone = true; this.remove(); } } else this.pose(mv, min(1, dt * 12), dt);
  }
  pose(mv, k, dt) {
    const S = this.st, ru = S === 'rush'; this.phase += dt * 11 * (ru ? 2 : mv);
    poseMob(this.kind, this.J, this.c.body, rot, { t: this.t, k, s: sin(this.phase), c: cos(this.phase), mv, wi: S === 'wind', ac: S === 'act', ru, stun: S === 'stun', dt });
  }
}

export class Rust {
  constructor(G, x, z) {
    Object.assign(this, { G, kind: 'rust', name: '고철 로봇', title: '고철장의 주인', boss: true, final: true, pos: new THREE.Vector3(x, 0, z), kb: new THREE.Vector3(), yaw: 0, rad: 1.15, h: 3.9, maxHp: 2450, hp: 2450, st: 'sleep', stT: 9, t: 0, phase: 0, flash: 0, soft: 0, rage: false, kits: 3, slow: 0, spin: 4, i: -1 });
    const c = this.c = makeChar('rust', 3.9, 0xffe0b8, .5, 1.9); c.root.add(ring(0xffb02a, 1.6)); G.scene.add(c.root); this.J = c.J; Object.assign(this, dress('rust', c)); this.smoke = 0;
  }
  remove() { this.G.scene.remove(this.c.root); this.c.mat.dispose(); }
  wake() { this.st = 'walk'; this.stT = 1; }
  hit() { this.flash = 1; }
  next(d) { const q = this.rage ? ['charge', 'shell', 'charge', 'saws'] : ['charge', 'saws', 'shell']; let a = q[this.i = (this.i + 1) % q.length]; if (d < 3.2 && this.last !== 'slam') { a = 'slam'; this.i--; } this.go(a); }
  go(a) {
    const { G, pos: p } = this, f = this.rage ? .8 : 1; this.st = this.last = a; this.e = 0; this.did = 0; this.q = 0;
    if (a === 'slam') { this.w = .9 * f; this.tx = p.x + sin(this.yaw) * 2.1; this.tz = p.z + cos(this.yaw) * 2.1; G.wx.warnCircle(this.tx, this.tz, 3, this.w, 0xff5a2a); }
    if (a === 'charge') { this.w = .85 * f; this.yaw = atan2(G.aim(this).pos.x - p.x, G.aim(this).pos.z - p.z); G.wx.warnLine(p.x, p.z, this.yaw, 2.7, 22, this.w, 0xff4a22); G.cry('charge'); }
    if (a === 'saws') { this.w = .7 * f; G.cry('charge'); } if (a === 'shell') { this.w = .5; G.cry('cast'); }
  }
  rest(T, soft) { this.st = 'rest'; this.stT = T; this.soft = soft ? 1 : 0; }
  get tired() { return this.st === 'rest' && this.soft; }
  ram() { const h = this.G.hero, p = this.pos; if (!this.did && !h.dead && hypot(h.pos.x - p.x, h.pos.z - p.z) < this.rad + .8) { this.did = 1; h.hurt(18, p); } }
  pack() { return [this.hp, this.maxHp, (this.e || 0) * 100 | 0, (this.w || 0) * 100 | 0, (this.rage ? 1 : 0) | (this.soft ? 2 : 0)]; }
  sync(st, [hp, mh, e, w, f], x, z, yaw) { this.hp = hp; this.maxHp = mh; this.nx = x; this.nz = z; this.nyaw = yaw; this.w = w / 100; this.soft = f & 2 ? 1 : 0; if (st !== this.st) { this.st = st; this.did = 0; if (st === 'die') this.stT = 2.6; } this.e = e / 100; if (f & 1 && !this.rage) { this.rage = true; this.c.u.uGlow.value = 2; } }
  update(dt) {
    const { G, J, pos: p } = this, h = G.aim(this), u = this.c.u, t = this.t += dt, dx = h.pos.x - p.x, dz = h.pos.z - p.z, d = hypot(dx, dz) || 1, on = G.state === 'play' && !G.cut && !h.dead, k = min(1, dt * 9); this.flash = max(0, this.flash - dt * 7); u.uFlash.value = this.flash * .35; this.stT -= dt;
    const face = q => { this.yaw = turn(this.yaw, atan2(dx, dz), min(1, dt * q)); };
    if (this.st === 'die') { const q = clamp(1 - this.stT / 2.6, 0, 1); u.uDis.value = max(0, q * 1.4 - .4); this.c.body.rotation.x = -q * .5; this.c.body.position.y = -q * .6; if (random() < .5) G.fx.burst(p.x + (random() - .5) * 2, 1 + random() * 2.5, p.z + (random() - .5) * 2, 4, { c: 0xffa04a, v: 6, s: .5 }); if (this.stT <= 0) { this.gone = true; this.remove(); } return; }
    if (this.net) { const q = min(1, dt * 13); p.x += (this.nx - p.x) * q; p.z += (this.nz - p.z) * q; this.yaw = turn(this.yaw, this.nyaw, q); this.e += dt; if (this.st === 'charge' && this.e > this.w) { this.ram(); G.fx.spark(p.x, .2, p.z, { c: 0xffb060, v: 5, up: 3, s: .35 }); } }
    else if (on) {
      this.e += dt; const e = this.e;
      if (this.st === 'walk') { face(3); if (this.stT <= 0) this.next(d); }
      else if (this.st === 'rest') { if (this.stT <= 0) { this.soft = 0; this.st = 'walk'; this.stT = this.rage ? .35 : .8; } }
      else if (this.st === 'slam') { if (!this.did && e >= this.w) { this.did = 1; G.wx.ring(this.tx, this.tz, 3.6, 0xff8a3a, .5); G.wx.burst(this.tx, .3, this.tz, 34, { c: 0xffa04a, v: 9, up: 3 }); G.quake(.5); G.cry('rumble'); G.area(this.tx, this.tz, 3.25, 16, p); } if (e > this.w + .5) this.rest(.9); }
      else if (this.st === 'charge') {
        if (e > this.w) { const v = this.rage ? 17 : 14; p.x += sin(this.yaw) * v * dt; p.z += cos(this.yaw) * v * dt; if (random() < .7) G.fx.spark(p.x, .2, p.z, { c: 0xffb060, v: 5, up: 3, s: .35 }); this.ram(); const X = G.room.W / 2 - this.rad, Z = G.room.D / 2 - this.rad; if (abs(p.x) >= X - .05 || abs(p.z) >= Z - .1 || e > this.w + 2) { G.quake(.7); G.cry('heavy'); G.wx.burst(p.x + sin(this.yaw), 1.5, p.z + cos(this.yaw), 30, { c: 0xffc080, v: 8, up: 2 }); this.rest(this.rage ? 2 : 2.5, true); } }
      }
      else if (this.st === 'saws') { face(4); const n = this.rage ? 2 : 1; if (this.did < n && e > this.w + this.did * .5) { this.did++; for (let i = -1; i < 2; i++) G.shoot({ x: p.x + sin(this.yaw) * 1.4, y: .8, z: p.z + cos(this.yaw) * 1.4, yaw: this.yaw + i * .42 + (this.did === 2 ? .21 : 0), v: 7.5, r: .6, dmg: 12, T: 4, kind: 'saw', c: 0xffb060, bounce: 1 }); G.cry('swing'); } if (e > this.w + n * .5 + .3) this.rest(.9); }
      else if (this.st === 'shell') { face(2); this.q -= dt; if (this.q <= 0 && this.did < (this.rage ? 8 : 6)) { this.q = .2; const a = this.did++ ? random() * 6.28 : 0, r = a ? 1 + random() * 3.4 : 0, x = clamp(h.pos.x + cos(a) * r, -G.room.W / 2 + 1, G.room.W / 2 - 1), z = clamp(h.pos.z + sin(a) * r, -G.room.D / 2 + 1, G.room.D / 2 - 1); G.wx.burst(p.x, 4, p.z, 6, { c: 0xffc080, v: 3, up: 5 }); G.cry('shot'); G.wx.warnCircle(x, z, 1.5, 1, 0xff6a2a, () => { if (!G.live) return; G.wx.ring(x, z, 2, 0xff8a3a, .35); G.wx.burst(x, .3, z, 16, { c: 0xffa04a, v: 6, up: 4 }); G.cry('hit'); G.area(x, z, 1.7, 11); }); } if (e > 2.4) this.rest(.6); }
      if (this.hp < this.maxHp * (G.wild ? .78 : .5) && !this.rage) { this.rage = true; this.rageAt = G.runT; this.rest(1.2); G.hush(); u.uGlow.value = 2; G.cry('roar'); G.quake(.6); G.wx.ring(p.x, p.z, 7, 0xff6a2a, .7); G.tell('고철 로봇 과열', '돌진과 톱날이 빨라집니다'); } if (this.hp < this.maxHp * this.kits * .25) { this.kits--; G.drop((random() - .5) * 9, (random() - .5) * 9); }
      if (this.st === 'walk' && d > 3) { p.x += dx / d * 2.3 * dt; p.z += dz / d * 2.3 * dt; }
    }
    const S = this.st, wu = this.e < this.w, arm = S === 'slam' || S === 'saws' ? wu ? 'up' : 'down' : S === 'charge' ? 'push' : 'idle', lean = S === 'rest' ? this.soft ? .5 : .1 : S === 'charge' ? .45 : .08, want = this.tired ? .5 : S === 'charge' || S === 'saws' ? 30 : 5, mv = S === 'walk' ? d > 3 ? 1 : 0 : S === 'charge' && !wu ? 2 : 0;
    G.bound(p, this.rad); this.c.root.position.copy(p); this.c.root.rotation.y = this.yaw; this.phase += dt * 6 * mv; const s = sin(this.phase), c = cos(this.phase); legs(J, s, c, min(1, mv) * .8, k); this.c.body.position.y = abs(c) * .1 * min(1, mv) - (this.tired ? .15 : 0);
    rot(J.torso, lean + sin(t * 2) * .02, 0, this.tired ? sin(t * 8) * .05 : 0, k); rot(J.head, this.tired ? .3 : 0, clamp(atan2(sin(atan2(dx, dz) - this.yaw), cos(atan2(dx, dz) - this.yaw)), -.6, .6), 0, k); const P = { idle: [-.35, -.2], up: [-2.9, -2.5], down: [-.9, -.7], push: [-1.45, -.9] }[arm], q = arm === 'down' ? .5 : k; rot(J.armR, P[0], 0, -.12, q); rot(J.armL, P[1], 0, .12, q); rot(J.foreR, arm === 'idle' ? -.5 : -.1, 0, 0, k); rot(J.foreL, -.4, 0, 0, k);
    this.spin += (want - this.spin) * min(1, dt * 4); this.saw.children[0].rotation.z += this.spin * dt; if ((this.smoke -= dt) < 0) { this.smoke = this.rage ? .05 : .14; G.fx.spark(p.x + (random() - .5), 4, p.z + (random() - .5), { c: this.rage ? 0xff7a3a : 0x6a5a50, v: .5, up: 1.5, g: -1, s: .5, t: 1 }); }
  }
}
export { saw };
