'use strict';
// 공용 수학/DOM 도우미
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random());
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const r2 = v => Math.round(v * 100) / 100;
const r4 = v => Math.round(v * 10000) / 10000;
const fin = (v, d = 0) => typeof v === 'number' && isFinite(v) ? v : d;

// 배경을 매번 같은 모양으로 만들기 위한 시드 난수
function seeded(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const $ = id => document.getElementById(id);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// 시점 각도 → 방향 벡터 (yaw 0 = -z)
function dirOf(yaw, pitch) {
  const c = Math.cos(pitch);
  return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
}
function anglesTo(dx, dy, dz) {
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

const TEAM = [
  { name: '청팀', color: '#2f7dff', dark: '#1a3f8f' },
  { name: '홍팀', color: '#f2453d', dark: '#8a1f22' },
  { name: '노랑', color: '#ffc21a', dark: '#8f6200' },   // 개인전에서만 쓴다
  { name: '보라', color: '#a24dff', dark: '#54218f' },
];
// 경기 방식. t: 편 수, n: 편마다 인원
const FFA = 4;
const MODE = { 1: { name: '1 : 1', t: 2, n: 1 }, 2: { name: '2 : 2', t: 2, n: 2 }, 4: { name: '개인전', t: 4, n: 1 } };
const TEAMS = o => Array.from({ length: MODE[o.mode].t }, (_, i) => i);
const colorName = t => ['파랑', '빨강', '노랑', '보라'][t];
const PART = ['다리', '몸통', '머리'];
const DMG = [45, 75, 200];

// 저장이 막힌 환경에서도 동작하도록 감싼다
const store = {
  get(k, d) { try { const v = localStorage.getItem('okssang.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('okssang.' + k, JSON.stringify(v)); } catch { /* 저장 불가 */ } },
};
const CFG = Object.assign({ name: '', sens: 1, vol: 0.7, hold: false, invert: false, shadow: true }, store.get('cfg', {}));
const saveCfg = () => store.set('cfg', CFG);
const isTouch = matchMedia('(pointer: coarse)').matches;
