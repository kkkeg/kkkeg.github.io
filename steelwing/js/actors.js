// Playable heroes and the final boss: posing and behaviour. Game state arrives through G.
import * as THREE from 'three';
import { makeChar } from './chars.js';
import { halo } from './world.js';
import { sfx, struck } from './sound.js';
import { perish } from './finale.js';
import { COMBOS } from './upgrades.js';
import { wear, held, flap } from './gear.js';
import { dress } from './minions.js';
import { ARMS, fists, cannons } from './arsenal.js';
import { sig, sigTick, sigNum, sigFn } from './sigs.js';
import { GLOWS } from './glow.js';
import { fit, unpack, float, work, quake, spare } from './kit.js';
const { sin, cos, PI, min, max, abs, atan2, hypot, random } = Math;
export const clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
export const turn = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * k;
export const rot = (j, x, y, z, k) => { if (!j) return; const r = j.rotation; r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; };

export function blade(len, w, color, edge, glow, hilt) {
  const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(-w * .5, 0); s.lineTo(-w * .62, -len * .78); s.lineTo(w * .1, -len); s.lineTo(w * .62, -len * .7); s.lineTo(w * .5, 0);
  const o = { depth: .05, bevelEnabled: true, bevelSize: .025, bevelThickness: .03, bevelSegments: 1 };
  const B = new THREE.Group(), core = new THREE.Mesh(new THREE.ExtrudeGeometry(s, o), new THREE.MeshLambertMaterial({ color, emissive: glow || 0, emissiveIntensity: glow ? .85 : 0 })); core.castShadow = true; core.rotation.y = PI / 2; core.position.x = -.025; B.add(core);
  if (edge) { const e = new THREE.Mesh(core.geometry, new THREE.MeshBasicMaterial({ color: edge, transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false })); e.rotation.y = PI / 2; e.scale.set(1.5, 1.05, 2.4); e.position.set(-.06, .02, 0); B.add(e); g.userData.edge = e.material; }
  g.add(B); g.userData.blade = B; g.userData.core = core.material;
  const hm = new THREE.MeshLambertMaterial({ color: hilt }), gd = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, w * 2.9), hm), gr = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .42, 8), new THREE.MeshLambertMaterial({ color: 0x23272f })); gr.position.y = .2; gd.castShadow = true; g.add(gd, gr);
  if (edge) { const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.1), new THREE.MeshBasicMaterial({ color: 0x9ff4ff })); gem.scale.x = .8; g.add(gem); }
  return g;
}

let ringGeo; export const ring = (c, r) => { ringGeo ||= new THREE.RingGeometry(.84, 1, 36).rotateX(-PI / 2); const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.position.y = .03; m.scale.setScalar(r); return m; };

