'use strict';
// 모든 효과음은 WebAudio로 즉석 합성한다 (음원 파일 없음)
const Sfx = {
  ctx: null, out: null, noise: null, lis: { x: 0, z: 0, yaw: 0 },

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = this.ctx = new AC();
      this.out = c.createGain(); this.out.gain.value = CFG.vol;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14;
      this.out.connect(comp).connect(c.destination);
      const len = c.sampleRate * 2, b = this.noise = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // 건물 사이에서 울리는 잔향
      const ir = c.createBuffer(2, c.sampleRate * 1.8, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const a = ir.getChannelData(ch);
        for (let i = 0; i < a.length; i++) {
          const t = i / c.sampleRate;
          const slap = (t > .09 && t < .1) || (t > .21 && t < .22) || (t > .37 && t < .385) ? 5 : 1;
          a[i] = (Math.random() * 2 - 1) * Math.exp(-t * 3.6) * slap * .5;
        }
      }
      this.verb = c.createConvolver(); this.verb.buffer = ir;
      const vg = c.createGain(); vg.gain.value = .35;
      this.verb.connect(vg).connect(this.out);
      this.wind();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  },
  setVol(v) { if (this.out) this.out.gain.value = v; },

  wind() {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = .6;
    const g = c.createGain(); g.gain.value = .025;
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .13; lg.gain.value = .014;
    l.connect(lg).connect(g.gain); l.start();
    s.connect(f).connect(g).connect(this.out); s.start();
  },
  // 위치에 따른 좌우 패닝과 거리 감쇠
  bus(pos, wet = 0) {
    const c = this.ctx, g = c.createGain(); let delay = 0;
    if (pos) {
      const dx = pos.x - this.lis.x, dz = pos.z - this.lis.z, d = Math.hypot(dx, dz);
      const p = c.createStereoPanner();
      p.pan.value = clamp(-Math.sin(Math.atan2(-dx, -dz) - this.lis.yaw), -1, 1) * Math.min(1, d / 6) * .85;
      g.gain.value = 1 / (1 + d * .018); delay = d / 343;
      g.connect(p).connect(this.out);
    } else g.connect(this.out);
    if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.verb); }
    return { g, t: c.currentTime + delay };
  },
  burst(b, at, dur, type, f0, f1, vol, q = .7) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    const t = b.t + at;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0006, t + dur);
    s.connect(f).connect(g).connect(b.g); s.start(t, Math.random() * 1.2, dur + .05);
  },
  tone(b, at, dur, type, f0, f1, vol) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = b.t + at;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0006, t + dur);
    o.connect(g).connect(b.g); o.start(t); o.stop(t + dur + .02);
  },
  play(name, pos) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const b = this.bus(pos, name === 'shot' ? .9 : name === 'break' ? .3 : .05);
    switch (name) {
      case 'shot':
        this.burst(b, 0, .05, 'highpass', 2500, 1200, .8);
        this.burst(b, 0, .4, 'lowpass', 3800, 160, 1.1);
        this.tone(b, 0, .24, 'sine', 170, 38, 1.1); break;
      case 'bolt':
        this.burst(b, .16, .05, 'bandpass', 2600, 2000, .5, 4); this.burst(b, .34, .07, 'bandpass', 1500, 1100, .5, 3);
        this.burst(b, .62, .06, 'bandpass', 1900, 2500, .5, 3); this.burst(b, .8, .05, 'bandpass', 3000, 2400, .55, 5);
        this.tone(b, .95, .1, 'triangle', 3600, 3100, .05); break;
      case 'reload':
        this.burst(b, .15, .08, 'bandpass', 1300, 900, .5, 3); this.burst(b, .95, .07, 'bandpass', 900, 1400, .6, 3);
        this.burst(b, 1.6, .06, 'bandpass', 1900, 2500, .5, 3); this.burst(b, 1.85, .05, 'bandpass', 3000, 2400, .55, 5); break;
      case 'dry': this.burst(b, 0, .04, 'bandpass', 3200, 2600, .4, 5); break;
      case 'hit': this.tone(b, 0, .07, 'square', 900, 700, .12); this.burst(b, 0, .06, 'bandpass', 1800, 900, .5, 2); break;
      case 'head': this.tone(b, 0, .5, 'sine', 2093, 2080, .3); this.tone(b, .05, .6, 'sine', 3136, 3120, .2); this.burst(b, 0, .05, 'highpass', 4000, 3000, .5); break;
      case 'hurt': this.tone(b, 0, .2, 'sine', 140, 50, .9); this.burst(b, 0, .16, 'lowpass', 1300, 300, .8); break;
      case 'whiz': this.burst(b, 0, .16, 'bandpass', 5200, 1300, .7, 3); break;
      case 'thud': this.burst(b, 0, .14, 'lowpass', 1900, 300, .6); break;
      case 'break': for (let i = 0; i < 5; i++) this.tone(b, i * .025, .09, 'triangle', rand(1400, 3600), 900, .14); this.burst(b, 0, .2, 'highpass', 2200, 1500, .5); break;
      case 'step': this.burst(b, 0, .06, 'lowpass', rand(500, 800), 160, .16); break;
      case 'scope': this.burst(b, 0, .05, 'bandpass', 1100, 1900, .16, 2); break;
      case 'tick': this.tone(b, 0, .06, 'square', 880, 880, .07); break;
      case 'go': this.tone(b, 0, .28, 'square', 1320, 1320, .08); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(b, i * .11, .35, 'triangle', f, f, .22)); break;
      case 'lose': [440, 370, 311].forEach((f, i) => this.tone(b, i * .16, .4, 'triangle', f, f * .97, .2)); break;
      case 'heart': this.tone(b, 0, .11, 'sine', 62, 45, .8); this.tone(b, .17, .12, 'sine', 54, 40, .55); break;
      case 'ui': this.tone(b, 0, .05, 'triangle', 700, 900, .12); break;
    }
  },
};
