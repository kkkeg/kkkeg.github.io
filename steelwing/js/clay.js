// Solids and the means to put them together: what the small fry in mobs.js and mobs2.js are made of.
// Each is drawn in its own space, feet at 0 and about two units tall, looking along +z; its right hand is at -x.
import * as THREE from 'three';
const { sin, cos, PI, max, min, abs, hypot, random } = Math, V = (...a) => new THREE.Vector3(...a);

// ---- solids
export const sph = (r, a = 18, b = 13) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n), cyl = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n), tor = (R, r, arc = PI * 2, m = 26) => new THREE.TorusGeometry(R, r, 8, m, arc);
export const half = (r, n = 22) => new THREE.SphereGeometry(r, n, 9, 0, PI * 2, 0, PI / 2), lathe = (p, n = 26) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n);
export function box(w, h, d, r = .05) { // rounded
  const g = new THREE.BoxGeometry(w, h, d, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, a = [w / 2, h / 2, d / 2], R = min(r, ...a), q = V(), c = V(); const snap = (v, m) => { const k = v / m; return abs(k) > .9 ? v : abs(k) > .5 ? Math.sign(v) * (m - R) : abs(k) < .01 ? 0 : v / .2 * 0 + Math.sign(v) * (m - R) * .34; };
  for (let i = 0; i < p.count; i++) { q.set(snap(p.getX(i), a[0]), snap(p.getY(i), a[1]), snap(p.getZ(i), a[2])); c.set(max(-a[0] + R, min(a[0] - R, q.x)), max(-a[1] + R, min(a[1] - R, q.y)), max(-a[2] + R, min(a[2] - R, q.z))); q.sub(c); if (q.lengthSq() > 1e-9) { q.normalize(); n.setXYZ(i, q.x, q.y, q.z); q.multiplyScalar(R); } q.add(c); p.setXYZ(i, q.x, q.y, q.z); } return g;
}
export function tube(pts, r0, r1 = r0, m = 14, n = 8) { // from thick to thin along a curve
  const cv = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), g = new THREE.TubeGeometry(cv, m, 1, n), p = g.attributes.position, c = V(); for (let i = 0; i <= m; i++) { cv.getPointAt(i / m, c); const r = r0 + (r1 - r0) * i / m; for (let j = 0; j <= n; j++) { const k = i * (n + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); } } return g;
}
export function plate(pts, d = .03) { const s = new THREE.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: d * .5, bevelThickness: d * .5, bevelSegments: 1 }).translate(0, 0, -d / 2); }
export const jag = (g, y0, amp, n) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < y0) { const a = Math.atan2(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) + (abs(((a / PI + 1) * n / 2 % 1) - .5) * 2) * amp * (y0 - p.getY(i)) / y0); } return g; };

// ---- putting one together. add(part, solid, colour or [bottom, top], { p, r, s, g: glow, h: shine, f: facets })
export const PARENT = { foreR: 'armR', foreL: 'armL', legR: 0, legL: 0, hindR: 0, hindL: 0, torso: 0 };
export function sculpt(pivots, draw) {
  const L = {}, M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), A = new THREE.Color(), B = new THREE.Color(), C = new THREE.Color(), H = {};
  const add = (part, geo, col, { p = [0, 0, 0], r = [0, 0, 0], s = 1, g = 0, h = 0, f = false, m = false } = {}) => {
    const q = geo.index ? geo.toNonIndexed() : geo; M.compose(V(...p), Q.setFromEuler(E.set(...r)), Array.isArray(s) ? V(...s) : V(s, s, s)); q.applyMatrix4(M); if (f) { q.deleteAttribute('normal'); q.computeVertexNormals(); } if (m) for (const a of [q.attributes.position, q.attributes.normal]) { const v = a.array; for (let i = 0; i < v.length; i += 9) for (let j = 0; j < 3; j++) { const x = v[i + 3 + j], y = v[i + 6 + j], k = j ? 1 : -1; v[i + j] *= k; v[i + 3 + j] = y * k; v[i + 6 + j] = x * k; } } q.computeBoundingBox(); const b = q.boundingBox, P = q.attributes.position, n = P.count, c = new Float32Array(n * 3), x = new Float32Array(n * 2), two = Array.isArray(col); A.set(two ? col[0] : col); B.set(two ? col[1] : col);
    for (let i = 0; i < n; i++) { const k = (P.getY(i) - b.min.y) / (b.max.y - b.min.y + 1e-6); C.lerpColors(A, B, k); if (!g) { C.getHSL(H); C.setHSL(H.h, H.s * .82, H.l * (H.l > .62 ? .74 : .6)); if (!two) C.multiplyScalar(.55 + .5 * k); } c.set([C.r, C.g, C.b], i * 3); x[i * 2] = g; x[i * 2 + 1] = h; } (L[part] ||= []).push({ P: P.array, N: q.attributes.normal.array, c, x });
  };
  draw(add, (part, geo, col, o = {}) => { add(part.replace('*', 'L'), geo.clone(), col, o); add(part.replace('*', 'R'), geo, col, { ...o, m: true }); }); // both sides, the right one mirrored
  const out = []; for (const [name, a] of Object.entries(L)) { const g = new THREE.BufferGeometry(), piv = pivots[name] || [0, 0, 0], join = (k, n) => { const r = new Float32Array(a.reduce((t, q) => t + q[k].length, 0)); let o = 0; for (const q of a) { r.set(q[k], o); o += q[k].length; } g.setAttribute({ P: 'position', N: 'normal', c: 'color', x: 'aux' }[k], new THREE.BufferAttribute(r, n)); }; join('P', 3); join('N', 3); join('c', 3); join('x', 2); g.translate(-piv[0], -piv[1], -piv[2]); g.computeBoundingSphere(); out.push({ name, piv: V(...piv), geo: g }); } return out;
}
export const STEEL = 0xc4ccd4, DARK = 0x262a33, GOLD = 0xe0a63c, BONE = 0xf4ead6;
export const HUMAN = { torso: [0, .55, 0], head: [0, 1.38, 0], armL: [.48, 1.24, 0], armR: [-.48, 1.24, 0], foreL: [.56, .94, 0], foreR: [-.56, .94, 0], legL: [.2, .55, 0], legR: [-.2, .55, 0] };


