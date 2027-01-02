// All sound is synthesised; nothing is downloaded.
import { TUNES } from './tunes.js';
import { RATE, CLIPS, WEAPON, GUN, MADE, bake } from './foley.js';
let ac = null, out, mus, noiseBuf, on = true, timer = 0, step = 0, mood = 'calm', nextT = 0;
export function startAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try { ac = new A(); } catch { return; }
  out = ac.createGain(); out.gain.value = on ? .5 : 0;
  const cp = ac.createDynamicsCompressor(); out.connect(cp); cp.connect(ac.destination);
  mus = ac.createGain(); mus.gain.value = .32; mus.connect(out); wire(); need(COMMON); for (const n of owed) need([n]);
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
// ---- recorded-like clips: made once by foley-worker.js, played from memory, sent through the room's echo
const bank = {}, asked = new Set(), owed = new Set(), COMMON = ['hurt', 'kill', 'dash', 'dashH', 'block', 'boom', 'rumble', 'charge', 'cast', 'stepL', 'stepH', 'skid', 'swing.great', 'hit.axe', 'heavy.hammer', 'shot.plasma', 'beam', 'laser', 'wind', 'stepB', 'final', 'fall', ...Object.keys(CLIPS).filter(n => /^(smash|on)\./.test(n))];
let bus, echo, wash, veil, worker, busy = 0, space = 2, mine = 'hero', beast = 'beast', slow = [], tick = 0;
function keep(n, L) { bank[n] = L.map(d => { const b = ac.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); return b; }); }
function byHand() { if (tick) return; tick = setInterval(() => { if (mood !== 'calm') return; const n = slow.shift(); if (!n) { clearInterval(tick); tick = 0; return; } if (!bank[n]) keep(n, bake(n)); }, 110); } // where workers are not allowed: between fights only, until then the plain sounds do
function need(L) {
  if (!ac) { for (const n of L) owed.add(n); return; } L = L.filter(n => CLIPS[n] && !asked.has(n)); if (!L.length) return; for (const n of L) asked.add(n); slow.push(...L);
  if (worker === undefined) try { worker = new Worker(new URL('./foley-worker.js', import.meta.url), { type: 'module' }); worker.onmessage = e => { slow = slow.filter(n => n !== e.data[0]); keep(...e.data); }; worker.onerror = () => { worker = null; byHand(); }; } catch { worker = null; }
  if (worker) worker.postMessage(L); else byHand();
}
// seconds the echo lasts, how bright it is, how much of it, and how muffled everything is (under water)
const SPACE = [[1.1, 2600, .16], [.7, 3000, .1], [2.6, 3600, .3], [2.3, 5200, .28], [1.7, 4600, .26], [2, 1100, .34, 3400], [2.5, 7000, .3], [1, 1900, .15], [1.9, 1700, .26], [.9, 4200, .1], [1.5, 4200, .24], [.6, 3400, .09], [2.8, 2400, .3], [3.1, 2600, .34], [1.5, 1900, .22], [1.2, 1500, .2], [2.4, 3800, .3], [1.6, 2600, .2], [2.9, 3000, .32], [2.2, 7600, .32]];
function wire() { bus = ac.createGain(); bus.gain.value = .55; veil = ac.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 18000; bus.connect(veil); veil.connect(out); echo = ac.createConvolver(); wash = ac.createGain(); wash.gain.value = 1; bus.connect(echo); echo.connect(wash); wash.connect(out); const m = ac.createGain(); m.gain.value = .5; mus.connect(m); m.connect(echo); setSpace(space); }
export function setSpace(i) {
  space = SPACE[i] ? i : 2; if (!ac) return; const [T, hz, wet, under] = SPACE[space], n = T * ac.sampleRate | 0, b = ac.createBuffer(2, n, ac.sampleRate), k0 = 1 - Math.exp(-2 * Math.PI * hz / ac.sampleRate); let e = 0;
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; const head = ac.sampleRate * .012 | 0; for (let j = head; j < n; j++) { const t = j / n, k = k0 * (1 - t * .7); y += k * (Math.random() * 2 - 1 - y); d[j] = y * Math.exp(-6.2 * t); } for (let q = 0; q < 6; q++) d[head + (Math.random() * .05 * ac.sampleRate | 0)] += (Math.random() < .5 ? -1 : 1) * .5 * .8 ** q; for (const v of d) e += v * v; }
  echo.normalize = false; const g = .9 / Math.sqrt(e / 2); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let j = 0; j < n; j++) d[j] *= g; } echo.buffer = b; const t = ac.currentTime; wash.gain.setTargetAtTime(wet, t, .1); veil.frequency.setTargetAtTime(under || 18000, t, .1);
}
// who is playing, who stands beside them, what they fight
const kit = id => { const w = WEAPON[id] || 'blade'; return ['swing.' + w, 'hit.' + w, 'heavy.' + w, ...(GUN[id] ? ['shot.' + GUN[id]] : [])]; };
export function setArms(id, pals = []) { mine = id; for (const q of [id, ...pals]) need(kit(q)); }
export function setBeast(k) { beast = k; need(['roar.' + k]); }
const duck = (d, t) => { const g = mus.gain, T = ac.currentTime; g.cancelScheduledValues(T); g.setTargetAtTime(.32 * d, T, .015); g.setTargetAtTime(.32, T + t, .25); };
const HEAVY = new Set(['silver', 'titan', 'rust', 'tree', 'prophet', 'king']), FOE = { swing: 'swing.great', hit: 'hit.axe', heavy: 'heavy.hammer', shot: 'shot.plasma' };
function named(n, who) { if (n === 'zap') return 'laser'; if (n === 'roar') return 'roar.' + beast; if (who === 'foe') return FOE[n] || n; const id = who || mine; if (n === 'shot') return 'shot.' + (GUN[id] || 'plasma'); if (n === 'dash') return HEAVY.has(id) ? 'dashH' : n; return FOE[n] ? n + '.' + (WEAPON[id] || 'blade') : n; }
function ring(n, vol = 1) {
  const L = bank[n]; if (!L) { need([n]); return false; } if (busy > 22 && CLIPS[n][1] < .5) return true; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = L[Math.random() * L.length | 0]; s.playbackRate.value = .95 + Math.random() * .1; g.gain.value = CLIPS[n][1] * vol; s.connect(g);
  if (ac.createStereoPanner && vol < 1) { const p = ac.createStereoPanner(); p.pan.value = Math.random() * .7 - .35; g.connect(p); p.connect(bus); } else g.connect(bus); busy++; s.onended = () => { busy--; }; s.start(); return true;
}
export function sfx(n, who, vol = 1) {
  if (!ac || !on || ac.state !== 'running') return; const t = ac.currentTime, c = named(n, who); if (t - (last[c] || -1) < .045) return; last[c] = t; if (n === 'boom' || n === 'final' || n === 'roar') duck(n === 'final' ? .12 : .45, n === 'final' ? 1.9 : .5);
  if (CLIPS[c]) { if (ring(c, vol)) return; if (c === n && !S[n]) return; } const f = S[n]; if (f) f();
}
export const struck = (k, vol = 1) => sfx('on.' + (MADE[k] || 'flesh'), undefined, vol);
// for the tests: one clip, the way it leaves the speaker
export const soundbook = { CLIPS, WEAPON, GUN, MADE, have: () => Object.keys(bank), worker: () => !!worker, left: () => slow.length };
// A step sequencer. The place decides the tune (tunes.js), the mood how much of it is played: `calm` is the tune alone at
// half the pace, `fight` adds bass and drums, `boss` is faster, lower and takes the second melody. `heat` comes with a boss's rage.
let tune = TUNES.title, heat = false;
export function setTune(k) { const t = typeof k === 'number' ? TUNES.s[k] : TUNES[k]; if (!t || t === tune) return; tune = t; step = 0; }
export function setHeat(v) { heat = v; }
const hz = m => 440 * 2 ** ((m - 69) / 12), deg = c => c === '-' ? -1 : parseInt(c, 36), note = (t, d) => t.key + t.sc[d % t.sc.length] + 12 * (d / t.sc.length | 0);
function choir(t, d, len, at) { // many voices far away
  const T0 = ac.currentTime + at, f = ac.createBiquadFilter(), a = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 760; a.gain.setValueAtTime(.0001, T0); a.gain.linearRampToValueAtTime(.085, T0 + len * .3); a.gain.linearRampToValueAtTime(.0001, T0 + len * 1.1); f.connect(a); a.connect(mus);
  for (const q of [0, 2, 4]) for (const e of [-7, 6]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(note(t, d + q) + 12); o.detune.value = e; o.connect(f); o.start(T0); o.stop(T0 + len * 1.15); }
}
function play(t, md, n, at, d) { // one sixteenth
  const i = n % 16, bar = (n / 16 | 0) % 4, root = t.prog[bar], war = md !== 'calm', boss = md === 'boss';
  const b = war ? deg(t.bass[i]) : i === 0 || i === 8 ? i ? 4 : 0 : -1; if (b >= 0) { const f = hz(note(t, root + b) - (boss && t.key > 36 ? 12 : 0)); tone(f, f, d * (war ? 1.7 : 5), war ? t.low : 'triangle', war ? t.low === 'sawtooth' ? .15 : .32 : .28, at, mus); }
  const second = boss ? n % 64 >= 32 || n % 128 < 64 : n % 128 >= 96, l = deg((second ? t.hook : t.tune)[n % 32]); if (l >= 0) { const f = hz(note(t, l) + (t.key < 37 ? 24 : 12)), g = t.lead === 'triangle' ? .17 : t.lead === 'square' ? .06 : .07; tone(f, f, d * (war ? 2.6 : 4), t.lead, war ? g : g * .8, at, mus); if (boss) tone(f / 2, f / 2, d * 2.2, 'triangle', .09, at, mus); }
  if (!war && i % 4 === 2) { const f = hz(note(t, root + [0, 2, 4, 2][i >> 2]) + 12); tone(f, f, d * 3, 'sine', .07, at, mus); }
  if (t.choir && i === 0) choir(t, root, d * 16, at); if (!war) return; const [K, S2, H] = t.kit, hit = (p, f) => { const c = p[i]; if (c !== '-') f(c === 'x' ? 1 : .5); };
  hit(K, v => { tone(130, 40, .16, 'sine', .7 * v, at, mus); if (boss && t.choir) tone(64, 30, .5, 'sine', .5 * v, at, mus); }); hit(S2, v => noise(1900, 900, .13, .4 * v, .6, 'bandpass', at, mus)); hit(H, v => noise(8000, 7000, .03, .1 * v, 1, 'highpass', at, mus)); if (boss && i % 4 === 2) noise(9000, 8000, .03, .07, 1, 'highpass', at, mus); if (boss && heat && i % 2) tone(hz(note(t, root)), hz(note(t, root)), d, 'square', .05, at, mus);
}
const pace = (t, md) => 15 / (t.bpm * (md === 'calm' ? .62 : md === 'boss' ? heat ? 1.2 : 1.08 : 1));
function music() {
  if (ac.state !== 'running') { nextT = ac.currentTime + .1; return; }
  if (nextT < ac.currentTime - .3) nextT = ac.currentTime + .05;
  while (nextT < ac.currentTime + .18) { const d = pace(tune, mood); play(tune, mood, step, Math.max(0, nextT - ac.currentTime), d); step++; nextT += d; }
}
// the same notes written into an OfflineAudioContext, to listen to a tune without playing it
export function score(ctx, k, md, secs, hot = false) {
  const was = [ac, out, mus, noiseBuf, heat], t = typeof k === 'number' ? TUNES.s[k] : TUNES[k]; ac = ctx; heat = hot; out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination); mus = ctx.createGain(); mus.gain.value = .32; mus.connect(out); noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const q = noiseBuf.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1;
  const d = pace(t, md); for (let n = 0; n * d < secs; n++) play(t, md, n, n * d, d); [ac, out, mus, noiseBuf, heat] = was;
}
