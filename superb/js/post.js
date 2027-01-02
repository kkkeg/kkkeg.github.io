// The finished look of the screen. The scene is drawn into a picture with room for light brighter than white;
// then that light spills over (bloom), wet floors mirror what stands on them, and one film-like curve and
// colour mood per stage bring figures, effects and background together. Off on phones that cannot keep up.
const Post = (() => {
  const VS = `#version 300 es
  out vec2 T;void main(){T=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(T*2.-1.,0.,1.);}`;
  const DOWN = `#version 300 es
  precision highp float;in vec2 T;uniform sampler2D s;uniform vec2 px;uniform float cut;out vec4 O;
  vec3 g(vec2 d){vec3 c=min(texture(s,T+d*px).rgb,vec3(6.));if(cut>0.){float m=max(c.r,max(c.g,c.b)),k=clamp(m-cut+.15,0.,.3);k=k*k/.6;c*=max(k,m-cut)/max(m,.001);c/=1.+.25*m;}return c;}
  void main(){O=vec4((g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.25,1.);}`;
  const UP = `#version 300 es
  precision highp float;in vec2 T;uniform sampler2D s;uniform vec2 px;uniform float k;out vec4 O;
  vec3 g(float x,float y){return texture(s,T+vec2(x,y)*px).rgb;}
  void main(){O=vec4((g(0.,0.)*4.+(g(1.,0.)+g(-1.,0.)+g(0.,1.)+g(0.,-1.))*2.+g(1.,1.)+g(-1.,1.)+g(1.,-1.)+g(-1.,-1.))*k/16.,1.);}`;
  const LAST = `#version 300 es
  precision highp float;in vec2 T;uniform sampler2D s,b;uniform vec4 v,wet,lo,hi;uniform float glow,t,gain;out vec4 O;
  float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){
    vec3 c=texture(s,T).rgb,B=texture(b,T).rgb;float line=1.-v.w/v.y,d=(line-T.y)*v.y;
    if(wet.w>0.&&d>0.){
      float x=T.x*v.x-v.z,q=1./(1.+d*.006),r=n(vec2(x*.03*q,d*.11-t*1.1))-.5,r2=n(vec2(x*.011*q+t*.25,d*.05+t*.4))-.5;
      vec2 m=vec2(T.x+(r*10.+r2*16.)*min(1.,d*.03)/v.x,line+(d*1.75+r*9.)/v.y);
      vec3 f=texture(s,m).rgb*.5+(texture(s,m+vec2(1.5,5.)/v.xy).rgb+texture(s,m-vec2(1.5,-9.)/v.xy).rgb)*.25+texture(b,m).rgb*glow*1.4;
      float pool=smoothstep(.28,.62,n(vec2(x*.0052*q+3.,d*.021+7.))*.7+n(vec2(x*.019*q,d*.06))*.3);
      float a=wet.w*mix(.45,1.,pool)*smoothstep(0.,16.,d)*exp(-d*.003)*smoothstep(1.,.9,m.y);c=mix(c*(1.-.25*a),f*wet.rgb,min(1.,a*1.05));
    }
    c=(c+B*glow)*gain;
    float m=max(c.r,max(c.g,c.b)),k=m<.82?m:.82+.18*(1.-exp((.82-m)*5.));c*=k/max(m,.001);c=mix(c,vec3(k),smoothstep(.95,3.2,m)*.8);
    float l=dot(c,vec3(.3,.59,.11));c=max(vec3(0.),mix(vec3(l),c,lo.w));c*=mix(lo.rgb,hi.rgb,smoothstep(0.,.75,l));c=min(c,1.);c=mix(c,c*c*(3.-2.*c),hi.w);
    vec2 e=(T-.5)*vec2(1.,.92);c*=1.-.3*smoothstep(.26,.7,dot(e,e)*1.6);
    O=vec4(c+(h(gl_FragCoord.xy+fract(t)*61.)-.5)/200.,1.);}`;
  const P = { on: false, ok: false }; let gl, pr = {}, va, W = 0, H = 0, main = null, depth = null, mips = [], fmt;
  function target(w, h, z) {
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (z) { depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); }
    return { t, f, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  }
  function drop() { for (const q of [main, ...mips]) if (q) { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); } if (depth) gl.deleteRenderbuffer(depth); main = depth = null; mips = []; W = H = 0; }
  function size(w, h) {
    if (w === W && h === H) return true; drop(); main = target(w, h, 1); let ok = main.ok; for (let i = 0, a = w >> 2, b = h >> 2; i < 5 && Math.min(a, b) > 3; i++, a >>= 1, b >>= 1) { mips.push(target(a, b)); ok = ok && mips[i].ok; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); GL.back(); W = w; H = h; return ok && mips.length > 1;
  }
  P.setup = () => {
    gl = GL.raw(); P.ok = false; main = depth = null; mips = []; W = H = 0; if (!gl || !gl.v2) return false;
    const mk = (t, c) => { const s = gl.createShader(t); gl.shaderSource(s, c); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    try {
      for (const [k, c, U] of [['down', DOWN, ['px', 'cut']], ['up', UP, ['px', 'k']], ['last', LAST, ['b', 'v', 'wet', 'lo', 'hi', 'glow', 't', 'gain']]]) {
        const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, c)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); pr[k] = { p }; for (const u of U) pr[k][u] = gl.getUniformLocation(p, u);
      }
      gl.useProgram(pr.last.p); gl.uniform1i(pr.last.b, 1); va = gl.createVertexArray();
      const wide = gl.getExtension('EXT_color_buffer_float'), half = wide || gl.getExtension('EXT_color_buffer_half_float');
      for (const f of [wide && gl.R11F_G11F_B10F, half && gl.RGBA16F, gl.RGBA8]) if (f) { fmt = f; P.hdr = f !== gl.RGBA8; if (size(64, 64)) { P.ok = true; break; } }
    } catch (e) { console.warn('post', e.message); }
    if (gl) { drop(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); GL.back(); } return P.ok;
  };
  // Everything between begin and end lands in the picture instead of on the screen.
  P.begin = cv => { P.live = false; if (!P.on || !P.ok) return; if (!size(cv.width, cv.height)) { P.on = P.ok = false; drop(); return; } gl.bindFramebuffer(gl.FRAMEBUFFER, main.f); P.live = true; };
  P.fb = () => P.live ? main.f : null; // where the picture is being drawn
  const pass = (k, to, from) => { gl.useProgram(pr[k].p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H); gl.bindTexture(gl.TEXTURE_2D, from.t); return pr[k]; }, tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  P.end = (o = {}) => {
    if (!P.live) return; P.live = false; GL.flush(); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); gl.disable(gl.BLEND); gl.bindVertexArray(va); gl.activeTexture(gl.TEXTURE0);
    mips.forEach((m, i) => { const f = i ? mips[i - 1] : main, u = pass('down', m, f); gl.uniform2f(u.px, (i ? .5 : 1) / f.w, (i ? .5 : 1) / f.h); gl.uniform1f(u.cut, i ? 0 : P.hdr ? 1.02 : .86); tri(); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = mips.length - 1; i; i--) { const u = pass('up', mips[i - 1], mips[i]); gl.uniform2f(u.px, 1 / mips[i].w, 1 / mips[i].h); gl.uniform1f(u.k, .9); tri(); } gl.disable(gl.BLEND);
    const u = pass('last', null, main), w = o.wet || [1, 1, 1, 0], a = o.lo || [1, 1, 1, 1], b = o.hi || [1, 1, 1, 0]; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mips[0].t); gl.uniform4f(u.v, ...GL.box()); gl.uniform4f(u.wet, ...w); gl.uniform4f(u.lo, ...a); gl.uniform4f(u.hi, ...b); gl.uniform1f(u.glow, o.glow ?? .4); gl.uniform1f(u.gain, o.gain ?? 1.12); gl.uniform1f(u.t, (o.t || 0) % 600); tri();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); GL.back();
  };
  return P;
})();