function golden() {
  const g = held('gold', 1.35, .15, [11, -10, 78, 0x3a2c22]), core = new THREE.MeshLambertMaterial({ color: 0xffb03a, emissive: 0xe0701a, emissiveIntensity: .8 }), edge = new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false }), B = g.userData.blade;
  const a = new THREE.Mesh(new THREE.BoxGeometry(34, 360, 9).translate(0, -250, 0), core), b = new THREE.Mesh(new THREE.BoxGeometry(110, 470, 40).translate(0, -260, 0), edge), p = new THREE.Mesh(new THREE.OctahedronGeometry(19), core); a.castShadow = true; p.position.y = 84; B.add(a, b); g.add(p); Object.assign(g.userData, { core, edge }); return g;
}
function hammer() {
  const g = new THREE.Group(), L = c => new THREE.MeshLambertMaterial({ color: c }), B = new THREE.Group(), add = (geo, m, y, p = B) => { const q = new THREE.Mesh(geo, m); q.position.y = y; q.castShadow = true; p.add(q); return q; };
  add(new THREE.CylinderGeometry(.05, .05, 1.5, 8), L(0x3c4450), -.55, g); const steel = L(0xaab2b8), gold = L(0xc79a4a), core = new THREE.MeshLambertMaterial({ color: 0x59c8f0, emissive: 0x2aa6e0, emissiveIntensity: .9 }), edge = new THREE.MeshBasicMaterial({ color: 0x35d6ee, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false });
  add(new THREE.BoxGeometry(.4, .46, .78), steel, -1.3); for (const z of [-.4, .4]) add(new THREE.BoxGeometry(.48, .54, .12), gold, -1.3).position.z = z; add(new THREE.BoxGeometry(.43, .2, .34), core, -1.3); add(new THREE.BoxGeometry(.5, .58, 1), edge, -1.3).castShadow = false; g.add(B);
  Object.assign(g.userData, { blade: B, core, edge }); return g;
}
// Offsets are in sheet pixels from the pivot of the part they hang on.
export const HEROES = {
  hero: { name: '강철 날개', text: '빠르기, 힘, 체력이 고른 기체', sp: '관통 광선', hp: 120, spd: 5.7, pow: 1, tempo: 1, reach: 2.35, h: 2.47, rim: 0x8fd8ff, gain: 1, hand: [-29, -182, 4], back: [58, 215, -112], gun: [92, 318, -70], core: [1.73, .26], col: [0x3f8fe8, 0x1f7fd8, 0x35d6ee], beam: 0x35c6ff },
  flame: { name: '불꽃 영웅', text: '황금 검에 베인 적이 불타며 계속 피해를 입음', sp: '불꽃 폭발', hp: 105, spd: 5.5, pow: .94, tempo: 1, reach: 2.45, h: 2.57, rim: 0xffb070, gain: 1.25, hand: [-35, -150, 5], back: [60, 150, -115], gun: [168, 215, -25], core: [1.39, .32], col: [0xffb03a, 0xe0701a, 0xff9a3a], beam: 0xff8a2a, gold: true, burn: 3.6 },
  silver: { name: '은빛 기사', text: '느리지만 망치가 묵직하고 체력이 많음', sp: '대지 강타', hp: 130, spd: 5.1, pow: 1.32, tempo: .8, reach: 2.5, h: 2.37, rim: 0xffe6b0, gain: 1, hand: [-30, -205, 5], back: [62, 215, -128], gun: [98, 372, -80], core: [1.64, .3], col: [0x59c8f0, 0x2aa6e0, 0xffd27a], beam: 0xffc24a, hammer: true },
  blade: { name: '푸른 수호기', text: '방패가 있어 받는 피해가 5분의 1 줄어듦', sp: '빛의 검진', hp: 130, spd: 5.4, pow: 1.02, tempo: .96, reach: 2.45, h: 2.5, rim: 0x9fdcff, gain: 1, hand: [-12, -192, 4], back: [58, 240, -128], gun: [104, 372, -60], core: [1.7, .3], col: [0x59c8f0, 0x1f8fd8, 0x6fdcff], beam: 0x5ad0ff, tough: .8 },
  azure: { name: '창공 날개', text: '자기 날개로 날듯이 움직이고 돌진이 아주 빨리 참', sp: '깃털 폭풍', hp: 95, spd: 6.3, pow: .94, tempo: 1.14, reach: 2.45, h: 2.38, rim: 0x9fe0ff, gain: 1, hand: [-30, -212, 4], back: [34, 250, -95], gun: [100, 350, -60], core: [1.62, .25], col: [0x6fd0ff, 0x2a8fe0, 0x8fe4ff], beam: 0x6ac8ff, dash: .55 },
  crimson: { name: '붉은 포격기', text: '어깨의 두 대포가 싸우는 동안 저절로 쏨', sp: '일제 포격', hp: 115, spd: 5.2, pow: 1, tempo: .9, reach: 2.55, h: 2.55, rim: 0xffb080, gain: 1.15, hand: [-20, -206, 4], back: [58, 215, -112], gun: [100, 318, -70], core: [1.65, .3], col: [0xffb04a, 0xd0601a, 0xff9a3a], beam: 0xff9a3a, shells: 1.5, big: [88, 300, -90, 0x8a2a20] },
  titan: { name: '강철 거인', text: '가장 튼튼하고 무거움. 세 번째 공격에 대포를 함께 쏨', sp: '화산 강타', hp: 160, spd: 4.7, pow: 1.06, tempo: .76, reach: 2.7, h: 2.46, rim: 0xffb070, gain: 1.05, hand: [-22, -202, 4], back: [58, 240, -140], gun: [110, 350, -80], core: [1.58, .38], col: [0xff9a3a, 0xd04a10, 0xffa84a], beam: 0xff7a2a, tough: .9, salvo: true, big: [100, 330, -110, 0xa8381c] },
  ranger: { name: '청록 저격기', text: '멀리서 쏘는 총. 세 번째는 여럿을 꿰뚫음', sp: '연속 저격', hp: 92, spd: 5.5, pow: 1, tempo: .9, reach: 2.2, h: 2.47, rim: 0x8affe8, gain: 1.15, hand: [-32, -196, 4], back: [62, 215, -95], gun: [100, 330, -60], core: [1.63, .3], col: [0x59e8e0, 0x1fa8a0, 0x6ffff0], beam: 0x4fe8dc, rifle: true, gunner: { kind: 'bolt', R: 13, r: .42, v: 26, a: [[0, 0, 15]], b: [[0, 0, 27, .75, 30, true]] } },
  bolt: { name: '황금 번개', text: '주먹이 가장 빠르고, 세 번째 공격에 번개가 옆으로 튐', sp: '천둥 연타', hp: 95, spd: 6.3, pow: .84, tempo: 1.38, reach: 2.1, h: 2.31, rim: 0xffe48a, gain: 1.05, hand: [-26, -176, 4], back: [50, 220, -105], gun: [95, 340, -60], core: [1.56, .25], col: [0xffe07a, 0xe0a020, 0xffe26a], beam: 0xffd84a, fist: true, spark: 9, glow: true },
  soldier: { name: '정글 소총수', text: '소총을 연달아 쏨. 세 번째는 부채꼴로 흩뿌림', sp: '공중 지원', hp: 105, spd: 5.5, pow: 1, tempo: 1, reach: 2.2, h: 2.3, rim: 0xc8ff9a, gain: 1.15, hand: [-28, -198, 4], back: [55, 270, -110], gun: [110, 380, -60], core: [1.5, .25], col: [0xa8ff7a, 0x4fb02a, 0xc8ff8a], beam: 0x8fe85a, rifle: true, gunner: { kind: 'bolt', R: 11, r: .36, v: 22, a: [[0, 0, 4.5], [.06, .05, 4.5], [.12, -.05, 4.5]], b: [[0, -.3, 6], [0, -.15, 6], [0, 0, 7], [0, .15, 6], [0, .3, 6]] } },
  robo: { name: '변신 로봇', text: '주먹 한 방이 묵직하고, 세 번째 공격이 사방을 때림', sp: '트럭 변신', hp: 135, spd: 5.3, pow: 1.12, tempo: 1, reach: 2.2, h: 2.56, rim: 0xa8c8ff, gain: 1, hand: [-38, -196, 4], back: [55, 200, -130], gun: [95, 300, -80], core: [1.71, .3], col: [0xff6a5a, 0xc02a1a, 0x7ab8ff], beam: 0x5a9aff, fist: true, sweep: true },
  // villains: each can be played once it has been beaten, at a hero's size and with one talent of its own
  tree: { name: '눈알 나무 괴물', text: '느리지만 체력이 가장 많고 조금씩 스스로 회복', sp: '뿌리 솟구치기', how: '1단계 보스를 쓰러뜨리면 열립니다', hp: 150, spd: 4.9, pow: 1.12, tempo: .9, reach: 2.7, h: 2.5, rim: 0xffb090, gain: 1.3, hand: [0, 0, 0], back: [70, 520, -110], gun: [150, 560, -40], core: [1.29, .5], col: [0xe0382a, 0xa01c10, 0xff5a4a], beam: 0xff3a2a, regen: .8, villain: true },
  viking: { name: '해골 바이킹', text: '큰 칼이 묵직하고 세 번째 공격이 더 아픔', sp: '회전 도끼', how: '2단계 보스를 쓰러뜨리면 열립니다', hp: 125, spd: 5.4, pow: 1.14, tempo: .95, reach: 2.45, h: 2.35, rim: 0xffb27a, gain: 1.8, hand: [-32, -170, 4], back: [60, 205, -115], gun: [110, 320, -70], core: [1.5, .32], col: [0xffa04a, 0xd0601a, 0xffb06a], beam: 0xff9a3a, finish: 1.3, villain: true },
  horned: { name: '마왕', text: '체력은 적지만 빠르고, 벨 때마다 체력을 흡수', sp: '그림자 난무', how: '3단계 보스를 쓰러뜨리면 열립니다', hp: 85, spd: 6.1, pow: .98, tempo: 1.18, reach: 2.45, h: 2.36, rim: 0xff8a6a, gain: 1.7, hand: [-35, -195, 5], back: [60, 205, -120], gun: [96, 345, -85], core: [1.54, .3], col: [0xe0382a, 0xc01c10, 0xff5a3a], beam: 0xff4a2a, drain: .3, villain: true },
  mage: { name: '무지개 마법사', text: '체력이 적지만 필살기가 빨리 차고 검이 길음', sp: '별 비', how: '4단계 보스를 쓰러뜨리면 열립니다', hp: 90, spd: 5.5, pow: 1, tempo: 1.05, reach: 2.7, h: 2.28, rim: 0xc98cff, gain: 1.4, hand: [-75, -175, 25], thin: .11, back: [50, 215, -100], gun: [100, 330, -60], core: [1.41, .3], col: [0xc08aff, 0x8a4af0, 0xd0a0ff], beam: 0xb06cff, charge: 1.45, villain: true },
  rust: { name: '고철 로봇', text: '톱으로 베고, 받는 피해가 4분의 1 줄어듦', sp: '톱날 폭풍', how: '5단계 보스를 쓰러뜨리면 열립니다', hp: 120, spd: 5, pow: 1.2, tempo: .88, reach: 2.4, h: 2.68, rim: 0xffc080, gain: 1.7, hand: [-22, -218, 0], back: [70, 215, -150], gun: [120, 350, -70], core: [1.72, .45], col: [0xffa04a, 0xc05a1a, 0xffa85a], beam: 0xff8a3a, tough: .75, villain: true },
  shark: { name: '상어 인간', text: '이빨 같은 손톱으로 할퀴고 벨 때마다 체력을 흡수', sp: '해일', how: '6단계 보스를 쓰러뜨리면 열립니다', hp: 120, spd: 5.6, pow: 1.04, tempo: 1.08, reach: 2.3, h: 2.48, rim: 0xc8f4ff, gain: 1.8, hand: [-30, -190, 5], back: [55, 205, -110], gun: [115, 320, -70], core: [1.52, .35], col: [0x4fd8e8, 0x1a98b0, 0x6fe8ff], beam: 0x4fe0f0, drain: .22, villain: true },
  dragon: { name: '뼈 용', text: '얼음 검에 베인 졸개가 잠깐 느려짐', sp: '얼음 숨결', how: '7단계 보스를 쓰러뜨리면 열립니다', hp: 110, spd: 5.6, pow: 1.08, tempo: 1, reach: 2.45, h: 2.45, rim: 0x9fe0ff, gain: 1.1, hand: [-30, -190, 5], back: [55, 205, -110], gun: [100, 340, -80], core: [1.55, .25], col: [0xbfeaff, 0x4fb0e8, 0x8fe0ff], beam: 0x6fd0ff, chill: true, villain: true },
  hood: { name: '두건 암살자', text: '가장 빠르게 베고 돌진이 더 빨리 참', sp: '그림자 분신', how: '8단계 보스를 쓰러뜨리면 열립니다', hp: 88, spd: 6.3, pow: .94, tempo: 1.22, reach: 2.55, h: 2.35, rim: 0xa58cff, gain: 2.3, hand: [-32, -165, 4], back: [55, 260, -90], gun: [110, 400, -60], core: [1.57, .28], col: [0xa86aff, 0x6a2ad8, 0xb88aff], beam: 0xa86aff, dash: .7, villain: true },
  beast: { name: '붉은 눈 마수', text: '발톱으로 할퀴고, 세 번째 공격이 1.5배 아픔', sp: '야수 난무', how: '9단계 보스를 쓰러뜨리면 열립니다', hp: 110, spd: 5.9, pow: 1, tempo: 1.1, reach: 2.25, h: 2.4, rim: 0xff8a5a, gain: 2.2, hand: [-30, -190, 5], back: [55, 205, -110], gun: [110, 330, -80], core: [1.52, .35], col: [0xff5a2a, 0xc0280a, 0xff6a3a], beam: 0xff4a1a, finish: 1.5, villain: true },
  storm: { name: '회오리 왕', text: '떠다니며 돌진이 두 배로 빨리 참', sp: '큰 회오리', how: '10단계 보스를 쓰러뜨리면 열립니다', hp: 100, spd: 6, pow: 1, tempo: 1.05, reach: 2.45, h: 2.35, rim: 0xbfe4ff, gain: 1, hand: [-30, -180, 5], back: [55, 130, -110], gun: [110, 220, -60], core: [1.18, .35], col: [0x6ab8ff, 0x3a7ae0, 0x8fd0ff], beam: 0x6ac0ff, dash: .5, villain: true },
  toy: { name: '태엽 왕', text: '튼튼하고 필살기가 조금 빨리 참', sp: '태엽 폭탄 행진', hp: 125, spd: 5.4, pow: 1.02, tempo: 1, reach: 2.45, h: 2.4, rim: 0xffc0d8, gain: 1.1, hand: [-18, -190, 4], back: [55, 200, -105], gun: [100, 290, -60], core: [1.35, .3], col: [0x7ac0ff, 0x3a7ae0, 0xffa0d0], beam: 0xff6aa8, charge: 1.25, villain: true },
  pup: { name: '아기 상어', text: '작고 날쌔며, 물 때마다 체력을 조금 흡수', sp: '상어 떼', hp: 112, spd: 6, pow: .98, tempo: 1.14, reach: 2.15, h: 2.55, rim: 0xc8f4ff, gain: 1.1, hand: [-22, -98, 4], back: [50, 190, -110], gun: [110, 260, -40], core: [0.92, .42], col: [0x4fd8f8, 0x1a98c8, 0x7ae8ff], beam: 0x5ad8ff, drain: .25, fist: true, villain: true },
  duck: { name: '오리 흑기사', text: '검은 칼에 베인 적이 불타며 계속 피해를 입음', sp: '대왕 오리 낙하', hp: 105, spd: 5.7, pow: 1, tempo: 1.02, reach: 2.5, h: 2.4, rim: 0xff8a7a, gain: 1.6, hand: [-32, -214, 4], back: [30, 175, -80], gun: [110, 320, -70], core: [1.5, .28], col: [0xc0302a, 0x8a1410, 0xff5a4a], beam: 0xffd84a, burn: 3, villain: true, free: true },
  prophet: { name: '촉수 교주', text: '촉수가 길게 닿고 조금씩 스스로 회복', sp: '심연의 촉수', hp: 115, spd: 5.2, pow: 1.06, tempo: .94, reach: 2.85, h: 2.36, rim: 0xa8ffd0, gain: 1.4, hand: [-24, -180, 4], back: [50, 340, -90], gun: [110, 430, -60], core: [1.32, .3], col: [0x6affc0, 0x1fa070, 0x7affc8], beam: 0x5affb0, regen: .6, lash: .9, fist: true, villain: true },
  chimera: { name: '합성 괴수', text: '발톱으로 할퀴고, 세 번째 공격이 더 아픔', sp: '혼돈 광선', hp: 112, spd: 5.8, pow: 1, tempo: 1.06, reach: 2.35, h: 2.45, rim: 0x8affd0, gain: 1.25, hand: [-14, -212, 4], back: [40, 225, -95], gun: [105, 300, -60], core: [1.42, .3], col: [0x4affc0, 0x1aa880, 0x6affd0], beam: 0x3affb0, finish: 1.4, villain: true },
  spider: { name: '거미 왕', text: '체력은 적지만 아주 빠르고, 할퀼 때마다 체력을 흡수', sp: '거미줄 사냥', hp: 86, spd: 6.2, pow: .96, tempo: 1.2, reach: 2.4, h: 2.36, rim: 0xff8a9a, gain: 1.9, hand: [-20, -225, 4], back: [40, 170, -60], gun: [95, 330, -50], core: [1.42, .2], col: [0xff4a6a, 0xb01a3a, 0xff6a8a], beam: 0xff3a5a, drain: .28, villain: true },
  tyrant: { name: '자수정 폭군', text: '돌 몸이라 덜 다치고, 세 번째 할퀴기가 더 아픔', sp: '여덟 눈의 심판', hp: 118, spd: 5.4, pow: 1.02, tempo: .98, reach: 2.4, h: 2.45, rim: 0xc08cff, gain: 1.5, hand: [-50, -150, 30], back: [40, 110, -100], gun: [110, 200, -60], core: [1.18, .32], col: [0xb86aff, 0x6a2ad0, 0xffc24a], beam: 0xb05aff, tough: .85, finish: 1.35, villain: true },
  seer: { name: '여섯 팔 예언자', text: '마법을 세 갈래로 쏘고 필살기가 빨리 참', sp: '여섯 팔의 심판', hp: 90, spd: 5.3, pow: 1, tempo: .96, reach: 2.2, h: 2.25, rim: 0xe08cff, gain: 1.25, hand: [-48, -250, 4], back: [50, 250, -100], gun: [120, 360, -60], core: [1.22, .35], col: [0xe08aff, 0x9a3ad0, 0xf0a0ff], beam: 0xd05aff, charge: 1.35, lash: .5, float: true, cast: true, gunner: { kind: 'hex', R: 9.5, r: .42, v: 15, a: [[0, -.22, 4.5], [0, 0, 5.5], [0, .22, 4.5]], b: [[0, -.4, 5.5], [0, -.2, 5.5], [0, 0, 7], [0, .2, 5.5], [0, .4, 5.5]] }, villain: true },
  witch: { name: '까마귀 마녀', text: '날아다니며 돌진이 두 배로 빨리 참', sp: '까마귀 떼', hp: 98, spd: 6, pow: 1, tempo: 1.06, reach: 2.5, h: 2.25, rim: 0xd08cff, gain: 1.35, hand: [-52, -300, 4], back: [50, 320, -100], gun: [115, 400, -60], core: [1.24, .3], col: [0xb86aff, 0x7a2ad0, 0xc88aff], beam: 0xa84aff, dash: .5, float: true, villain: true },
  king: { name: '암흑 왕', text: '어둠의 구슬을 멀리 던짐. 맞은 자리 둘레도 함께 아픔', sp: '암흑 별', hp: 112, spd: 5.5, pow: 1.06, tempo: .9, reach: 2.2, h: 2.42, rim: 0xffc86a, gain: 1.8, hand: [-25, -180, 4], back: [50, 320, -110], gun: [110, 420, -60], core: [1.5, .3], col: [0xb07aff, 0x5a1ab8, 0xb88aff], beam: 0x9a5aff, cast: true, gunner: { kind: 'hex', R: 11, r: .5, v: 15, splash: 1.9, a: [[0, 0, 15]], b: [[0, 0, 26, .8, 14]] }, villain: true },
  sun: { name: '검은 태양신', text: '불타는 빛을 세 갈래로 쏨. 세 번째는 다섯 갈래', sp: '일식', hp: 110, spd: 5.5, pow: 1.04, tempo: .95, reach: 2.2, h: 2.3, rim: 0xffb060, gain: 1, hand: [-5, -165, 20], back: [60, 200, -120], gun: [110, 330, -60], core: [1.5, .32], col: [0xffa030, 0xc8300a, 0xffb84a], beam: 0xffa030, cast: true, gunner: { kind: 'hex', R: 10.5, r: .44, v: 17, a: [[0, -.16, 4.5], [0, 0, 6], [0, .16, 4.5]], b: [[0, -.3, 5], [0, -.15, 5.5], [0, 0, 8], [0, .15, 5.5], [0, .3, 5]] }, villain: true },
};
export const STARS = [1, 3, 6], STAR_HP = 12, starOf = n => STARS.filter(q => (n | 0) >= q).length;
export const isFree = id => !HEROES[id].villain || !!HEROES[id].free; // open from the first minute; the others have to be beaten