// ---- what makes them dreadful. T is the pair { add, two }
// hollow sockets with an ember deep inside
export const eyes = (T, part, [x, y, z], r, col, tilt = .35, o = {}) => { T.two(part, sph(r, 14, 11), 0x050305, { p: [x, y, z], s: [1.15, 1.05, .55], r: [0, .3, tilt] }); T.two(part, sph(r * (o.iris || .42), 10, 8), col, { p: [x * .97, y - r * .08, z + r * .42], s: [1.25, .8, .6], r: [0, .3, tilt], g: 1 }); if (o.brow) T.two(part, box(r * 2.5, r * .6, r * 1.1, r * .2), o.brow, { p: [x * 1.02, y + r * .95, z + r * .1], r: [-.1, .25, tilt + .12], f: true }); if (o.weep) T.two(part, tube([[x, y - r * .7, z + r * .3], [x * 1.05, y - r * 2, z + r * .35], [x * 1.02, y - r * 3.4, z + r * .1]], r * .2, r * .05, 7, 5), o.weep); };
// a torn mouth: a pit, something glowing far down, and too many teeth
export const maw = (T, part, [x, y, z], w, h, n, { glow = 0xff3a1a, tooth = 0xe8dcc0, long = 1, curve = .5, rim } = {}) => {
  T.add(part, sph(.5, 20, 12), 0x080306, { p: [x, y, z - w * .1], s: [w, h, w * .5] }); if (glow) T.add(part, sph(.5, 12, 8), glow, { p: [x, y - h * .05, z + w * .065], s: [w * .5, h * .34, w * .22], g: .75 }); if (rim) T.add(part, tor(.5, .055, PI * 2, 30), rim, { p: [x, y, z + w * .02], s: [w, h, w * .5] });
  for (let i = 0; i < n; i++) { const k = (i + .5) / n * 2 - 1, q = Math.sqrt(max(0, 1 - k * k * .92)), d = z + w * .13 * q + .01, l = h * (.34 + .2 * ((i * 7 + 3) % 5) / 4) * long, t = w / n * .46; T.add(part, cone(t, l, 5), [0xfffbe8, tooth], { p: [x + k * w * .47, y + h * .46 * q - l * .42, d], r: [PI - .1, 0, k * .2], h: .6, f: true }); T.add(part, cone(t, l * .85, 5), [tooth, 0xfffbe8], { p: [x + (k + .5 / n) * w * .45, y - h * .46 * q + l * .36, d], r: [.1, 0, -k * .2], h: .6, f: true }); }
};
export const claws = (T, part, [x, y, z], len, col = 0xd8ccb0, n = 4, spread = .06) => { for (let i = 0; i < n; i++) { const k = (i - (n - 1) / 2) * spread; T.two(part, tube([[x + k, y, z], [x + k * 1.5, y - len * .45, z + len * .35], [x + k * 1.3, y - len, z + len * .25]], .028, .003, 8, 5), [0x1a1012, col], { h: .7 }); } };
export const ribs = (T, part, [x, y, z], w, n, gap = .11, col = 0xcfc0a0) => { for (let i = 0; i < n; i++) T.two(part, tube([[x, y - i * gap, z], [x + w * (.75 - i * .07), y + .03 - i * gap, z - .03], [x + w * (1 - i * .09), y - .03 - i * gap, z - w * .55]], .03, .018, 8, 6), col, { h: .3 }); T.add(part, cyl(.025, .02, n * gap + .05, 7), col, { p: [x, y - (n - 1) * gap / 2, z + .01] }); };
export const spikes = (T, part, list, col = [0x1a1416, 0x8a7c78]) => { for (const [x, y, z, l, r] of list) { const d = new THREE.Vector3(x, y - (r ?? y), z).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); T.add(part, cone(l * .2, l, 6), col, { p: [x + d.x * l * .35, y + d.y * l * .35, z + d.z * l * .35], r: [e.x, e.y, e.z], h: .6, f: true }); } };
export const cracks = (T, part, list, col) => { for (const p of list) T.add(part, tube(p, .02, .006, 8, 5), col, { g: 1 }); };