// ---- Stages: floor, air, weather and colour mood ----
// wet: colour of the reflection and its strength. air: what drifts there. lo and hi: tint of dark and bright tones, with saturation and contrast.
const LOOK = {
  diner: { wet: [.95, .96, 1.08, .6], fog: [[.2, .22, .34], .05], air: { mote: .5 }, lo: [.95, .98, 1.1, 1.06], hi: [1.03, 1.002, .98, .22] },
  lake: { wet: [1, 1.02, .96, .1], fog: [[.7, .78, .8], .06], air: { petal: .8, mote: .6 }, lo: [.98, 1, 1.05, 1.06], hi: [1.02, 1.006, .98, .2] },
  cave: { wet: [.88, 1, 1.12, .5], fog: [[.16, .3, .36], .06], air: { mote: 1.2 }, lo: [.92, 1, 1.1, 1.06], hi: [1.01, 1.006, 1, .22] },
  city: { wet: [.9, .98, 1.08, .6], fog: [[.34, .4, .48], .08], air: { rain: .9, ember: .4 }, lo: [.93, 1, 1.1, 1.1], hi: [1.03, 1.004, 0.975, .24] },
  bamboo: { fog: [[.42, .5, .46], .05], air: { mote: 1.3, leaf: 1 }, lo: [.94, .99, 1.07, 1.08], hi: [1.04, 1.004, 0.96, .22] },
  desert: { fog: [[.56, .46, .36], .07], air: { dust: .6, ember: .3 }, lo: [.96, .97, 1.1, 1.1], hi: [1.036, 1.005, 0.955, .22] },
  snow: { wet: [.95, 1, 1.08, .3], fog: [[.56, .62, .74], .07], air: { snow: 1.5 }, lo: [.94, .98, 1.12, 1.08], hi: [1.03, 1.004, 0.97, .22] },
  throne: { wet: [1.04, .98, .92, .45], fog: [[.38, .36, .34], .07], air: { ember: .6, shaft: .7, mote: .5 }, lo: [.95, .98, 1.1, 1.1], hi: [1.036, 1, 0.96, .24] },
  beach: { wet: [1.02, .94, .86, .62], fog: [[.95, .8, .64], .1], air: { spray: 1 }, lo: [.98, .95, 1.06, 1.1], hi: [1.027, 1, 0.964, .22] },
  court: { wet: [.9, 1, 1.06, .6], fog: [[.4, .52, .6], .07], air: { mote: 1.3 }, lo: [.94, 1, 1.1, 1.08], hi: [1.01, 1.009, 0.995, .24] },
  garden: { fog: [[.8, .82, .6], .06], air: { shaft: 1.3, petal: 1, mote: .6 }, lo: [.94, 1.02, 1, 1.12], hi: [1.036, 1.014, 0.955, .22] },
  gen: { wet: [.9, 1, 1.1, .5], fog: [[.8, .72, .62], .05], air: { mote: 1.2 }, lo: [.95, .98, 1.08, 1.08], hi: [1.036, 1, 0.964, .24] },
  hangar: { wet: [.86, 1, 1.14, .6], fog: [[.3, .5, .62], .06], air: { mote: .8 }, lo: [.9, 1, 1.14, 1.08], hi: [1, 1.009, 1.018, .24] },
  k1: { wet: [1, .96, 1, .5], fog: [[.4, .42, .46], .07], air: { ember: .6, shaft: .6, mote: .6 }, lo: [.94, .97, 1.1, 1.1], hi: [1.036, 1, 0.964, .24] },
  k2: { wet: [.94, 1, 1.06, .5], fog: [[.44, .48, .54], .1], air: { rain: .9, flash: 1 }, lo: [.93, 1, 1.1, 1.1], hi: [1.01, 1, 0.99, .24] },
  k3: { wet: [1.05, .92, 1.1, .35], fog: [[.4, .28, .44], .08], air: { fire: .8, ember: .8 }, lo: [.98, .94, 1.12, 1.1], hi: [1.036, 0.995, 0.975, .22] },
  eclipse: { wet: [1.2, .8, .6, .3], fog: [[.42, .16, .1], .14], air: { ember: 1.6 }, lo: [1.06, .94, .98, 1.12], hi: [1.045, .995, .945, .24] },
  temple: { wet: [.9, 1, 1.04, .5], fog: [[.34, .26, .48], .06], air: { mote: 1.3 }, lo: [.95, 1, 1.07, 1.1], hi: [1.03, 1, .97, .22] },
  lava: { wet: [1.1, .92, .9, .25], fog: [[.34, .2, .2], .05], air: { ember: 1.8 }, lo: [.99, .97, 1.07, 1.06], hi: [1.03, 0.998, 0.965, .22] },
  marsh: { wet: [.92, 1, 1.02, .7], fog: [[.62, .68, .68], .12], air: { rain: .7 }, lo: [.92, 1.02, 1.06, 1.08], hi: [1, 1.009, 1, .24] },
  night: { wet: [1.08, .98, 1, .4], fog: [[.3, .32, .46], .07], air: { ember: .7, mote: .4 }, lo: [.95, .97, 1.14, 1.12], hi: [1.045, 1.009, 0.955, .24] },
  ruin: { wet: [1, .96, .92, .3], fog: [[.44, .4, .36], .09], air: { ember: 1.2, mote: .4 }, lo: [.95, .98, 1.08, 1.1], hi: [1.036, 1, 0.964, .24] },
  skel: { wet: [1, .97, .98, .15], fog: [[.4, .36, .46], .06], air: { ember: .5, mote: .9 }, lo: [.92, 1, 1.1, 1.08], hi: [1.018, 1.009, 0.991, .24] },
  storm: { wet: [1, .95, 1, .72], fog: [[.42, .26, .26], .07], air: { rain: 1, ember: .6, flash: 1 }, lo: [.94, .98, 1.1, 1.12], hi: [1.045, 0.991, 0.964, .26] },
  tree: { wet: [.9, .96, 1.1, .2], fog: [[.24, .32, .44], .1], air: { ember: .7, mote: .5 }, lo: [.94, .97, 1.14, 1.1], hi: [1.02, 1, 1, .22] },
  witch: { wet: [.98, 1.01, .98, .3], fog: [[.3, .33, .32], .05], air: { fire: 1, mote: .5 }, lo: [.97, 1.01, 1.03, 1.04], hi: [1.024, 1.006, 0.973, .22] },
};
// What moves in the stage pictures (the places are in img/live.webp, see tools/bg52/mask.py).
// sky [across, down, seconds] or spin [x, y, turn, seconds]; water [ripple, wash in and out, glitter]; sway [x, y, speed]; fire [stir, speed, flicker]; light [r, g, b, from, speed, flicker]
const LIVE = {
  city: { sky: [.05, -.035, 11], fire: [.007, 1.5, 1.1], water: [.0016, 0, .5] }, ruin: { sky: [.045, -.04, 12], fire: [.006, 1.5, 1.1] },
  lava: { sky: [.04, -.03, 14], fire: [.0036, .55, 1] }, eclipse: { fire: [.006, 1, .9] }, k3: { sky: [.05, .004, 15], fire: [.008, 1.3, 1] },
  storm: { spin: [.52, .17, .2, 15] }, k2: { sky: [-.06, .006, 11], water: [.002, 0, .6] }, snow: { sky: [.035, 0, 18], sway: [.0011, 0, 1.1], light: [1, .2, -1, .2, 5, .8] },
  night: { light: [1, .2, -1, .14, 5.5, 1] }, throne: { light: [1, .2, -1, .16, 6, .9], sway: [.0022, .0006, 1] }, witch: { light: [-1, 1.6, -.5, .1, 5, 1.1], sway: [.0022, .0006, 1] },
  k1: { light: [.6, .5, .6, .5, .7, .55] }, hangar: { light: [-1, .6, 1, .2, 2.2, .35] }, cave: { light: [-1.2, .5, 1.1, .16, .8, .5], sky: [.03, -.03, 14] },
  court: { light: [-1.2, .2, 1.3, .28, .9, .6] }, temple: { light: [.5, -1, .9, .16, .8, .45], sway: [.0012, .0085, 1] }, tree: { light: [1.4, -.8, -.6, .22, 1.3, 1.5], sway: [.0022, .001, 1.1] },
  skel: { sky: [.04, 0, 15], light: [.7, .6, -.2, .72, 3, .7], sway: [.0034, .001, 2.4] }, diner: { sky: [.03, 0, 18], light: [.5, .4, .5, .62, 3.5, .5], water: [.0026, 0, .25] },
  desert: { sky: [.06, 0, 17], fire: [.0022, .5, 0] }, gen: { sky: [.065, 0, 15] }, garden: { sky: [.035, 0, 17], sway: [.0016, .0006, 1.3] },
  lake: { sky: [.04, 0, 15], water: [.0022, .0012, .8], sway: [.0018, .0006, 1.3] }, marsh: { sky: [.05, 0, 13], water: [.0026, .0016, .7], sway: [.0008, .0028, 1.1] },
  beach: { sky: [.04, 0, 15], water: [.0024, .0115, 1], sway: [.0034, .001, 1.5], light: [1, .6, -.6, .6, 1.2, .5] }, bamboo: { sway: [.0034, .0008, 1.2], light: [.5, .5, .1, .3, .5, .5] },
};
const LIVEMAP = {"rows": 13, "at": {"bamboo": [0, 0], "beach": [1, 0], "cave": [0, 1], "city": [1, 1], "court": [0, 2], "desert": [1, 2], "diner": [0, 3], "eclipse": [1, 3], "garden": [0, 4], "gen": [1, 4], "hangar": [0, 5], "k1": [1, 5], "k2": [0, 6], "k3": [1, 6], "lake": [0, 7], "lava": [1, 7], "marsh": [0, 8], "night": [1, 8], "ruin": [0, 9], "skel": [1, 9], "snow": [0, 10], "storm": [1, 10], "temple": [0, 11], "throne": [1, 11], "tree": [0, 12], "witch": [1, 12]}};
const Live = {
  start(id) { const L = LIVE[id], a = LIVEMAP.at[id]; if (!L || !a || calm || !GL.tex.live) return; const w = .5, h = 1 / LIVEMAP.rows, s = L.spin; this.is = GL.live(GL.tex.live, { t: [F.clock % 3600], M: [a[0] * w, a[1] * h, w / 2, h], A: s ? [s[2], 0, s[3], 1] : [...(L.sky || [0, 0, 9]), 0], Q: s || [0, 0, 0, 0], W: [...(L.water || [0, 0, 0]), 0], S: [...(L.sway || [0, 0, 0]), 0], R: [...(L.fire || [0, 0, 0]), 0], G: (L.light || [0, 0, 0, 9]).slice(0, 4), K: L.light ? [L.light[4], L.light[5], 0, 0] : [0, 0, 0, 0] }); },
  stop() { if (this.is) { this.is = 0; GL.live(); } },
};
const hash = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
// Nothing here is remembered between frames: every drop and spark is worked out from the clock.
// deep 0 is behind the figures, deep 1 in front of them.
function weather(id, deep, vw, vh, top) {
  const L = LOOK[id]; if (!L || !Post.on) return; const t = F.clock, x0 = F.cam.x, R = vw * 1.25, few = calm ? .35 : 1, A = L.air, bot = top + vh, z = clamp(vh / 700, .8, 1.35);
  const at = (s, v, p) => { const q = s * R + v * t - x0 * (p - 1) - x0; return x0 + ((q % R) + R) % R - R / 2; }, count = n => Math.round(n * few * clamp(vw * vh / 7e5, .7, 1.5));
  if (L.fog) { const [c, a] = L.fog; for (let i = 0; i < (deep ? 3 : 6); i++) { const s = hash(i + deep * 40), y = deep ? bot - vh * .02 : -30 - s * vh * .16; GL.fx('smoke', at(hash(i * 3 + 9), (i % 2 ? 1 : -1) * (14 + 22 * s) * (deep ? 1.8 : 1), deep ? 1.25 : .8), y, vw * (.62 + .3 * s), vh * (deep ? .16 : .26 + .1 * s), 0, c, a * (deep ? .8 : 1.5) * (.75 + .25 * Math.sin(t * .5 + i * 2)), 0); } }
  if (A.shaft && !deep) for (let i = 0; i < 4; i++) { const x = (hash(i + 5) - .5) * 1700 - x0 * .4 + x0 + Math.sin(t * .17 + i * 2) * 40, w = 130 + 150 * hash(i + 60); GL.line(x + vh * .3, top - 80, x - vh * .12, 40, w, [1, .93, .74], .1 * A.shaft * (.65 + .35 * Math.sin(t * .6 + i * 1.7))); }
  if (A.rain) {
    const n = count((deep ? 16 : 54) * A.rain), len = (deep ? 150 : 84) * z, v = deep ? 2600 : 1900; for (let i = 0; i < n; i++) { const s = hash(i * 1.7 + deep * 300), per = (vh + 300) / v, u = (t / per * (.85 + .3 * s) + hash(i + 77)), k = u % 1, x = at(hash(i * 5.3 + Math.floor(u) * 13.7), 0, deep ? 1.3 : .9), y = top - 150 + k * (vh * (deep ? 1.05 : .86 + .14 * s) + 150); GL.line(x + len * .16, y - len, x, y, (deep ? 7 : 4) * z, [.62, .74, .88], deep ? .2 : .3); }
    if (!deep) for (let i = 0, m = count(20 * A.rain); i < m; i++) { const u = t * 2.6 + hash(i) * 9, k = u % 1, q = Math.floor(u), x = at(hash(i * 7 + q * 3.1), 0, 1), y = 6 + hash(i + q * 1.9) * (bot - 10) * .9, p = 1 + y / 160; GL.fx('ring', x, y, (14 + 60 * k) * p, (4 + 15 * k) * p, 0, [.62, .76, .9], .45 * (1 - k), 1); }
  }
  if (A.ember) for (let i = 0, n = count((deep ? 7 : 30) * A.ember); i < n; i++) { const s = hash(i * 2.3 + deep * 90), u = t * (.12 + .16 * s) + hash(i + 31), k = u % 1, q = Math.floor(u), y = bot - k * vh * (.55 + .5 * s), x = at(hash(i * 3.7 + q * 5.1), 50, deep ? 1.25 : .85) + Math.sin(t * (1.2 + s) + i) * 40 * k, r = (deep ? 22 : 7 + 10 * s) * z * (1 - .5 * k), f = Math.min(1, k * 8) * (1 - k) * (.65 + .35 * Math.sin(t * 13 + i * 3)); GL.fx('glow', x, y, r * 2.4, r * 2.4, 0, deep ? [1, .42, .12] : [2.6, 1.05, .28], (deep ? .4 : 1) * f, 1); }
  if (A.mote || A.spray || A.dust || A.snow) for (let i = 0, k = A.mote || A.spray || A.dust || A.snow, n = count((deep ? 6 : A.snow ? 40 : 26) * k); i < n; i++) {
    const s = hash(i * 1.9 + deep * 50), sp = A.dust ? 240 + 260 * s : A.spray ? 70 + 70 * s : 12 + 16 * s, fall = A.snow ? 55 + 60 * s : A.spray ? 14 : 8, H = vh * 1.05, y = top + ((hash(i + 12) * H + t * fall + Math.sin(t * .7 + i) * 16) % H), x = at(hash(i * 4.1), sp, deep ? 1.3 : .85) + Math.sin(t * .9 + i * 2) * 20, r = (deep ? 34 : 8 + 10 * s) * z, c = A.snow ? [.7, .85, 1.25] : A.spray ? [1, .9, .78] : A.dust ? [.8, .74, .66] : id === 'hangar' ? [.5, .9, 1.3] : [1, .92, .7];
    if (A.dust) { GL.fx('glow', x, y, r * 9, r * 1.3, -.05, c, deep ? .1 : .2); if (i % 3 === 0) GL.fx('smoke', x, deep ? 60 + 90 * s : -20 - 120 * s, vw * .42, vh * .1, 0, [.86, .7, .5], .16); } else GL.fx('glow', x, y, r * 2, r * 2, 0, c, (deep ? .16 : .55) * (.6 + .4 * Math.sin(t * 1.3 + i * 5)), 1);
  }
  if (A.fire) for (let i = 0, n = count((deep ? 4 : 18) * A.fire); i < n; i++) { const s = hash(i * 2.9 + deep * 20), x = at(hash(i * 6.1), 0, deep ? 1.2 : .85) + Math.sin(t * (.4 + .3 * s) + i * 2) * 90, y = -60 - hash(i + 3) * vh * .6 + Math.sin(t * (.6 + .3 * s) + i) * 50, k = Math.max(0, Math.sin(t * (.9 + s) + i * 2.3)), c = id === 'witch' ? [.8, 2.2, .9] : id === 'k3' ? [2.2, .8, 2] : i % 3 ? [2.4, 1.6, .5] : [1.6, .8, 2.4], r = (deep ? 46 : 14 + 12 * s) * z; GL.fx('glow', x, y, r * 2, r * 2, 0, c, k * (deep ? .22 : .9), 1); }
  if (A.leaf) for (let i = 0, n = count((deep ? 4 : 18) * A.leaf); i < n; i++) { const s = hash(i * 3.7 + deep * 40), H = vh * 1.1, y = top - 30 + ((hash(i + 5) * H + t * (48 + 46 * s)) % H), x = at(hash(i * 2.6), 26 + 40 * s, deep ? 1.3 : .9) + Math.sin(t * 1.1 + i * 2) * 46, r = (deep ? 46 : 20 + 12 * s) * z; GL.fx('cut', x, y, r, r * (.16 + .3 * Math.abs(Math.sin(t * 1.9 + i))), Math.sin(t * 1.1 + i * 2) * .8 + i, i % 3 ? [.56, .68, .26] : [.86, .78, .4], deep ? .5 : .9); }
  if (A.petal) for (let i = 0, n = count((deep ? 5 : 20) * A.petal); i < n; i++) { const s = hash(i * 3.3 + deep * 70), H = vh * 1.1, y = top - 30 + ((hash(i + 8) * H + t * (60 + 50 * s)) % H), x = at(hash(i * 2.2), -(50 + 60 * s), deep ? 1.3 : .9) + Math.sin(t * 1.4 + i) * 36, r = (deep ? 40 : 17 + 9 * s) * z; GL.img('x_petal', x, y, r * (.3 + .7 * Math.abs(Math.sin(t * 2.1 + i))), r, { rot: t * (.8 + s) + i, tint: i % 3 ? [1, .74, .84] : [1, .95, .82], a: deep ? .5 : .85 }); }
}
// Far lightning: the whole sky brightens for a moment.
const sheet = id => { if (calm || !Post.on || !LOOK[id]?.air.flash) return 1; const u = F.clock / 6.5, k = (u % 1) * 6.5 - hash(Math.floor(u)) * 4; return k > 0 && k < .5 ? 1 + .5 * Math.exp(-k * 9) + (k > .16 ? .35 * Math.exp((.16 - k) * 11) : 0) : 1; };
// A soft copy of a background, for when the eye is on the figures. It fades out towards the floor they stand on.
function soften(id, i) {
  const a = i.width > i.height, w = a ? 256 : 144, h = Math.round(w * i.height / i.width), mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }; let [c, g] = mk(), [d, e] = mk();
  g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, h); for (const s of [1, 2, 3]) { e.globalAlpha = 1; e.drawImage(c, 0, 0); let n = 1; for (const [x, y] of [[-s, -s], [s, -s], [-s, s], [s, s], [0, s * 1.5], [0, -s * 1.5], [s * 1.5, 0], [-s * 1.5, 0]]) { e.globalAlpha = 1 / ++n; e.drawImage(c, x, y); } [c, g, d, e] = [d, e, c, g]; }
  const q = g.createLinearGradient(0, h * .64, 0, h * .84); q.addColorStop(0, '#000'); q.addColorStop(1, 'transparent'); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.fillStyle = q; g.fillRect(0, 0, w, h); GL.upload('bb_' + id, c);
}