// a playable character stands a head taller than the small monsters
const TALL = 1.22; for (const K of Object.values(HEROES)) { K.h *= TALL; K.core = [K.core[0] * TALL, K.core[1] * TALL]; }

// saws, claws and roots take the place of a blade
function bare(m) { const g = new THREE.Group(), B = new THREE.Group(); if (m) B.add(m); g.add(B); Object.assign(g.userData, { blade: B, core: new THREE.MeshLambertMaterial(), edge: new THREE.MeshBasicMaterial() }); return g; }
const rain = new THREE.Color();
export class Hero {
  constructor(G, id = 'hero') {
    this.id = id; const K = this.K = HEROES[id]; this.G = G; const c = this.c = makeChar(id, K.h, K.rim, .5, K.gain), J = this.J = c.J, px = TALL / c.s; J.halo?.scale.setScalar(.7);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.reset();
    const o = this.extra = K.villain ? dress(id, c) : {}, mine = id === 'viking' || id === 'hood' || id === 'toy', none = id === 'beast' || id === 'tree' || id === 'shark' || K.fist || K.cast || id === 'chimera' || id === 'spider' || id === 'witch' || id === 'tyrant'; if (o.w) o.w.removeFromParent(); if (J.legL) { J.thighL = J.legL; J.thighR = J.legR; } if (o.saw) o.saw.removeFromParent(); for (const q of ['R', 'L']) { if (!J['arm' + q]) { J['arm' + q] = new THREE.Group(); J['fore' + q] = new THREE.Group(); J['arm' + q].add(J['fore' + q]); J.torso.add(J['arm' + q]); } if (!J['fore' + q]) { const f = J['fore' + q] = new THREE.Group(); f.position.set(...K.hand); if (q === 'L') f.position.x *= -1; J['arm' + q].add(f); f.userData.hand = true; } J['arm' + q].rotation.order = 'YXZ'; }
    this.own = !!c.flap && id !== 'tree'; this.heft = clamp((6.4 - K.spd) / 1.7 * .55 + (1.35 - K.tempo) / .6 * .45, 0, 1); Object.assign(this, { lf: 0, bk: 0, sq: 0, sv: 0, rdy: 0, calmT: 1, ovx: 0, ovz: 0, oyaw: 0, air: !!(K.float || id === 'mage' || J.swirl) });
    const w = this.sword = ARMS[id] ? ARMS[id]() : o.saw ? bare(o.saw) : mine ? bare(o.w) : none ? bare() : K.gold ? golden() : K.hammer ? hammer() : blade(1.45, K.thin || .2, K.col[0], K.col[2], K.col[1], 0xc79a4a); if (!J.foreR.userData.hand) w.position.set(...K.hand); w.scale.setScalar(K.gold || o.saw || mine || ARMS[id] ? 1 : px); if (o.saw) o.saw.position.set(0, 0, 0); if (mine) o.w.position.set(0, 0, 0); J.foreR.add(w); if (!K.villain) { wear(id, c); this.own = !!c.flap; } if (K.glow) fists(J, K.col[2], K.hand); this.big = K.big ? cannons(J, K.big, K.big[3]) : null;
    // wings cut from the reference illustration
    const pg = new THREE.PlaneGeometry(520, 700, 10, 6); { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) - 220; p.setXYZ(i, x, p.getY(i) - 20, -((x / 480) ** 2) * 130); } pg.computeVertexNormals(); }
    const wm = new THREE.MeshBasicMaterial({ map: G.tex.wing, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: .04 });
    this.wm = wm; this.wings = [1, -1].map(s => { const h = new THREE.Group(), m = new THREE.Mesh(pg, wm); m.scale.x = s; h.add(m); h.position.set(-s * K.back[0], K.back[1], K.back[2]); J.torso.add(h); h.userData.s = s; return h; });
    const steel = new THREE.MeshLambertMaterial({ color: 0xdfe5ea }), gold = new THREE.MeshLambertMaterial({ color: 0xc79a4a }), dk = new THREE.MeshLambertMaterial({ color: 0x39414c });
    this.guns = [1, -1].map(s => { const g = new THREE.Group(); g.position.set(s * K.gun[0], K.gun[1], K.gun[2]); const a = (r1, r2, l, m, z) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, 14), m); q.rotation.x = PI / 2; q.position.z = z; q.castShadow = true; g.add(q); }; a(27, 34, 130, steel, -10); a(20, 20, 190, dk, 120); a(27, 27, 42, gold, 212); const t = new THREE.Mesh(new THREE.CircleGeometry(16, 14), new THREE.MeshBasicMaterial({ color: 0x7af0ff })); t.position.z = 234; g.add(t); J.torso.add(g); return g; });
    const sh = new THREE.Shape(); [[0, .62], [.36, .4], [.36, -.14], [0, -.66], [-.36, -.14], [-.36, .4]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath();
    this.shield = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0x4fdcff, transparent: true, opacity: .55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); this.shield.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(sh.getPoints()), new THREE.LineBasicMaterial({ color: 0xe9fdff })));
    c.root.add(this.shield); this.core = halo(K.col[2], 1.1, .55); this.core.position.set(0, ...K.core); c.root.add(this.core);
    c.root.add(this.ringM = ring(0x5fdcff, .8)); this.actN = this.act = 0; this.looks();
  }
  reset() { const hp = this.K.hp + 8 * this.G.perk('hp') + STAR_HP * this.star; Object.assign(this, { lvl: {}, boost: 0, pact: 0, cold: 0, downT: 0, hp, maxHp: hp, gauge: 15 * this.G.perk('start'), inv: 0, dashT: 0, dashCd: 0, charges: 1, atk: 0, atkT: 0, atkN: 0, chain: 0, shT: 1, kick: 0, queued: 0, spT: 0, guard: 0, gunT: 1, phase: 0, t: 0, mods: new Set(), dead: false, flash: 0, hitDone: false, wingK: 0, spent: 0 }); }
  has(m) { return this.mods.has(m); }
  rank(m) { return this.mods.has(m) ? this.lvl?.[m] || 1 : 0; }
  step(m, a) { return a[min(this.rank(m), a.length - 1)]; }
  combo(id) { const c = COMBOS.find(q => q.id === id); return this.has(c.a) && this.has(c.b); }
  get pieces() { let n = this.boost; for (const m of this.mods) n += this.rank(m); return n; }
  get reach() { return this.K.reach * this.step('big', [1, 1.35, 1.45, 1.55]); }
  get power() { return this.K.pow * (1 + .1 * this.boost) * (1 + .18 * this.pact) * (1 + .04 * this.G.perk('pow')) * this.step('big', [1, 1.25, 1.4, 1.55]) * (1 + .07 * this.star) * (this.raging ? this.step('rage', [1, 1.3, 1.45, 1.6]) : 1) * sigFn(this, 'power') * (this.G.rule?.pow || 1); }
  get tempo() { return this.K.tempo * this.step('quick', [1, 1.2, 1.3, 1.4]) * (this.peer ? 1 : sigFn(this, 'tempo') * (this.G.rule?.tempo || 1)); }
  get chills() { return this.has('frost') || !!this.K.chill || sigNum(this, 'wet', false); }
  get burn() { return (this.K.burn || 0) * sigNum(this, 'burn') || sigNum(this, 'ignite', 0); }
  get speed() { return this.K.spd * (this.cold > 0 ? .6 : 1) * this.step('quick', [1, 1.1, 1.15, 1.2]); }
  get raging() { return this.has('rage') && !this.dead && this.hp < this.maxHp * .5; }
  // a boss who fights for the player grows with every boss it beats: one star after 1, 3 and 6 of them (kept in the save)
  get star() { return this.peer || this.G.coop?.duel ? 0 : starOf(this.G.bond?.[this.id]); }
  get charge() { return (this.K.charge || 1) * (this.star > 2 ? 1.25 : 1) * (this.G.rule?.charge || 1); }
  heal(n) { if (!this.dead && !this.G.rule?.dry) this.hp = min(this.maxHp, this.hp + n); }
  remove() { unpack(this); this.G.scene.remove(this.c.root); this.c.mat.dispose(); }
  get maxCharges() { return this.step('wings', [1, 2, 3, 3]); }
  // the colour of every light this hero makes, opened by a goal (feats.js); the last one runs through the rainbow
  light(i) { i = GLOWS[i] ? i : 0; if ((this.glow | 0) === i) return; this.glow = i; this.looks(); }
  shimmer() { if (!GLOWS[this.glow | 0]?.rain) return; rain.setHSL(this.t * .22 % 1, .95, .62); this.slashC = this.glowC = rain.getHex(); this.sword.userData.edge.color.copy(rain); this.core.material.color.copy(rain); this.wm.color.copy(rain); }
  looks() { const G = this.G;
    this.wings.forEach(w => { w.visible = this.has('wings') && !this.own; }); this.guns.forEach(g => { g.visible = this.has('cannon') && !this.big; });
    const B = this.sword.userData; B.blade.scale.setScalar(this.step('big', [1, 1.5, 1.62, 1.75])); const [a, b, c] = this.has('bolt') ? [0xe8b93a, 0xd89a12, 0xffcf4a] : this.has('frost') ? [0xcdeeff, 0x6fb6e8, 0xbfeaff] : this.K.col; B.core.color.set(a); B.core.emissive.set(b); const g = GLOWS[this.glow | 0], q = g ? g.c : c; B.edge.color.set(q); this.slashC = q; this.glowC = g ? q : 0; this.core.material.color.set(g ? q : this.K.col[2]); if (this.wm.map !== (g ? G.tex.wingG : G.tex.wing)) { this.wm.map = g ? G.tex.wingG : G.tex.wing; this.wm.needsUpdate = true; } this.wm.color.set(g ? q : 0xffffff); if (!this.peer) this.ringM.material.color.set(this.star ? 0xffd24a : 0x5fdcff); this.core.scale.setScalar(1.1 * (1 + .22 * this.star)); fit(this);
  }
  attack() { if (this.dead || this.spT > 0 || this.dashT > 0) return; if (this.atk) { if (this.atkT > this.atkD * .42) this.queued = 1; return; } this.swing(); }
  swing() {
    const G = this.G; this.atkN = this.chain > 0 ? this.atkN % 3 + 1 : 1; this.atk = this.atkN; this.atkD = [0, .34, .32, .5][this.atk] / this.tempo; this.atkT = 0; this.hitDone = false; this.queued = 0; this.act = this.atk; this.actN++;
    if (this.K.gunner) { const e = G.nearest(this.pos, 12); this.lunge = 0; if (e) this.yaw = atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z); else if (G.input.x || G.input.y) this.yaw = atan2(G.input.x, G.input.y); return; }
    const e = G.nearest(this.pos, 6.5); if (e) { this.yaw = atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z); const d = e.pos.distanceTo(this.pos) - e.rad; this.lunge = clamp(d - .9, 0, 2.1) / (this.atkD * .45); } else { if (G.input.x || G.input.y) this.yaw = atan2(G.input.x, G.input.y); this.lunge = 2; }
  }
  dash() {
    if (this.dead || this.charges < 1 || this.dashT > 0 || this.spT > 0) return; const G = this.G; this.charges--; this.dashT = .22; this.inv = max(this.inv, .34); this.atk = 0; this.chain = 0; this.ghostT = 0; this.dashHit = new Set(); this.act = 4; this.actN++;
    const i = G.input; if (i.x || i.y) this.yaw = atan2(i.x, i.y); this.dd = new THREE.Vector3(sin(this.yaw), 0, cos(this.yaw)); sfx('dash'); G.buzz('dash'); G.fx.ring(this.pos.x, this.pos.z, 1.5, this.has('wings') ? 0x58ffc0 : this.K.col[2], .3);
  }
  special() { if (this.dead || this.gauge < 100 || this.spT > 0) return; this.gauge = 0; this.spT = 1.25; this.spDone = false; this.atk = 0; this.inv = 1.5; this.act = 5; this.actN++; const e = this.G.nearest(this.pos, 16); if (e) this.yaw = atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z); sfx('charge'); this.G.say(this.pos, this.K.sp, '#' + this.K.beam.toString(16).padStart(6, '0'), 1.15); }
  hurt(d, from) {
    const G = this.G; if (this.inv > 0 || this.dead || G.state !== 'play') return false;
    if (this.has('shield') && this.guard <= 0) { this.guard = this.step('shield', [7, 7, 5.5, 4]); this.inv = .6; if (this.combo('spike')) { G.fx.ring(this.pos.x, this.pos.z, 3.4, 0xffd27a, .45, 1); G.fx.burst(this.pos.x, .8, this.pos.z, 24, { c: 0xffd27a, v: 9, up: 2 }); for (const e of [...G.enemies]) if (hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 3.2 + e.rad) G.damage(e, 40 * this.power, this.pos, 8); } G.buzz('block'); sfx('block'); G.fx.ring(this.pos.x, this.pos.z, 2.2, 0x6fe8ff, .4, 1); G.fx.burst(this.pos.x, 1.3, this.pos.z, 14, { c: 0x8ff0ff, v: 5 }); G.say(this.pos, '막음', '#9ff4ff'); return false; }
    d = Math.round(d * G.lv.dmg * (1 + .6 * G.deep ** .75) * (this.K.tough || 1) * sigNum(this, 'tough') * (G.rule?.hurt || 1)); this.took = d; G.tally.t += d; G.tally.n++; this.hp = max(0, this.hp - d); this.inv = G.coop?.duel ? .5 : .75; this.flash = 1; G.shake(.35); G.stop(.06); G.buzz(this.hp > 0 ? 'hurt' : 'down'); sfx('hurt'); G.say(this.pos, '-' + d, '#ff7a66', 1.15); G.hurtUI(); G.fx.burst(this.pos.x, 1.3, this.pos.z, 12, { c: 0xffb070, v: 5 });
    if (G.trick?.id === 'frost' && !G.boss && this.hp > 0) { this.cold = 1.1; G.say(this.pos, '얼어붙음', '#9fe8ff', .95); G.fx.burst(this.pos.x, 1, this.pos.z, 14, { c: 0xbfeeff, v: 3, up: 2, s: .3 }); }
    if (from) { const a = atan2(this.pos.x - from.x, this.pos.z - from.z); this.vel.x += sin(a) * 6; this.vel.z += cos(a) * 6; } if (this.hp > 0) sig(this, 'hurt');
    if (this.hp <= 0 && !spare(this)) { this.dead = true; this.deadT = 0; this.atk = this.spT = this.dashT = 0; G.tally.x++; if (G.coop) G.coop.down(); else G.lose(); } return true;
  }
  revive() { this.dead = false; this.hp = Math.round(this.maxHp * .4); this.inv = 2; this.downT = 0; this.G.fx.ring(this.pos.x, this.pos.z, 3, 0x6affc8, .6); this.G.say(this.pos, '다시 일어남', '#8dffb0', 1.1); sfx('pick'); }
  // Shooting: each entry of a volley is [delay, angle, damage, size, speed, goes through]
  fire(real) {
    const G = this.G, K = this.K, g = K.gunner, big = this.atk === 3, m = this.step('big', [1, 1.3, 1.45, 1.6]); this.kick = big ? 1.5 : 1; for (const [t, off, dmg, r = g.r, v = g.v, pierce] of big ? g.b : g.a) { const f = () => { if (this.gone || this.dead) return; const s = sin(this.yaw), c = cos(this.yaw), o = K.rifle ? -.22 : 0, x = this.pos.x + s * .9 + c * o, z = this.pos.z + c * .9 - s * o; G.shoot({ own: true, fake: !real, gun: real ? this : null, heavy: big, splash: g.splash, x, y: 1.35, z, yaw: this.yaw + off - o * .1, v, r: r * m, dmg: real ? dmg * this.power : 0, T: g.R / v, kind: g.kind, pierce: pierce || sigNum(this, 'pierce', false), c: this.slashC, big: (r / g.r) * m }); G.fx.burst(x + s * .9, 1.35, z + c * .9, big ? 9 : 4, { c: this.slashC, v: 4, t: .2, s: .3 }); }; if (t) G.later.push({ t, f }); else f(); } sfx('shot'); if (big) sfx('swing');
  }
  salvo(yaw, real, dmg) { const G = this.G; this.recoil = 1; sfx('shot'); for (const s of [1, -1]) G.shoot({ own: true, fake: !real, gun: real ? this : null, splash: 1.8, x: this.pos.x + cos(yaw) * .4 * s, y: 1.9, z: this.pos.z - sin(yaw) * .4 * s, yaw: yaw + s * .03, v: 16, r: .5, dmg: real ? dmg * this.power : 0, T: .8, kind: 'shell', c: 0xffa03a }); }
  // one of this hero's own shots found somebody
  landed(e, s) {
    const G = this.G, p = e.pos; if (this.burn && !this.K.burn && !e.foe) e.fire = 2.6; if (s.splash) { s.splash *= s.grown ? 1 : sigNum(this, 'splash'); s.grown = true; G.fx.ring(p.x, p.z, s.splash, s.c, .3); G.fx.burst(p.x, 1, p.z, 12, { c: s.c, v: 7, s: .35 }); for (const o of [...G.enemies]) if (o !== e && !o.foe && !s.hit.has(o) && hypot(o.pos.x - p.x, o.pos.z - p.z) < s.splash + o.rad) G.damage(o, s.dmg * .5, p, 3); } if (s.kind === 'shell') return;
    if (s.hit.size < 3) { const n = this.K.gunner.a.length; this.gauge = min(100, this.gauge + (s.heavy ? 7 / this.K.gunner.b.length + 1 : 4.6 / n) * this.charge * this.step('core', [1, 1.6, 1.9, 2.2])); G.stop(s.heavy ? .05 : .02); if (this.has('bolt') && (s.heavy || n === 1)) G.chain(e, this.step('bolt', [0, 7, 10, 14]) * this.power * .7); } if (s.heavy && s.hit.size === 1) { G.shake(.2); if (this.combo('drain')) this.heal(2); }
  }
  strike() {
    if (this.K.gunner) { const { G, pos: p } = this; this.fire(true); for (const s of G.shots) if (!s.own && s.soft && hypot(s.m.position.x - p.x, s.m.position.z - p.z) < 1.7) s.dead = true; if (this.atk === 3) { if (this.has('wave')) this.ripple(); if (this.has('quake')) quake(this, true); sig(this, 'third'); } return; }
    if (this.K.salvo && this.atk === 3) this.salvo(this.yaw, true, 13);
    const G = this.G, n = this.atk, big = n === 3, R = this.reach + (big ? (this.K.sweep ? .8 : .35) : 0), x = this.pos.x, z = this.pos.z; let hit = 0, what = '';
    G.fx.slash(x, 1.15, z, this.yaw, R * 1.05, n === 2 ? -1 : 1, big ? .0 : n === 2 ? -.22 : .22, this.slashC, big ? .3 : .22); sfx('swing');
    for (const e of [...G.enemies]) { const dx = e.pos.x - x, dz = e.pos.z - z, d = hypot(dx, dz) - e.rad, a = abs(atan2(sin(atan2(dx, dz) - this.yaw), cos(atan2(dx, dz) - this.yaw))); if (d < R && (a < 1.35 || d < .5 || (big && this.K.sweep))) { hit++; what ||= e.kind; if (big && this.K.spark && hit === 1) G.chain(e, this.K.spark * this.power); G.damage(e, (big ? 22 * (this.K.finish || 1) : 13) * this.power, this.pos, big ? 9 : 4, big); if (this.K.burn && !e.foe) e.fire = 2.6; if (this.has('bolt')) G.chain(e, this.step('bolt', [0, 7, 10, 14]) * this.power); } }
    for (const s of G.shots) if (!s.own && hypot(s.m.position.x - x, s.m.position.z - z) < R && s.soft) s.dead = true;
    if (hit && this.K.drain) this.heal(this.K.drain * min(3, hit) * (big ? 2 : 1));
    if (hit && big && this.combo('drain')) { const n = 3 * min(4, hit); this.heal(n); G.say(this.pos, '+' + n, '#8dffb0', .9); }
    if (hit) { this.gauge = min(100, this.gauge + (big ? 9 : 5.5) * min(2, hit) * this.charge * this.step('core', [1, 1.6, 1.9, 2.2])); G.stop(big ? .1 : .05); G.shake(big ? .34 : .13); G.kick(big ? .05 : .016); if (big) G.glare(.1); sfx(big ? 'heavy' : 'hit'); struck(what, big ? 1.2 : .8); }
    G.rubble.hit(x + sin(this.yaw) * R * .55, z + cos(this.yaw) * R * .55, R * .62, big); if (big) this.stamp(x, z);
    if (big) { G.fx.slash(x, 1.3, z, this.yaw, R * 1.12, -1, .75, this.slashC, .32); G.fx.ring(x + sin(this.yaw) * 1.4, z + cos(this.yaw) * 1.4, 2.4, this.slashC, .35); if (this.K.sweep) { G.fx.ring(x, z, R + .6, this.slashC, .4, .6); G.fx.slash(x, .8, z, this.yaw + PI, R, 1, 0, this.slashC, .28); } if (this.has('wave')) this.ripple(); if (this.has('quake')) quake(this, true); sig(this, 'third'); } if (hit) this.amb = 0;
  }
  // feet meeting the ground: the body gives a little, the more the heavier it is
  land(v) { this.sv += v * 5; const { G, pos: p } = this; if (this.air) return; for (let i = 0; i < 3 + v * 6; i++) { const a = random() * 6.28; G.fx.spark(p.x + cos(a) * .3, .08, p.z + sin(a) * .3, { c: 0xb8aa98, v: .4, dx: cos(a) * 2.6, dz: sin(a) * 2.6, up: .7, g: 2, s: .34 + v * .2, t: .45 }); } }
  // the third blow comes down hard; a heavy hero leaves a mark
  stamp(x, z) { const h = this.heft, X = x + sin(this.yaw) * 1.5, Z = z + cos(this.yaw) * 1.5; this.land(.3 + h * .8); if (h > .55 && !this.K.gunner) this.G.rubble.slam(X, Z, 1.5 + (h - .5)); }
  ripple() { this.G.shoot({ own: true, x: this.pos.x, y: 1, z: this.pos.z, yaw: this.yaw, v: 13, r: this.step('wave', [1, 1.05, 1.3, 1.6]), dmg: this.step('wave', [0, 16, 24, 32]) * this.power, T: .85, pierce: true, kind: 'wave', big: this.step('wave', [1, 1, 1.25, 1.5]), c: this.slashC }); }
  update(dt) {
    const G = this.G, i = G.input, J = this.J; this.t += dt; this.inv -= dt; this.chain -= dt; this.guard -= dt; this.cold -= dt; this.flash = max(0, this.flash - dt * 6); const act = G.state === 'play' && !G.cut;
    if (this.charges < this.maxCharges) { this.dashCd += dt; if (this.dashCd > this.step('wings', [1, .85, .8, .5]) * (this.K.dash || 1) * (G.rule?.dash || 1)) { this.charges++; this.dashCd = 0; } }
    if (this.K.regen && act) this.heal(this.K.regen * sigNum(this, 'regen') * dt);
    let mx = act && !this.dead ? i.x : 0, mz = act && !this.dead ? i.y : 0; const sp = hypot(mx, mz);
    if (this.dashT > 0) {
      this.dashT -= dt; this.vel.set(this.dd.x * 19, 0, this.dd.z * 19); this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = .045; G.fx.ghost(this.c, this.glowC || (this.has('wings') ? 0x40e0a0 : this.K.col[1])); }
      if (this.has('wings')) { for (let k = 0; k < 2; k++) G.fx.spark(this.pos.x, .8 + random(), this.pos.z, { c: 0x6affc8, v: 2, g: 1, s: .3, t: .7 }); for (const e of [...G.enemies]) if (!this.dashHit.has(e) && e.pos.distanceTo(this.pos) < 1.5 + e.rad) { this.dashHit.add(e); G.damage(e, this.step('wings', [0, 18, 28, 40]), this.pos, 5); } }
      G.rubble.hit(this.pos.x, this.pos.z, .75, this.heft > .6); if (this.dashT <= 0) { this.land(.5 + this.heft * .6); this.vel.multiplyScalar(.25); if (act) sig(this, 'dash'); if (this.combo('gale')) { const { x, z } = this.pos; G.fx.ring(x, z, 3, 0x9fffe0, .4, .5); G.fx.slash(x, .9, z, this.yaw, 2.9, 1, 0, 0x9fffe0, .28); G.fx.slash(x, .9, z, this.yaw + PI, 2.9, 1, 0, 0x9fffe0, .28); G.fx.burst(x, .6, z, 18, { c: 0xbfffee, v: 8, up: 1 }); for (const e of [...G.enemies]) if (hypot(e.pos.x - x, e.pos.z - z) < 2.7 + e.rad) G.damage(e, 24 * this.power, this.pos, 6); } }
    } else {
      const v = this.spT > 0 ? 0 : this.atk ? this.K.gunner ? this.speed * .6 : .8 : this.speed, k = min(1, dt * (sp > .15 ? 17 - 7 * this.heft : 15 - 6 * this.heft)); this.vel.x += (mx * v - this.vel.x) * k; this.vel.z += (mz * v - this.vel.z) * k;
      if (sp > .15 && !this.atk && this.spT <= 0) this.yaw = turn(this.yaw, atan2(mx, mz), min(1, dt * (18 - 8 * this.heft)));
    }
    if (this.atk) {
      this.atkT += dt; const k = this.atkT / this.atkD; if (k < .45 && this.lunge) { this.pos.x += sin(this.yaw) * this.lunge * dt; this.pos.z += cos(this.yaw) * this.lunge * dt; }
      if (!this.hitDone && k > (this.atk === 3 ? .46 : .36)) { this.hitDone = true; this.strike(); }
      if (k >= 1) { this.atk = 0; this.chain = .5; if (this.queued || i.hold) this.swing(); }
    } else if (act && i.hold && this.spT <= 0 && this.dashT <= 0) this.attack();
    if (this.spT > 0) {
      this.spT -= dt; const u = 1.25 - this.spT; if (u < .5) { const a = random() * 6.28; G.fx.spark(this.pos.x + cos(a) * 1.6, .4 + random() * 2, this.pos.z + sin(a) * 1.6, { c: this.K.beam, v: 0, dx: -cos(a) * 4, dz: -sin(a) * 4, g: 0, t: .35, s: .3 }); }
      if (u > .5 && !this.spDone) { this.spDone = true; G.buzz('special'); G.special(this); sig(this, 'sp'); }
    }
    if (this.has('cannon') && act && !this.dead) { this.gunT -= dt; if (this.gunT <= 0) { const e = G.nearest(this.pos, 12); if (e) { this.gunT = this.step('cannon', [1, 1.35, 1.1, .85]); const ov = this.combo('over'); for (const s of [1, -1]) { const x = this.pos.x + cos(this.yaw) * .32 * s, z = this.pos.z - sin(this.yaw) * .32 * s; G.shoot({ own: true, x, y: 1.9, z, yaw: atan2(e.pos.x - x, e.pos.z - z), v: 15, r: .4, dmg: this.step('cannon', [0, 8, 13, 18]), T: 1.1, kind: 'bolt', pierce: ov, over: ov, c: ov ? 0xffd27a : 0x7af0ff }); } this.recoil = 1; sfx('shot'); } else this.gunT = .2; } }
    if (this.K.shells && act && !this.dead && (this.shT -= dt) <= 0) { const e = G.nearest(this.pos, 11); this.shT = e ? this.K.shells / sigNum(this, 'shells') : .2; if (e) this.salvo(atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z), true, 7); }
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; G.bound(this.pos, .55, true);
    for (const e of G.enemies) { const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, d = hypot(dx, dz) || 1, m = e.rad + .42; if (d < m && this.dashT <= 0) { this.pos.x += dx / d * (m - d); this.pos.z += dz / d * (m - d); } }
    float(this, dt); if (act) { work(this, dt, sp > .15); sigTick(this, dt); }
    this.pose(dt, sp); this.c.root.position.copy(this.pos); this.c.root.rotation.y = this.yaw; this.c.u.uFlash.value = this.flash * .7 + (this.inv > 0 && this.inv < .7 && !this.dashT && sin(this.t * 40) > 0 ? .25 : 0); this.core.material.opacity = .4 + .15 * sin(this.t * 4) + (this.gauge >= 100 ? .4 : 0);
  }
  pose(dt, sp) { this.shimmer();
    const J = this.J, t = this.t, L = this.heft, b = J.body, w = this.sword; const px = 1 / this.c.s, D = max(dt, .001);
    this.calmT = this.atk || this.spT > 0 || this.dashT > 0 ? 0 : this.calmT + dt; const k = min(1, dt * (16 - 5 * L) * (this.atk || this.spT > 0 ? 1 : .5 + .5 * min(1, this.calmT * 4))); // out of a blow the limbs come back slowly, not at a snap
    const v = hypot(this.vel.x, this.vel.z), run = clamp(v / 5.7, 0, 1.2), was = this.phase / PI | 0; this.phase += dt * (3 + (10.4 - 3.4 * L) * run); const s = sin(this.phase), c = cos(this.phase);
    { // what the body feels: pushed back when it starts, thrown forward when it stops, leaning into a turn
      const ax = (this.vel.x - this.ovx) / D, az = (this.vel.z - this.ovz) / D, sy = sin(this.yaw), cy = cos(this.yaw), q = min(1, dt * (11 - 4 * L)), dash = this.dashT > 0 || this.calmT < .05; this.ovx = this.vel.x; this.ovz = this.vel.z; const tw = atan2(sin(this.yaw - this.oyaw), cos(this.yaw - this.oyaw)) / D; this.oyaw = this.yaw;
      this.lf += ((dash ? 0 : clamp((ax * sy + az * cy) / 60, -1, 1)) - this.lf) * q; this.bk += ((dash ? 0 : clamp(tw * run / 9, -1, 1)) - this.bk) * q; this.sv += (-this.sq * 190 - this.sv * (15 - 4 * L)) * min(dt, .03); this.sq = clamp(this.sq + this.sv * min(dt, .03), -.16, .2); b.scale.set(this.c.s * (1 + this.sq * .45), this.c.s * (1 - this.sq * .8), this.c.s * (1 + this.sq * .45));
      const foe = this.G.state === 'play' && !this.dead ? this.G.nearest(this.pos, 7.5) : null; this.rdy += ((foe || (this.calmT < 1.6 && this.G.state === 'play') ? 1 : 0) - this.rdy) * min(1, dt * (5 - 2 * L)); this.see = foe ? clamp(atan2(sin(atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z) - this.yaw), cos(atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z) - this.yaw)), -1, 1) : 0;
      if (!this.air && !this.atk && this.dashT <= 0 && !this.dead && run > .4 && (this.phase / PI | 0) !== was) { const own = !this.peer, x = this.pos.x + cy * (was % 2 ? .22 : -.22), z = this.pos.z - sy * (was % 2 ? .22 : -.22); sfx(L > .6 ? 'stepH' : 'stepL', undefined, own ? 1 : .4); if (L > .6) { this.sv += .5; for (let i = 0; i < 3; i++) this.G.fx.spark(x, .06, z, { c: 0xb0a290, v: 1.1, up: .7, g: 2, s: .36, t: .45 }); } else if (run > .8) this.G.fx.spark(x, .06, z, { c: 0xc8bcaa, v: .5, up: .5, g: 2, s: .24, t: .35 }); }
      if (this.lf < -.34 && !this.skid && !this.air && !this.dead) { this.skid = 1; if (!this.peer) sfx('skid'); for (let i = 0; i < 4 + L * 4; i++) this.G.fx.spark(this.pos.x + sy * .3, .07, this.pos.z + cy * .3, { c: 0xb8aa98, v: .5, dx: sy * 2.4, dz: cy * 2.4, up: .6, g: 2, s: .32 + L * .15, t: .45 }); } else if (this.lf > -.1) this.skid = 0;
    }
    let y = 0, lean = run * (.24 - .08 * L) + this.lf * (.34 + .1 * L), sw = -1.05;
    if (this.G.state === 'title') { rot(J.thighL, -.08, 0, .07, k); rot(J.thighR, .1, 0, -.07, k); rot(J.shinL, .1, 0, 0, k); rot(J.shinR, .1, 0, 0, k); rot(J.torso, sin(t * 2) * .015, -.1, 0, k); rot(J.head, 0, .1, 0, k); rot(J.armR, -.55, 0, -.42, k); rot(J.foreR, -1.35, 0, 0, k); rot(J.armL, -.1, 0, .2, k); rot(J.foreL, -.45, 0, 0, k); sw = -1.25; }
    else if (this.dead) { this.deadT += dt; const d = min(1, this.deadT * 1.6); rot(J.thighL, -1.5, 0, 0, k); rot(J.thighR, -.1, 0, 0, k); rot(J.shinL, 1.5, 0, 0, k); rot(J.shinR, 1.7, 0, 0, k); rot(J.torso, .55, 0, .1, k); rot(J.head, .5, 0, 0, k); rot(J.armR, -.5, 0, -.1, k); rot(J.armL, -.2, 0, .1, k); b.position.y = -.5 * ease(d); return; }
    if (this.dashT > 0) { rot(J.torso, .62, 0, 0, .5); rot(J.head, -.45, 0, 0, .5); rot(J.thighL, .75, 0, 0, .5); rot(J.thighR, .35, 0, 0, .5); rot(J.shinL, .5, 0, 0, .5); rot(J.shinR, .9, 0, 0, .5); rot(J.armL, .9, 0, .35, .5); rot(J.armR, .7, 0, -.35, .5); rot(J.foreL, -.2, 0, 0, .5); rot(J.foreR, -.2, 0, 0, .5); y = .22; sw = -.6; }
    else if (this.spT > 0) { const u = 1.25 - this.spT, r = u < .5; rot(J.thighL, -.45, 0, .06, k); rot(J.thighR, .4, 0, -.06, k); rot(J.shinL, .5, 0, 0, k); rot(J.shinR, .25, 0, 0, k); rot(J.torso, r ? -.12 : .28, r ? -.5 : .25, 0, r ? k : .5); rot(J.armR, r ? -3 : -1.45, r ? -.1 : .15, 0, r ? k : .55); rot(J.armL, r ? -2.7 : -1.3, r ? .3 : -.3, 0, r ? k : .55); rot(J.foreR, r ? -.5 : -.05, 0, 0, k); rot(J.foreL, r ? -.5 : -.2, 0, 0, k); rot(J.head, 0, r ? .3 : -.2, 0, k); sw = -.1; y = -.08; }
    else if (this.atk) {
      const q = clamp(this.atkT / this.atkD, 0, 1), n = this.atk; const deep = 1 + .22 * L, over = 1 + .16 * L, a = q < .28 ? -ease(q / .28) * deep : q < .58 ? lerp(-deep, over, ease((q - .28) / .3)) : lerp(over, .8, ease((q - .58) / .42)); const K = 1 - Math.exp(-dt * (54 - 14 * L));
      { const g = clamp((a + 1) / 2, 0, 1), st = n === 2 ? .8 : 1; rot(J.thighL, lerp(-.15, -.62 - .12 * L, g) * st, 0, .05, k * 1.3); rot(J.thighR, lerp(.2, .5 + .1 * L, g) * st, 0, -.05, k * 1.3); rot(J.shinL, lerp(.35, .66, g), 0, 0, k * 1.3); rot(J.shinR, lerp(.6, .24, g), 0, 0, k * 1.3); y = -.05 * g - .04 * L * g; }
      if (n === 3) { rot(J.torso, a * .42, 0, 0, K); rot(J.armR, lerp(-3, -.75, (a + 1) / 2), .12, 0, K); rot(J.armL, lerp(-2.7, -.6, (a + 1) / 2), -.25, 0, K); y = q < .4 ? sin(q / .4 * PI) * (.46 - .14 * L) : y; }
      else { const d = n === 1 ? a : -a; rot(J.torso, .16, d * .75, 0, K); rot(J.armR, -1.45, d * 1.05, 0, K); rot(J.armL, -.35, 0, .5 - d * .25, k); rot(J.head, 0, -d * .5, 0, K); }
      rot(J.foreR, -.12, 0, 0, K); rot(J.foreL, -.8, 0, 0, k); sw = -.1;
      if (this.K.fist || this.K.cast) { // left, right, then both together
        const o = q < .28 ? -ease(q / .28) : lerp(-1, 1, ease(clamp((q - .28) / .16, 0, 1))), u = (o + 1) / 2, out = u => [lerp(.5, -1.5, u), lerp(-2.1, -.05, u)], R = n === 2 ? .15 : u, W = n === 1 ? .15 : u, [a1, f1] = out(R), [a2, f2] = out(W); rot(J.torso, .14 + (n === 3 ? o * .22 : 0), n === 3 ? 0 : (n === 1 ? 1 : -1) * o * .55, 0, K); rot(J.armR, a1, n === 3 ? .1 : 0, -.1, K); rot(J.foreR, f1, 0, 0, K); rot(J.armL, a2, n === 3 ? -.1 : 0, .1, K); rot(J.foreL, f2, 0, 0, K); y = n === 3 && q < .4 ? sin(q / .4 * PI) * .3 : 0;
      }
      if (this.K.rifle) { const r = this.kick; rot(J.torso, .08 - r * .1, .22, 0, K); rot(J.armR, -1.35 - r * .16, .2, 0, K); rot(J.foreR, -.12, 0, 0, K); rot(J.armL, -1.15 - r * .1, -.62, 0, K); rot(J.foreL, -.45, 0, 0, K); rot(J.head, 0, -.2, 0, K); y = 0; sw = -.06 - r * .12; }
    } else {
      const A = .5 + .5 * (1 - L), rest = max(0, 1 - run * 2.2), g = this.rdy * rest, br = max(0, -this.lf) * 1.1, h = (.86 - .2 * L) * run, sway = s * .075 * L * run, br2 = 1.5 + .9 * A, side = sin(t * .8) * .02 * rest; // g: on guard; br: braking; A: how light
      rot(J.thighL, -s * h - .04 - .34 * g - br * .7, 0, .03 + .05 * g + .03 * L * rest, k); rot(J.thighR, s * h + .06 + .26 * g + br * .25, 0, -.03 - .05 * g - .03 * L * rest, k); rot(J.shinL, max(0, c) * (1.3 - .35 * L) * run + .07 + .42 * g + br * .25, 0, 0, k); rot(J.shinR, max(0, -c) * (1.3 - .35 * L) * run + .05 + .34 * g + br * .75, 0, 0, k);
      rot(J.torso, lean + .1 * g + sin(t * br2) * (.014 + .012 * L), s * (.16 - .05 * L) * run - .3 * g, -this.bk * (.2 + .1 * A) - sway + side, k); rot(J.head, -lean * .7 - .06 * g, clamp(-s * .09 * run + .26 * g + this.see * (.35 + .4 * rest), -.9, .9), this.bk * .1 + sway * .6, k);
      const back = A * max(0, run - .55) * .9; rot(J.armL, s * (.75 - .25 * L) * run * (1 - back * .5) + back - .05 - .42 * g, 0, .1 + .1 * L * run + .02 * sin(t * 2) + .1 * g, k); rot(J.armR, -s * (.3 + .1 * L) * run + back * .55 - .22 - .5 * g, 0, -.14 - .08 * L * run, k); rot(J.foreL, -.3 - (.8 - .25 * L) * run * (1 - back * .4) - .7 * g, 0, 0, k); rot(J.foreR, -.4 - .5 * g, 0, 0, k); sw = lerp(sw, -1.3, g);
      y = (L > .6 ? .5 - abs(s) * .5 : abs(c) * .5) * (.19 - .06 * L) * run + sin(t * br2) * .009 - .055 * g - br * .1 + g * (1 - L) * abs(sin(t * 4.2)) * .035;
    }
    if (this.K.rifle && !this.atk && this.spT <= 0 && this.dashT <= 0) { const u = s * .06 * run; rot(J.armR, -.5 + u, .1, -.05, k); rot(J.foreR, -1, 0, 0, k); rot(J.armL, -.8 + u, -.5, .05, k); rot(J.foreL, -.85, 0, 0, k); sw = .1; }
    this.kick = (this.kick || 0) * .84;
    if (this.c.flap) { // its own wings and feelers: they beat harder in a dash and lash out with a blow
      const q = this.atk ? sin(clamp(this.atkT / this.atkD, 0, 1) * PI) : 0, z = this.own && this.has('wings') ? 1.3 : 1; flap(this.c, t, 1 + this.wingK * 1.6); for (const f of this.c.flap) { f.g.scale.setScalar(z * (this.id === 'tree' ? 1 + q * .5 : this.K.lash ? 1 + q * .25 : 1)); f.g.rotation.y += f.s * (this.wingK * .6 - (this.id === 'tree' ? q * 2 : q * (this.K.lash || 0))); }
    }
    else flap(this.c, t);
    if (this.extra.tail) { this.extra.tail.rotation.y = sin(t * 2.6) * .25; this.extra.tail.rotation.x = -run * .35; } if (this.extra.saw) this.extra.saw.rotation.z -= dt * (this.atk ? 40 : 7); if (J.swirl) J.swirl.rotation.y -= dt * (6 + run * 6 + (this.atk ? 10 : 0)); if (this.air) b.rotation.x += (this.lf * .22 + run * .1 - b.rotation.x) * min(1, dt * 8); if (!J.thighL) y += J.swirl || this.id === 'mage' || this.K.float ? .2 + sin(t * 2.4) * .08 : abs(sin(this.phase * .8)) * .16 * run;
    b.visible = !((this.hide = (this.hide || 0) - dt) > 0); b.position.y += (y - b.position.y) * min(1, dt * 22); w.rotation.x += (sw - w.rotation.x) * .4;
    this.wingK += ((this.dashT > 0 ? 1 : 0) - this.wingK) * min(1, dt * 10); this.wings.forEach(g => { const q = g.userData.s; g.rotation.set(0, q * (.5 + sin(t * 2.4) * .1 + this.wingK * .75 + this.c.dr.a * .3) - this.c.dr.b * .2, q * (-.08 + sin(t * 2.4) * .05 + this.wingK * .2)); });
    this.recoil = (this.recoil || 0) * .86; this.guns.forEach(g => { g.position.z = this.K.gun[2] - this.recoil * 55; }); this.big?.forEach(g => { g.position.z = g.userData.z - this.recoil * 60; });
    const on = this.has('shield'), rd = this.guard <= 0; this.shield.visible = on; if (on) { const a = t * 1.7; this.shield.position.set(sin(a) * 1.05, 1.25, cos(a) * 1.05); this.shield.rotation.y = a; this.shield.material.opacity = rd ? .55 : .08; }
  }
}

