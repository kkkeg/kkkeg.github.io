// Characters: 3D meshes inflated from the four-view sheets, textured with the original art.
import * as THREE from 'three';
import { makeSun } from './sun.js';

const TW = 2048, TH = 1152;
const store = {};
export let meta = null;
const BUILT = { sun: makeSun }; // characters made of solids need no files
export const charReady = n => !!store[n] || !!BUILT[n];

async function bytes(url, tick) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tick(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
function image(blob) {
  return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('image')); im.src = URL.createObjectURL(blob); });
}
export async function loadChars(names, tick) {
  meta ||= JSON.parse(new TextDecoder().decode(await bytes('assets/models.json', tick)));
  await Promise.all(names.map(async n => {
    const [b64, img] = await Promise.all([bytes(`assets/${n}.mesh.json`, tick), bytes(`assets/${n}.webp`, tick)]);
    const raw = atob(JSON.parse(new TextDecoder().decode(b64))), bin = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
    const m = meta[n], im = await image(new Blob([img], { type: 'image/webp' }));
    const tex = new THREE.Texture(im);
    tex.flipY = false; tex.premultiplyAlpha = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
    const v = new Int16Array(bin.buffer, 0, m.nv * 4), nr = new Int8Array(bin.buffer, m.nv * 8, m.nv * 4), ix = new Uint16Array(bin.buffer, m.nv * 12, m.ni);
    const parts = m.parts.map(p => {
      const pos = new Float32Array(p.vn * 3), rest = new Float32Array(p.vn * 4), nor = new Float32Array(p.vn * 3);
      for (let i = 0; i < p.vn; i++) {
        const s = (p.v0 + i) * 4;
        for (let k = 0; k < 3; k++) { rest[i * 4 + k] = v[s + k] / 8; pos[i * 3 + k] = rest[i * 4 + k] - p.piv[k]; nor[i * 3 + k] = nr[s + k] / 127; }
        rest[i * 4 + 3] = v[s + 3];
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('rest', new THREE.BufferAttribute(rest, 4));
      g.setIndex(new THREE.BufferAttribute(ix.slice(p.i0, p.i0 + p.inn), 1));
      g.computeBoundingSphere();
      return { name: p.name, piv: new THREE.Vector3(...p.piv), geo: g };
    });
    store[n] = { m, tex, parts };
  }));
}

export function charMaterial(n, rim = 0x88bbff, rimPower = .55, gain = 1) {
  const { m, tex } = store[n];
  const mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
  const u = mat.userData.u = {
    uC: { value: new THREE.Vector4(...m.cx) }, uFoot: { value: m.foot }, uA: { value: new THREE.Vector4(...m.arm) }, uAk: { value: m.arm[4] }, uFlash: { value: 0 }, uFlashC: { value: new THREE.Color(1, 1, 1) },
    uRim: { value: new THREE.Color(rim).multiplyScalar(rimPower) }, uGlow: { value: 1 }, uDis: { value: 0 }, uGain: { value: gain }, uSw: { value: new THREE.Vector4() }, uCl: { value: new THREE.Vector4(0, 0, 0, 0) }, uDye: { value: new THREE.Vector4(1, 1, 1, 0) },
  };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 rest; varying vec4 vR; varying vec3 vO; uniform vec4 uSw,uCl;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rest; vO=normal; if(uCl.w>0.&&abs(rest.y-position.y-uCl.y)<1.){ float q=clamp((uCl.x-rest.y)/uCl.x,0.,1.); q*=q*uCl.w; float w=rest.x*.02+rest.y*.012; transformed.x+=q*(uSw.x+uCl.z*sin(uSw.w*3.1+w)); transformed.z+=q*(uSw.z+uCl.z*(.7*sin(uSw.w*2.6+w*1.7)+.4*sin(uSw.w*6.3-rest.y*.03+rest.x*.03))); transformed.y+=q*uSw.y; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vR; varying vec3 vO; uniform vec4 uC,uA; uniform float uAk,uFoot,uFlash,uGlow,uDis,uGain; uniform vec3 uRim,uFlashC; uniform vec4 uDye;`)
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
      vec4 art(float x,float y){ return texture2D(map, vec2(x/${TW}.,y/${TH}.)); }`)
      .replace('#include <map_fragment>', `
      vec3 on=normalize(vO); float vy=uFoot-vR.y;
      vec4 tf=art(uC.x+vR.x,vy);
      if(uDis>0.){ float q=fract(sin(dot(floor(vR.xyz/9.),vec3(12.9,78.2,37.7)))*43758.5); if(q<uDis) discard; }
      vec4 tb=art(uC.y-vR.x,vy);
      float su=uC.z-vR.z, sv=vy, sw=min(vR.w,1.);
      if(vR.w>1.5){ su=uA.z-(uA.x-vR.y)*uAk; sv=uA.w-(vR.z-uA.y); sw=1.6; }
      vec4 ts=art(on.x>0. ? su : uC.z+uC.w-su, sv);
      float hd=step(1.1,vR.w)*step(vR.w,1.4), k=mix(2.5,9.,hd); // a face takes each place from one drawing only
      float wf=pow(max(on.z,0.),k)+.02*step(0.,on.z)*(1.-.9*hd), wb=pow(max(-on.z,0.),k)+.02*step(on.z,0.)*(1.-.9*hd);
      float ws=pow(abs(on.x),k+.5)*sw*smoothstep(.5,.95,ts.a)*2.2;
      vec3 tx=(tf.rgb*wf+tb.rgb*wb+ts.rgb*ws)/(wf+wb+ws);
      if(uDye.w>0.){ float l=dot(tx,vec3(.3,.55,.15)); tx=mix(tx,mix(uDye.rgb*(.05+1.55*l),vec3(1.),smoothstep(.55,1.,l)*.75),uDye.w); }
      diffuseColor.rgb*=min(tx*uGain,vec3(1.));
      float mx=max(tx.r,max(tx.g,tx.b)), mn=min(tx.r,min(tx.g,tx.b));
      float glow=smoothstep(.55,.95,mx)*smoothstep(.6,.85,(mx-mn)/(mx+.001));`)
      .replace('#include <emissivemap_fragment>', `
      float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.2);
      totalEmissiveRadiance+=tx*glow*1.5*uGlow+uRim*fr;`)
      .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,uFlashC,uFlash);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'char';
  return mat;
}

