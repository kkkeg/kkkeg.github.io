'use strict';
/* 효과음: 소리 파일 없이 그 자리에서 만들어요. Sound.play('이름') */
window.Sound = (() => {
  let ctx, out, hiss, muted = false;
  function wire(c) { // 소리가 겹쳐도 찢어지지 않게 마지막에 눌러 줘요
    ctx = c; out = c.createGain(); out.gain.value = 1.7; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 8; out.connect(comp).connect(c.destination);
    hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function wake() {
    if (!ctx) try { wire(new (window.AudioContext || window.webkitAudioContext)()); } catch (e) { return; }
    if (ctx.state !== 'running' && ctx.resume) ctx.resume().catch(() => {});
  }
  // 음: 높이, 시작, 길이, 크기, 모양, 끝 높이
  function tone(f, at, len, vol, type = 'triangle', to) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(vol * .03, t + len); g.gain.linearRampToValueAtTime(0, t + len + .015); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
  }
  // 바람·바삭 소리
  function noise(at, len, vol, kind, f, to, q = 1) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = hiss; b.type = kind; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(vol * .02, t + len); g.gain.linearRampToValueAtTime(0, t + len + .015); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + len + .02);
  }
  const run = (list, gap, len, vol, type) => list.forEach((f, i) => tone(f, i * gap, len, vol, type));
  const SFX = {
    bell() { [659, 523, 587, 392].forEach((f, i) => { tone(f, i * .42, 1.1, .2, 'sine'); tone(f * 2, i * .42, .6, .06, 'sine'); }); }, // 딩동댕동
    tick() { tone(880, 0, .16, .4); tone(1760, 0, .1, .15, 'sine'); }, go() { run([784, 988, 1175, 1568], .07, .22, .2, 'square'); },
    crunch() { for (let i = 0; i < 3; i++) noise(i * .045, .05, .5, 'bandpass', 1700 + Math.random() * 1500, 0, 1.2); tone(160, 0, .06, .12, 'sine', 90); }, // 바삭
    kick(v = 1) { tone(150, 0, .16, .5 * v, 'sine', 48); }, hat(v = 1) { noise(0, .05, .3 * v, 'highpass', 7000); }, clap(v = 1) { noise(0, .13, .9 * v, 'bandpass', 1800, 0, .7); }, // 쿵 치 짝
    bass(f, v = 1) { tone(f, 0, .17, .2 * v, 'triangle'); }, lead(f, v = 1) { tone(f, 0, .15, .1 * v, 'square'); },
    paper() { noise(0, .1, .4, 'highpass', 3200, 5200); }, // 부스럭
    sent() { noise(0, .22, .25, 'bandpass', 900, 4200, 2); run([988, 1319], .1, .25, .16, 'sine'); }, // 슝
    pop() { tone(420, 0, .12, .45, 'sine', 1250); tone(1568, .07, .14, .1, 'sine'); }, // 뽁
    warn() { tone(196, 0, .16, .32, 'sawtooth'); tone(233, .17, .3, .32, 'sawtooth'); }, // 두둥
    watch() { for (const f of [147, 208, 294]) tone(f, 0, .6, .3, 'sawtooth'); noise(0, .25, .8, 'lowpass', 900); }, // 쾅!
    bank() { run([784, 988, 1175, 1568, 1976], .055, .2, .17, 'triangle'); tone(2637, .28, .35, .07, 'sine'); }, // 짤랑
    caught() { [392, 370, 349, 262].forEach((f, i) => tone(f, i * .19, i === 3 ? .6 : .18, .2, 'sawtooth', i === 3 ? 190 : 0)); }, // 뿌뿌뿌~
    heel() { noise(0, .05, 1.2, 'bandpass', 2300, 0, 1.5); tone(620, 0, .09, .4, 'square', 300); }, // 또각
    boss() { for (const f of [98, 117, 139]) tone(f, 0, .9, .2, 'sawtooth'); }, // 쿠궁
    tell() { run([659, 880], .09, .16, .2, 'square'); }, point() { tone(330, 0, .18, .25, 'square', 990); },
    right() { run([523, 659, 784, 1047], .08, .24, .2, 'square'); }, lie() { tone(311, 0, .22, .25, 'sawtooth'); tone(220, .22, .5, .25, 'sawtooth', 150); }, // 띠로리
    smoke() { noise(0, 1, .5, 'bandpass', 600, 2600, .7); }, final() { for (let i = 0; i < 6; i++) tone(i % 2 ? 740 : 988, i * .1, .1, .17, 'square'); }, // 삐뽀
    badge() { run([523, 659, 784, 1047, 1319, 1568], .07, .35, .17, 'triangle'); }, buy() { tone(1319, 0, .08, .2, 'square'); tone(1760, .08, .35, .17, 'square'); },
    hello() { run([587, 784], .1, .2, .16, 'sine'); }, click() { tone(620, 0, .07, .2, 'triangle', 820); },
    end() { bellLike(); }, win() { run([523, 523, 523, 698, 880, 784, 880, 1047], .12, .28, .18, 'square'); },
  };
  function bellLike() { [392, 523, 659, 784].forEach((f, i) => { tone(f, i * .13, .5, .17); }); }
  function play(name, ...a) { if (ctx && !muted && Object.hasOwn(SFX, name)) try { SFX[name](...a); } catch (e) {} }
  return { wake, play, wire, names: Object.keys(SFX), set muted(v) { muted = v; }, get muted() { return muted; } };
})();
