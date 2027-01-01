// All sound is synthesised; nothing is downloaded.
let ac = null, out, mus, noiseBuf, on = true, timer = 0, step = 0, mood = 'calm', nextT = 0;
export function startAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try { ac = new A(); } catch { return; }
  out = ac.createGain(); out.gain.value = on ? .5 : 0;
  const cp = ac.createDynamicsCompressor(); out.connect(cp); cp.connect(ac.destination);
  mus = ac.createGain(); mus.gain.value = .32; mus.connect(out);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  nextT = ac.currentTime + .1; timer = setInterval(music, 60);
}
export function setSound(v) { on = v; if (ac) out.gain.setTargetAtTime(v ? .5 : 0, ac.currentTime, .03); }
export function setMood(m) { mood = m; }
export function pauseAudio(p) { if (ac) (p ? ac.suspend() : ac.resume()).catch(() => {}); }
function tone(f0, f1, t, type = 'sine', g = .3, at = 0, dst = out) {
  const o = ac.createOscillator(), a = ac.createGain(), T = ac.currentTime + at; o.type = type;
  o.frequency.setValueAtTime(f0, T); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + t);
  a.gain.setValueAtTime(.0001, T); a.gain.exponentialRampToValueAtTime(g, T + .006); a.gain.exponentialRampToValueAtTime(.0001, T + t);
  o.connect(a); a.connect(dst); o.start(T); o.stop(T + t + .02);
}
function noise(f0, f1, t, g = .3, q = 1, type = 'bandpass', at = 0, dst = out) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(), T = ac.currentTime + at; s.buffer = noiseBuf; s.loop = true;
  b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, T); b.frequency.exponentialRampToValueAtTime(f1, T + t);
  a.gain.setValueAtTime(g, T); a.gain.exponentialRampToValueAtTime(.0001, T + t); s.connect(b); b.connect(a); a.connect(dst); s.start(T, Math.random()); s.stop(T + t + .02);
}
const S = {
  swing: () => { noise(900, 3600, .16, .22, 1.4); tone(420, 900, .12, 'sawtooth', .035); },
  hit: () => { const k = .9 + Math.random() * .25; noise(5200, 1800, .05, .34, .7); noise(2300 * k, 260, .14, .42, .8); tone(210 * k, 48, .16, 'square', .15); tone(95 * k, 42, .17, 'sine', .4); },
  heavy: () => { noise(6000, 1400, .07, .45, .6); noise(1500, 90, .34, .55, .6); tone(150, 32, .38, 'sine', .7); tone(300, 60, .16, 'square', .14); noise(420, 70, .5, .3, .5, 'lowpass', .04); tone(1900, 1500, .22, 'triangle', .05, .01); },
  hurt: () => { tone(260, 70, .25, 'sawtooth', .2); noise(700, 200, .2, .3); },
  block: () => { tone(1200, 1900, .25, 'triangle', .2); tone(1800, 2400, .3, 'sine', .12); },
  dash: () => noise(400, 2600, .22, .3, .9),
  shot: () => { tone(700, 120, .18, 'square', .09); noise(1800, 400, .12, .18); },
  cast: () => { tone(300, 760, .4, 'sine', .1); tone(452, 1130, .4, 'sine', .06); },
  kill: () => { noise(3000, 400, .1, .3, .6); noise(1200, 60, .55, .42, .5); tone(330, 45, .4, 'triangle', .2); tone(90, 28, .5, 'sine', .5, .03); },
  pick: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .22, 'triangle', .13, i * .06)),
  gate: () => { tone(60, 90, 1.1, 'sawtooth', .1); noise(200, 800, 1, .16, .6); },
  charge: () => { tone(110, 880, .5, 'sawtooth', .09); tone(220, 1760, .5, 'sine', .1); },
  beam: () => { tone(520, 90, .9, 'sawtooth', .2); noise(3000, 300, .9, .4, .5); tone(70, 34, .9, 'sine', .5); },
  boom: () => { noise(900, 50, .6, .6, .5, 'lowpass'); tone(120, 28, .55, 'sine', .65); noise(3200, 300, .2, .25, .6); },
  wind: () => { noise(300, 1500, .9, .3, 1.4); noise(1700, 350, 1.3, .26, 1.2, 'bandpass', .3); },
  roar: () => { tone(95, 42, 1.6, 'sawtooth', .34); tone(141, 50, 1.5, 'square', .12); noise(500, 120, 1.6, .5, .7); },
  rumble: () => { tone(52, 32, .8, 'sine', .5); noise(160, 60, .8, .5, .5, 'lowpass'); },
  zap: () => S.laser(),
  laser: () => { tone(180, 160, 1.5, 'sawtooth', .13); tone(364, 320, 1.5, 'square', .05); noise(2400, 1800, 1.5, .14, 2); },
  win: () => [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, .7, 'triangle', .16, i * .13)),
  lose: () => [330, 262, 208, 156].forEach((f, i) => tone(f, f * .98, .6, 'triangle', .18, i * .22)),
};
const last = {};
export function sfx(n) { if (!ac || !on || ac.state !== 'running') return; const t = ac.currentTime; if (t - (last[n] || -1) < .045) return; last[n] = t; S[n](); }
// A small step sequencer; the mood decides tempo, bass line and how many voices play.
const M = {
  calm: { bpm: 84, bass: [38, 0, 0, 0, 38, 0, 45, 0, 34, 0, 0, 0, 41, 0, 0, 0], lead: [62, 0, 69, 0, 0, 65, 0, 0, 60, 0, 65, 0, 0, 69, 0, 0], drum: 0 },
  fight: { bpm: 132, bass: [38, 38, 50, 38, 38, 48, 38, 50, 34, 34, 46, 34, 36, 36, 48, 43], lead: [0, 0, 62, 0, 65, 0, 0, 69, 0, 0, 67, 0, 65, 0, 64, 0], drum: 1 },
  boss: { bpm: 148, bass: [33, 33, 45, 33, 34, 34, 46, 34, 33, 33, 45, 33, 39, 39, 38, 36], lead: [57, 0, 58, 57, 0, 0, 64, 0, 63, 0, 57, 0, 58, 0, 52, 0], drum: 2 },
};
const hz = m => 440 * 2 ** ((m - 69) / 12);
function music() {
  if (ac.state !== 'running') { nextT = ac.currentTime + .1; return; }
  if (nextT < ac.currentTime - .3) nextT = ac.currentTime + .05;
  while (nextT < ac.currentTime + .18) {
    const m = M[mood], i = step % 16, at = Math.max(0, nextT - ac.currentTime), d = 60 / m.bpm / 4 * (m.drum ? 1 : 2);
    if (m.bass[i]) tone(hz(m.bass[i]), hz(m.bass[i]), d * 1.7, m.drum ? 'sawtooth' : 'triangle', m.drum ? .16 : .3, at, mus);
    if (m.lead[i]) tone(hz(m.lead[i]), hz(m.lead[i]), d * 2.6, 'triangle', .15, at, mus);
    if (m.drum) {
      if (i % 8 === 0 || (m.drum > 1 && i % 8 === 6)) tone(130, 40, .16, 'sine', .7, at, mus);
      if (i % 8 === 4) noise(1900, 900, .13, .4, .6, 'bandpass', at, mus);
      if (i % 2 === 0) noise(8000, 7000, .03, .1, 1, 'highpass', at, mus);
    }
    step++; nextT += d;
  }
}
