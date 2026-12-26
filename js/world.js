'use strict';
/* 맵: 골목 하나를 사이에 둔 두 옥상 단지.
   한 편의 옥상만 정의하고 나머지는 원점 기준으로 돌려 만들기 때문에 모두 조건이 같다.
   개인전은 가운데 건물 세 채만 남겨 사거리 네 면에 90도씩 돌려 놓는다. */
const ROT = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
const rotXZ = (q, x, z) => q === 0 ? [x, z] : q === 1 ? [-x, -z] : q === 2 ? [z, -x] : [-z, x];
const WEATHER = {
  sunset: { name: '노을', top: '#6f9fd0', hor: '#ffd0a3', sun: '#ffd9ab', sunI: 3.3, sky: '#cfdcf2', gnd: '#b98a6c', hemi: 2.9, fog: '#f4cbab', cloud: '#fff0e2' },
  day: { name: '한낮', top: '#2f86dd', hor: '#cfeafb', sun: '#fff4dc', sunI: 3.6, sky: '#d9ecff', gnd: '#a69c86', hemi: 2.9, fog: '#cbe3f3', cloud: '#ffffff' },
  snow: { name: '눈 오는 날', top: '#a9bccd', hor: '#e9eef3', sun: '#f5f6ff', sunI: 1.5, sky: '#eef3fa', gnd: '#b9b7b8', hemi: 3.1, fog: '#dde5ec', cloud: '#eef2f6' },
};
const SIGNS = [
  ['달빛 노래방', '#d8327a', '#fff'], ['행복슈퍼', '#f6f1e4', '#d2322a'], ['장군 철물', '#1c4f9c', '#fff'], ['중앙 약국', '#ffffff', '#1c8a4d'],
  ['은하 세탁', '#2aa0b8', '#fff'], ['황금 치킨', '#f7c22f', '#7a2214'], ['청춘 사진관', '#26324a', '#ffe9b8'], ['별빛 만화방', '#ef6a35', '#fff'],
];

const _colCache = {};
const col = h => _colCache[h] ??= new THREE.Color(h);
const mixCol = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

// 재질별로 정점을 모아 한 번에 그리기 위한 묶음
class Batch {
  constructor() { this.b = {}; }
  buf(m) { return this.b[m] ??= { p: [], n: [], u: [], c: [], i: [] }; }
  box(m, x0, x1, y0, y1, z0, z1, color, o = {}) {
    const B = this.buf(m), t = o.tile || 2, c = col(color), ct = col(o.top || color);
    const face = (vs, n, us, cc, shade) => {
      const k = B.p.length / 3;
      vs.forEach((v, i) => {
        B.p.push(...v); B.n.push(...n); B.u.push(us[i][0], us[i][1]);
        const s = shade && v[1] === y0 ? shade : 1; B.c.push(cc.r * s, cc.g * s, cc.b * s);
      });
      B.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    const sh = o.flat ? 1 : .8;
    const U = w => o.fit ? Math.max(1, Math.round(w / t)) : w / t, V = o.fit ? Math.max(1, Math.round((y1 - y0) / t)) : (y1 - y0) / t;
    const uz = U(x1 - x0), ux = U(z1 - z0), q = u => [[0, 0], [u, 0], [u, V], [0, V]];
    face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], q(uz), c, sh);
    face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], q(uz), c, sh);
    face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], q(ux), c, sh);
    face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], q(ux), c, sh);
    if (!o.noTop) face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [[x0 / t, z1 / t], [x1 / t, z1 / t], [x1 / t, z0 / t], [x0 / t, z0 / t]], ct);
    if (y0 > .5 && !o.noBottom) face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], q(1), c, 1);
  }
  geo(m, g, mat, color) {
    const B = this.buf(m), c = col(color), k = B.p.length / 3, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv;
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(mat);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mat); B.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); B.n.push(v.x, v.y, v.z);
      B.u.push(UV ? UV.getX(i) : 0, UV ? UV.getY(i) : 0); B.c.push(c.r, c.g, c.b);
    }
    if (g.index) for (const i of g.index.array) B.i.push(k + i); else for (let i = 0; i < P.count; i++) B.i.push(k + i);
  }
  build(mats, parent, shadow = () => true) {
    for (const m in this.b) {
      const B = this.b[m], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
      g.setIndex(B.i);
      const mesh = new THREE.Mesh(g, mats[m] || mats.plain); mesh.castShadow = shadow(m); mesh.receiveShadow = true; parent.add(mesh);
    }
  }
}