// ---------------------------------------------------------------- boss
export function dressTree({ J }) { // the spikes on the back of the head only exist in the side view
    const sp = new THREE.ConeGeometry(17, 130, 7), m = new THREE.MeshLambertMaterial({ color: 0x7c2420 }); sp.translate(0, 60, 0); sp.rotateX(-PI / 2);
    for (const [a, b, s] of [[0, .1, 1.1], [.55, .35, 1], [-.55, .35, 1], [.9, -.15, .9], [-.9, -.15, .9], [.3, -.45, .9], [-.3, -.45, .9], [0, .7, 1], [.45, .85, .8], [-.45, .85, .8]]) { const q = new THREE.Mesh(sp, m), dy = sin(b), dr = cos(b); q.position.set(sin(a) * dr * 138, 165 + dy * 138, 38 - cos(a) * dr * 138); q.lookAt(q.position.x * 2, 165 + (q.position.y - 165) * 2, 38 + (q.position.z - 38) * 2); q.rotateY(PI); q.scale.setScalar(s); q.castShadow = true; J.head.add(q); }
}
export function limbGeo(H, R, bend, seed) {
  const pts = []; for (let i = 0; i <= 8; i++) { const k = i / 8; pts.push(new THREE.Vector3(sin(k * 3 + seed) * bend * k, k * H, cos(k * 2.4 + seed) * bend * k)); } const cv = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(cv, 22, R, 9), p = g.attributes.position, u = g.attributes.uv, c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const k = u.getX(i); cv.getPointAt(k, c); const s = (1 - k) ** .62 * (1 + .1 * sin(k * 40)) + .03; p.setXYZ(i, c.x + (p.getX(i) - c.x) * s, c.y + (p.getY(i) - c.y) * s, c.z + (p.getZ(i) - c.z) * s); const v = u.getY(i); u.setXY(i, v, k * H / 3.2); } g.computeVertexNormals(); return g;
}
export class Boss {
  constructor(G, x, z) {
    Object.assign(this, { G, pos: new THREE.Vector3(x, 0, z), rad: 1.75, maxHp: 2150, hp: 2150, kits: 3, t: 0, st: 'sleep', stT: 9, n: 0, yaw: 0, flash: 0, rage: false, name: '눈알 나무 괴물', boss: true, final: true, kind: 'tree', soft: 0, limbs: [], h: 8.6 });
    const c = this.c = makeChar('tree', 8.6, 0xff9a80, .35, 1.25), J = this.J = c.J; G.scene.add(c.root);
    dressTree(c); wear('tree', c);
    this.bark = new THREE.MeshLambertMaterial({ map: G.tex.bark, emissiveMap: G.tex.bark, emissive: 0xff3a20, emissiveIntensity: .1, side: THREE.DoubleSide });
    this.idle = [0, 1, 2, 3, 4, 5].map(i => { const l = new THREE.Mesh(limbGeo(4.2 + i % 3, .42, 1.3, i * 1.7), this.bark), a = i / 6 * 6.28 + .5; l.position.set(cos(a) * 2, -.2, sin(a) * 1.7); l.userData.a = a; l.castShadow = true; c.root.add(l); return l; });
    this.spike = limbGeo(4.6, .55, .7, 2); this.eye = halo(0xff3020, 2.6, .8); J.head.add(this.eye); this.eye.scale.setScalar(2.4 / c.s); this.eye.position.set(54, 172, 188); this.mouth = halo(0x3fd0ff, 1, .35); J.head.add(this.mouth); this.mouth.scale.setScalar(2.6 / c.s); this.mouth.position.set(0, 60, 175); c.u.uFlashC.value.set(1, .85, .75);
  }
  remove() { this.G.scene.remove(this.c.root); this.limbs.forEach(l => this.G.scene.remove(l.m)); this.limbs = []; }
  wake() { this.st = 'rest'; this.stT = 1; }
  hit() { this.flash = 1; }
  eyePos(v) { return this.eye.getWorldPosition(v || new THREE.Vector3()); }
  stab(x, z, T = .85, r = 1.45) {
    const G = this.G; G.wx.warnCircle(x, z, r, T, 0xff3a22, () => { if (!G.live || this.st === 'die') return; this.limb(x, z); G.coop?.cast('limb', x, z); G.area(x, z, r + .25, 13); });
  }
  limb(x, z) { const G = this.G, m = new THREE.Mesh(this.spike, this.bark); m.castShadow = true; m.rotation.y = random() * 6.28; m.position.set(x, -4.8, z); G.scene.add(m); this.limbs.push({ m, t: 0 }); sfx('rumble'); G.shake(.22); G.fx.burst(x, .2, z, 16, { c: 0xff6a3a, v: 5, up: 4 }); }
  aimBeam(x, z) { // the red spot on the floor and the ray that follows it
    const G = this.G, L0 = this; this.lx = x; this.lz = z; sfx('charge'); const m = G.fx.decal('circle', 0xff2a1a); m.scale.set(1, 1, 1); G.fx.add(m, 4.0, (q, _, o) => { o.position.set(L0.lx, .05, L0.lz); o.material.uniforms.k.value = min(1, q * 4.4); o.material.uniforms.o.value = L0.st === 'laser' ? 1 : 0; });
    this.beam = new THREE.Group(); [[.3, 0xff2a1a, .55], [.13, 0xffd0b0, 1]].forEach(([w, c, o]) => { const q = new THREE.Mesh(G.fx.geo.cyl, G.fx.glowMat(c, o)); q.userData.w = w; this.beam.add(q); }); this.beam.visible = false; G.fx.add(this.beam, 4.0, () => { if (L0.st !== 'laser') L0.beam.visible = false; });
  }
  drawBeam(live, dt) {
    if (!this.beam) return; const G = this.G, h = G.hero; this.beam.visible = live; if (!live) return;
    const v = this.eyePos(); this.beam.position.copy(v); this.beam.lookAt(this.lx, 0, this.lz); const len = v.distanceTo(new THREE.Vector3(this.lx, 0, this.lz)); this.beam.children.forEach(m => { const w = m.userData.w * (1 + .25 * sin(this.t * 50)); m.scale.set(w, w, len); }); for (let i = 0; i < 2; i++) G.fx.spark(this.lx, .1, this.lz, { c: 0xff7a3a, v: 5, up: 3, s: .32 });
    if ((this.hum = (this.hum || 0) - dt) < 0) { this.hum = 1.45; sfx('laser'); } if ((this.bt = (this.bt || 0) - dt) < 0) { this.bt = .16; G.burn(this.lx, this.lz); } if (hypot(h.pos.x - this.lx, h.pos.z - this.lz) < 1.05) h.hurt(10, { x: this.lx, z: this.lz });
  }
  pack() { return [this.hp, this.maxHp, this.stT * 100 | 0, (this.T || 0) * 100 | 0, (this.rage ? 1 : 0) | (this.tired ? 2 : 0), this.yaw * 100 | 0, (this.lx || 0) * 100 | 0, (this.lz || 0) * 100 | 0]; }
  sync(st, [hp, mh, a, T, f, y, lx, lz]) { this.hp = hp; this.maxHp = mh; this.nyaw = y / 100; this.nlx = lx / 100; this.nlz = lz / 100; this.tired = f & 2 ? 1 : 0; this.soft = this.tired; if (st !== this.st) { this.st = st; this.did = 0; this.stT = a / 100; } this.T = T / 100; if (abs(this.stT - a / 100) > .35) this.stT = a / 100; if (f & 1 && !this.rage) { this.rage = true; this.c.u.uGlow.value = 2; this.G.room.rage = 1; } }
  next() {
    const G = this.G, h = G.aim(this), d = hypot(h.pos.x - this.pos.x, h.pos.z - this.pos.z), R = this.rage; this.n++;
    if (d < 4.2 && this.last !== 'stomp') return this.go('stomp', 1.25);
    const seq = R ? ['stabs', 'rain', 'laser', 'call', 'stabs', 'rain'] : ['stabs', 'rain', 'laser']; let a = seq[this.i = ((this.i ?? -1) + 1) % seq.length]; if (a === 'call' && G.enemies.length > 2) a = 'stabs';
    this.go(a, { stabs: R ? 3.1 : 2.9, rain: R ? 2.7 : 2.4, laser: 4.1, call: 1.2 }[a]);
  }
  go(s, T) { this.st = this.last = s; this.stT = T; this.T = T; this.q = 0; this.did = 0; if (s === 'stomp') this.G.wx.warnCircle(this.pos.x, this.pos.z, 5.2, .95, 0xff3a22); if (s === 'call') this.G.cry('roar'); }
  update(dt) {
    const G = this.G, h = G.aim(this), J = this.J, p = this.pos; this.t += dt; this.flash = max(0, this.flash - dt * 7); const u = this.c.u; u.uFlash.value = this.flash * .13; const t = this.t, on = G.state === 'play' && !G.cut; flap(this.c, t, this.rage ? 1.6 : 1);
    this.limbs = this.limbs.filter(l => { l.t += dt; l.m.position.y = l.t < .12 ? -4.8 + l.t / .12 * 4.7 : l.t < .6 ? -.1 : -.1 - ((l.t - .6) / .45) ** 2 * 5; l.m.rotation.y += dt * (l.t < .2 ? 9 : .6); if (l.t > 1.05) { G.scene.remove(l.m); return false; } return true; });
    const k = min(1, dt * 5); let yaw = this.net ? this.nyaw : atan2(h.pos.x - p.x, h.pos.z - p.z);
    if (this.st === 'die') { this.stT -= dt; const q = clamp(1 - this.stT / 2.6, 0, 1); u.uDis.value = max(0, q * 1.3 - .3); this.c.body.rotation.z = q * .25; this.c.body.position.y = -q * 2.2; this.idle.forEach(l => { l.scale.y = max(.01, 1 - q * 1.4); }); this.eye.material.opacity = this.mouth.material.opacity = 1 - q; if (random() < .5) { const a = random() * 6.28; G.fx.burst(p.x + cos(a) * 1.6, random() * 7, p.z + sin(a) * 1.6, 3, { c: random() > .5 ? 0xff5a2a : 0x4fd0ff, v: 5, s: .5, t: .9 }); } perish(this, dt); return; }
    if (this.net) { this.stT -= dt; if (this.st === 'laser') { if (!this.did) { this.did = 1; this.aimBeam(this.nlx, this.nlz); } const q = min(1, dt * 14); this.lx += (this.nlx - this.lx) * q; this.lz += (this.nlz - this.lz) * q; this.drawBeam(this.T - this.stT > .9 && this.stT > .15 && on, dt); } }
    else if (on && this.st !== 'sleep' && !h.dead) {
      this.stT -= dt; const e = this.T - this.stT; this.q -= dt;
      if (this.st === 'rest') { this.soft = this.tired ? 1 : 0; if (this.stT <= 0) { this.soft = this.tired = 0; this.next(); } }
      else {
        if (this.st === 'stabs') { if (this.q <= 0 && this.stT > .9) { this.q = this.rage ? .36 : .52; const l = .32; this.stab(h.pos.x + h.vel.x * l, h.pos.z + h.vel.z * l, this.rage ? .72 : .85); if (this.rage && this.did++ % 2) this.stab(h.pos.x + (random() - .5) * 6, h.pos.z + (random() - .5) * 6, .9); } }
        if (this.st === 'rain') { if (this.q <= 0 && e > .5 && this.stT > .3) { this.q = this.rage ? .44 : .58; const n = this.rage ? 18 : 14, o = (this.did++ % 2) * PI / n; for (let i = 0; i < n; i++) { const a = o + i / n * PI * 2; if (cos(a) < -.35) continue; G.shoot({ x: p.x + sin(a) * 2, y: .95, z: p.z + cos(a) * 2, yaw: a, v: this.rage ? 5.4 : 4.6, r: .34, dmg: 9, T: 5, kind: 'eye', c: 0xff4a3a, soft: true }); } G.cry('shot'); } }
        if (this.st === 'laser') {
          if (!this.did) { this.did = 1; this.aimBeam(p.x + sin(yaw) * 4, p.z + cos(yaw) * 4); }
          const live = e > .9 && this.stT > .15, sp = (live ? (this.rage ? 4.1 : 3.4) : 1.5) * dt, ax = h.pos.x - this.lx, az = h.pos.z - this.lz, q = hypot(ax, az) || 1; this.lx += ax / q * min(sp, q); this.lz += az / q * min(sp, q); yaw = atan2(this.lx - p.x, this.lz - p.z); this.drawBeam(live, dt);
        }
        if (this.st === 'stomp') { if (!this.did && e > .95) { this.did = 1; G.wx.ring(p.x, p.z, 6, 0xff6a3a, .6); G.wx.burst(p.x, .3, p.z, 40, { c: 0xff7a4a, v: 11, up: 3 }); G.quake(.6); G.cry('rumble'); G.area(p.x, p.z, 5.3, 15, p, true); } }
        if (this.st === 'call') { if (!this.did && e > .6) { this.did = 1; const [k, q] = G.stage.cast; G.spawn(k, -6, 1); G.spawn(k, 6, 1); G.spawn(q, 0, 9); } }
        if (this.stT <= 0) { const was = this.st; this.st = 'rest'; this.tired = was === 'laser' || was === 'rain' ? 1 : 0; this.stT = this.tired ? (this.rage ? 2 : 2.5) : .7; }
      }
      if (this.hp < this.maxHp * this.kits * .25) { this.kits--; G.drop((random() > .5 ? 1 : -1) * (1.5 + random() * 2.3), -3.5 + random() * 4); G.tell('수리 상자', '초록 상자를 주우면 체력이 30 찹니다', 1800); }
      if (!this.rage && this.hp < this.maxHp * (G.wild ? .78 : .5)) { this.rage = true; this.st = 'rest'; this.stT = 2.2; this.tired = 0; this.i = 2; u.uGlow.value = 2; G.room.rage = 1; G.hush(); G.cry('roar'); G.quake(.9); G.wx.ring(p.x, p.z, 11, 0xff3a22, .9); this.rageAt = G.runT; G.tell('괴물이 분노했습니다', '공격이 빨라지고 졸개를 부릅니다'); }
    }
    const S = this.st, e = this.T - this.stT, nod = S === 'rest' ? this.tired ? .42 : .05 : 0, open = S === 'rain' || S === 'call' ? 1 : 0, lean = S === 'stabs' ? .06 : S === 'stomp' ? e < .9 ? -.1 : .16 : 0;
    this.yaw = turn(this.yaw, clamp(yaw, -1.2, 1.2), min(1, dt * 2)); this.c.root.position.copy(p); this.c.root.rotation.y = this.yaw * .6; const sh = this.rage ? 1.5 : 1; rot(J.head, nod + sin(t * 1.4) * .05 * sh - open * .18, this.yaw * .4, sin(t * 1.1) * .07 * sh, k); this.c.body.rotation.x += (lean + sin(t * .9) * .015 - this.c.body.rotation.x) * k; this.c.body.rotation.z = sin(t * .7) * .025 * sh;
    this.idle.forEach((l, i) => { l.rotation.set(sin(t * 1.3 * sh + i * 2) * .2 + sin(l.userData.a) * .35, sin(t * .5 + i) * .4, cos(t * 1.1 * sh + i) * .2 - cos(l.userData.a) * .35); }); this.eye.material.opacity = this.tired ? .15 : .6 + .3 * sin(t * 5); this.mouth.material.opacity = .25 + open * .6 + .08 * sin(t * 7); this.bark.emissiveIntensity = this.rage ? .3 : .1;
  }
}
