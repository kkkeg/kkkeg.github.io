// Music and effects are synthesised. Only the shouts of the super moves are recordings (voice.js).
// Blows and drums are computed once into buffers (crack, body, grit); the music is a song of 32 bars.
const Snd = (() => {
  let quiet = false, ac, out, mus, sfx, vox, room, wet, echo, shout = [], noise, on = true, timer, next = 0, beat = 0, song = null; const last = {}, bank = {};
  const MUSV = .22, SFXV = .47, ri = n => Math.random() * n | 0, vary = w => 1 - w + Math.random() * w * 2;
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  function init() {
    if (ac) { ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); const cmp = ac.createDynamicsCompressor(); cmp.threshold.value = -12; cmp.knee.value = 10; cmp.ratio.value = 6; cmp.attack.value = .003; cmp.release.value = .16; cmp.connect(ac.destination);
    out = gain(on ? .8 : 0, cmp); mus = gain(MUSV, out); sfx = gain(quiet ? 0 : SFXV, out); vox = gain(1.9, out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the room the fight is in: a short, darkening tail
    const conv = ac.createConvolver(), n = ac.sampleRate * .9 | 0, ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const k = i / n; y += ((Math.random() * 2 - 1) - y) * (.6 - .45 * k); q[i] = y * (1 - k) ** 3.2; } }
    conv.buffer = ir; room = gain(1); room.connect(conv); conv.connect(gain(.5, sfx)); wet = gain(1, sfx); wet.connect(gain(.35, room));
    // the echo behind the tune
    echo = ac.createDelay(1); const back = gain(.34), dull = ac.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 2200; echo.connect(dull); dull.connect(back); back.connect(echo); dull.connect(gain(.5, mus));
    timer = setInterval(tick, 60); (async () => { for (const id in window.VOX || {}) await clip(id); })();
    // the buffers are made one at a time, so the first touch does not stall
    const todo = [...[0, 1, 2, 3, 4].flatMap(p => [0, 1, 2].map(v => ['hit' + p, v])), ['kick', 0], ['snare', 0], ['hat', 0], ['open', 0], ['tom', 0], ['crash', 0], ['block', 0], ['block', 1], ['whoosh', 0], ['boom', 0], ['land', 0]];
    const warm = () => { const q = todo.shift(); if (!q) return; buf(...q); setTimeout(warm, 12); }; setTimeout(warm, 30);
  }
  // Shouts: unpacked once in the background, right after the first touch.
  const clips = {};
  function clip(id) {
    if (clips[id] || !(window.VOX || {})[id]) return clips[id]; const s = atob(VOX[id]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return clips[id] = new Promise(ok => { try { ac.decodeAudioData(b.buffer, ok, () => ok(null)); } catch { ok(null); } });
  }
  // One shout per side. The music and the effects step back while it sounds.
  async function say(id, side = 0) {
    if (!ac || !on) return; const t0 = ac.currentTime, b = await clip(id); if (!b || !on || ac.currentTime - t0 > .4) return;
    hushVoice(side); const n = ac.createBufferSource(), t = ac.currentTime; n.buffer = b; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = side ? .25 : -.25; n.connect(p); p.connect(vox); } else n.connect(vox); n.start(t); shout[side] = n; n.onended = () => { if (shout[side] === n) shout[side] = null; };
    for (const [g, v] of [[mus, MUSV], [sfx, quiet ? 0 : SFXV]]) { const e = t + Math.min(b.duration, 1.7); g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v * .28, t, .03); g.gain.setTargetAtTime(v, Math.max(t + .1, e - .25), .12); }
  }
  function hushVoice(side) { const n = shout[side]; if (n) { shout[side] = null; try { n.stop(); } catch { } } }

  // ---- computed sounds ----
  // body: a sine falling in pitch. grit: noise between two cut-offs, which may close over time. ring: metal.
  function body(d, sr, v, f0, f1, fall, dec, at = 0) {
    let ph = 0; for (let i = at * sr | 0, k = 0; i < d.length; i++, k++) { const t = k / sr; ph += (f1 + (f0 - f1) * Math.exp(-t / fall)) / sr; d[i] += v * Math.sin(ph * 6.2832) * Math.min(1, t / .0012) * Math.exp(-t / dec); }
  }
  function grit(d, sr, v, lo, hi, dec, at = 0, lo1 = lo) {
    let a = 0, b = 0; const ka = 1 - Math.exp(-6.2832 * Math.min(hi, sr * .45) / sr);
    for (let i = at * sr | 0, k = 0; i < d.length; i++, k++) { const t = k / sr, e = Math.exp(-t / dec); if (e < .002) break; const c = lo1 + (lo - lo1) * e; a += (1 - Math.exp(-6.2832 * Math.min(c, sr * .45) / sr)) * ((Math.random() * 2 - 1) - a); b += ka * (a - b); d[i] += v * (hi > 0 ? a - b : a) * Math.min(1, t / .0008) * e * 1.6; }
  }
  function ring(d, sr, v, fs, dec, at = 0) { fs.forEach((f, j) => { const p = Math.random() * 6; for (let i = at * sr | 0, k = 0; i < d.length; i++, k++) { const t = k / sr, e = Math.exp(-t / (dec * (1 - j * .1))); if (e < .002) break; d[i] += v * (1 - j * .14) * Math.sin(6.2832 * f * t + p) * Math.min(1, t / .001) * e; } }); }
  // crush the sum a little, which is what makes a blow sound heavy; then level it
  function finish(d, sr, drive) {
    let m = 0; for (let i = 0; i < d.length; i++) { d[i] = Math.tanh(d[i] * drive); m = Math.max(m, Math.abs(d[i])); }
    const n = Math.min(d.length, sr * .008 | 0); for (let i = 0; i < d.length; i++) d[i] *= .95 / (m || 1); for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n;
  }
  const MAKE = {
    // Blows by weight: the crack of contact, the slap of the surface, the body of the mass, and for the heavy ones a drop below.
    ...Object.fromEntries([0, 1, 2, 3, 4].map(p => ['hit' + p, [[.16, .24, .38, .66, 1.15][p], [1.5, 1.9, 2.4, 2.8, 3][p], (d, sr) => {
      const r = vary(.09);
      grit(d, sr, .9, 12000, 3000, .004 + p * .001); grit(d, sr, .85, (4200 - p * 450) * r, 500 - p * 70, .018 + p * .012, .001, 700);
      body(d, sr, .95, (250 - p * 22) * r, (95 - p * 11) * r, .018 + p * .006, .04 + p * .035);
      if (p > 1) grit(d, sr, .55, 1300 * r, 0, .05 + p * .03, .006, 240);
      if (p > 2) { body(d, sr, .9, 110 * r, 34, .09, .16 + (p - 3) * .2, .012); grit(d, sr, .35, 420, 0, .16 + (p - 3) * .18, .03, 90); }
      if (p > 3) { grit(d, sr, .6, 9000, 1500, .012, .045); body(d, sr, .5, 190, 50, .04, .16, .075); }
    }]])),
    blade: [.34, 1.3, (d, sr) => { const r = vary(.07); grit(d, sr, 1, 11000, 2600, .05, 0, 4200); ring(d, sr, .22, [2090 * r, 3170 * r, 4310 * r, 5620 * r], .09); grit(d, sr, .5, 3000, 900, .03, .012); }],
    block: [.3, 1.5, (d, sr) => { const r = vary(.08); grit(d, sr, .8, 5000 * r, 900, .012); ring(d, sr, .3, [430 * r, 690 * r, 1170 * r, 1850 * r], .045); body(d, sr, .6, 170, 105, .02, .04); }],
    parry: [1, 1, (d, sr) => { grit(d, sr, .7, 13000, 4000, .012); ring(d, sr, .42, [1318, 1976, 2637, 3520], .34); ring(d, sr, .2, [1760, 2793], .2, .05); }],
    crush: [.9, 1.8, (d, sr) => { grit(d, sr, 1, 10000, 1800, .11); body(d, sr, .9, 190, 42, .05, .16); for (let i = 0; i < 16; i++) ring(d, sr, .2, [2400 + Math.random() * 5200], .035, .015 + Math.random() * .34); }],
    boom: [1.3, 2.2, (d, sr) => { grit(d, sr, .8, 9000, 900, .016); grit(d, sr, .95, 2600, 0, .24, 0, 160); body(d, sr, 1, 130, 33, .1, .3); for (let i = 0; i < 14; i++) grit(d, sr, .3, 3500, 700, .012, .06 + Math.random() * .5); }],
    big: [2.6, 2.4, (d, sr) => { grit(d, sr, .9, 11000, 1000, .03); grit(d, sr, .95, 3600, 0, .55, 0, 110); body(d, sr, 1, 105, 26, .18, .75); body(d, sr, .6, 150, 40, .06, .3, .19); grit(d, sr, .5, 2000, 0, .3, .19, 140); for (let i = 0; i < 30; i++) grit(d, sr, .22, 3200, 600, .014, .1 + Math.random() * 1.2); }],
    ko: [2.6, 2.6, (d, sr) => { grit(d, sr, 1, 13000, 2000, .02); grit(d, sr, .8, 4200, 300, .06); body(d, sr, 1, 220, 60, .04, .18); body(d, sr, 1, 95, 27, .2, .85, .01); grit(d, sr, .45, 900, 0, .65, .03, 70); }],
    clang: [.8, 1.5, (d, sr) => { grit(d, sr, .8, 7000, 900, .02); ring(d, sr, .3, [310, 517, 803, 1190, 1787], .22); body(d, sr, .8, 160, 55, .03, .1); }],
    whoosh: [.17, 1, (d, sr, n = d.length) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const k = i / n, w = Math.sin(k * 3.1416) ** 2, c = 700 + 3400 * k; a += (1 - Math.exp(-6.2832 * c / sr)) * ((Math.random() * 2 - 1) - a); b += (1 - Math.exp(-6.2832 * c * .35 / sr)) * (a - b); d[i] = (a - b) * w; } }],
    swoop: [.34, 1, (d, sr, n = d.length) => { let a = 0, b = 0, ph = 0; for (let i = 0; i < n; i++) { const k = i / n, w = Math.sin(k ** .7 * 3.1416) ** 2, c = 350 + 2100 * k; a += (1 - Math.exp(-6.2832 * c / sr)) * ((Math.random() * 2 - 1) - a); b += (1 - Math.exp(-6.2832 * c * .3 / sr)) * (a - b); ph += (170 - 100 * k) / sr; d[i] = (a - b) * w + .16 * Math.sin(ph * 6.2832) * w; } }],
    land: [.3, 1.6, (d, sr) => { body(d, sr, 1, 125, 42, .03, .07); grit(d, sr, .6, 900, 0, .045); grit(d, sr, .3, 5000, 1200, .02, .01); }],
    step: [.16, 1.2, (d, sr) => { body(d, sr, 1, 92, 40, .02, .045); grit(d, sr, .35, 600, 0, .03); }],
    // drums
    kick: [.34, 1.8, (d, sr) => { body(d, sr, 1, 175, 46, .028, .11); grit(d, sr, .35, 7000, 1500, .004); }],
    snare: [.28, 1.5, (d, sr) => { body(d, sr, .7, 240, 170, .02, .045); grit(d, sr, .9, 7500, 900, .07); }],
    hat: [.07, 1, (d, sr) => grit(d, sr, 1, 14000, 7000, .014)],
    open: [.32, 1, (d, sr) => grit(d, sr, 1, 13000, 6000, .09)],
    crash: [1.7, 1, (d, sr) => { grit(d, sr, 1, 12000, 3200, .45); ring(d, sr, .06, [3100, 4370, 5210, 6890], .4); }],
    tom: [.36, 1.6, (d, sr) => { body(d, sr, 1, 220, 95, .06, .11); grit(d, sr, .25, 2500, 300, .02); }],
  };
  function buf(n, v = 0) {
    const k = n + v; if (bank[k]) return bank[k]; const [sec, drive, f] = MAKE[n], sr = ac.sampleRate, b = ac.createBuffer(1, sec * sr | 0, sr), d = b.getChannelData(0);
    f(d, sr); finish(d, sr, drive); return bank[k] = b;
  }
  // play a computed sound: when, how loud, into what, at what speed, and how much of it the room takes up
  function shot(n, t, v, to = sfx, rate = 1, air = 0, vs = 1) {
    const s = ac.createBufferSource(); s.buffer = buf(n, vs > 1 ? ri(vs) : 0); s.playbackRate.value = rate; s.connect(gain(v, to)); if (air) s.connect(gain(v * air, room)); s.start(t);
  }

  // ---- sounds made of oscillators ----
  function env(g, t, a, v, d) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  function tone(type, f0, f1, t, d, v, to, a = .004, cut) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
    env(g, t, a, v, d); let n = o; if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 6; o.connect(f); n = f; }
    n.connect(g); g.connect(to); o.start(t); o.stop(t + a + d + .02);
  }
  function hiss(f0, f1, t, d, v, to, type = 'bandpass', q = 1) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, .003, v, d); s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random() * .5); s.stop(t + d + .03);
  }
  function duck(t, hold) { mus.gain.cancelScheduledValues(t); mus.gain.setTargetAtTime(MUSV * .25, t, .012); mus.gain.setTargetAtTime(MUSV, t + hold, .14); }
  function thud(t, p) {
    shot('hit' + p, t, [.52, .7, .92, 1.15, 1.35][p], sfx, vary(.06), .08 + p * .07, 3);
    if (p > 2) duck(t, .22 + (p - 3) * .4);
  }
  const FX = {
    shot: t => tone('square', 900, 340, t, .05, .035, sfx, .002, 2600),
    hit: t => hiss(3200, 1200, t, .04, .07, sfx),
    boom: t => shot('boom', t, 1, sfx, vary(.12), .3),
    big: t => { shot('big', t, 1.35, sfx, 1, .4); tone('sawtooth', 220, 30, t, .8, .16, sfx, .01, 700); duck(t, .7); },
    hurt: t => { tone('sawtooth', 320, 60, t, .4, .4, wet, .003, 1500); hiss(1500, 200, t, .3, .5, wet); },
    punch: t => { shot('swoop', t, .7, sfx, .85); tone('sawtooth', 90, 420, t, .3, .2, sfx, .01, 1200); },
    clang: t => shot('clang', t, .95, sfx, vary(.04), .35),
    beam: t => { tone('sawtooth', 60, 300, t, .5, .4, wet, .1, 1500); tone('sawtooth', 220, 210, t + .3, 2.1, .16, wet, .05, 1900); tone('sawtooth', 223, 214, t + .3, 2.1, .12, wet, .05, 1900); hiss(500, 2400, t, 2.3, .28, sfx); },
    laser: t => { tone('sawtooth', 1400, 180, t, .35, .13, wet, .002, 3000); tone('square', 2100, 260, t, .18, .05, sfx, .002, 4000); },
    splash: t => { hiss(900, 3800, t, .1, .4, wet, 'bandpass', 1.2); hiss(3400, 260, t + .05, .5, .5, wet, 'lowpass'); tone('sine', 95, 38, t, .22, .5, sfx); },
    warn: t => { for (let i = 0; i < 3; i++) tone('square', 520, 390, t + i * .42, .3, .16, sfx, .01, 1300); },
    roar: t => { tone('sawtooth', 120, 44, t, 1.2, .5, wet, .08, 500); tone('sawtooth', 127, 40, t, 1.2, .4, wet, .08, 420); hiss(500, 160, t, 1.1, .5, wet, 'bandpass', 2); },
    thunder: t => { shot('boom', t, .6, sfx, 1.5, .5); hiss(4000, 80, t, .6, .45, wet, 'lowpass'); },
    gear: t => { tone('triangle', 880, 880, t, .07, .16, sfx); tone('triangle', 1320, 1320, t + .05, .1, .16, sfx); },
    heal: t => [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, t + i * .07, .18, .2, wet)),
    pick: t => [392, 523, 784].forEach((f, i) => tone('square', f, f, t + i * .06, .14, .1, sfx, .003, 2600)),
    ready: t => [784, 1175].forEach((f, i) => tone('triangle', f, f, t + i * .09, .22, .18, wet)),
    whoosh: t => shot('whoosh', t, .36, sfx, vary(.14)), whooshBig: t => { shot('swoop', t, .6, sfx, vary(.1)); },
    ...Object.fromEntries([0, 1, 2, 3, 4].flatMap(p => [['hit' + p, t => thud(t, p)], ['cut' + p, t => { shot('blade', t, .45 + p * .1, sfx, vary(.07) * (1 - p * .03), .1 + p * .05); thud(t + .012, Math.max(0, p - 1)); }]])),
    punchhit: t => thud(t, 1), heavyhit: t => thud(t, 3),
    block: t => shot('block', t, .62, sfx, vary(.07), .12, 2),
    parry: t => shot('parry', t, .75, sfx, 1, .5),
    crush: t => { shot('crush', t, .95, sfx, vary(.06), .3); duck(t, .3); },
    jump: t => { shot('whoosh', t, .16, sfx, .8); tone('sine', 180, 420, t, .12, .13, sfx); },
    land: t => shot('land', t, .75, sfx, vary(.1), .08),
    step: t => shot('step', t, .4, sfx, vary(.12)),
    blink: t => { tone('sine', 1500, 200, t, .2, .25, wet); hiss(5000, 800, t, .2, .2, wet); }, beam2: t => { tone('sawtooth', 180, 520, t, .35, .2, wet, .02, 1700); hiss(600, 2400, t, .4, .25, sfx); },
    super: t => { tone('sawtooth', 70, 560, t, .7, .35, wet, .05, 2200); tone('triangle', 1046, 1046, t, .6, .2, wet); tone('triangle', 1568, 1568, t + .06, .6, .16, wet); hiss(300, 5000, t, .65, .35, sfx); },
    // the last blow: silence from the music, the hit itself, and a low chord sinking after it
    ko: t => { shot('ko', t, 1.5, sfx, 1, .6); [196, 233, 294].forEach(f => tone('sawtooth', f, f * .5, t + .08, 1.5, .11, wet, .02, 1500)); ring_(t + .05); duck(t, 1.2); },
    bell: t => [784, 1176, 1570].forEach((f, i) => tone('triangle', f, f * .995, t, 1.1 - i * .25, .3, wet, .001)), move: t => tone('square', 660, 660, t, .04, .07, sfx, .001, 2600),
    // a short fanfare: four rising notes and the chord held
    win: t => { [[262, 0, .16], [330, .13, .16], [392, .26, .16], [523, .42, .9]].forEach(([f, at, d]) => { tone('sawtooth', f, f, t + at, d, .12, wet, .012, 2600); tone('square', f * 2, f * 2, t + at, d, .03, wet, .012, 3200); }); [330, 392, 659].forEach(f => tone('sawtooth', f, f, t + .42, .9, .07, wet, .02, 2000)); shot('crash', t + .42, .3, sfx, 1, .3); shot('kick', t + .42, .6, sfx); },
  };
  function ring_(t) { [98, 147, 196].forEach((f, i) => tone('sine', f, f * .99, t, 2 - i * .4, .12, wet, .01)); }
  const GAP = { shot: .07, hit: .05, boom: .05, gear: .05, laser: .06, thunder: .06, punchhit: .03, whoosh: .05, move: .04 };
  function play(n) { if (!ac || !on) return; const t = ac.currentTime; if (last[n] && t - last[n] < (GAP[n] || .03)) return; last[n] = t; FX[n](t); }

  // ---- music: root note, tune and tempo come from the stage ----
  // 32 bars: a verse, the verse with its tune, a chorus, a quiet stretch, and a roll back to the start.
  const SC = [0, 3, 5, 7, 8, 10, 12, 15, 17, 19], hz = m => 440 * 2 ** ((m - 69) / 12);
  const PROG = { verse: [0, 0, -4, -2], chorus: [-4, -2, 0, 0], quiet: [-7, -5, -4, -2] }, MINOR = { 0: 1, '-5': 1, '-7': 1 };
  function tick() {
    if (!song || !on || ac.state !== 'running') { next = 0; return; }
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) { step(next); next += 60 / song.bpm / 4; beat++; }
  }
  // a held or plucked note: one or two detuned oscillators behind a filter that closes
  function note(type, m, t, d, v, to, cut, end = cut, wide = 0, a = .005) {
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(cut, t); if (end !== cut) f.frequency.exponentialRampToValueAtTime(end, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d * .6)); g.gain.exponentialRampToValueAtTime(.0001, t + d + .03); f.connect(g); g.connect(to);
    for (const c of wide ? [-wide, wide] : [0]) { const o = ac.createOscillator(); o.type = type; o.frequency.value = hz(m); o.detune.value = c; o.connect(f); o.start(t); o.stop(t + d + .05); }
    return g;
  }
  const drum = (n, t, v, rate = 1) => shot(n, t, v, mus, rate);
  function step(t) {
    const s = beat % 16, bar = (beat >> 4) % 32, boss = song.boss, beatLen = 60 / song.bpm / 4;
    const part = bar < 8 ? 'verse' : bar < 16 ? 'tune' : bar < 24 ? 'chorus' : bar < 28 ? 'quiet' : 'roll', hard = part === 'chorus' || (boss && part !== 'quiet');
    const off = PROG[part === 'chorus' ? 'chorus' : part === 'quiet' ? 'quiet' : 'verse'][bar % 4], r = song.root + off, third = MINOR[off] ? 3 : 4;
    if (s === 0 && (bar === 16 || bar === 0 && beat > 0 || boss && bar % 8 === 0)) drum('crash', t, .42);
    // drums
    if (part === 'quiet') { if (s === 0) drum('kick', t, .8); if (s % 4 === 2) drum('hat', t, .16); }
    else {
      if (hard ? s % 4 === 0 || boss && s === 10 : s === 0 || s === 8 || s === 10 && bar % 2) drum('kick', t, 1);
      if (s === 4 || s === 12) drum('snare', t, hard ? .7 : .55);
      if (hard && (s === 2 || s === 6 || s === 10 || s === 14)) drum('open', t, .17); else if (s % 2 === 0 || hard) drum('hat', t, s % 4 === 2 ? .27 : .14, vary(.04));
      if (part === 'roll' && (bar === 30 && s % 2 === 0 || bar === 31 && s < 8)) drum('snare', t, .2 + s * .025);
      if (bar === 31 && s >= 8) drum('tom', t, .75, 1.5 - (s - 8) * .1);
      if (bar % 8 === 7 && part !== 'roll' && s >= 13) drum('tom', t, .55, 1.35 - (s - 13) * .2);
    }
    // bass
    if (part === 'quiet') { if (s === 0) note('sawtooth', r - 12, t, beatLen * 15, .16, mus, 260, 260, 6, .08); }
    else if (hard ? s % 2 === 0 : [0, 3, 6, 8, 11, 14].includes(s)) {
      const up = hard ? (s % 4 === 2 ? 12 : 0) : s === 6 || s === 14 ? 12 : s === 11 ? 7 : 0;
      note('sawtooth', r - 12 + up, t, beatLen * 1.7, .27, mus, 1500, 220); note('square', r - 12 + up, t, beatLen * 1.5, .1, mus, 340);
    }
    // chords
    if (s === 0 && part !== 'chorus') for (const n of [0, third, 7]) note('sawtooth', r + 12 + n, t, beatLen * 15.5, part === 'quiet' ? .06 : .036, mus, 1100, 700, 9, .2);
    if (part === 'chorus' && [0, 3, 6, 10].includes(s)) for (const n of [0, 7, 12, 12 + third]) note('sawtooth', r + 12 + n, t, beatLen * 2, .05, mus, 3600, 900, 11);
    // a run of short notes under the quiet parts
    if ((part === 'quiet' || part === 'verse' && bar >= 4) && s % 2 === 0) { const n = [0, third, 7, 12, 7, third, 12, 7][(s / 2) | 0]; note('triangle', r + 24 + n, t, beatLen * 1.2, part === 'quiet' ? .11 : .06, mus, 4000); }
    // the tune of the stage, with its echo
    if (part === 'tune' || part === 'chorus' || part === 'roll' || boss && part === 'verse') {
      const pat = song.pat[(s + (bar % 4) * 4) % song.pat.length];
      if (pat >= 0 && (part !== 'chorus' || s % 2 === 0)) {
        const m = song.root + 12 + SC[pat] + (part === 'chorus' && bar >= 20 ? 12 : 0), long = part === 'chorus' ? 2.6 : 1.5;
        const g = note(boss ? 'square' : part === 'chorus' ? 'sawtooth' : 'triangle', m, t, beatLen * long, boss ? .075 : part === 'chorus' ? .11 : .17, mus, 3400, 1600, part === 'chorus' ? 8 : 0); g.connect(echo);
      }
    }
  }
  function music(o) { song = o; beat = 0; if (o && echo) echo.delayTime.value = 60 / o.bpm * .75; }
  function mute(v) { on = !v; if (out) out.gain.value = on ? .8 : 0; }
  function hush(v) { quiet = v; if (!sfx) return; sfx.gain.cancelScheduledValues(ac.currentTime); sfx.gain.setValueAtTime(v ? 0 : SFXV, ac.currentTime); if (v) { hushVoice(0); hushVoice(1); } }
  function pause(p) { if (ac) p ? ac.suspend() : ac.resume(); }
  return { hush, init, play, say, get voices() { return clips; }, get shouting() { return shout.map(n => !!n); }, music, mute, pause, get on() { return on; } };
})();
