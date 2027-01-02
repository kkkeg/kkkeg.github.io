// Rain, snow, embers, dust and the mist along the floor. Everything moves on the graphics chip: one draw call each.
import * as THREE from 'three';
// n: how many; v: speed; c: colour; s: size (w, l: width and length when it is a streak); wob: how much it wanders; add: glows
const KIND = {
  dust: { n: 90, v: [.25, -.06, .12], c: 0xe8dcc8, s: .065, wob: .5, a: .5 },
  bubble: { n: 80, v: [.05, .9, 0], c: 0x9ff4ff, s: .09, wob: .5, a: .5, add: 1, hollow: 1 },
  ash: { n: 130, v: [.35, .55, .1], c: 0xff5a34, s: .085, wob: .9, a: .9, add: 1, blink: 1 },
  ember: { n: 190, v: [.5, 1.5, -.1], c: 0xff8a30, s: .095, wob: 1.1, a: 1, add: 1, blink: 1 },
  rain: { n: 340, v: [-3.2, -17, 1.2], c: 0xb8d4e6, w: .026, l: 1.15, a: .62, splash: 0xbfdcec },
  snow: { n: 280, v: [.5, -1.15, .25], c: 0xffffff, s: .1, wob: .9, a: .9 },
  petal: { n: 90, v: [1.7, -.3, .7], c: 0xfff4d0, s: .09, wob: 1, a: .8 },
  gale: { n: 170, v: [11, -3, 4], c: 0xcfe4ff, w: .026, l: 1.5, a: .5 },
};
// per stage and room: what falls, and the mist's colour and thickness
const SKY = [
  [['dust', 0x9fb4c4, .5], ['dust', 0xa79fd0, .5], ['bubble', 0x6fd0c8, .42], ['ash', 0xa03a30, .5]],
  Array(4).fill(['rain', 0x8fa8b8, .66]), Array(4).fill(['ash', 0xa05070, .6]), Array(4).fill(['dust', 0x8a70d0, .5]), Array(4).fill(['rain', 0x8fa4a8, .55]), Array(4).fill(['bubble', 0x5ab8b0, .5]), Array(4).fill(['snow', 0xd6f0ff, .62]), Array(4).fill(['dust', 0x8f9ab8, .8]), Array(4).fill(['ember', 0x6a2c24, .5]), [...Array(3).fill(['petal', 0xffffff, .55]), ['gale', 0x9fb4f0, .55]],
  ...[['petal', 0xffc8e0, .4], ['petal', 0xe8f8ff, .35], ['ember', 0x7a3040, .5], ['bubble', 0x4aa078, .6], ['ember', 0x3a8a5a, .6], ['dust', 0x9a7088, .7], ['ash', 0xa050a0, .55], ['gale', 0x7a60a8, .6], ['ash', 0x6a50a0, .6], ['dust', 0x7a50b8, .6]].map(q => Array(4).fill(q)),
];
const raw = h => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace); // these shaders write screen colours directly
const B = 'vec3(28.,10.,28.)';
function noise() { // soft clouds that repeat without a seam
  const N = 128, d = new Uint8Array(N * N * 4), L = [4, 8, 16].map(n => [n, Array.from({ length: n * n }, () => Math.random())]), e = t => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = .55; for (const [n, g] of L) { const X = x / N * n, Y = y / N * n, i = X | 0, j = Y | 0, p = e(X - i), q = e(Y - j), G = (u, v) => g[(v % n) * n + u % n]; s += a * ((G(i, j) * (1 - p) + G(i + 1, j) * p) * (1 - q) + (G(i, j + 1) * (1 - p) + G(i + 1, j + 1) * p) * q); a *= .5; } const o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = s * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.userData.keep = true; t.needsUpdate = true; return t;
}
export class Weather {
  constructor(scene, calm) {
    this.scene = scene; this.calm = calm; this.g = new THREE.Group(); scene.add(this.g); this.u = { T: { value: 0 }, C: { value: new THREE.Vector3() }, H: { value: new THREE.Vector4() } }; this.map = noise();
    const N = 340, g = this.geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('sd', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, Math.random), 4)); this.floor = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  }
  set(stage, room, W, D) {
    for (const m of [...this.g.children]) { this.g.remove(m); m.material.dispose(); if (m.geometry !== this.floor) m.geometry.dispose(); } const [kind, mist, thick] = SKY[stage][room], K = KIND[kind], u = this.u; this.kind = kind;
    const add = (geo, n, o, vs, fs, order) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...u, ...o }, vertexShader: 'varying vec2 u; varying float a; uniform float T; uniform vec3 C; ' + vs, fragmentShader: 'varying vec2 u; varying float a; uniform float T; ' + fs })); m.frustumCulled = false; m.renderOrder = order; if (n) m.onBeforeRender = () => { geo.instanceCount = n; }; this.g.add(m); return m; };
    if (!this.calm) {
      const streak = !!K.l, m = add(this.geo.clone(), 0, { v: { value: new THREE.Vector3(...K.v) }, c: { value: raw(K.c) }, s: { value: new THREE.Vector2(K.w || K.s, K.l || K.s) }, q: { value: new THREE.Vector4(K.wob || 0, K.a, K.blink || 0, K.hollow || 0) } },
        `attribute vec4 sd; uniform vec3 v; uniform vec2 s; uniform vec4 q;
        void main(){ u=uv*2.-1.; vec3 b=${B}, k=v*(.7+.6*sd.w), w=vec3(sin(T*(.6+sd.x)+sd.y*40.),sin(T*(.9+sd.z)+sd.x*40.)*.5,cos(T*(.7+sd.y)+sd.z*40.))*q.x; vec3 p=mod(sd.xyz*b+k*T+w-C,b); vec2 e=min(p.xz,b.xz-p.xz); p+=C; p.xz-=b.xz*.5; p.y-=C.y;
        vec4 m=viewMatrix*vec4(p,1.); ${streak ? 'vec2 d=normalize((viewMatrix*vec4(k,0.)).xy+vec2(1e-4)); m.xy+=d*position.x*s.y+vec2(-d.y,d.x)*position.y*s.x;' : 'm.xy+=position.xy*s.x*2.*(.6+.8*sd.w);'}
        a=q.y*smoothstep(0.,2.5,min(e.x,e.y))*smoothstep(1.5,5.,-m.z)*mix(1.,.35+.65*sin(T*(3.+sd.x*5.)+sd.y*30.),q.z); gl_Position=projectionMatrix*m; }`,
        `uniform vec3 c; uniform vec4 q; void main(){ ${streak ? 'float f=(1.-abs(u.y))*(1.-abs(u.x));' : 'float d=length(u), f=mix(smoothstep(1.,.15,d),smoothstep(1.,.9,d)*smoothstep(.55,.95,d),q.w);'} gl_FragColor=vec4(c,a*f); }`, 3);
      m.geometry.instanceCount = K.n; if (K.add) m.material.blending = THREE.AdditiveBlending;
      if (K.splash) { const s = add(this.geo.clone(), 0, { c: { value: raw(K.splash) }, R: { value: new THREE.Vector2(W, D) } }, `attribute vec4 sd; uniform vec2 R; void main(){ u=uv*2.-1.; float n=T*(1.5+sd.w)+sd.z*9., i=floor(n), f=fract(n); vec2 h=fract(sin(vec2(dot(sd.xy,vec2(12.9,78.2))+i*.37,dot(sd.yx,vec2(39.3,11.1))+i*.71))*43758.5); float r=.06+.26*f; a=(1.-f)*.55; gl_Position=projectionMatrix*viewMatrix*vec4((h.x-.5)*R.x+position.x*r*2.,.05,(h.y-.5)*R.y+position.y*r*2.,1.); }`, 'uniform vec3 c; void main(){ float d=length(u); gl_FragColor=vec4(c,a*smoothstep(1.,.85,d)*smoothstep(.5,.85,d)); }', 1); s.geometry.instanceCount = 90; }
    }
    // mist: two thin sheets over the floor that part around the hero; drawn before the warning marks so it never hides them
    for (const [y, k, sp] of [[.16, 1, .03], [.55, .62, -.045]]) { const m = add(this.floor, 0, { n: { value: this.map }, c: { value: raw(mist) }, S: { value: new THREE.Vector4(W + 5, D + 5, y, thick * k) }, sp: { value: this.calm ? 0 : sp } },
      'varying vec2 w; uniform vec4 S; void main(){ u=uv*2.-1.; a=1.; w=vec2(position.x*S.x,position.z*S.y); gl_Position=projectionMatrix*viewMatrix*vec4(w.x,S.z,w.y,1.); }',
      `varying vec2 w; uniform sampler2D n; uniform vec3 c; uniform vec4 S,H; uniform float sp; void main(){ float t=T*sp, f=texture2D(n,w*.045+vec2(t,t*.4)).r*.62+texture2D(n,w*.11+vec2(-t*1.3,t)).r*.5; vec2 q=abs(u); float e=max(q.x,q.y), edge=smoothstep(.45,.95,e), k=smoothstep(.56,.84,f+edge*.16)*mix(.75,1.,edge)*smoothstep(1.,.9,e); float d=length(w-H.xy); k*=mix(.2,1.,smoothstep(.5,2.6+H.z,d)); gl_FragColor=vec4(c,k*S.w); }`, -1); m.userData.mist = true; }
  }
  update(t, p, sp) { const u = this.u; u.T.value = t % 3600; u.C.value.set(p.x, 0, p.z - 3); u.H.value.x = p.x; u.H.value.y = p.z; u.H.value.z += (Math.min(1.4, sp * .16) - u.H.value.z) * .1; }
}
