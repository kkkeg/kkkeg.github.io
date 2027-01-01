// Weapons built or cut for the heroes who joined later. Everything here is measured in sheet pixels.
import * as THREE from 'three';
import { held } from './gear.js';
import { halo } from './world.js';
const { PI } = Math, L = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: e ? .9 : 0 });
const box = (B, m, w, h, d, x, y, z) => put(B, new THREE.BoxGeometry(w, h, d), m, x, y, z), rod = (B, m, r, l, x, y, z, r2 = r) => put(B, new THREE.CylinderGeometry(r, r2, l, 14), m, x, y, z);
function put(B, geo, m, x, y, z) { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; B.add(q); return q; }
function wrap(g, B, core) { Object.assign(g.userData, { blade: B, core: core || new THREE.MeshLambertMaterial(), edge: new THREE.MeshBasicMaterial() }); return g; }

// long guns: the barrel points away from the hand, the sights point up when the arm is raised
function rifle(heavy) {
  const g = new THREE.Group(), B = new THREE.Group(), core = L(0x59e8e0, 0x2ac8c0); g.add(B);
  if (heavy) { const a = L(0x3f4a54), b = L(0x1f6f68), s = L(0xaab6bc); box(B, a, 62, 250, 84, 0, -50, 8); box(B, b, 74, 120, 60, 0, -20, 22); box(B, a, 40, 130, 70, 0, 130, -6); for (const z of [-22, 24]) { rod(B, s, 21, 400, 0, -350, z); rod(B, a, 28, 60, 0, -540, z); } box(B, core, 78, 300, 12, 0, -250, 1); box(B, core, 30, 90, 14, 0, -20, 58); box(B, a, 26, 40, 90, 0, 20, -62); }
  else { const a = L(0x22262a), b = L(0x46583a), s = L(0x3a4046); box(B, a, 40, 240, 62, 0, -60, 6); box(B, b, 46, 170, 34, 0, -210, 2); box(B, a, 32, 150, 52, 0, 130, -10); rod(B, s, 11, 220, 0, -390, 8); rod(B, a, 19, 110, 0, -520, 8); rod(B, a, 21, 130, 0, -60, 66); rod(B, core, 16, 6, 0, -127, 66); box(B, a, 26, 54, 120, 0, -90, -62); box(B, a, 24, 36, 80, 0, 14, -52); }
  return wrap(g, B, core);
}
function axe(n, k) { // the drawn head on a shaft long enough for two hands
  const g = held(n, k), B = g.userData.blade; B.position.y = -250; const s = put(g, new THREE.CylinderGeometry(13, 13, 720, 10), L(0x3a3230), 0, 60, 0), c = put(g, new THREE.ConeGeometry(20, 70, 8), L(0x8a8078), 0, 450, 0); void s; void c; return wrap(g, B);
}
const sword = k => { const g = held('azSword', k); return wrap(g, g.userData.blade); };
export const ARMS = {
  blade: () => sword(1.35), azure: () => sword(1.15), crimson: () => axe('axe2', 1.15), titan: () => axe('axe', 1.1), ranger: () => rifle(true), soldier: () => rifle(false),
};
// a light in each fist
export function fists(J, c, at) { for (const [n, s] of [['foreR', 1], ['foreL', -1]]) { const h = halo(c, 210, .55); h.position.set(at[0] * s, at[1], at[2]); J[n].add(h); } }
// two cannons that are part of the body
export function cannons(J, [x, y, z], col) {
  const dark = L(0x2e3238), paint = L(col), gold = L(0xb9924a), hot = new THREE.MeshBasicMaterial({ color: 0xffb04a });
  return [1, -1].map(s => { const g = new THREE.Group(); g.position.set(s * x, y, z); g.rotation.x = -.14; const a = (r1, r2, l, m, at) => { const q = put(g, new THREE.CylinderGeometry(r1, r2, l, 16), m, 0, 0, at); q.rotation.x = PI / 2; }; box(g, paint, 92, 92, 120, 0, 0, -40); a(40, 46, 150, dark, 60); a(34, 34, 190, dark, 200); a(44, 44, 46, gold, 290); const t = new THREE.Mesh(new THREE.CircleGeometry(30, 18), hot); t.position.z = 314; g.add(t); g.userData.z = z; J.torso.add(g); return g; });
}