const CLOTH = { mage: [430, 26, 1], hood: [430, 24, 1.35], flame: [470, 16, .8], king: [520, 18, .9], prophet: [400, 16, .9], seer: [420, 22, 1], witch: [420, 22, 1] }; // robes and coat tails: where the cloth begins, how much it ripples, how loose it is
const PARENT = { head: 'torso', armR: 'torso', armL: 'torso', foreR: 'armR', foreL: 'armL', shinR: 'thighR', shinL: 'thighL', hornR: 'torso', hornL: 'torso' };
export function makeChar(n, height, rim, rimPower, gain) {
  if (BUILT[n]) return BUILT[n](height, rim, rimPower);
  const { m, parts } = store[n], s = height / m.foot * 1.06;
  const mat = charMaterial(n, rim, rimPower, gain), root = new THREE.Group(), body = new THREE.Group(), J = { body };
  body.scale.setScalar(s); root.add(body);
  const piv = {};
  for (const p of parts) { piv[p.name] = p.piv; J[p.name] = new THREE.Group(); const me = new THREE.Mesh(p.geo, mat); me.castShadow = true; me.receiveShadow = false; J[p.name].add(me); J[p.name].userData.mesh = me; }
  for (const p of parts) {
    const par = PARENT[p.name], q = J[p.name]; q.position.copy(p.piv);
    if (par && J[par]) { q.position.sub(piv[par]); J[par].add(q); } else body.add(q);
    q.userData.home = q.position.clone();
  }
  const cl = CLOTH[n]; if (cl) mat.userData.u.uCl.value.set(cl[0], piv.torso.y, cl[1], cl[2]); return { root, body, J, mat, u: mat.userData.u, s, piv };
}
// Friends who picked the same hero each get a colour of their own; the first keeps the original.
const C = { red: ['빨강', 0xff4a3a], blue: ['파랑', 0x3d84ff], green: ['초록', 0x35d06a], violet: ['보라', 0xa866ff], gold: ['노랑', 0xffc02e] }, set = s => s.split(' ').map(k => ({ name: C[k][0], c: C[k][1] }));
const COOL = set('red green violet'), WARM = set('blue green violet'), DARK = set('green gold blue'), SETS = { flame: WARM, tree: WARM, viking: WARM, horned: WARM, beast: WARM, rust: WARM, mage: DARK, hood: DARK, crimson: WARM, titan: WARM, bolt: WARM, toy: WARM, duck: DARK, spider: DARK, tyrant: DARK, king: set('red green blue'), seer: DARK, witch: DARK, soldier: set('red blue violet'), ranger: set('red gold violet'), prophet: set('red blue violet'), robo: set('green violet gold'), sun: set('blue green violet') };
// what is not on screen gives its picture back to the graphics chip; it is sent again when needed
export function rest(keep) { for (const n in store) if (!keep.has(n)) store[n].tex.dispose(); }
// the fourth colour is worn by a boss that has awakened, and by whoever has beaten it in that state
const W = { ink: ['흑요석', 0x3a3650], silver: ['백은', 0xf2f8ff], teal: ['청록', 0x22e0cc], blood: ['진홍', 0xe01840], sunny: ['황금', 0xffc42a], frost: ['빙하', 0x86d2ff] }, WAKEN = { tree: 'silver', toy: 'ink', viking: 'teal', pup: 'blood', horned: 'frost', mage: 'ink', prophet: 'blood', rust: 'teal', chimera: 'sunny', shark: 'blood', spider: 'teal', tyrant: 'sunny', dragon: 'ink', seer: 'sunny', hood: 'blood', witch: 'silver', beast: 'frost', storm: 'ink', king: 'silver', sun: 'frost' }, AWAKE = Object.fromEntries(Object.entries(WAKEN).map(([k, w]) => [k, { name: '각성 ' + W[w][0], c: W[w][1] }]));
export const dyeOf = (id, i) => i === 4 ? AWAKE[id] || null : i > 0 && (SETS[id] || COOL)[i - 1] || null;
export function dye(h, i) { // h: a Hero; i: 0 for the original, 1 to 3, or 4 for an awakened boss
  const d = dyeOf(h.id, i); i = d ? i : 0; if ((h.skin || 0) === i) return; h.skin = i; const c = new THREE.Color(d ? d.c : 0xffffff); h.c.u.uDye.value.set(c.r, c.g, c.b, d ? i === 4 ? .9 : .78 : 0);
}
