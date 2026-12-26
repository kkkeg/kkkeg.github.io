'use strict';
// 총구 화염, 궤적, 파편, 탄흔
const Fx = {
  init(scene) {
    this.scene = scene; this.tr = []; this.bits = []; this.puffs = [];
    this.trG = new THREE.CylinderGeometry(.5, .5, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5);
    this.im = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.05), new THREE.MeshLambertMaterial(), 220); this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.im.frustumCulled = false; scene.add(this.im);
    for (let i = 0; i < 220; i++) { this.bits.push({ l: 0 }); this.im.setColorAt(i, col('#ffffff')); } this.bi = 0;
    const pt = canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, false);
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pt, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); this.puffs.push({ s, l: 0 }); } this.pi = 0;
    this.holes = new THREE.InstancedMesh(new THREE.CircleGeometry(.05, 7), new THREE.MeshBasicMaterial({ color: '#26221f', polygonOffset: true, polygonOffsetFactor: -2 }), 60); this.holes.frustumCulled = false; this.holes.count = 0; this.hi = 0; scene.add(this.holes);
    this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.V = new THREE.Vector3(); this.S = new THREE.Vector3(); this.Z = new THREE.Vector3(0, 0, 1);
  },
  puff(p, c, size, life, add) { const f = this.puffs[this.pi++ % 26]; f.s.material.color.set(c); f.s.material.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; f.s.position.set(p.x, p.y, p.z); f.s.visible = true; f.l = f.L = life; f.z = size; },
  burst(p, n, c, k, v = 2.4) { for (let i = 0; i < k; i++) { const j = this.bi++ % 220, b = this.bits[j]; Object.assign(b, { l: rand(.4, 1), x: p.x, y: p.y, z: p.z, vx: n.x * v + rand(-1.4, 1.4), vy: n.y * v + rand(.2, 2.6), vz: n.z * v + rand(-1.4, 1.4), r: rand(TAU), s: rand(.5, 1.5) }); this.im.setColorAt(j, col(Array.isArray(c) ? pick(c) : c)); } this.im.instanceColor.needsUpdate = true; },
  shot(o, e, n, hitTeam, mine) {
    // 총구 위치에서 날아가는 궤적
    const dx = e.x - o.x, dy = e.y - o.y, dz = e.z - o.z, L = Math.hypot(dx, dy, dz) || 1, q = mine ? 3 : 1.2, s = { x: o.x + dx / L * q + (mine ? dz / L * -.12 : 0), y: o.y + dy / L * q - (mine ? .1 : .04), z: o.z + dz / L * q + (mine ? dx / L * .12 : 0) };
    const m = new THREE.Mesh(this.trG, new THREE.MeshBasicMaterial({ color: '#fff6dc', transparent: true, depthWrite: false, opacity: .8 })); m.position.set(s.x, s.y, s.z); m.lookAt(e.x, e.y, e.z); m.scale.set(.05, .05, Math.max(.1, L - q)); this.scene.add(m); this.tr.push({ m, l: 1 });
    if (!mine) this.puff(s, '#ffd98a', 1.5, .09, true); this.puff(s, '#ffffff', .8, .7);
    if (hitTeam !== null) { this.burst(e, { x: -dx / L, y: .3, z: -dz / L }, [TEAM[hitTeam].color, '#ffffff', TEAM[hitTeam].dark], 22, 2); this.puff(e, '#ffffff', .8, .35); }
    else if (n) {
      this.burst(e, n, ['#cfc8ba', '#9a9488', '#e8e2d5'], 12); this.puff({ x: e.x + n.x * .15, y: e.y + n.y * .15, z: e.z + n.z * .15 }, '#e9e2d4', .9, .55);
      this.holes.setMatrixAt(this.hi++ % 60, this.M.compose(this.V.set(e.x + n.x * .012, e.y + n.y * .012, e.z + n.z * .012), this.Q.setFromUnitVectors(this.Z, this.S.set(n.x, n.y, n.z)), this.S.set(1, 1, 1))); this.holes.count = Math.min(60, this.hi); this.holes.instanceMatrix.needsUpdate = true;
    }
    // 경로에 있는 화분 깨기
    for (const b of World.breaks) if (b.ok) { const t = clamp(((b.x - o.x) * dx + (b.y - o.y) * dy + (b.z - o.z) * dz) / (L * L), 0, 1); if (Math.hypot(o.x + dx * t - b.x, o.y + dy * t - b.y, o.z + dz * t - b.z) < b.r) { b.ok = false; b.g.visible = false; this.burst(b, { x: dx / L, y: .6, z: dz / L }, ['#c4603a', '#3f8f3c', '#6b4a30'], 20, 2.6); Sfx.play('break', b); } }
  },
  tick(dt) {
    for (let i = this.tr.length; i--;) { const t = this.tr[i]; t.l -= dt * 1.15; const k = Math.max(0, t.l); t.m.material.opacity = k * k * .75; t.m.scale.x = t.m.scale.y = .035 + (1 - k) * .06; if (t.l <= 0) { this.scene.remove(t.m); t.m.material.dispose(); this.tr.splice(i, 1); } }
    this.bits.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.vy -= 11 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += dt * 9; } const s = b.l > 0 ? b.s * Math.min(1, b.l * 4) : 0; this.im.setMatrixAt(i, this.M.compose(this.V.set(b.x || 0, b.y || 0, b.z || 0), this.Q.setFromEuler(this.E.set(b.r || 0, b.r * 1.3 || 0, 0)), this.S.set(s, s, s))); }); this.im.instanceMatrix.needsUpdate = true;
    for (const f of this.puffs) if (f.l > 0) { f.l -= dt; const k = Math.max(0, f.l / f.L); f.s.material.opacity = k * .75; f.s.scale.setScalar(f.z * (1.5 - k * .8)); f.s.position.y += dt * .15; if (f.l <= 0) f.s.visible = false; }
  },
  clear() { this.hi = 0; this.holes.count = 0; },
};
