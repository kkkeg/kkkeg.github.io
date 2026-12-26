'use strict';
// 키보드·마우스·터치 입력을 하나의 상태로 모은다
const Input = {
  k: {}, mx: 0, my: 0, dx: 0, dy: 0, fire: false, scopeBtn: false, touch: isTouch, breath: false, locked: false, free: false,
  init(cv) {
    const act = { KeyR: 'reload', KeyC: 'crouch', KeyZ: 'zoom', KeyV: 'zoom' };
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return; if (e.code === 'Tab' && Game.on) { e.preventDefault(); UI.board(true); }
      if (e.repeat) { if (Game.on && /Space|Arrow/.test(e.code)) e.preventDefault(); return; } this.k[e.code] = true;
      if (!Game.on) return; if (/Space|Arrow|Slash|Quote/.test(e.code)) e.preventDefault(); if (act[e.code]) Game.action(act[e.code]);
      if (e.code === 'KeyF') this.fire = true; if (e.code === 'KeyQ') Game.action('scope');
      if (e.code === 'KeyP' || (e.code === 'Escape' && !this.locked)) UI.pause(!UI.paused);
    });
    addEventListener('keyup', e => { this.k[e.code] = false; if (e.code === 'Tab') UI.board(false); }); addEventListener('blur', () => { this.k = {}; });
    cv.addEventListener('mousedown', e => {
      if (this.touch || !Game.on || UI.paused) return; if (!this.locked) { this.lock(); if (!this.free) return; }
      if (e.button === 0) this.fire = true; if (e.button === 2) { if (CFG.hold) Game.setScope(true); else Game.action('scope'); } if (e.button === 1) { e.preventDefault(); Game.action('zoom'); }
    });
    addEventListener('mouseup', e => { if (e.button === 2 && CFG.hold && Game.on && !this.touch) Game.setScope(false); });
    addEventListener('contextmenu', e => { if (Game.on) e.preventDefault(); });
    addEventListener('mousemove', e => { if (Game.on && !UI.paused && (this.locked || this.free)) { this.dx += clamp(e.movementX, -300, 300); this.dy += clamp(e.movementY, -300, 300); } });
    addEventListener('wheel', e => { if (Game.on && Game.me.scoped) Game.setZoom(e.deltaY < 0 ? 1 : 0); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === cv; if (was && !this.locked && Game.on && Game.m?.ph !== 'over') UI.pause(true); });
    this.cv = cv; this.initTouch();
  },
  lock() {
    if (this.touch || this.locked) return; const no = () => { this.free = true; };   // 마우스 고정이 막힌 환경이면 그냥 움직임으로 조준
    try { const p = this.cv.requestPointerLock(); if (p?.catch) p.catch(e => { if (e?.name !== 'SecurityError' && this.tried) no(); this.tried = true; if (/NotSupported|Security|NotAllowed/.test(e?.name)) no(); }); } catch { no(); }
  },
  unlock() { this.free = false; if (document.pointerLockElement) document.exitPointerLock(); },
  initTouch() {
    addEventListener('touchstart', () => { if (!this.touch) { this.touch = true; UI.touchMode(); } }, { passive: true, once: true });
    const st = $('stick'), nub = $('nub'), area = $('touch'); let jid = null, jx = 0, jy = 0; const looks = new Map();
    const look = e => { const p = looks.get(e.pointerId); if (!p) return; const k = 2.1; this.dx += (e.clientX - p.x) * k; this.dy += (e.clientY - p.y) * k; p.x = e.clientX; p.y = e.clientY; };
    area.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return; e.preventDefault(); area.setPointerCapture(e.pointerId);
      if (e.clientX < innerWidth * .42 && jid === null) { jid = e.pointerId; jx = e.clientX; jy = e.clientY; st.style.left = jx + 'px'; st.style.top = jy + 'px'; st.classList.add('on'); } else looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    area.addEventListener('pointermove', e => {
      if (e.pointerId === jid) { let x = (e.clientX - jx) / 52, y = (e.clientY - jy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.mx = x; this.my = y; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; } else look(e);
    });
    const up = e => { if (e.pointerId === jid) { jid = null; this.mx = this.my = 0; nub.style.transform = ''; st.classList.remove('on'); } looks.delete(e.pointerId); }; area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up);
    area.querySelectorAll('button').forEach(b => {
      const a = b.dataset.a; b.addEventListener('pointerdown', e => {
        e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); looks.set(e.pointerId, { x: e.clientX, y: e.clientY });   // 버튼을 누른 채 끌어도 조준 이동
        if (a === 'fire') this.fire = true; else if (a === 'jump') this.k.Space = true; else if (a === 'breath') this.breath = true; else if (a === 'pause') UI.pause(true); else Game.action(a);
      });
      b.addEventListener('pointermove', look); const off = e => { b.classList.remove('on'); looks.delete(e.pointerId); if (a === 'jump') this.k.Space = false; if (a === 'breath') this.breath = false; }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
    });
  },
  axes() {
    if (this.touch && (this.mx || this.my)) return [this.mx, this.my]; const k = this.k;
    return [(k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0)];
  },
  shift() { return this.k.ShiftLeft || this.k.ShiftRight || this.breath; },
};
