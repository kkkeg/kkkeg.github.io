// WebGL 2D renderer: one shader, one vertex batch, premultiplied blending.
// Additive sprites use the same blend state by writing alpha 0.
const GL = (() => {
  const VS = `attribute vec2 p,t;attribute vec4 c;attribute vec2 f;uniform vec4 v;varying vec2 T;varying vec4 C;varying vec2 F;
  void main(){T=t;C=c;F=f;gl_Position=vec4((p.x+v.z)/v.x*2.-1.,1.-(p.y+v.w)/v.y*2.,0.,1.);}`;
  const FS = `precision highp float;uniform sampler2D s;varying vec2 T;varying vec4 C;varying vec2 F;
  float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec4 x=texture2D(s,T);
    if(F.y>0.){float d=n(T*26.)*.65+n(T*70.)*.35-F.y*1.05;if(d<0.)discard;x.rgb+=x.a*vec3(1.6,.75,.2)*smoothstep(.13,0.,d);}
    x.rgb=mix(x.rgb,vec3(x.a),F.x);gl_FragColor=x*C;}`;
  const LS = `precision highp float;uniform sampler2D s,m;uniform float t;uniform vec4 M,A,Q,W,S,R,G,K;varying vec2 T;varying vec4 C;
  float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){vec2 p=T,q=M.xy+clamp(p,vec2(.004,.008),vec2(.996,.992))*M.zw,o=vec2(0.);vec3 a=texture2D(m,q).rgb,b=texture2D(m,q+vec2(M.z,0.)).rgb;
    if(a.r>.01)o+=a.r*vec2(W.x*(sin(p.y*230.+t*2.3+3.*sin(p.x*9.+t*.4))+.6*sin(p.y*510.-t*3.1+p.x*40.)),W.y*sin(t*.9+p.x*5.)+W.x*.5*sin(p.x*60.+t*1.7));
    if(b.g>.01)o+=b.g*vec2(S.x*(sin(t*S.z+p.x*7.)+.45*sin(t*S.z*2.7+p.x*33.+p.y*19.)),S.y*sin(t*S.z+p.x*9.+p.y*4.));
    if(a.g>.01)o+=a.g*R.x*vec2(n(vec2(p.x*60.,p.y*34.+t*R.y*4.))-.5,1.4*n(vec2(p.x*48.+7.,p.y*26.+t*R.y*5.))-.7);
    vec2 f=A.xy;if(A.w>.5){vec2 d=(p-Q.xy)*vec2(1.78,1.);f=vec2(-d.y/1.78,d.x)*A.x;}f*=b.r;float k=fract(t/A.z),j=fract(k+.5);
    vec4 c=mix(texture2D(s,p+o-f*(k-.5)),texture2D(s,p+o-f*(j-.5)),abs(2.*k-1.));
    if(a.b>.01&&K.x>0.)c.rgb*=1.+a.b*K.y*smoothstep(G.w,G.w+.3,dot(c.rgb,G.rgb))*(1.5*n(vec2(p.x*15.+t*K.x*.35,p.y*9.-t*K.x))-.75);
    if(a.g>.01)c.rgb*=1.+a.g*R.z*smoothstep(.15,.55,c.r-c.b)*(n(vec2(p.x*14.+t*.5,p.y*11.+t*R.y*2.4))-.45);
    if(a.r>.01)c.rgb*=1.+a.r*W.z*smoothstep(.55,1.,n(vec2(p.x*150.+t*.8,p.y*520.-t*1.3)))*smoothstep(.3,.8,n(vec2(p.x*14.-t*.3,p.y*40.+t*.5)))*1.3;
    if(b.b>.01){float e=dot(c.rgb-texture2D(s,p,4.5).rgb,vec3(.5));c.rgb*=mix(1.,.3+1.6*n(vec2(p.x*90.+t*1.5,p.y*60.-t*.7)),b.b*smoothstep(.05,.16,e));}
    gl_FragColor=c*C;}`;
  const ST = 10, MAX = 9000;
  const D = new Float32Array(MAX * ST);
  let gl, cv, prog, buf, uni, n = 0, cur = null, W = 1, H = 1000, ox = 0, oy = 0;
  const tex = {}, src = {}, cell = {};

  function shader(type, code) {
    const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function setup() {
    lp = null;
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog); gl.useProgram(prog); if (gl.v2) gl.bindVertexArray(null);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, D.byteLength, gl.DYNAMIC_DRAW);
    [['p', 2, 0], ['t', 2, 2], ['c', 4, 4], ['f', 2, 8]].forEach(([k, z, o]) => {
      const l = gl.getAttribLocation(prog, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, z, gl.FLOAT, false, ST * 4, o * 4);
    });
    uni = gl.getUniformLocation(prog, 'v');
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function upload(name, image) {
    src[name] = image;
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    const w = image.width, h = image.height, pot = !(w & (w - 1)) && !(h & (h - 1));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (pot || gl.v2) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    tex[name] = { t, w, h }; cur = null;
  }
  // Everything drawn between live(places, numbers) and live() is a stage picture that moves.
  let lp = null;
  function live(mask, o) {
    flush(); cur = null; if (!mask) { gl.useProgram(prog); return 0; }
    if (lp === 0) return 0;
    if (!lp) try { const g = gl.createProgram(); gl.attachShader(g, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(g, shader(gl.FRAGMENT_SHADER, LS)); for (const k of ['p', 't', 'c', 'f']) { const l = gl.getAttribLocation(prog, k); if (l >= 0) gl.bindAttribLocation(g, l, k); } gl.linkProgram(g); if (!gl.getProgramParameter(g, gl.LINK_STATUS)) throw 0; lp = { g, u: {} }; for (const k of ['s', 'm', 'v', 't', 'M', 'A', 'Q', 'W', 'S', 'R', 'G', 'K']) lp.u[k] = gl.getUniformLocation(g, k); } catch { lp = 0; gl.useProgram(prog); return 0; }
    gl.useProgram(lp.g); gl.uniform1i(lp.u.s, 0); gl.uniform1i(lp.u.m, 1); gl.uniform4f(lp.u.v, W, H, ox, oy); for (const k in o) gl['uniform' + o[k].length + 'fv'](lp.u[k], o[k]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mask.t); gl.activeTexture(gl.TEXTURE0); return 1;
  }
  function drop(name) { const t = tex[name]; if (!t) return; gl.deleteTexture(t.t); delete tex[name]; delete src[name]; cur = null; }
  function init(canvas) {
    cv = canvas;
    const o = { alpha: false, antialias: false, powerPreference: 'high-performance' };
    gl = cv.getContext('webgl2', o); if (gl) gl.v2 = 1; else gl = cv.getContext('webgl', o);
    if (!gl) return false;
    setup(); upload('fx', atlas());
    cv.addEventListener('webglcontextlost', e => e.preventDefault());
    cv.addEventListener('webglcontextrestored', () => { setup(); if (Solid.ok) Solid.setup(); if (Post.ok) Post.setup(); Hero.setup(); for (const k in src) upload(k, src[k]); });
    return true;
  }
  function flush() {
    if (!n) return;
    gl.bindTexture(gl.TEXTURE_2D, cur.t);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, D.subarray(0, n * ST)); gl.drawArrays(gl.TRIANGLES, 0, n); n = 0;
  }
  function begin(vw, vh, sx, sy) {
    W = vw; H = vh; ox = sx; oy = sy; cur = null; n = 0; Post.begin(cv);
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform4f(uni, W, H, ox, oy); gl.clearColor(.03, .02, .05, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); Solid.frame();
  }
  function use(t, need) { if (t !== cur || n + need > MAX) { flush(); cur = t; } }
  let cr = 1, cg = 1, cb = 1, ca = 1, fl = 0, ds = 0;
  function V(x, y, u, v) {
    const i = n++ * ST; D[i] = x; D[i + 1] = y; D[i + 2] = u; D[i + 3] = v; D[i + 4] = cr; D[i + 5] = cg; D[i + 6] = cb; D[i + 7] = ca; D[i + 8] = fl; D[i + 9] = ds;
  }
  function col(r, g, b, a, add, flash, dis) { cr = r * a; cg = g * a; cb = b * a; ca = add ? 0 : a; fl = flash || 0; ds = dis || 0; }
  function rect(x, y, w, h, rot, u0, v0, u1, v1, px = .5, py = .5) {
    const c = Math.cos(rot), s = Math.sin(rot), l = -px * w, r = l + w, t = -py * h, b = t + h;
    const ax = x + l * c - t * s, ay = y + l * s + t * c, bx = x + r * c - t * s, by = y + r * s + t * c;
    const dx = x + l * c - b * s, dy = y + l * s + b * c, ex = x + r * c - b * s, ey = y + r * s + b * c;
    V(ax, ay, u0, v0); V(bx, by, u1, v0); V(dx, dy, u0, v1); V(bx, by, u1, v0); V(ex, ey, u1, v1); V(dx, dy, u0, v1);
  }
  // Atlas sprite. rgb is an array of three numbers.
  function fx(name, x, y, w, h, rot, rgb, a, add) {
    const c = cell[name]; use(tex.fx, 6); col(rgb[0], rgb[1], rgb[2], a, add); rect(x, y, w, h, rot, c[0], c[1], c[2], c[3]);
  }
  function line(x1, y1, x2, y2, w, rgb, a, add = 1) {
    const dx = x2 - x1, dy = y2 - y1; fx('beam', (x1 + x2) / 2, (y1 + y2) / 2, Math.hypot(dx, dy), w, Math.atan2(dy, dx), rgb, a, add);
  }
  // Ribbon through [x, y, inner x, inner y, alpha] points: bright on the outer edge, fading inwards.
  function strip(A, rgb, a) {
    const c = cell.beam, u = (c[0] + c[2]) / 2, v0 = (c[1] + c[3]) / 2, v1 = c[3]; use(tex.fx, (A.length - 1) * 6);
    for (let i = 1; i < A.length; i++) { const p = A[i - 1], q = A[i], P = () => col(rgb[0], rgb[1], rgb[2], a * p[4], 1), Q = () => col(rgb[0], rgb[1], rgb[2], a * q[4], 1); P(); V(p[0], p[1], u, v0); V(p[2], p[3], u, v1); Q(); V(q[0], q[1], u, v0); V(q[0], q[1], u, v0); V(q[2], q[3], u, v1); P(); V(p[2], p[3], u, v1); }
  }
  // Whole texture; o: {rot, flip, px, py, a, tint, flash, dis, add}
  function img(name, x, y, w, h, o = {}) {
    const t = tex[name]; if (!t) return; use(t, 6); const c = o.tint || WHITE;
    col(c[0], c[1], c[2], o.a ?? 1, o.add, o.flash, o.dis);
    const f = o.flip; rect(x, y, w, h, o.rot || 0, f ? 1 : 0, 0, f ? 0 : 1, 1, o.px ?? .5, o.py ?? .5);
  }
  // Deformed grid; fn(u, v, out) writes the world position of a texture point.
  const P = [], out = [0, 0];
  function mesh(name, fn, nx, ny, o = {}) {
    const t = tex[name]; if (!t) return; use(t, nx * ny * 6); const c = o.tint || WHITE;
    col(c[0], c[1], c[2], o.a ?? 1, o.add, o.flash, o.dis);
    let k = 0;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { fn(i / nx, j / ny, out); P[k++] = out[0]; P[k++] = out[1]; }
    const f = o.flip, q = (i, j) => { const m = (j * (nx + 1) + i) * 2; V(P[m], P[m + 1], f ? 1 - i / nx : i / nx, j / ny); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { q(i, j); q(i + 1, j); q(i, j + 1); q(i + 1, j); q(i + 1, j + 1); q(i, j + 1); }
  }
  const WHITE = [1, 1, 1];

  // ---- Effects atlas, drawn once with canvas 2D ----
  const HUE = { red: '#ff2b3a', orange: '#ff7a1f', gold: '#ffc02e', green: '#39e06a', cyan: '#2fd8ff', blue: '#3f6bff', violet: '#b44bff', pink: '#ff5fc4' };
  function atlas() {
    const c = document.createElement('canvas'), S = 128; c.width = c.height = 1024; const g = c.getContext('2d'); let k = 0;
    const add = (name, draw, inset = 1) => {
      const x = k % 8 * S, y = (k >> 3) * S; k++;
      g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip(); g.translate(x + 64, y + 64); draw(g); g.restore();
      cell[name] = [(x + inset) / 1024, (y + inset) / 1024, (x + S - inset) / 1024, (y + S - inset) / 1024];
    };
    const rad = (r, st) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); st.forEach(([o, s]) => q.addColorStop(o, s)); return q; };
    add('glow', () => { g.fillStyle = rad(63, [[0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,255,255,.5)'], [.55, 'rgba(255,255,255,.14)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(-64, -64, 128, 128); });
    add('ring', () => { g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 8; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 52, 0, 7); g.stroke(); });
    add('beam', () => { const q = g.createLinearGradient(0, -64, 0, 64);[[0, 0], [.3, .18], [.42, .8], [.5, 1], [.58, .8], [.7, .18], [1, 0]].forEach(([o, a]) => q.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); }, 4);
    add('spark', () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 60, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.fillStyle = rad(30, [[0, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(-64, -64, 128, 128); });
    add('smoke', () => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 34; g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.fillStyle = rad(28, [[0, 'rgba(255,255,255,.17)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(-30, -30, 60, 60); g.restore(); } });
    add('dot', () => { g.fillStyle = '#fff'; g.fillRect(-64, -64, 128, 128); }, 20);
    add('gear', () => { g.fillStyle = '#f0b429'; g.beginPath(); for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16, r = (i >> 1) % 2 ? 50 : 38; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.moveTo(16, 0); g.arc(0, 0, 16, 0, 7, true); g.fill(); g.strokeStyle = '#fff3c4'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 28, 2.6, 5.2); g.stroke(); });
    add('repair', () => { g.fillStyle = '#d81f2a'; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#fff'; g.fillRect(-9, -30, 18, 60); g.fillRect(-30, -9, 60, 18); });
    const shape = {
      orb: () => { g.beginPath(); g.arc(0, 0, 33, 0, 7); },
      needle: () => { g.beginPath(); g.moveTo(56, 0); g.quadraticCurveTo(10, 22, -50, 0); g.quadraticCurveTo(10, -22, 56, 0); },
      star: () => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 20 : 46, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); },
      cres: () => { g.beginPath(); g.arc(-14, 0, 48, -1.25, 1.25); g.quadraticCurveTo(22, 0, 1, -45); g.closePath(); },
    };
    for (const s in shape) for (const h in HUE) add(s + '_' + h, () => {
      g.shadowColor = HUE[h]; g.shadowBlur = 16; g.fillStyle = HUE[h]; shape[s](); g.fill(); g.fill(); g.shadowBlur = 0;
      g.save(); g.scale(.62, .62); if (s === 'cres') g.translate(14, 0); g.fillStyle = '#fff'; g.globalAlpha = .95; shape[s](); g.fill(); g.restore();
    });
    for (let d = 0; d < 10; d++) add('d' + d, () => { g.font = '900 96px "Black Han Sans",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.shadowColor = '#35e88a'; g.shadowBlur = 14; g.strokeStyle = '#0b8a4a'; g.lineWidth = 14; g.strokeText(d, 0, 6); g.shadowBlur = 0; g.fillStyle = '#eafff2'; g.fillText(d, 0, 6); });
    add('eye', () => { g.shadowColor = '#ff2b3a'; g.shadowBlur = 14; g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = rad(27, [[0, '#ffd34a'], [.7, '#c96a10'], [1, '#5a1c08']]); g.beginPath(); g.arc(6, 0, 27, 0, 7); g.fill(); g.fillStyle = '#120408'; g.beginPath(); g.ellipse(8, 0, 7, 23, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-4, -14, 7, 0, 7); g.fill(); });
    add('tooth', () => { g.shadowColor = '#ff2b3a'; g.shadowBlur = 14; g.fillStyle = '#d9c79c'; g.beginPath(); g.moveTo(58, 0); g.quadraticCurveTo(0, 26, -46, 25); g.quadraticCurveTo(-30, 0, -46, -25); g.quadraticCurveTo(0, -26, 58, 0); g.fill(); g.shadowBlur = 0; g.fillStyle = '#fffaea'; g.beginPath(); g.moveTo(48, 0); g.quadraticCurveTo(0, 8, -34, 14); g.quadraticCurveTo(-26, 0, -34, -14); g.quadraticCurveTo(0, -14, 48, 0); g.fill(); });
    add('feather', () => { g.shadowColor = '#b44bff'; g.shadowBlur = 14; g.fillStyle = '#7b2fb8'; g.beginPath(); g.moveTo(58, 0); g.quadraticCurveTo(10, 30, -48, 10); g.lineTo(-34, 0); g.lineTo(-48, -10); g.quadraticCurveTo(10, -30, 58, 0); g.fill(); g.shadowBlur = 0; g.fillStyle = '#f0b8ff'; g.beginPath(); g.moveTo(50, 0); g.quadraticCurveTo(8, 12, -32, 5); g.lineTo(-32, -5); g.quadraticCurveTo(8, -12, 50, 0); g.fill(); });
    add('bolt', () => { g.shadowColor = '#ffb52e'; g.shadowBlur = 14; g.fillStyle = '#ffb52e'; g.beginPath(); g.ellipse(0, 0, 54, 15, 0, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = '#fffbe6'; g.beginPath(); g.ellipse(8, 0, 40, 7, 0, 0, 7); g.fill(); });
    add('shell', () => { g.fillStyle = '#1c4fc4'; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * Math.PI / 3) * 56, Math.sin(i * Math.PI / 3) * 56); g.closePath(); g.fill(); g.strokeStyle = '#dfe6f2'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#dfe6f2'; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * Math.PI / 3) * 26, Math.sin(i * Math.PI / 3) * 26); g.fill(); });
    add('missile', () => { g.fillStyle = '#d81f2a'; g.beginPath(); g.moveTo(54, 0); g.quadraticCurveTo(30, 18, 0, 16); g.lineTo(-40, 16); g.lineTo(-52, 28); g.lineTo(-46, 0); g.lineTo(-52, -28); g.lineTo(-40, -16); g.lineTo(0, -16); g.quadraticCurveTo(30, -18, 54, 0); g.fill(); g.fillStyle = '#fff'; g.fillRect(-24, -16, 14, 32); g.fillStyle = '#f0b429'; g.beginPath(); g.arc(20, 0, 7, 0, 7); g.fill(); });
    add('burst', () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 36; i++) { const r = i % 2 ? 13 + 5 * Math.sin(i * 5.3) : 40 + 20 * Math.sin(i * 7.7), a = i * Math.PI / 18; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.shadowColor = '#fff'; g.shadowBlur = 6; g.fill(); });
    add('cut', () => { const q = g.createLinearGradient(-62, 0, 62, 0); [[0, 0], [.25, .8], [.5, 1], [.75, .8], [1, 0]].forEach(([o, a]) => q.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = q; g.beginPath(); g.moveTo(-62, 0); g.quadraticCurveTo(0, -58, 62, 0); g.quadraticCurveTo(0, 58, -62, 0); g.fill(); });
    add('shard', () => { g.fillStyle = '#9a9a9a'; g.beginPath(); g.moveTo(-50, 12); g.lineTo(-14, -44); g.lineTo(48, -20); g.lineTo(22, 40); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-50, 12); g.lineTo(-14, -44); g.lineTo(6, -6); g.closePath(); g.fill(); });
    add('crack', () => { g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let i = 0; i < 11; i++) { let a = i / 11 * 6.283 + Math.sin(i * 9) * .2, x = 0, y = 0; const n = 4 + i % 3; for (let j = 0; j < n; j++) { g.lineWidth = 7 * (1 - j / n) + 1; g.beginPath(); g.moveTo(x, y); a += Math.sin(i * 13 + j * 7) * .5; x += Math.cos(a) * 60 / n; y += Math.sin(a) * 60 / n; g.lineTo(x, y); g.stroke(); } } g.fillStyle = rad(20, [[0, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(-20, -20, 40, 40); });
    return c;
  }
  // Hands the state back after the solid figures were drawn with their own program.
  function back() { gl.useProgram(prog); if (gl.v2) gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.activeTexture(gl.TEXTURE0); cur = null; }
  return { raw: () => gl, box: () => [W, H, ox, oy], back, init, upload, drop, live, begin, flush, fx, line, strip, img, mesh, tex, cell };
})();