// ───── 캔버스 텍스처
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function speckle(g, w, h, n, a) { const R = seeded(7); for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * a})`; const s = 1 + R() * 3; g.fillRect(R() * w, R() * h, s, s); } }
function bricks(g, w, h) {
  const R = seeded(3); g.fillStyle = '#c9c0b4'; g.fillRect(0, 0, w, h);
  const rows = 24, bh = h / rows, bw = w / 8;
  for (let r = 0; r < rows; r++) for (let i = -1; i < 9; i++) { const l = 78 + R() * 20; g.fillStyle = `hsl(20 8% ${l}%)`; g.fillRect(i * bw + (r % 2) * bw / 2 + 1, r * bh + 1, bw - 2, bh - 2); }
}
function windowOn(g, w, h, kind) {
  const x = w * .24, y = h * .24, W = w * .52, H = h * .44;
  g.fillStyle = '#ffffff'; g.fillRect(x - 8, y - 8, W + 16, H + 16);
  const s = g.createLinearGradient(0, y, 0, y + H); s.addColorStop(0, '#5f86a5'); s.addColorStop(1, '#2c3f52'); g.fillStyle = s; g.fillRect(x, y, W, H);
  g.fillStyle = kind ? '#e7d9b2' : '#d9e2e2'; g.globalAlpha = .75; g.fillRect(x + 3, y + 3, W * .22, H - 6); g.fillRect(x + W * .77, y + 3, W * .2, H - 6); g.globalAlpha = 1;
  g.fillStyle = '#ffffff'; g.fillRect(x + W / 2 - 3, y, 6, H);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 8, y + H + 8, W + 16, 6);
  g.strokeStyle = 'rgba(40,44,48,.8)'; g.lineWidth = 2; for (let i = 0; i <= 9; i++) { g.beginPath(); g.moveTo(x + i * W / 9, y + H * .55); g.lineTo(x + i * W / 9, y + H + 5); g.stroke(); }
  g.beginPath(); g.moveTo(x, y + H * .55); g.lineTo(x + W, y + H * .55); g.stroke();
}
let MATS = null;
function buildMats() {
  if (MATS) return MATS;
  const L = (map, extra) => new THREE.MeshLambertMaterial({ map, vertexColors: true, ...extra });
  MATS = {
    plain: L(null), soft: L(null, { side: THREE.DoubleSide }),
    brick: L(canvasTex(256, 256, bricks)),
    brickwin: L(canvasTex(256, 256, (g, w, h) => { bricks(g, w, h); windowOn(g, w, h, 0); })),
    tilewin: L(canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(80,70,60,.16)';
      for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, h); g.moveTo(0, i * 16); g.lineTo(w, i * 16); g.stroke(); }
      windowOn(g, w, h, 1);
    })),
    roof: L(canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#eef0ec'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, .05);
      const R = seeded(11); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(0,0,0,${.02 + R() * .04})`; g.beginPath(); g.ellipse(R() * w, R() * h, 14 + R() * 40, 8 + R() * 22, R() * 3, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,.1)'; g.strokeRect(0, 0, w, h);
    })),
    conc: L(canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#efefec'; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, .05); })),
    wood: L(canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f2ece2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(90,50,10,${.05 + (i % 3) * .05})`; g.fillRect(0, i * 16, w, 15); } })),
    road: L(canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e8e8ea'; g.fillRect(0, 0, w, h); speckle(g, w, h, 4000, .16); })),
  };
  const sg = canvasTex(1024, 1024, g => {
    SIGNS.forEach(([t, bg, fg], i) => {
      const x = (i % 2) * 512, y = (i >> 1) * 256; g.save(); g.translate(x, y);
      g.fillStyle = bg; g.fillRect(0, 0, 512, 256); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(14, 14, 484, 228);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      let s = 130; do { g.font = `${s}px "Do Hyeon", sans-serif`; s -= 4; } while (g.measureText(t).width > 440); g.fillText(t, 256, 134); g.restore();
    });
  }, false);
  MATS.sign = L(sg);
  return MATS;
}

const World = {
  group: null, solids: [], breaks: [], cloths: [], spawns: [[], []], grid: [null, null], peeks: [[], []], weather: null, snow: null,

  build(scene, wx, ffa = false) {
    if (this.weather === wx && this.ffa === ffa) { this.resetBreaks(); return; }
    if (this.group) { scene.remove(this.group); this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    this.weather = wx; this.ffa = ffa; this.D = ffa ? 9 : 0; this.sides = ffa ? 4 : 2; const w = WEATHER[wx], G = this.group = new THREE.Group(); scene.add(G);
    this.solids = []; this.breaks = []; this.cloths = []; this.spawns = []; this.grid = []; this.peeks = [];
    const mats = buildMats(), B = new Batch(), far = new Batch();
    for (let q = 0; q < this.sides; q++) this.side(B, q, wx);
    if (ffa) { this.crossing(B, wx); this.skyline4(far, wx); } else { this.street(B, wx); this.skyline(far, wx); }
    B.build(mats, G); far.build(mats, G, () => false);
    // 하늘
    scene.fog = new THREE.Fog(w.fog, 90, 420);
    const sunDir = new THREE.Vector3(-.75, .62, .12).normalize();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: col(w.top) }, b: { value: col(w.hor) }, s: { value: sunDir }, sc: { value: col(w.sun) } },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 a,b,s,sc;varying vec3 d;void main(){vec3 n=normalize(d);float h=pow(clamp(n.y*1.5+.03,0.,1.),.6);vec3 c=mix(b,a,h);float k=max(dot(n,s),0.);c+=sc*(pow(k,350.)*1.4+pow(k,9.)*.22);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}',
    }));
    sky.renderOrder = -10; G.add(sky);
    const ct = this.cloudTex ??= canvasTex(256, 128, g => {
      const R = seeded(5); for (let i = 0; i < 26; i++) { const x = 50 + R() * 156, r = 14 + R() * 26, y = 84 - R() * 34 + Math.abs(x - 128) * .12; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); }
    }, false);
    const R = seeded(21);
    for (let i = 0; i < 16; i++) {
      const a = R() * TAU, m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, color: w.cloud, fog: false, depthWrite: false, opacity: .85 }));
      m.position.set(Math.cos(a) * 460, 95 + R() * 150, Math.sin(a) * 460); const s = 110 + R() * 130; m.scale.set(s, s * .45, 1); m.renderOrder = -9; G.add(m);
    }
    const sun = this.sun = new THREE.DirectionalLight(w.sun, w.sunI);
    sun.position.copy(sunDir).multiplyScalar(110).add(new THREE.Vector3(0, 8, 0)); sun.target.position.set(0, 8, 0);
    sun.castShadow = CFG.shadow; sun.shadow.mapSize.set(isTouch ? 2048 : 4096, isTouch ? 2048 : 4096);
    Object.assign(sun.shadow.camera, { left: ffa ? -62 : -48, right: ffa ? 62 : 48, top: ffa ? 62 : 48, bottom: ffa ? -62 : -48, near: 20, far: 220 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
    G.add(sun, sun.target, new THREE.HemisphereLight(w.sky, w.gnd, w.hemi));
    this.snow = null;
    if (wx === 'snow') {
      const n = 1400, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = rand(-22, 22); p[i * 3 + 1] = rand(-10, 14); p[i * 3 + 2] = rand(-22, 22); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      this.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: .07, transparent: true, opacity: .85, depthWrite: false })); this.snow.frustumCulled = false; G.add(this.snow);
    }
    this.navBuild();
    this.group.updateMatrixWorld(true);
  },

  // q번째 편의 옥상. 아래 좌표는 모두 청팀 기준이고 ROT[q]만큼 돌려 놓는다
  side(B, q, wx) {
    const snow = wx === 'snow', ti = q % 2, solids = this.solids, ffa = this.ffa, D = this.D;
    const out = (x0, x1) => ffa && ((x0 + x1) / 2 < -20 || (x0 + x1) / 2 > 24);   // 개인전 맵에서 빼는 양 끝 건물
    const T = (x0, x1, z0, z1) => { const [a, c] = rotXZ(q, x0, z0 + D), [b, d] = rotXZ(q, x1, z1 + D); return [Math.min(a, b), Math.max(a, b), Math.min(c, d), Math.max(c, d)]; };
    const white = (c, t = .82) => snow ? mixCol(c, '#f7fafc', t) : c;
    const V = (m, x0, x1, y0, y1, z0, z1, c, o = {}) => { if (out(x0, x1)) return; const [a, b, d, e] = T(x0, x1, z0, z1); B.box(m, a, b, y0, y1, d, e, c, { ...o, top: o.top || white(c, .75) }); };
    const S = (x0, x1, y0, y1, z0, z1, o = {}) => { if (out(x0, x1)) return; const [a, b, d, e] = T(x0, x1, z0, z1); solids.push({ x0: a, x1: b, y0, y1, z0: d, z1: e, shoot: true, ...o }); };
    const X = (m, x0, x1, y0, y1, z0, z1, c, o) => { V(m, x0, x1, y0, y1, z0, z1, c, o); S(x0, x1, y0, y1, z0, z1); };
    const inv = (x0, x1, y0, y1, z0, z1) => S(x0, x1, y0, y1, z0, z1, { shoot: false });
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), rotS = new THREE.Matrix4().makeRotationY(ROT[q]).multiply(new THREE.Matrix4().makeTranslation(0, 0, D));
    const Gm = (m, g, x, y, z, c, rx = 0, ry = 0, rz = 0, sc = 1) => { if (out(x, x)) return; M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), typeof sc === 'number' ? new THREE.Vector3(sc, sc, sc) : sc); B.geo(m, g, M.premultiply(rotS), c); };
    const cylG = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n);
    const pole = (x, z, y0, y1, r = .03, c = '#6d7478') => Gm('plain', cylG(r, r, y1 - y0, 6), x, (y0 + y1) / 2, z, c);

    const pal = ti ? ['#c8674c', '#d9b48a', '#b9574a', '#cfd3d6', '#c98452'] : ['#b9574a', '#e0d3ba', '#cf8a55', '#c0604b', '#dcc7a2'];
    const roofC = ti ? ['#3f9c74', '#4b86a8', '#48a06f', '#3a9168', '#5a94ad'] : ['#45a06f', '#3b9669', '#5590ac', '#4aa273', '#3d9a77'];
    const ZB = 36, PH = 1.15, TOP = 24;
    const roofs = [
      { x0: -36, x1: -20, y: 10, zf: 18, m: 'brickwin' }, { x0: -20, x1: -6, y: 12, zf: 19, m: 'tilewin' },
      { x0: -6, x1: 8, y: 10.8, zf: 17.5, m: 'brickwin' }, { x0: 10, x1: 24, y: 12.4, zf: 19.5, m: 'brickwin' }, { x0: 24, x1: 36, y: 10.4, zf: 18.5, m: 'tilewin' },
    ];
    // 난간벽: outer면 바깥으로 떨어지지 않게 투명 벽을 세운다
    const wall = (x0, x1, z0, z1, y, h, outer) => {
      if (x1 - x0 < .05 || z1 - z0 < .05) return;
      X('conc', x0, x1, y, y + h - .08, z0, z1, '#d6d2c6'); V('conc', x0 - .05, x1 + .05, y + h - .08, y + h, z0 - .05, z1 + .05, '#eeeae0'); S(x0, x1, y + h - .08, y + h, z0, z1);
      if (outer) inv(x0, x1, y + h, TOP, z0, z1);
    };
    const rail = (x0, x1, z, y) => {   // 총알이 통과하는 철제 난간
      for (let x = x0; x <= x1 + .01; x += .5) pole(x, z, y, y + 1.1, .025, '#dfe3e4');
      for (const h of [.35, 1.1]) V('plain', x0, x1, y + h - .03, y + h + .03, z - .03, z + .03, '#dfe3e4');
      inv(x0, x1, y, TOP, z - .1, z + .1);
    };
    const edgeZ = (x0, x1, ranges, y, h, outer, holes = []) => {
      for (let [a, b] of ranges) { for (const [p, q] of holes) if (p < b && q > a) { wall(x0, x1, a, p, y, h, outer); a = q; } wall(x0, x1, a, b, y, h, outer); }
    };
    roofs.forEach((r, i) => {
      X(r.m, r.x0, r.x1, 0, r.y, r.zf, ZB, pal[i], { tile: 3.3, fit: true, noTop: true });
      V('roof', r.x0, r.x1, r.y - .02, r.y, r.zf, ZB, roofC[i], { tile: 3, top: white(roofC[i], .8) });
    });
    const rails = { 1: [-14, -10], 2: [-1, 3], 4: [29, 32] };
    roofs.forEach((r, i) => {
      const g = rails[i];
      if (g) { wall(r.x0, g[0], r.zf, r.zf + .2, r.y, PH, true); wall(g[1], r.x1, r.zf, r.zf + .2, r.y, PH, true); rail(g[0], g[1], r.zf + .1, r.y); }
      else wall(r.x0, r.x1, r.zf, r.zf + .2, r.y, PH, true);
      wall(r.x0, r.x1, ZB - .2, ZB, r.y, PH, true);
    });
    const [R1, R2, R3, R4, R5] = roofs, LIP = .45;
    edgeZ(R1.x0, R1.x0 + .2, [[R1.zf, ZB]], R1.y, PH, true);
    edgeZ(R1.x1 - .2, R1.x1, [[R1.zf, R2.zf]], R1.y, PH, true);
    edgeZ(R2.x0, R2.x0 + .2, [[R2.zf, ZB]], R2.y, ffa ? PH : LIP, ffa, ffa ? [] : [[30, 31.6]]);
    edgeZ(R2.x1 - .2, R2.x1, [[R2.zf, ZB]], R2.y, LIP, false, [[24, 25.6]]);
    edgeZ(R3.x0, R3.x0 + .2, [[R3.zf, R2.zf]], R3.y, PH, true);
    edgeZ(R3.x1 - .2, R3.x1, [[R3.zf, ZB]], R3.y, PH, true, [[26, 27.6]]);
    edgeZ(R4.x0, R4.x0 + .2, [[R4.zf, ZB]], R4.y, PH, true, [[26, 27.6]]);
    edgeZ(R4.x1 - .2, R4.x1, [[R4.zf, ZB]], R4.y, ffa ? PH : LIP, ffa, ffa ? [] : [[31, 32.6]]);
    edgeZ(R5.x0, R5.x0 + .2, [[R5.zf, R4.zf]], R5.y, PH, true);
    edgeZ(R5.x1 - .2, R5.x1, [[R5.zf, ZB]], R5.y, PH, true);
    // 계단
    for (let k = 0; k < 7; k++) X('conc', -23.2 + k * .4, -20, 10 + k * .25, 10.25 + k * .25, 30, 31.6, '#cfcac0', { flat: 1 });
    for (let k = 0; k < 5; k++) X('conc', -6, -6 + (5 - k) * .4, 10.8 + k * .2, 11 + k * .2, 24, 25.6, '#cfcac0', { flat: 1 });
    for (let k = 0; k < 7; k++) X('conc', 24, 24 + (7 - k) * .4, 10.4 + k * .25, 10.65 + k * .25, 31, 32.6, '#cfcac0', { flat: 1 });
    // 건물 틈을 잇는 철제 계단
    for (let k = 0; k < 7; k++) X('plain', 7.4 + k * .4, 7.82 + k * .4, 10.9 + k * .2, 11 + k * .2, 26, 27.6, '#c9572f');
    inv(8, 10, 10, TOP, 25.9, 26); inv(8, 10, 10, TOP, 27.6, 27.7);
    for (const z of [26, 27.6]) for (let k = 0; k < 4; k++) pole(8 + k * .66, z, 11 + k * .33, 12.1 + k * .33, .03, '#a8431f');

    // 옥탑방
    const room = (x0, x1, z0, z1, y, h, c, slab) => {
      X('brick', x0, x1, y, y + h - .15, z0, z1, c, { tile: 2 }); V('conc', x0 - .15, x1 + .15, y + h - .15, y + h, z0 - .15, z1 + .15, slab); S(x0, x1, y + h - .15, y + h, z0, z1);
      const zf = z0 - .04; V('plain', x0 + .7, x0 + 1.6, y, y + 2, zf, z0, '#3f6e62'); V('plain', x0 + .78, x0 + 1.52, y + 1.1, y + 1.85, zf - .02, zf, '#9fc0c9');
      if (x1 - x0 > 3.5) { V('plain', x0 + 2.4, x1 - .8, y + .85, y + 1.95, zf, z0, '#f5f3ec'); V('plain', x0 + 2.5, x1 - .9, y + .93, y + 1.87, zf - .02, zf, '#44657c'); }
    };
    room(-17, -10, 27, 33, 12, 2.6, ti ? '#e6b04a' : '#e9d9b7', '#e8e4da');
    wall(-17, -10, 27, 27.2, 14.6, 1.05, false); wall(-17, -16.8, 27.2, 33, 14.6, .4); wall(-10.2, -10, 29.3, 33, 14.6, .4); wall(-17, -10, 32.8, 33, 14.6, .4);
    for (let k = 0; k < 13; k++) X('conc', -10, -8.7, 12, 12.2 + k * .2, 32.9 - k * .3, 33.2 - k * .3, '#cfcac0', { flat: 1 });
    X('conc', -10, -8.7, 12, 14.6, 28, 29.3, '#cfcac0');
    room(15, 22, 26, 32, 12.4, 2.6, ti ? '#8fb7b0' : '#d77f58', '#e8e4da');
    room(-33, -30, 29, 32, 10, 2.4, '#d9cbb0', '#e8e4da'); room(0, 3, 29, 32, 10.8, 2.4, '#cbb79a', '#e8e4da'); room(29, 32, 28, 31, 10.4, 2.4, '#c9c4b8', '#e8e4da');

    // 물탱크
    const tank = (x, z, y, c) => {
      X('conc', x - .85, x + .85, y, y + .5, z - .85, z + .85, '#b9b5aa');
      const pts = [[0, 0], [.92, 0], [1, .12], [.97, .5], [1.02, .56], [.97, .62], [.97, 1.1], [1.02, 1.16], [.97, 1.22], [.95, 1.6], [.5, 1.9], [.3, 1.92], [.3, 2.05], [0, 2.05]].map(p => new THREE.Vector2(...p));
      Gm('plain', new THREE.LatheGeometry(pts, 18), x, y + .5, z, c); if (snow) Gm('plain', new THREE.SphereGeometry(.7, 12, 6, 0, TAU, 0, 1.2), x, y + 1.95, z, '#f6f9fb', 0, 0, 0, new THREE.Vector3(1.1, .8, 1.1));
      S(x - 1, x + 1, y + .5, y + 2.4, z - 1, z + 1, { cyl: 1 });
    };
    tank(-26, 25, 10, '#2f79c7'); tank(5.3, 31.5, 10.8, '#f0c02e'); tank(33.6, 25, 10.4, '#2f79c7'); tank(12.3, 33.6, 12.4, '#f0c02e');
    // 실외기
    const ac = (x, z, y) => { X('plain', x - .45, x + .45, y + .08, y + .8, z - .18, z + .18, '#e9ebea'); Gm('plain', cylG(.27, .27, .02, 16), x - .12, y + .45, z - .19, '#5a6266', Math.PI / 2); for (const d of [-.35, .35]) V('plain', x + d - .04, x + d + .04, y, y + .08, z - .18, z + .18, '#777'); };
    ac(-8, 22, 12); ac(-34, 21.5, 10); ac(20.6, 25.6, 12.4); ac(16.4, 22.4, 12.4); ac(26, 27, 10.4);
    // 장독대
    const jarG = new THREE.LatheGeometry([[0, 0], [.2, 0], [.33, .25], [.36, .42], [.28, .64], [.22, .68], [.27, .72], [.27, .76], [0, .86]].map(p => new THREE.Vector2(...p)), 14);
    const jar = (x, z, y, k) => { Gm('plain', jarG, x, y, z, '#6b3a24', 0, 0, 0, k); S(x - .3 * k, x + .3 * k, y, y + .82 * k, z - .3 * k, z + .3 * k); };
    X('conc', -5, -2.4, 10.8, 11.05, 20.8, 22.4, '#bdb8ab');
    [[-4.6, 21.2, 1.1], [-3.8, 21.25, 1.25], [-3, 21.2, 1.1], [-4.3, 22, .8], [-3.4, 22.05, .85]].forEach(([x, z, k]) => jar(x, z, 11.05, k));
    [[34.8, 20, 1], [34.7, 20.9, 1.15], [33.9, 19.9, .85]].forEach(([x, z, k]) => jar(x, z, 10.4, k));
    // 평상과 파라솔
    const deck = (x, z, y) => { X('wood', x - 1.1, x + 1.1, y + .3, y + .42, z - .8, z + .8, '#c99a5e', { tile: 1.6 }); for (const a of [-1, 1]) for (const b of [-.7, .7]) V('wood', x + a - .06, x + a + .06, y, y + .3, z + b - .06, z + b + .06, '#9a6d3b'); };
    deck(2.5, 22.6, 10.8); deck(-31, 21, 10); deck(13, 23.5, 12.4);
    pole(2.5, 24, 10.8, 13.2, .04, '#e8e8e8'); Gm('soft', new THREE.ConeGeometry(1.6, .55, 8, 1, true), 2.5, 13.2, 24, white(ti ? '#2c6fd1' : '#ee5a3c', .6));
    // 간판: 앞 난간에 붙은 큰 엄폐물
    const sign = (x0, x1, y0, y1, z, i) => {
      const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0), u = g.attributes.uv, cx = (i % 2) * .5, cy = 1 - ((i >> 1) + 1) * .25;
      for (let k = 0; k < 4; k++) u.setXY(k, cx + u.getX(k) * .5, cy + u.getY(k) * .25); Gm('sign', g, (x0 + x1) / 2, (y0 + y1) / 2, z, '#ffffff', 0, Math.PI);
    };
    const board = (x0, x1, y, zf, i) => { X('plain', x0, x1, y + .1, y + 3, zf + .22, zf + .34, '#7f8a8c'); sign(x0 + .05, x1 - .05, y + 1.15, y + 2.95, zf + .2, i); for (const x of [x0 + .2, x1 - .2]) { pole(x, zf + .45, y, y + 3, .05); } };
    board(-29, -25, 10, 18, ti ? 7 : 0); board(18.5, 22.5, 12.4, 19.5, ti ? 2 : 5); board(5, 7.6, 10.8, 17.5, ti ? 4 : 6);
    // 낮은 엄폐물
    X('wood', -17.6, -16.4, 12, 13, 21.4, 22.4, '#c28a52', { tile: 1 }); X('wood', -16.3, -15.5, 12, 12.7, 21.5, 22.3, '#d3a066', { tile: 1 }); X('wood', 27.2, 28.4, 10.4, 11.5, 22, 23, '#c28a52', { tile: 1 });
    X('conc', 11, 13.4, 12.4, 13.5, 28.6, 28.9, '#d8d2c4'); X('conc', -24, -21.4, 10, 11.1, 27.4, 27.7, '#d8d2c4');
    // 빨래: 시야만 가리고 총알은 통과
    const laundry = (x0, x1, z, y, cs) => {
      pole(x0, z, y, y + 2.1, .04); pole(x1, z, y, y + 2.1, .04); Gm('plain', cylG(.012, .012, x1 - x0, 4), (x0 + x1) / 2, y + 2.05, z, '#e5e5e5', 0, 0, Math.PI / 2);
      if (out(x0, x1)) return; let x = x0 + .3; cs.forEach(([c, w, h]) => {
        const g = new THREE.PlaneGeometry(w, h, 4, 4); g.translate(0, -h / 2, 0);
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })); { const [a, b] = rotXZ(q, x + w / 2, z + D); m.position.set(a, y + 2.05, b); m.rotation.set(0, ROT[q], 0, 'YXZ'); } m.castShadow = true;
        this.group.add(m); this.cloths.push({ m, ph: x }); x += w + .15;
      });
    };
    laundry(-6 + 1, 0, 26.8, 10.8, [['#f4f1ea', 1.5, 1.5], ['#e8647a', .7, .9], ['#f2c84b', 1.6, 1.4]]);
    laundry(-14, -10.4, 23.6, 12, [['#7fb2dd', 1.5, 1.45], ['#ffffff', .6, .8], ['#ee8a4b', .7, .9]]);
    laundry(27.5, 31.8, 26.2, 10.4, [['#f4f1ea', .7, .9], ['#5fae96', 1.7, 1.5], ['#f7dfe3', 1.2, 1.3]]);
    // 태양광 판, 접시 안테나, 환기통
    Gm('plain', new THREE.BoxGeometry(2.6, .06, 1.5), -31.5, 12.95, 30.5, '#22375e', .45); Gm('plain', new THREE.BoxGeometry(2.6, .06, 1.5), 30.5, 13.35, 29.5, '#22375e', .45);
    for (const [x, y, z] of [[-10.6, 15, 32.6], [21.4, 15, 31.4], [2.7, 13.2, 31.7], [-21, 12.4, 35.6]]) { pole(x, z, y - .4, y + .5, .03); Gm('soft', new THREE.SphereGeometry(.42, 12, 5, 0, TAU, 0, .9), x, y + .5, z + .3, '#e9e9e6', -1.1); }
    for (const [x, y, z] of [[-3, 10.8, 34.6], [18, 15, 28], [26, 10.4, 34.6]]) { Gm('plain', cylG(.14, .14, .8, 8), x, y + .4, z, '#a9b0b2'); Gm('plain', new THREE.SphereGeometry(.24, 10, 6), x, y + .9, z, '#c6cccd'); }
    // 교회 십자가 (뒤 배경)
    // 난간 위 화분: 맞으면 깨진다
    const potG = cylG(.13, .09, .2, 9), leafG = new THREE.IcosahedronGeometry(.17, 0);
    for (const [x, i] of [[-33.5, 0], [-32.9, 0], [-23, 0], [-18, 1], [-8.4, 1], [-5, 2], [4.2, 2], [12, 3], [12.6, 3], [17, 3], [26, 4], [27, 4], [34, 4]]) {
      if (out(x, x)) continue; const r = roofs[i], g = new THREE.Group(), y = r.y + PH, [px, pz] = rotXZ(q, x, r.zf + .1 + D); g.position.set(px, y, pz);
      const a = new THREE.Mesh(potG, this.potM ??= new THREE.MeshLambertMaterial({ color: '#c4603a' })); a.position.y = .1; const b = new THREE.Mesh(leafG, (this.leafM ??= [new THREE.MeshLambertMaterial({ color: '#3f8f3c', flatShading: true }), new THREE.MeshLambertMaterial({ color: '#e9f0ee', flatShading: true })])[snow ? 1 : 0]); b.position.y = .32; b.rotation.y = x;
      a.castShadow = b.castShadow = true; g.add(a, b); this.group.add(g); this.breaks.push({ g, x: px, y: y + .22, z: pz, r: .24, ok: true });
    }
    // 건물 아래층 간판
    [[-34, -28, 4], [-26, -21, 1], [-18, -13, 3], [-12, -7, 6], [-5, 0, 5], [1, 7, 0], [11, 17, 2], [18, 23, 7], [25, 30, 1], [31, 35, 4]].forEach(([a, b, i], k) => { const r = roofs.find(r => a >= r.x0 && b <= r.x1), z = r.zf; V('plain', a, b, 2.9, 4.1, z - .22, z, '#8b9294'); sign(a + .05, b - .05, 2.95, 4.05, z - .23, (i + (ti ? 3 : 0)) % 8); V('plain', a + .2, b - .2, .1, 2.6, z - .05, z, k % 2 ? '#3b4a55' : '#58707c'); });

    // 시작 위치: 구조물 뒤
    this.spawns[q] = [[-31.5, 10, 33.9, -1], [-13.5, 12, 34.4, -1], [1.5, 10.8, 33.8, 1], [18.5, 12.4, 34, 1], [30.5, 10.4, 33, 1]].filter(p => !out(p[0], p[0])).map(([x, y, z, f]) => { const [a, b] = rotXZ(q, x, z + D); return { x: a, y, z: b, yaw: ROT[q] + f * 1.2 }; });
  },

  // 개인전 맵의 사거리와 광장
  crossing(B, wx) {
    const snow = wx === 'snow', R = seeded(77), I = new THREE.Matrix4(), cars = ['#f3f3f1', '#2c3036', '#3d6fb5', '#c9372e', '#f0b52b'], cy = new THREE.CylinderGeometry(.34, .34, 2, 12), cyX = cy.clone().rotateX(Math.PI / 2), cyZ = cy.clone().rotateZ(Math.PI / 2);
    B.box('road', -300, 300, -.3, 0, -300, 300, snow ? '#c9d0d6' : '#6b6d73', { tile: 6 });
    const pg = new THREE.CylinderGeometry(.13, .2, 9, 8), bg = new THREE.IcosahedronGeometry(1.7, 1), tg = new THREE.CylinderGeometry(.13, .2, 3.4, 6);
    // 가운데 화단과 시계탑
    B.geo('conc', new THREE.CylinderGeometry(6, 6.3, .5, 28), I.makeTranslation(0, .25, 0), snow ? '#f2f5f8' : '#cfc8b8'); B.geo('plain', new THREE.CylinderGeometry(5.3, 5.3, .5, 28), I.makeTranslation(0, .35, 0), snow ? '#ffffff' : '#5f9a4c');
    B.geo('plain', new THREE.CylinderGeometry(.32, .5, 6.4, 8), I.makeTranslation(0, 3.6, 0), '#2f6e5a'); B.box('plain', -.85, .85, 6.4, 8.1, -.85, .85, '#f4f0e4', { top: snow ? '#fff' : '#2f6e5a' });
    for (let q = 0; q < 4; q++) {
      const r = new THREE.Matrix4().makeRotationY(ROT[q]), P = (m, g, x, y, z, c, k = 1) => B.geo(m, g, new THREE.Matrix4().makeScale(k, k, k).setPosition(x, y, z).premultiply(r), c);
      const V = (m, x0, x1, y0, y1, z0, z1, c, o) => { const [a, b] = rotXZ(q, x0, z0), [d, e] = rotXZ(q, x1, z1); B.box(m, Math.min(a, d), Math.max(a, d), y0, y1, Math.min(b, e), Math.max(b, e), c, o); };
      P('plain', new THREE.CylinderGeometry(.6, .6, .06, 20).rotateX(Math.PI / 2), 0, 7.25, .87, '#24423a');
      V('conc', -20, 24, -.1, .16, 21.5, 45, snow ? '#eef2f5' : '#b9b3a8', { tile: 2 });
      for (let x = -4; x < 5; x += 1.6) V('plain', x, x + .8, 0, .025, 14.5, 18.5, '#f4f4f0');
      for (const x of [-15, -8.5, 9, 17]) {
        const z = 19.4, k = pick2(R, cars); V('plain', x - 2.1, x + 2.1, .35, .95, z - .9, z + .9, k, { top: snow ? '#fff' : k }); V('plain', x - 1.2, x + 1.1, .95, 1.5, z - .78, z + .78, '#26323b', { top: snow ? '#fff' : k });
        for (const d of [-1.3, 1.3]) P('plain', cyX, x + d, .34, z, '#1c1c1e');
      }
      for (const x of [-18, 0, 20]) { P('plain', pg, x, 4.5, 22.4, '#a09c94'); V('plain', x - 1, x + 1, 8.2, 8.32, 22.35, 22.45, '#5b5f61'); }
      for (const [a, b] of [[-18, 0], [0, 20]]) for (const d of [-.8, .8]) { const p = []; for (let k = 0; k <= 8; k++) { const t = k / 8; p.push(new THREE.Vector3(lerp(a, b, t) + d, 8.35 - Math.sin(t * Math.PI) * .9, 22.4)); } P('plain', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 8, .025, 4), 0, 0, 0, '#2c2d30'); }
      for (const x of [-11, 6, 13]) { P('plain', tg, x, 1.7, 22.6, '#6a5442'); const lc = snow ? '#f2f6f8' : pick2(R, ['#f2b233', '#eaa127', '#f6c44d']); for (const [a, b, d, k] of [[0, 4.4, 0, 1], [.9, 3.8, .3, .7], [-.8, 4, -.4, .75]]) P('plain', bg, x + a, b, 22.6 + d, lc, k); }
      // 모퉁이의 낮은 가게들: 옥상끼리의 시야를 막지 않는 높이
      V('brickwin', 29, 41, 0, 6.6, 29.5, 41, pick2(R, ['#c9765a', '#d9c5a0', '#b8644e']), { tile: 3.3, fit: true, top: snow ? '#f2f6f9' : pick2(R, ['#4a9c72', '#4d88a5', '#b9694b']) });
    }
  },
  skyline4(B, wx) {
    const R = seeded(123), snow = wx === 'snow', walls = ['#c9765a', '#d9c5a0', '#cfcfca', '#b8644e', '#e2d6bf', '#a8b2b8'], rc = snow ? ['#f2f6f9'] : ['#4a9c72', '#4d88a5', '#3f9169', '#b9694b', '#8f9596'];
    for (let q = 0; q < 4; q++) {
      const V = (m, x, z, w, d, y0, y1, c, o) => { const [a, b] = rotXZ(q, x, z), t = q > 1; B.box(m, a - (t ? d : w) / 2, a + (t ? d : w) / 2, y0, y1, b - (t ? w : d) / 2, b + (t ? w : d) / 2, c, o); };
      for (let row = 0; row < 4; row++) for (let x = -44; x < 58 + row * 12; x += 12.5) {
        const X = x + R() * 3, Z = 53 + row * 14 + R() * 3, h = 7 + R() * 5 + row * 2.8; V(R() < .5 ? 'brickwin' : 'tilewin', X, Z, 9 + R() * 3, 9 + R() * 2, 0, h, pick2(R, walls), { tile: 3.3, fit: true, top: pick2(R, rc), noBottom: true });
        if (R() < .6) V('plain', X - 1, Z, 2.4, 2.2, h, h + 2.3, pick2(R, walls), { top: snow ? '#fff' : '#9a9a94' });
        if (R() < .35) { const [a, b] = rotXZ(q, X + 3, Z); B.geo('plain', new THREE.CylinderGeometry(.9, .9, 1.8, 10), new THREE.Matrix4().makeTranslation(a, h + .9, b), R() < .5 ? '#2f79c7' : '#f0c02e'); }
      }
      for (let i = 0; i < 16; i++) V('tilewin', -120 + i * 16 + R() * 6, 135 + R() * 110, 18, 14, 0, 18 + R() * 40, pick2(R, ['#e3ded4', '#cdd6dc', '#d8c9b6']), { tile: 4, fit: true, noBottom: true });
      const [cx, cz] = rotXZ(q, -30 + q * 9, 74); B.box('brick', cx - 2, cx + 2, 0, 21, cz - 2, cz + 2, '#c0604b', { noBottom: true }); B.geo('plain', new THREE.ConeGeometry(2.8, 6, 4), new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(cx, 24, cz), snow ? '#f4f7f9' : '#55707c'); B.box('plain', cx - .14, cx + .14, 27, 30, cz - .14, cz + .14, '#f03a30'); B.box('plain', cx - .8, cx + .8, 28.5, 28.8, cz - .14, cz + .14, '#f03a30');
    }
    const t = (g, y, c) => B.geo('plain', g, new THREE.Matrix4().makeTranslation(190, y, -170), c);
    B.geo('plain', new THREE.SphereGeometry(1, 20, 10), new THREE.Matrix4().makeScale(90, 46, 90).setPosition(190, -4, -170), snow ? '#e8eef1' : '#7d9a5b'); t(new THREE.CylinderGeometry(1.4, 2.2, 34, 10), 56, '#e9e7e2'); t(new THREE.CylinderGeometry(5, 3.4, 5, 14), 72, '#d7dbdc'); t(new THREE.CylinderGeometry(.4, .9, 26, 6), 87, '#e2523c');
  },

  street(B, wx) {
    const snow = wx === 'snow', c = snow ? '#c9d0d6' : '#6b6d73', sw = snow ? '#eef2f5' : '#b9b3a8';
    B.box('road', -140, 140, -.3, 0, -13, 13, c, { tile: 6 });
    for (const s of [1, -1]) B.box('conc', -140, 140, -.3, .16, s > 0 ? 13 : -20, s > 0 ? 20 : -13, sw, { tile: 2 });
    B.box('road', -320, 320, -.6, -.31, -320, 320, snow ? '#e6ebef' : '#9b948a', { tile: 20 });
    for (let x = -138; x < 138; x += 7) B.box('plain', x, x + 3.4, 0, .02, -.09, .09, '#f4f4f0');
    for (const x of [-20, 20]) for (let z = -11.5; z < 12; z += 1.6) B.box('plain', x - 2, x + 2, 0, .025, z, z + .8, '#f4f4f0');
    const R = seeded(42), carC = ['#f3f3f1', '#2c3036', '#3d6fb5', '#c9372e', '#f0b52b', '#8d969b'], cy = new THREE.CylinderGeometry(.34, .34, 2, 12).rotateX(Math.PI / 2), I = new THREE.Matrix4();
    for (let i = 0; i < 16; i++) {
      const x = -66 + i * 8.8 + R() * 3, z = i % 2 ? 11 : -11, k = pick2(R, carC); if (Math.abs(Math.abs(x) - 20) < 5) continue;
      B.box('plain', x - 2.1, x + 2.1, .35, .95, z - .9, z + .9, k, { top: snow ? '#fff' : k }); B.box('plain', x - 1.2, x + 1.1, .95, 1.5, z - .78, z + .78, '#26323b', { top: snow ? '#fff' : k });
      for (const d of [-1.3, 1.3]) B.geo('plain', cy, I.makeTranslation(x + d, .34, z), '#1c1c1e');
    }
    // 전봇대와 전선, 가로수
    const pg = new THREE.CylinderGeometry(.13, .2, 9, 8), bg = new THREE.IcosahedronGeometry(1.7, 1), tg = new THREE.CylinderGeometry(.13, .2, 3.4, 6);
    for (const s of [1, -1]) for (let i = 0; i < 9; i++) {
      const x = (-72 + i * 18) * s, z = 13.8 * s; B.geo('plain', pg, I.makeTranslation(x, 4.5, z), '#a09c94'); B.box('plain', x - .05, x + .05, 8.2, 8.32, z - .9, z + .9, '#5b5f61'); B.box('plain', x - .3, x + .3, 6.6, 7.4, z - .5, z - .1, '#8d9496');
      if (i < 8) for (const d of [-.8, 0, .8]) {
        const p = []; for (let k = 0; k <= 8; k++) { const t = k / 8; p.push(new THREE.Vector3(x + 18 * s * t, 8.35 - Math.sin(t * Math.PI) * .9, z + d)); }
        B.geo('plain', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 8, .025, 4), new THREE.Matrix4(), '#2c2d30');
      }
      const tx = x + 9 * s; B.geo('plain', tg, I.makeTranslation(tx, 1.7, z), '#6a5442'); const lc = snow ? '#f2f6f8' : ['#f2b233', '#eaa127', '#f6c44d'][i % 3];
      for (const [a, b, d, k] of [[0, 4.6, 0, 1], [.9, 3.9, .3, .7], [-.8, 4.1, -.4, .75]]) B.geo('plain', bg, new THREE.Matrix4().makeScale(k, k * .9, k).setPosition(tx + a, b, z + d), lc);
    }
  },

  skyline(B, wx) {
    const R = seeded(99), snow = wx === 'snow', walls = ['#c9765a', '#d9c5a0', '#cfcfca', '#b8644e', '#e2d6bf', '#a8b2b8'], rc = snow ? ['#f2f6f9'] : ['#4a9c72', '#4d88a5', '#3f9169', '#b9694b', '#8f9596'];
    const add = (x, z, w, d, h) => { B.box(R() < .5 ? 'brickwin' : 'tilewin', x - w / 2, x + w / 2, 0, h, z - d / 2, z + d / 2, pick2(R, walls), { tile: 3.3, fit: true, top: pick2(R, rc), noBottom: true }); if (R() < .6) B.box('plain', x - 1.3, x + 1, h, h + 2.3, z - 1, z + 1.2, pick2(R, walls), { top: snow ? '#fff' : '#9a9a94' }); if (R() < .35) B.geo('plain', new THREE.CylinderGeometry(.9, .9, 1.8, 10), new THREE.Matrix4().makeTranslation(x + w * .3, h + .9, z), R() < .5 ? '#2f79c7' : '#f0c02e'); };
    for (const s of [1, -1]) {
      for (let row = 0; row < 4; row++) for (let x = -78; x <= 78; x += 12.5) add(x + R() * 3, s * (44 + row * 15 + R() * 3), 9 + R() * 3, 9 + R() * 2, 7 + R() * 5 + row * 2.6);
      for (let x = 44; x < 140; x += 13) for (const e of [1, -1]) add(x * e, s * 27, 11, 14, 8 + R() * 7);
    }
    for (let i = 0; i < 90; i++) { const a = R() * TAU, r = 150 + R() * 150; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(z) < 22) continue; B.box('tilewin', x - 9, x + 9, 0, 16 + R() * 42, z - 7, z + 7, pick2(R, ['#e3ded4', '#cdd6dc', '#d8c9b6']), { tile: 4, fit: true, noBottom: true }); }
    // 골목 끝을 막는 언덕 마을과 탑
    for (const e of [1, -1]) {
      B.geo('plain', new THREE.SphereGeometry(1, 20, 10), new THREE.Matrix4().makeScale(70, 40, 110).setPosition(e * 235, -4, 0), snow ? '#e8eef1' : '#7d9a5b');
      for (let i = 0; i < 60; i++) { const a = R(), z = (R() - .5) * 120, h = a * 24, x = e * (178 + a * 32 + Math.abs(z) * .12); B.box('plain', x - 3.4, x + 3.4, h - 6, h + 3.6, z - 3.4, z + 3.4, pick2(R, walls), { top: snow ? '#fff' : pick2(R, ['#3f77b5', '#d06a43', '#4a9c72', '#8a5b4a']), noBottom: true }); }
      const t = (g, y, c) => B.geo('plain', g, new THREE.Matrix4().makeTranslation(e * 238, y, 14), c);
      t(new THREE.CylinderGeometry(1.4, 2.2, 34, 10), 50, '#e9e7e2'); t(new THREE.CylinderGeometry(5, 3.4, 5, 14), 66, '#d7dbdc'); t(new THREE.CylinderGeometry(.4, .9, 26, 6), 81, '#e2523c');
    }
    // 교회 첨탑
    for (const [x, z] of [[-31, -74], [31, 74], [58, -60], [-58, 60]]) { B.box('brick', x - 2, x + 2, 0, 21, z - 2, z + 2, '#c0604b', { noBottom: true }); B.geo('plain', new THREE.ConeGeometry(2.8, 6, 4), new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(x, 24, z), snow ? '#f4f7f9' : '#55707c'); B.box('plain', x - .14, x + .14, 27, 30, z - .14, z + .14, '#f03a30'); B.box('plain', x - .8, x + .8, 28.5, 28.8, z - .14, z + .14, '#f03a30'); }
  },

  resetBreaks() { for (const b of this.breaks) { b.ok = true; b.g.visible = true; } },
  tick(dt, t, cam) {
    for (const c of this.cloths) { c.m.rotation.x = Math.sin(t * 1.4 + c.ph) * .13 + Math.sin(t * 3.1 + c.ph * 2) * .04; }
    if (this.snow) {
      const p = this.snow.geometry.attributes.position, a = p.array;
      for (let i = 0; i < a.length; i += 3) { a[i + 1] -= dt * (1.5 + (i % 7) * .12); a[i] += Math.sin(t + i) * dt * .3; if (a[i + 1] < -10) a[i + 1] += 24; }
      p.needsUpdate = true; this.snow.position.set(Math.round(cam.x / 4) * 4, Math.round(cam.y / 4) * 4, Math.round(cam.z / 4) * 4);
    }
  },

  // ───── 충돌 / 광선
  overlap(x, y, z, h, r = .32) {
    let best = null;
    for (const s of this.solids) if (x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1 && y + h > s.y0 && y < s.y1) if (!best || s.y1 > best.y1) best = s;
    return best;
  },
  // b: {x,y,z,vx,vy,vz,ground}
  move(b, dt, h) {
    for (const ax of ['x', 'z']) {
      const v = ax === 'x' ? b.vx : b.vz; if (!v) continue;
      const nx = ax === 'x' ? b.x + v * dt : b.x, nz = ax === 'z' ? b.z + v * dt : b.z, s = this.overlap(nx, b.y + .001, nz, h);
      if (!s) { b.x = nx; b.z = nz; }
      else if (b.ground && s.y1 - b.y <= .47 && !this.overlap(nx, s.y1 + .001, nz, h)) { b.x = nx; b.z = nz; b.y = s.y1; }
      else if (ax === 'x') b.vx = 0; else b.vz = 0;
    }
    const was = b.ground; b.vy -= 18 * dt; let ny = b.y + b.vy * dt; b.ground = false;
    const s = this.overlap(b.x, ny, b.z, h);
    if (s) { if (b.vy <= 0) { b.y = Math.max(s.y1, ny); b.ground = true; } else b.y = Math.min(b.y, s.y0 - h - .001); b.vy = 0; }
    else {
      if (was && b.vy <= 0) { const d = this.overlap(b.x, b.y - .4, b.z, .35); if (d && !this.overlap(b.x, d.y1 + .001, b.z, h)) { ny = d.y1; b.vy = 0; b.ground = true; } }   // 계단을 내려갈 때 붙어 있게
      b.y = ny;
    }
    if (b.y < -5) { b.y = 13; b.vy = 0; }
  },
  ray(o, d, max, wantN) {
    let t = max, hit = null, ax = 0;
    for (const s of this.solids) {
      if (!s.shoot) continue;
      let a = 0, b = t, k = -1;
      if (d.x) { const i = 1 / d.x; let p = (s.x0 - o.x) * i, q = (s.x1 - o.x) * i; if (p > q) [p, q] = [q, p]; if (p > a) { a = p; k = 0; } if (q < b) b = q; } else if (o.x < s.x0 || o.x > s.x1) continue;
      if (a > b) continue;
      if (d.y) { const i = 1 / d.y; let p = (s.y0 - o.y) * i, q = (s.y1 - o.y) * i; if (p > q) [p, q] = [q, p]; if (p > a) { a = p; k = 1; } if (q < b) b = q; } else if (o.y < s.y0 || o.y > s.y1) continue;
      if (a > b) continue;
      if (d.z) { const i = 1 / d.z; let p = (s.z0 - o.z) * i, q = (s.z1 - o.z) * i; if (p > q) [p, q] = [q, p]; if (p > a) { a = p; k = 2; } if (q < b) b = q; } else if (o.z < s.z0 || o.z > s.z1) continue;
      if (a > b || a >= t) continue;
      if (s.cyl) {   // 물탱크는 원통으로 판정
        const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, r = (s.x1 - s.x0) / 2, ex = o.x - cx, ez = o.z - cz;
        const A = d.x * d.x + d.z * d.z, Bq = ex * d.x + ez * d.z, D = Bq * Bq - A * (ex * ex + ez * ez - r * r);
        if (D < 0 || A < 1e-9) continue; const tt = (-Bq - Math.sqrt(D)) / A; if (tt < 0 || tt >= t || tt > b + .001) continue;
        if (tt > a) { a = tt; k = 3; }
      }
      t = a; hit = s; ax = k;
    }
    if (!wantN) return hit ? t : Infinity;
    const n = { x: 0, y: 0, z: 0 };
    if (hit) { if (ax === 0) n.x = -Math.sign(d.x); else if (ax === 1) n.y = -Math.sign(d.y); else if (ax === 3) { const cx = (hit.x0 + hit.x1) / 2, cz = (hit.z0 + hit.z1) / 2, px = o.x + d.x * t - cx, pz = o.z + d.z * t - cz, l = Math.hypot(px, pz) || 1; n.x = px / l; n.z = pz / l; } else n.z = -Math.sign(d.z); }
    return { t: hit ? t : Infinity, n };
  },
  clear(a, b) { const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l; return this.ray(a, d, l) >= l; },

  // ───── 봇 길찾기용 격자: 충돌 상자에서 자동으로 만든다
  navBuild() {
    const C = .8, D = this.D, all = Array.from({ length: this.sides }, (_, q) => q);
    for (const ti of all) {
      const [ax, az] = rotXZ(ti, -36, 17 + D), [bx, bz] = rotXZ(ti, 36, 36.2 + D), X0 = Math.min(ax, bx), Z0 = Math.min(az, bz), NX = Math.round(Math.abs(bx - ax) / C), NZ = Math.round(Math.abs(bz - az) / C), cells = new Array(NX * NZ).fill(null);
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
        const x = X0 + (i + .5) * C, z = Z0 + (j + .5) * C; let best = null;
        for (const s of this.solids) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.shoot && s.y1 > 9 && (best === null || s.y1 > best)) {
          let y = s.y1, o; for (let k = 0; k < 4 && (o = this.overlap(x, y + .01, z, 1.75, .3)) && o.y1 - y <= .47; k++) y = o.y1;   // 계단에서는 옆 단까지 올라선 높이
          if (!o) best = y;
        }
        if (best !== null) cells[j * NX + i] = { x, y: best, z, i, j, k: j * NX + i, nb: [] };
      }
      const get = (i, j) => i < 0 || j < 0 || i >= NX || j >= NZ ? null : cells[j * NX + i];
      const ok = (a, b) => a && b && b.y - a.y <= .56 && a.y - b.y <= 1.2;
      for (const c of cells) if (c) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const n = get(c.i + di, c.j + dj); if (!ok(c, n)) continue;
        if (di && dj && !(ok(c, get(c.i + di, c.j)) && ok(c, get(c.i, c.j + dj)) && Math.abs(n.y - c.y) < .1)) continue; c.nb.push(n);
      }
      // 시작 지점에서 갈 수 있는 칸만 남긴다
      this.grid[ti] = { cells, X0, Z0, C, NX, NZ }; const st = this.cellAt(ti, this.spawns[ti][1]), seen = new Set([st]), q = [st];
      while (q.length) for (const n of q.pop().nb) if (!seen.has(n)) { seen.add(n); q.push(n); }
      for (let k = 0; k < cells.length; k++) if (cells[k] && !seen.has(cells[k])) cells[k] = null;
      for (const c of cells) if (c) c.nb = c.nb.filter(n => seen.has(n));
      // 서면 보이고 앉으면 숨는 칸 = 저격 자리
      const at = (q, x) => { const [a, b] = rotXZ(q, x, 22 + D); return { x: a, y: 12.8, z: b }; }, aims = all.filter(q => q !== ti).flatMap(q => (this.ffa ? [-14, 0, 16] : [-30, -14, 0, 16, 30]).map(x => at(q, x)));
      this.peeks[ti] = [...seen].filter(c => {
        if ([c.z, -c.z, c.x, -c.x][ti] - D > 30) return false; let up = 0;
        for (const a of aims) { if (this.clear({ x: c.x, y: c.y + .9, z: c.z }, a)) return false; if (this.clear({ x: c.x, y: c.y + 1.6, z: c.z }, a)) up++; }
        return up >= 3;
      });
    }
  },
  cellAt(ti, p) {
    const g = this.grid[ti], i = Math.floor((p.x - g.X0) / g.C), j = Math.floor((p.z - g.Z0) / g.C); let best = null, bd = 9;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const c = i + a >= 0 && i + a < g.NX && j + b >= 0 && j + b < g.NZ ? g.cells[(j + b) * g.NX + i + a] : null; if (c) { const d = Math.hypot(c.x - p.x, c.z - p.z) + Math.abs(c.y - p.y) * 2; if (d < bd) { bd = d; best = c; } } }
    return best;
  },
  path(ti, from, to) {
    const a = this.cellAt(ti, from); if (!a || !to) return null; const prev = new Map([[a, null]]), q = [a];
    for (let k = 0; k < q.length; k++) { const c = q[k]; if (c === to) { const p = []; for (let n = c; n; n = prev.get(n)) p.unshift(n); return p; } for (const n of c.nb) if (!prev.has(n)) { prev.set(n, c); q.push(n); } }
    return null;
  },
};
function pick2(R, a) { return a[Math.floor(R() * a.length)]; }
