// Particles, slash arcs, warning decals, shots: everything that glows.
import * as THREE from 'three';
function art() { // the pictures used by impact()
  const C = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; return t; };
  const glow = (x, s, a) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.35, `rgba(255,255,255,${a * .4})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-s, -s, s * 2, s * 2); };
  return {
    star: C(256, 256, x => { x.translate(128, 128); glow(x, 70, .9); x.fillStyle = '#fff'; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + Math.sin(i * 7) * .2, l = 50 + Math.abs(Math.sin(i * 3.7)) * 76, w = .09 + Math.abs(Math.cos(i * 5)) * .07; x.globalAlpha = .9; x.beginPath(); x.moveTo(Math.cos(a) * l, Math.sin(a) * l); x.lineTo(Math.cos(a + w * 2.2) * 24, Math.sin(a + w * 2.2) * 24); x.lineTo(Math.cos(a - w * 2.2) * 24, Math.sin(a - w * 2.2) * 24); x.fill(); } }),
    ring: C(256, 256, x => { x.translate(128, 128); const g = x.createRadialGradient(0, 0, 70, 0, 0, 126); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.62, 'rgba(255,255,255,.25)'); g.addColorStop(.86, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 127, 0, 7); x.fill(); }),
    line: C(256, 32, x => { const g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 16); x.quadraticCurveTo(128, -6, 256, 16); x.quadraticCurveTo(128, 38, 0, 16); x.fill(); }),
    glow: C(128, 128, x => { x.translate(64, 64); glow(x, 64, 1); }),
    crack: C(256, 256, x => { x.translate(128, 128); x.strokeStyle = '#fff'; x.lineCap = 'round'; for (let i = 0; i < 9; i++) { let a = i / 9 * 6.283 + Math.random() * .4, r = 8, px = Math.cos(a) * r, py = Math.sin(a) * r; const n = 4 + Math.random() * 4; for (let k = 0; k < n; k++) { a += (Math.random() - .5) * .7; const nx = px + Math.cos(a) * 17, ny = py + Math.sin(a) * 17; x.lineWidth = 7 * (1 - k / n) + 1; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); px = nx; py = ny; } } }),
  };
}
export class FX {
  constructor(scene) {
    this.scene = scene; this.live = [];
    const N = this.N = 800, g = new THREE.BufferGeometry();
    this.p = new Float32Array(N * 3); this.c = new Float32Array(N * 4); this.z = new Float32Array(N);
    this.q = Array.from({ length: N }, () => ({ t: 0, T: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, s: 1, r: 1, gg: 1, b: 1 })); this.k = 0;
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('sz', new THREE.BufferAttribute(this.z, 1));
    this.pm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec4 col; attribute float sz; varying vec4 c; uniform float h; void main(){ c=col; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=sz*h/-m.z; }',
      fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.0,d); gl_FragColor=vec4(c.rgb*(a*a*1.6+step(d,.3)*.5),c.a*a); }',
    });
    this.pts = new THREE.Points(g, this.pm); this.pts.frustumCulled = false; scene.add(this.pts);
    this.geo = { ring: new THREE.PlaneGeometry(2, 2), box: new THREE.PlaneGeometry(1, 1), ball: new THREE.IcosahedronGeometry(1, 2), spike: new THREE.ConeGeometry(1, 1, 7).translate(0, .5, 0), cyl: new THREE.CylinderGeometry(1, 1, 1, 14, 1, true) };
    this.geo.ring.rotateX(-Math.PI / 2); this.geo.box.rotateX(-Math.PI / 2); this.geo.cyl.rotateX(Math.PI / 2); this.geo.cyl.translate(0, 0, .5);
    this.streaks(); this.tex = art();
    // slash: a fan whose uv.x runs along the swing and uv.y from the inner to the outer edge
    const pos = [], uv = [], ix = [], n = 26; for (let i = 0; i <= n; i++) for (let j = 0; j < 2; j++) { const a = i / n, t = (a - .5) * 2.7, r = j ? 1 : .36; pos.push(Math.sin(t) * r, 0, Math.cos(t) * r); uv.push(a, j); if (i < n && !j) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const s = this.geo.slash = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); s.setIndex(ix);
  }
  clear() { for (const l of this.live) this.scene.remove(l.m); this.live.length = 0; for (const q of this.q) q.t = 0; for (const q of this.sq) q.t = 0; }
  spark(x, y, z, o = {}) {
    const q = this.q[this.k = (this.k + 1) % this.N], c = o.c ?? 0x66ddff, v = o.v ?? 4, a = Math.random() * 6.283, e = (Math.random() - .25) * 1.6;
    q.x = x; q.y = y; q.z = z; q.vx = Math.cos(a) * v * Math.random() + (o.dx || 0); q.vz = Math.sin(a) * v * Math.random() + (o.dz || 0); q.vy = e * v * .7 + (o.up || 0);
    q.g = o.g ?? 6; q.T = q.t = (o.t ?? .5) * (.6 + Math.random() * .6); q.s = (o.s ?? .22) * (.6 + Math.random() * .8); q.r = (c >> 16) / 255; q.gg = (c >> 8 & 255) / 255; q.b = (c & 255) / 255;
  }
  // streaks: thin darts of light that stretch along their flight
  streaks() {
    const N = this.SN = 170, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); g.instanceCount = N; this.sk = 0; this.sq = Array.from({ length: N }, () => ({ t: 0, T: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 1, w: .1, r: 1, g: 1, b: 1 }));
    const A = this.sa = { aP: new Float32Array(N * 3), aV: new Float32Array(N * 3), aC: new Float32Array(N * 4), aS: new Float32Array(N * 2) }; for (const [k, v] of Object.entries(A)) g.setAttribute(k, new THREE.InstancedBufferAttribute(v, v.length / N));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec3 aP,aV; attribute vec4 aC; attribute vec2 aS; varying vec2 u; varying vec4 c; void main(){ u=uv; c=aC; vec4 m=modelViewMatrix*vec4(aP,1.); vec2 d=normalize((modelViewMatrix*vec4(aV,0.)).xy+vec2(1e-4)); m.xy+=d*position.x*aS.x+vec2(-d.y,d.x)*position.y*aS.y; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec2 u; varying vec4 c; void main(){ float y=1.-abs(u.y*2.-1.); float a=smoothstep(0.,.9,u.x)*smoothstep(1.,.92,u.x)*y; gl_FragColor=vec4(mix(c.rgb,vec3(1.),y*y*.8)*1.6,a*c.a); }' })); m.frustumCulled = false; this.scene.add(m); this.sm = m;
  }
  dart(x, y, z, vx, vy, vz, c, l = 1.1, w = .11, T = .3) { const q = this.sq[this.sk = (this.sk + 1) % this.SN]; Object.assign(q, { x, y, z, vx, vy, vz, l, w, r: (c >> 16) / 255, g: (c >> 8 & 255) / 255, b: (c & 255) / 255 }); q.t = q.T = T * (.7 + Math.random() * .6); }
  card(map, x, y, z, c, s0, s1, T, o = {}) { // a picture that always faces the camera and grows as it fades
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: !o.top, fog: false, rotation: o.r ?? Math.random() * 6.28 })), a = o.a ?? 1, q = o.q ?? 1; m.position.set(x, y, z); this.add(m, T, k => { const e = 1 - (1 - k) ** 3, s = s0 + (s1 - s0) * e; m.scale.set(s, s * q * (o.thin ? 1 - k * .8 : 1), 1); m.material.opacity = a * (1 - k) ** 1.4; }); return m;
  }
  impact(x, y, z, c, big, kx = 0, kz = 0) { // what a landed blow looks like
    const R = Math.random, t = this.tex, k = big ? 1.75 : 1; this.card(t.star, x, y, z, 0xffffff, .5 * k, 1.7 * k, big ? .18 : .13, { top: 1, a: .85 }); this.card(t.star, x, y, z, c, .9 * k, 3.5 * k, big ? .32 : .22, { top: 1, a: .9 }); this.card(t.ring, x, y, z, c, .4 * k, 2.9 * k, big ? .36 : .25, { top: 1, a: .85 }); const r = R() * 3.14; this.card(t.line, x, y, z, 0xffffff, 2.2 * k, 4.6 * k, big ? .24 : .17, { top: 1, r, q: .13, thin: 1 }); if (big) this.card(t.line, x, y, z, c, 2.6 * k, 5.2 * k, .28, { top: 1, r: r + 1.5, q: .12, thin: 1 });
    for (let i = 0, n = big ? 18 : 8; i < n; i++) { const a = R() * 6.28, v = (big ? 11 : 8) * (.5 + R()); this.dart(x, y, z, Math.cos(a) * v + kx * 7, (R() - .25) * v, Math.sin(a) * v + kz * 7, i % 3 ? c : 0xfff2c8, (big ? 1.5 : 1) * (.6 + R() * .7), big ? .15 : .11, big ? .36 : .27); } this.burst(x, y, z, big ? 20 : 8, { c, v: big ? 9 : 6, s: big ? .36 : .28, dx: kx * 3, dz: kz * 3 }); if (big) { this.burst(x, y, z, 8, { c: 0xffe9b0, v: 6, up: 4, s: .3, t: .8 }); this.crack(x, z, c, 1.9); this.ring(x, z, 3, c, .4); }
  }
  crack(x, z, c, r) { this.onCrack?.(x, z, c, r); for (const [col, b, T, o] of [[0x120c0a, THREE.NormalBlending, 1.3, .75], [c, THREE.AdditiveBlending, .5, 1]]) { const m = new THREE.Mesh(this.geo.ring, new THREE.MeshBasicMaterial({ map: this.tex.crack, color: col, transparent: true, blending: b, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.position.set(x, .035, z); m.rotation.y = this.cr = Math.random() * 6.28; m.scale.set(r, 1, r); this.add(m, T, k => { m.material.opacity = o * (1 - k ** 2); }); } }
  boom(x, y, z, c, s = 1) { // something big falls apart
    this.card(this.tex.glow, x, y, z, 0xffffff, 1.5 * s, 5 * s, .28, { top: 1, a: .9 }); this.card(this.tex.glow, x, y, z, c, 2 * s, 7 * s, .5, { top: 1, a: .8 }); this.card(this.tex.ring, x, y, z, c, .6 * s, 6 * s, .45, { top: 1 }); this.ring(x, z, 4.2 * s, c, .5); this.crack(x, z, c, 2 * s); for (let i = 0; i < 20; i++) { const a = Math.random() * 6.28, v = 8 + Math.random() * 9; this.dart(x, y, z, Math.cos(a) * v, Math.random() * 9 - 1, Math.sin(a) * v, i % 2 ? c : 0xffe2a0, 1.6, .16, .45); } this.burst(x, y, z, 26, { c, v: 9, up: 3, s: .45, t: .8 });
  }
  pillar(x, z, c, h = 3) { const g = new THREE.Group(); for (const [w, col, o] of [[.62, c, .75], [.3, 0xffffff, .95]]) { const m = new THREE.Mesh(this.geo.spike, this.glowMat(col, o)); m.scale.set(w, h, w); m.rotation.y = Math.random() * 3; g.add(m); } g.position.set(x, 0, z); this.add(g, .5, k => { const s = k < .2 ? k / .2 : 1; g.scale.set(1 - k * .5, s, 1 - k * .5); g.children.forEach((m, i) => { m.material.opacity = (i ? .95 : .75) * (1 - k ** 2); }); }); this.ring(x, z, 1.7, c, .35); }
  row(x, z, a, L, c, spikes) { const n = spikes || 5; for (let j = 0; j < n; j++) { const q = (j + .5) * L / n, X = x + Math.sin(a) * q, Z = z + Math.cos(a) * q; if (spikes) this.pillar(X, Z, c, 2.4); else this.zap(X, Z, c); } }
  zap(x, z, c) { const p = []; for (let i = 0; i < 7; i++) p.push(new THREE.Vector3(x + (i ? (Math.random() - .5) * 1.1 : 0), i * 1.5, z + (i ? (Math.random() - .5) * 1.1 : 0))); const cv = new THREE.CatmullRomCurve3(p, false, 'catmullrom', .1), g = new THREE.Group(); for (const [r, col, o] of [[.2, c, .6], [.07, 0xffffff, 1]]) g.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 12, r, 4), this.glowMat(col, o))); this.add(g, .24, k => { g.visible = Math.random() > k * .7; g.children.forEach((m, i) => { m.material.opacity = (i ? 1 : .6) * (1 - k); }); }, () => g.children.forEach(m => m.geometry.dispose())); this.card(this.tex.glow, x, .4, z, c, 1, 3.4, .25); this.burst(x, .2, z, 7, { c, v: 6, up: 2 }); }
  burst(x, y, z, n, o) { for (let i = 0; i < n; i++) this.spark(x, y, z, o); }
  add(m, T, f, end) { const l = { m, t: 0, T, f, end }; this.scene.add(m); this.live.push(l); return l; }
  kill(l) { const i = this.live.indexOf(l); if (i >= 0) { this.live.splice(i, 1); this.scene.remove(l.m); l.m.material?.dispose?.(); } }
  slash(x, y, z, yaw, reach, dir, tilt, color, T = .2) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(color) }, d: { value: dir } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 u; uniform float k,d; uniform vec3 c; void main(){ float x=d>0.?u.x:1.-u.x; float h=k*1.7; float b=smoothstep(h-.75,h,x)*step(x,h); float e=pow(u.y,2.2)*smoothstep(1.,.93,u.y); float a=b*e*(1.-k*k); gl_FragColor=vec4(mix(c,vec3(1.),pow(u.y,7.)*b)*1.5,a); }' });
    const m = new THREE.Mesh(this.geo.slash, mat); m.position.set(x, y, z); m.rotation.set(0, yaw, 0, 'YXZ'); m.rotateZ(tilt); m.scale.setScalar(reach); m.frustumCulled = false;
    const big = new THREE.Mesh(this.geo.slash, mat.clone()); big.material.uniforms.c.value.multiplyScalar(.55); big.scale.set(1.22, 1, 1.22); big.position.y = -.05; big.frustumCulled = false; m.add(big);
    this.add(m, T, (k) => { mat.uniforms.k.value = k; big.material.uniforms.k.value = Math.max(0, k - .08); });
  }
  decal(kind, color) {
    const circle = kind === 'circle', mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(color) }, o: { value: 1 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: circle
        ? 'varying vec2 u; uniform float k,o; uniform vec3 c; void main(){ float d=length(u); if(d>1.) discard; float e=smoothstep(.9,.95,d); float f=step(d,k); float r=smoothstep(.035,.0,abs(d-k)); gl_FragColor=vec4(c*(1.+r),o*(.16+.3*f+.6*e+.6*r)); }'
        : 'varying vec2 u; uniform float k,o; uniform vec3 c; void main(){ vec2 a=abs(u); float e=max(smoothstep(.86,.95,a.x),smoothstep(.985,.995,a.y)); float f=step(a.x,k); gl_FragColor=vec4(c,o*(.14+.3*f+.6*e)); }' });
    const m = new THREE.Mesh(circle ? this.geo.ring : this.geo.box, mat); m.position.y = .04; m.renderOrder = 2; return m;
  }
  warnCircle(x, z, r, T, color, done) { const m = this.decal('circle', color); m.position.x = x; m.position.z = z; m.scale.set(r, 1, r); return this.add(m, T, k => { m.material.uniforms.k.value = k; }, done); }
  warnLine(x, z, yaw, w, len, T, color, done) { const m = this.decal('box', color); m.position.x = x + Math.sin(yaw) * len / 2; m.position.z = z + Math.cos(yaw) * len / 2; m.rotation.y = yaw; m.scale.set(w, 1, len); m.userData.line = { x, z, yaw, w, len }; return this.add(m, T, k => { m.material.uniforms.k.value = k; }, done); }
  // night falls over the whole floor except for a few pools of light: p holds their centres, x and z in turn
  dusk(W, D, T, ...p) {
    const S = [0, 1, 2].map(i => new THREE.Vector2(p[i * 2] ?? 99, p[i * 2 + 1] ?? 99)), mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { k: { value: 0 }, S: { value: S } },
      vertexShader: 'varying vec2 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xz; gl_Position=projectionMatrix*viewMatrix*q; }',
      fragmentShader: 'varying vec2 w; uniform float k; uniform vec2 S[3]; void main(){ float d=min(min(distance(w,S[0]),distance(w,S[1])),distance(w,S[2])); float out1=smoothstep(1.72,1.78,d), ring=smoothstep(.14,.0,abs(d-1.75)); float wave=.5+.5*sin(d*3.-k*26.); vec3 c=mix(vec3(1.,.86,.5),mix(vec3(.16,.01,.02),vec3(.9,.16,.03),pow(k,3.)*.7+.16*wave),out1); gl_FragColor=vec4(mix(c,vec3(1.,.95,.7),ring),mix(.3,.35+.45*smoothstep(0.,.5,k),out1)+ring*.5); }' });
    const m = new THREE.Mesh(this.geo.box, mat); m.position.y = .035; m.scale.set(W + 1, 1, D + 1); m.renderOrder = 2; this.add(m, T, k => { mat.uniforms.k.value = k; }).warn = true;
    for (const s of S) if (s.x < 90) { const g = new THREE.Group(); for (const [r, o] of [[1.7, .16], [1.1, .16]]) { const c = new THREE.Mesh(this.geo.cyl, this.glowMat(0xffd88a, o)); c.rotation.x = Math.PI / 2; c.scale.set(r, r, 9); c.position.y = 4.5; g.add(c); } g.position.set(s.x, 0, s.y); this.add(g, T, k => { const a = Math.min(1, k * 6); g.scale.set(a, 1, a); }).warn = true; }
  }
  calm() { for (const l of this.live) if (l.warn || l.m.material?.uniforms?.o) l.t = l.T; } // every warning on the floor goes out at once
  ring(x, z, r, color, T = .4, y = .06) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float k; uniform vec3 c; void main(){ float d=length(u); float a=smoothstep(.0,.3,d)*smoothstep(1.,.86,d); gl_FragColor=vec4(c*1.5,a*(1.-k)*.9*pow(d,3.)); }' });
    const m = new THREE.Mesh(this.geo.ring, mat); m.position.set(x, y, z); this.add(m, T, k => { const s = r * (1 - (1 - k) ** 3); m.scale.set(s, 1, s); });
  }
  glowMat(color, op = 1) { return new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }); }
  beam(x, y, z, yaw, w, len, color, T) {
    const g = new THREE.Group(); [[1, color, .5], [.62, color, .8], [.3, 0xffffff, 1]].forEach(([s, c, o]) => { const m = new THREE.Mesh(this.geo.cyl, this.glowMat(c, o)); m.scale.set(w * s, w * s, len); g.add(m); });
    g.position.set(x, y, z); g.rotation.y = yaw; this.add(g, T, k => { const a = Math.sin(Math.min(1, k * 1.25 + .2) * Math.PI); g.children.forEach((m, i) => { m.scale.x = m.scale.y = w * [1, .62, .3][i] * Math.max(.02, a); m.rotation.z += .4; }); }); return g;
  }
  ghost(ch, color) { // after-image: the same meshes, flat and fading
    const g = new THREE.Group(), mat = this.glowMat(color, .35); ch.root.updateMatrixWorld(true);
    ch.root.traverse(o => { if (o.isMesh && o.castShadow && o.visible) { const m = new THREE.Mesh(o.geometry, mat); m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); g.add(m); } });
    this.add(g, .28, k => { mat.opacity = .35 * (1 - k); });
  }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) { const l = this.live[i]; l.t += dt; const k = Math.min(1, l.t / l.T); l.f?.(k, dt, l.m); if (k >= 1) { this.kill(l); l.end?.(); } }
    const { p, c, z, q } = this; for (let i = 0; i < this.N; i++) { const a = q[i]; if (a.t > 0) { a.t -= dt; a.vy -= a.g * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; if (a.y < .05) { a.y = .05; a.vy *= -.4; } const k = Math.max(0, a.t / a.T); p[i * 3] = a.x; p[i * 3 + 1] = a.y; p[i * 3 + 2] = a.z; c[i * 4] = a.r; c[i * 4 + 1] = a.gg; c[i * 4 + 2] = a.b; c[i * 4 + 3] = k; z[i] = a.s * (.4 + .6 * k); } else z[i] = 0; }
    { const { aP, aV, aC, aS } = this.sa, n = this.SN; for (let i = 0; i < n; i++) { const a = this.sq[i]; if (a.t <= 0) { aS[i * 2] = 0; continue; } a.t -= dt; a.vx *= 1 - dt * 4; a.vz *= 1 - dt * 4; a.vy -= 14 * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; const k = Math.max(0, a.t / a.T); aP[i * 3] = a.x; aP[i * 3 + 1] = a.y; aP[i * 3 + 2] = a.z; aV[i * 3] = a.vx; aV[i * 3 + 1] = a.vy; aV[i * 3 + 2] = a.vz; aC[i * 4] = a.r; aC[i * 4 + 1] = a.g; aC[i * 4 + 2] = a.b; aC[i * 4 + 3] = Math.min(1, k * 2); aS[i * 2] = a.l * (.4 + .6 * k); aS[i * 2 + 1] = a.w; } const q = this.sm.geometry.attributes; q.aP.needsUpdate = q.aV.needsUpdate = q.aC.needsUpdate = q.aS.needsUpdate = true; }
    const at = this.pts.geometry.attributes; at.position.needsUpdate = at.col.needsUpdate = at.sz.needsUpdate = true;
  }
}
