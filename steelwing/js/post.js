// What happens to the picture after it is drawn: bright things spill light around them, and each stage has its own colours.
import * as THREE from 'three';
const V = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
// dark, light: tint of the shadows and of the lights; sat: colour strength; con: contrast; glow: how much light spills; vig: dark corners
const l = (dark, light, sat, con, glow, vig = .3) => ({ dark: new THREE.Color(...dark), light: new THREE.Color(...light), sat, con, glow, vig });
export const LOOKS = [
  l([-.02, .004, .04], [.035, .014, -.025], 1.12, .45, .95, .36),      // wasteland: cool steel, warm lamps
  l([-.02, .004, .03], [.045, .01, -.03], 1, .6, 1.05, .46), // the harbour: cold sea, torchlight
  l([.03, -.018, .014], [.04, -.004, -.02], 1.12, .55, 1.05, .5),  // the demon king's castle: wine red
  l([.01, -.02, .06], [.03, .0, .02], 1.15, .5, 1.1, .44), // the tower: violet and gold
  l([-.05, .01, .035], [.02, .012, -.02], .9, .6, 1, .5), // scrapyard: wet teal and rust
  l([-.04, .02, .04], [-.02, .03, .0], 1.1, .55, .95, .48), // the sunken temple: green water
  l([-.03, -.004, .07], [-.075, -.03, .0], 1.2, .5, .5, .42),     // ice cave: blue
  l([.0, -.004, .04], [-.01, .01, .01], .95, .6, 1.1, .54), // the wood: moonlight
  l([.0, -.02, -.01], [.035, .004, -.035], 1.15, .7, 1.25, .5), // volcano: burnt orange
  l([-.02, -.01, .05], [.0, -.02, -.05], 1.2, .4, .3, .26), // ruins in the clouds: clear and bright
  l([.0, -.01, .03], [.02, .0, .01], 1.18, .38, .6, .28), // toy factory: candy
  l([-.02, .0, .03], [.02, .01, -.03], 1.15, .36, .4, .22), // the beach: noon
  l([.0, -.018, .035], [.04, .006, -.03], 1.1, .58, 1.2, .5), // the end of the world: embers under a dead sun
  l([-.03, .02, .01], [-.01, .03, -.01], 1, .6, 1.05, .52), // the drowned chapel: sick green
  l([-.03, .01, .02], [-.01, .03, -.01], 1.15, .6, 1.2, .46), // poison basin
  l([.02, -.01, .02], [.02, -.01, .0], .95, .6, 1.1, .54), // spider nest
  l([.02, -.02, .04], [.03, -.005, .01], 1.12, .52, 1.1, .46), // the altar of hands
  l([.0, -.015, .05], [.01, -.01, .02], 1.02, .56, 1, .46), // crow castle
  l([-.005, -.015, .04], [.03, .01, -.02], 1, .64, 1.2, .54), // the dark palace: violet and gold
  l([.012, -.022, .05], [.03, -.004, .012], 1.1, .56, 1.05, .48), // the amethyst keep: purple stone, gold light
];
export class Post {
  constructor(r) {
    this.r = r; this.on = 2; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const rt = (o = {}) => { const t = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, ...o }); t.texture.generateMipmaps = false; return t; };
    // The scene is drawn exactly as it would be on the page (already in screen colours), so nothing shifts when this is off.
    this.a = rt({ depthBuffer: true, samples: 4 }); this.a.isXRRenderTarget = true; this.a.texture.colorSpace = THREE.SRGBColorSpace; this.a.texture.internalFormat = 'RGBA8';
    this.b = [rt(), rt()]; this.c = [rt(), rt()]; const M = (uniforms, f) => new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader: 'varying vec2 u; uniform sampler2D t; ' + f, depthTest: false, depthWrite: false, toneMapped: false });
    this.pick = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform vec2 d; vec3 g(vec2 o){ vec3 c=texture2D(t,u+o*d).rgb; float m=max(c.r,max(c.g,c.b)), n=min(c.r,min(c.g,c.b)), s=(m-n)/(m+.001); return c*smoothstep(.6,.96,m)*(.12+.88*smoothstep(.22,.62,s))+c*smoothstep(.96,1.,n)*.5; }
      void main(){ gl_FragColor=vec4((g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.25,1.); }`);
    this.blur = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform vec2 d; void main(){ vec3 c=texture2D(t,u).rgb*.227; c+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.3162; c+=(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }');
    this.mix = M({ t: { value: null }, t1: { value: null }, t2: { value: null }, glow: { value: 1 }, dark: { value: new THREE.Color() }, light: { value: new THREE.Color() }, k: { value: new THREE.Vector3(1, .3, .3) } }, `uniform sampler2D t1,t2; uniform float glow; uniform vec3 dark,light,k;
      void main(){ vec3 c=texture2D(t,u).rgb; if(glow>0.){ vec3 b=(texture2D(t1,u).rgb*.55+texture2D(t2,u).rgb*.75)*glow; c+=b*(1.-c*.65); }
        c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),k.y); float y=dot(c,vec3(.3,.59,.11)); c=mix(vec3(y),c,k.x); c+=dark*(1.-y)*(1.-y)+light*smoothstep(.15,.9,y);
        vec2 q=u-.5; c*=1.-k.z*smoothstep(.18,.62,dot(q,q)*1.25); gl_FragColor=vec4(c,1.); }`);
  }
  size(w, h) { w = Math.max(4, w | 0); h = Math.max(4, h | 0); this.a.setSize(w, h); for (const t of this.b) t.setSize(w >> 2, h >> 2); for (const t of this.c) t.setSize(w >> 4, h >> 4); }
  look(i) { const L = LOOKS[i], u = this.mix.uniforms; u.dark.value.copy(L.dark); u.light.value.copy(L.light); u.k.value.set(L.sat, L.con, L.vig); this.glow = L.glow; }
  pass(m, from, to, x = 0, y = 0) { m.uniforms.t.value = from.texture; m.uniforms.d?.value.set(x / from.width, y / from.height); this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r; if (!this.on) { r.setRenderTarget(null); r.render(scene, cam); return; }
    r.setRenderTarget(this.a); r.render(scene, cam); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const [b, b2] = this.b, [c, c2] = this.c, m = this.mix.uniforms;
    if (this.on > 1) { this.pass(this.pick, this.a, b, 1, 1); this.pass(this.blur, b, b2, 1, 0); this.pass(this.blur, b2, b, 0, 1); this.pass(this.blur, b, c, 2, 0); this.pass(this.blur, c, c2, 0, 1.3); this.pass(this.blur, c2, c, 1.3, 0); m.t1.value = b.texture; m.t2.value = c.texture; m.glow.value = this.glow; } else m.glow.value = 0;
    this.pass(this.mix, this.a, null); r.shadowMap.autoUpdate = sh;
  }
}
