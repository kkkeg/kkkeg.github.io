// Music and effects are synthesised. Only the shouts of the super moves are recordings (voice.js).
const Snd = (() => {
  let quiet = false, ac, out, mus, sfx, vox, shout = [], noise, on = true, timer, next = 0, beat = 0, song = null; const last = {};
  function init() {
    if (ac) { ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); const cmp = ac.createDynamicsCompressor(); cmp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = on ? .8 : 0; out.connect(cmp);
    mus = ac.createGain(); mus.gain.value = .34; mus.connect(out); sfx = ac.createGain(); sfx.gain.value = quiet ? 0 : .55; sfx.connect(out); vox = ac.createGain(); vox.gain.value = 1.9; vox.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    timer = setInterval(tick, 60); (async () => { for (const id in window.VOX || {}) await clip(id); })();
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
    for (const [g, v] of [[mus, .34], [sfx, quiet ? 0 : .55]]) { const e = t + Math.min(b.duration, 1.7); g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v * .28, t, .03); g.gain.setTargetAtTime(v, Math.max(t + .1, e - .25), .12); }
  }
  function hushVoice(side) { const n = shout[side]; if (n) { shout[side] = null; try { n.stop(); } catch { } } }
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
  function thud(t, p) {
    const r = .9 + Math.random() * .2, k = [.5, .72, .9, 1.1, 1.3][p]; hiss(5600 * r, 2400, t, .018 + p * .006, .42 * k, sfx, 'highpass'); hiss((1500 + p * 520) * r, 130, t, .06 + p * .055, .85 * k, sfx, 'lowpass'); tone('sine', (250 - p * 22) * r, 62 - p * 9, t, .09 + p * .075, .95 * k, sfx, .001); if (p > 1) tone('square', 150 * r, 48, t, .05 + p * .03, .24, sfx, .001, 1100);
    if (p > 2) { tone('sine', 92, 26, t + .02, .34 + (p - 3) * .5, 1, sfx, .004); hiss(900, 60, t + .05, .4 + (p - 3) * .6, .42, sfx, 'lowpass'); mus.gain.cancelScheduledValues(t); mus.gain.setTargetAtTime(.09, t, .012); mus.gain.setTargetAtTime(.34, t + .22 + (p - 3) * .4, .12); }
  }
  const FX = {
    shot: t => tone('square', 900, 340, t, .05, .035, sfx, .002, 2600),
    hit: t => hiss(3200, 1200, t, .04, .07, sfx),
    boom: t => { hiss(900, 60, t, .5, .6, sfx, 'lowpass'); tone('sine', 130, 34, t, .45, .6, sfx); },
    big: t => { hiss(2400, 40, t, 1.6, .9, sfx, 'lowpass'); tone('sine', 90, 22, t, 1.5, .9, sfx); tone('sawtooth', 220, 30, t, .8, .2, sfx, .01, 700); },
    hurt: t => { tone('sawtooth', 320, 60, t, .4, .4, sfx, .003, 1500); hiss(1500, 200, t, .3, .5, sfx); },
    punch: t => { hiss(300, 3000, t, .35, .4, sfx); tone('sawtooth', 90, 420, t, .3, .25, sfx, .01, 1200); },
    clang: t => { [310, 517, 803, 1190].forEach((f, i) => tone('square', f, f * .97, t, .3 - i * .05, .13, sfx, .001)); hiss(1800, 90, t, .4, .7, sfx, 'lowpass'); },
    beam: t => { tone('sawtooth', 60, 300, t, .5, .4, sfx, .1, 1500); tone('sawtooth', 220, 210, t + .3, 2.1, .16, sfx, .05, 1900); hiss(500, 2400, t, 2.3, .28, sfx); },
    laser: t => { tone('sawtooth', 1400, 180, t, .35, .13, sfx, .002, 3000); },
    splash: t => { hiss(900, 3800, t, .1, .4, sfx, 'bandpass', 1.2); hiss(3400, 260, t + .05, .5, .5, sfx, 'lowpass'); tone('sine', 95, 38, t, .22, .5, sfx); },
    warn: t => { for (let i = 0; i < 3; i++) tone('square', 520, 390, t + i * .42, .3, .16, sfx, .01, 1300); },
    roar: t => { tone('sawtooth', 120, 44, t, 1.2, .5, sfx, .08, 500); tone('sawtooth', 127, 40, t, 1.2, .4, sfx, .08, 420); hiss(500, 160, t, 1.1, .5, sfx, 'bandpass', 2); },
    thunder: t => { hiss(4000, 80, t, .6, .5, sfx, 'lowpass'); },
    gear: t => { tone('triangle', 880, 880, t, .07, .16, sfx); tone('triangle', 1320, 1320, t + .05, .1, .16, sfx); },
    heal: t => [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, t + i * .07, .18, .2, sfx)),
    pick: t => [392, 523, 784].forEach((f, i) => tone('square', f, f, t + i * .06, .14, .1, sfx, .003, 2600)),
    ready: t => [784, 1175].forEach((f, i) => tone('triangle', f, f, t + i * .09, .22, .18, sfx)),
    whoosh: t => hiss(700, 2600, t, .1, .22, sfx), whooshBig: t => { hiss(300, 1900, t, .2, .4, sfx); tone('sine', 160, 60, t, .16, .2, sfx); },
    // Blows by weight: a click for the contact, a body for the mass, a low drop for the force.
    ...Object.fromEntries([0, 1, 2, 3, 4].flatMap(p => [['hit' + p, t => thud(t, p)], ['cut' + p, t => { const r = .92 + Math.random() * .16; hiss(7600 * r, 2100, t, .07 + p * .025, .42 + p * .08, sfx, 'bandpass', 2.4); [2090, 3170, 4310].forEach((f, i) => tone('triangle', f * r, f * r * .97, t, .1 + p * .05 - i * .02, .09, sfx, .001)); thud(t + .012, Math.max(0, p - 1)); }]])),
    punchhit: t => { hiss(1700, 300, t, .09, .8, sfx, 'lowpass'); tone('sine', 210, 60, t, .12, .8, sfx); tone('square', 130, 60, t, .05, .2, sfx, .001, 900); },
    heavyhit: t => { hiss(2600, 120, t, .24, .95, sfx, 'lowpass'); tone('sine', 150, 34, t, .3, 1, sfx); tone('sawtooth', 300, 50, t, .12, .3, sfx, .001, 1400); },
    block: t => { tone('square', 740, 700, t, .08, .12, sfx, .001, 3000); hiss(3600, 1500, t, .08, .35, sfx); }, parry: t => { [1318, 1976, 2637].forEach((f, i) => tone('triangle', f, f, t + i * .03, .35, .22, sfx, .001)); },
    crush: t => { hiss(5000, 500, t, .4, .6, sfx, 'highpass'); tone('square', 900, 90, t, .35, .25, sfx, .001, 2400); }, jump: t => tone('sine', 180, 420, t, .12, .18, sfx), land: t => { tone('sine', 110, 40, t, .16, .7, sfx); hiss(500, 100, t, .15, .5, sfx, 'lowpass'); },
    step: t => { tone('sine', 82, 34, t, .13, .34, sfx); hiss(320, 90, t, .09, .2, sfx, 'lowpass'); },
    blink: t => { tone('sine', 1500, 200, t, .2, .25, sfx); hiss(5000, 800, t, .2, .2, sfx); }, beam2: t => { tone('sawtooth', 180, 520, t, .35, .2, sfx, .02, 1700); hiss(600, 2400, t, .4, .25, sfx); },
    super: t => { tone('sawtooth', 70, 560, t, .7, .35, sfx, .05, 2200); tone('triangle', 1046, 1046, t, .6, .2, sfx); tone('triangle', 1568, 1568, t + .06, .6, .16, sfx); hiss(300, 5000, t, .65, .35, sfx); },
    ko: t => { hiss(3000, 40, t, 1.7, 1, sfx, 'lowpass'); tone('sine', 120, 22, t, 1.5, 1, sfx); [196, 233, 294].forEach(f => tone('sawtooth', f, f * .5, t + .05, 1.3, .14, sfx, .01, 1600)); },
    bell: t => [784, 1176, 1570].forEach((f, i) => tone('triangle', f, f * .995, t, 1.1 - i * .25, .3, sfx, .001)), move: t => tone('square', 660, 660, t, .04, .07, sfx, .001, 2600),
    win: t => [262, 330, 392, 523, 659, 784].forEach((f, i) => { tone('sawtooth', f, f, t + i * .13, .5, .13, sfx, .01, 2200); }),
  };
  const GAP = { shot: .07, hit: .05, boom: .05, gear: .05, laser: .06, thunder: .06, punchhit: .03, whoosh: .05, move: .04 };
  function play(n) { if (!ac || !on) return; const t = ac.currentTime; if (last[n] && t - last[n] < (GAP[n] || .03)) return; last[n] = t; FX[n](t); }
  // Music: a 16 step loop; root note, scale and tempo come from the stage.
  const SC = [0, 3, 5, 7, 8, 10, 12, 15, 17, 19], hz = m => 440 * 2 ** ((m - 69) / 12);
  function tick() {
    if (!song || !on || ac.state !== 'running') { next = 0; return; }
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) { step(next); next += 60 / song.bpm / 4; beat++; }
  }
  function step(t) {
    const s = beat % 16, bar = (beat >> 4) % 4, r = song.root + [0, 0, -4, -2][bar], b = song.boss;
    if (s % 4 === 0 || (b && s === 10)) { tone('sine', 150, 42, t, .16, .9, mus); }
    if (s % 8 === 4) { hiss(1900, 900, t, .13, .5, mus, 'highpass'); tone('triangle', 210, 120, t, .09, .35, mus); }
    if (s % 2 === (b ? 0 : 1)) hiss(8000, 7000, t, .03, .16, mus, 'highpass');
    if (b || s % 2 === 0) tone('sawtooth', hz(r - 24 + (s % 8 === 6 ? 12 : 0)), hz(r - 24 + (s % 8 === 6 ? 12 : 0)), t, .13, .42, mus, .004, b ? 750 : 480);
    const pat = song.pat[(s + bar * 3) % song.pat.length];
    if (pat >= 0) tone(b ? 'square' : 'triangle', hz(r + SC[pat]), hz(r + SC[pat]), t, .17, b ? .11 : .2, mus, .004, 2400);
    if (s === 0) [0, 7, 15].forEach(n => tone('sawtooth', hz(r + n - 12), hz(r + n - 12), t, 60 / song.bpm * 3.6, .055, mus, .25, 900));
  }
  function music(o) { song = o; beat = 0; }
  function mute(v) { on = !v; if (out) out.gain.value = on ? .8 : 0; }
  function hush(v) { quiet = v; if (!sfx) return; sfx.gain.cancelScheduledValues(ac.currentTime); sfx.gain.setValueAtTime(v ? 0 : .55, ac.currentTime); if (v) { hushVoice(0); hushVoice(1); } }
  function pause(p) { if (ac) p ? ac.suspend() : ac.resume(); }
  return { hush, init, play, say, get voices() { return clips; }, get shouting() { return shout.map(n => !!n); }, music, mute, pause, get on() { return on; } };
})();
