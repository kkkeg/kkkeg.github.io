'use strict';
{
const W = window.WORLD, C = W.config, $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ───────── "쟤가 그랬어요!" (체험판에서 먼저 시험 중. 최종판에서는 Config로 옮겨요) ───────── */
const TELL = {
  time: 3, // 이를 수 있는 시간 (초)
  react: .35, // 멈칫한 뒤 이 시간이 지나도 장난치고 있으면 '범인'
  rival: .4, // 친구끼리 이를 확률
  onMe: { easy: .12, normal: .22, hard: .4 }, // 내가 범인일 때 친구가 이를 확률
  wrong: .05, // 친구가 나를 억울하게 이를 확률 (그러면 그 친구가 복도로!)
  perfect: 50, // 완전범죄 보너스 점수
};
C.MISCHIEF.dance.walkSpeed = 9; // 춤추면서 걷기! (그냥 걷기는 16)
C.PREP_TIME = 5; // 판 시작 전에 화면 각도를 맞추는 시간 (초)
C.BADGES.push({ id: 'detective', name: '명탐정', emoji: '🕵️', desc: '진짜 범인 이르기', goal: 5, reward: 150 });

/* ───────── 난이도: '보통'이 로블록스 파일과 같은 값 ───────── */
const LEVELS = {
  easy: { warn: 1.45, watch: .85, fake: .15, board: 1.15 },
  normal: { warn: 1, watch: 1, fake: C.FAKE_CHANCE, board: 1 },
  hard: { warn: .72, watch: 1.15, fake: .38, board: .85 },
};

/* ───────── 저장 (이 휴대폰에만) ───────── */
const save = { coins: 0, owned: {}, equipped: {}, stats: {}, level: 'normal', lesson: 'random', name: '', view: {}, mute: false };
try { Object.assign(save, JSON.parse(localStorage.getItem('teacher-sneak') || '{}')); } catch (e) {}
for (const cat of C.SHOP_ORDER) {
  save.owned[C.SHOP[cat][0].id] = true;
  if (!C.SHOP[cat].some(i => i.id === save.equipped[cat] && save.owned[i.id])) save.equipped[cat] = C.SHOP[cat][0].id;
}
for (const b of C.BADGES) save.stats[b.id] = Math.max(0, Math.floor(save.stats[b.id]) || 0);
const badge = id => C.BADGES.find(b => b.id === id), earned = id => badge(id) && save.stats[id] >= badge(id).goal;
if (!earned(save.equipped.title)) save.equipped.title = '';
if (!LEVELS[save.level]) save.level = 'normal';
const store = () => { try { localStorage.setItem('teacher-sneak', JSON.stringify(save)); } catch (e) {} };
const item = (cat, id = save.equipped[cat]) => C.SHOP[cat].find(i => i.id === id);

/* ───────── 소리 ───────── */
const sfx = Sound.play; Sound.muted = !!save.mute;
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

/* ───────── 3D 교실 (로블록스 파일에서 그대로 가져온 부품들) ───────── */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const color = c => new THREE.Color(c).convertSRGBToLinear();
scene.background = new THREE.Color('#9ad6ff');
const hemi = new THREE.HemisphereLight(0xffffff, 0xd9c2a5, .78); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3dd, .55);
sun.position.set(-45, 80, 35); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.002;
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 50, bottom: -50, near: 10, far: 180 });
scene.add(sun);
const cam = new THREE.PerspectiveCamera(60, 1, .5, 400);
const mats = {}, mat = (c, t = 0) => mats[c + t] || (mats[c + t] = new THREE.MeshLambertMaterial({ color: color(c), transparent: t > 0, opacity: 1 - t, depthWrite: t === 0 }));
const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(.5, 18, 12), cyl = new THREE.CylinderGeometry(.5, .5, 1, 24).rotateZ(Math.PI / 2);
const matrix = m => new THREE.Matrix4().set(m[3], m[4], m[5], m[0], m[6], m[7], m[8], m[1], m[9], m[10], m[11], m[2], 0, 0, 0, 1);

const textures = {};
function textTexture(x, w, h, c, bubble) {
  const key = [x, w, h, c, bubble].join('|');
  if (textures[key]) return textures[key];
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), lines = x.split('\n');
  cv.width = w / h > 4 ? 1024 : 256; cv.height = Math.round(cv.width * h / w);
  if (bubble) {
    const r = cv.height * .4, a = cv.width, b = cv.height;
    g.fillStyle = bubble; g.beginPath(); g.moveTo(r, 0); g.arcTo(a, 0, a, b, r); g.arcTo(a, b, 0, b, r); g.arcTo(0, b, 0, 0, r); g.arcTo(0, 0, a, 0, r); g.fill();
  }
  let size = cv.height / lines.length * .78;
  const font = () => g.font = size + 'px Jua,"Apple SD Gothic Neo","Noto Sans KR","Noto Color Emoji",sans-serif';
  font(); size *= Math.min(1, cv.width * .9 / Math.max(...lines.map(l => g.measureText(l).width))); font();
  g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, cv.width / 2, cv.height / 2 + (i - (lines.length - 1) / 2) * size * 1.25 + size * .04));
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding;
  return textures[key] = t;
}
function sprite(w, h, parent, y) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
  s.scale.set(w, h, 1); s.w = w; s.h = h; s.position.y = y; s.visible = false; parent.add(s);
  s.say = (x, c = '#3a3042', bg) => { s.visible = !!x; if (x) { const t = textTexture(x, w, h, c, bg); if (s.material.map !== t) { s.material.map = t; s.material.needsUpdate = true; } } };
  return s;
}
function signOn(p, x, c) {
  const side = p.f === 'Left' || p.f === 'Right', w = side ? p.s[2] : p.s[0];
  const a = { Back: 0, Front: Math.PI, Right: Math.PI / 2, Left: -Math.PI / 2 }[p.f], d = (side ? p.s[0] : p.s[2]) / 2 + .04;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, p.s[1]), new THREE.MeshBasicMaterial({ map: textTexture(x, w, p.s[1], c), transparent: true }));
  m.position.set(p.m[0] + Math.sin(a) * d, p.m[1], p.m[2] + Math.cos(a) * d); m.rotation.y = a; scene.add(m);
  return m;
}
/* 부품들을 모양별로 한꺼번에 그리기 (휴대폰에서도 빠르게) */
const SHAPE = { box, ball, cyl }, glow = {};
function batch(parts, parent) {
  const groups = {}, made = [];
  for (const p of parts) {
    if (p.t) { const m = new THREE.Mesh(SHAPE[p.k || 'box'], mat(p.c, p.t)); m.applyMatrix4(matrix(p.m).scale(new THREE.Vector3(...p.s))); parent.add(m); made.push({ p, mesh: m }); }
    else (groups[(p.k || 'box') + (p.neon ? '!' : '')] ||= []).push(p);
  }
  for (const key in groups) {
    const list = groups[key], neon = key.endsWith('!');
    const mesh = new THREE.InstancedMesh(SHAPE[key.replace('!', '')], neon ? new THREE.MeshBasicMaterial({ color: 0xffffff }) : new THREE.MeshLambertMaterial({ color: 0xffffff }), list.length);
    list.forEach((p, i) => { mesh.setMatrixAt(i, matrix(p.m).scale(new THREE.Vector3(...p.s))); mesh.setColorAt(i, color(p.c)); made.push({ p, mesh, i }); });
    mesh.castShadow = mesh.receiveShadow = !neon; mesh.frustumCulled = false; parent.add(mesh);
  }
  return made;
}
const tops = [], rooms = {}; let base = [], theme = null;
function buildRoom() {
  // 카메라가 뒤에서 보니까 뒷벽은 빼요
  const parts = W.parts.filter(p => p.n !== 'BackWall' && p.n !== 'Cork');
  base = batch(parts, scene);
  for (const b of base) { if (b.p.n === 'Top') tops.push({ b, x: b.p.m[0], z: b.p.m[2] }); if (b.p.x && b.p.n !== 'Board' && b.p.n !== 'Motto') signOn(b.p, b.p.x, b.p.xc); }
  for (const id in W.themes) {
    const g = rooms[id] = new THREE.Group(); g.visible = false; scene.add(g); batch(W.themes[id].parts, g);
    for (const p of W.themes[id].parts) if (p.x) g.add(signOn(p, p.x, p.xc));
  }
}
/* 수업에 맞는 교실로 바꾸기 */
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function setRoom(id) {
  if (theme === W.themes[id]) return;
  theme = W.themes[id]; for (const k in rooms) rooms[k].visible = k === id;
  for (const { p, mesh, i } of base) {
    const hide = Object.values(theme.hide).includes(p.n), c = theme.paint[p.n] || p.c;
    if (i === undefined) { mesh.visible = !hide; continue; }
    mesh.setMatrixAt(i, hide ? ZERO : matrix(p.m).scale(new THREE.Vector3(...p.s))); mesh.setColorAt(i, color(c));
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }
  const L = theme.light; scene.background.set(L.sky); hemi.intensity = L.hemi; sun.intensity = L.sun; sun.color.copy(color(L.sunColor));
  for (const m of teacher.dress) m.material = mat(theme.teacher.dress); for (const m of teacher.skirt) m.material = mat(theme.teacher.skirt);
  paintDesk();
}
function paintDesk() {
  for (const s of students) {
    const d = s.seat, it = item('desk', s.look.desk), { b } = tops.find(t => t.x === d[0] && Math.abs(t.z - (d[2] - 3)) < .1);
    // 기본 나무 책상이면 교실 색을 따라가요
    b.mesh.setColorAt(b.i, color(it.price ? '#' + it.color.map(v => v.toString(16).padStart(2, '0')).join('') : theme.paint.Top || b.p.c)); b.mesh.instanceColor.needsUpdate = true;
  }
}

/* 선생님 */
const teacher = { group: new THREE.Group(), arm: new THREE.Group(), eyes: [], dress: [], skirt: [], yaw: 180, a: 0, walk: 0, state: 'Rest', left: 0, seen: 0 };
function buildTeacher() {
  const root = W.teacher.find(p => p.n === 'Root').m;
  for (const p of W.teacher) {
    if (p.n === 'Root') continue;
    const m = new THREE.Mesh(p.k ? ball : box, p.n.endsWith('Eye') ? new THREE.MeshBasicMaterial({ color: color(p.c) }) : mat(p.c));
    m.scale.set(...p.s); m.castShadow = true;
    const x = p.m[0] - root[0], y = p.m[1] - root[1], z = p.m[2] - root[2];
    if (p.n === 'RightArm') { teacher.arm.position.set(x, y + 1.05, z); m.position.y = -1.05; teacher.arm.add(m); teacher.group.add(teacher.arm); }
    else { m.position.set(x, y, z); teacher.group.add(m); }
    if (p.n.endsWith('Eye')) teacher.eyes.push(m.material);
    if (['Body', 'LeftArm', 'RightArm'].includes(p.n)) teacher.dress.push(m); if (p.n === 'Skirt') teacher.skirt.push(m);
  }
  teacher.home = root; teacher.group.position.set(root[0], root[1], root[2]); scene.add(teacher.group);
  teacher.bubble = sprite(16, 3.2, teacher.group, 7.4);
}

/* 교장 선생님 + 과학 시간 연기 */
const boss = { group: new THREE.Group(), state: '', left: 0, seen: 0, times: [] }, puffs = [];
function buildBoss() {
  const root = W.principal.find(p => p.n === 'Root').m;
  for (const p of W.principal) {
    if (p.n === 'Root') continue;
    const m = new THREE.Mesh(box, p.n.endsWith('Eye') ? new THREE.MeshBasicMaterial({ color: color(p.c) }) : mat(p.c));
    m.scale.set(...p.s); m.position.set(p.m[0] - root[0], p.m[1] - root[1], p.m[2] - root[2]); m.castShadow = true; boss.group.add(m);
  }
  boss.group.rotation.y = Math.PI / 2; boss.group.visible = false; scene.add(boss.group);
  boss.bubble = sprite(11, 2.2, boss.group, 7.6);
  for (const s of W.smoke) {
    const m = new THREE.Mesh(ball, new THREE.MeshLambertMaterial({ color: color(s[4]), transparent: true, opacity: 0 }));
    m.scale.setScalar(s[3]); m.position.set(s[0], s[1], s[2]); m.visible = false; scene.add(m); puffs.push({ m, x: s[0], y: s[1] });
  }
}

/* 학생 (나 + 친구들) */
function makeStudent(name, shirt, hair) {
  const g = new THREE.Group(), limbs = {};
  const add = (parent, c, s, p) => { const m = new THREE.Mesh(box, mat(c)); m.scale.set(...s); m.position.set(...p); m.castShadow = true; parent.add(m); return m; };
  const body = new THREE.Group(); g.add(body);
  add(body, shirt, [2, 2, 1], [0, 3, 0]);
  add(body, '#ffd5af', [1.35, 1.3, 1.3], [0, 4.7, 0]);
  add(body, hair, [1.5, .5, 1.45], [0, 5.45, .03]); add(body, hair, [1.5, 1, .3], [0, 4.95, .66]);
  for (const s of [-1, 1]) {
    add(body, '#1e1e28', [.18, .3, .08], [s * .32, 4.8, -.66]);
    const arm = new THREE.Group(); arm.position.set(s * 1.48, 3.85, 0); add(arm, shirt, [.9, .9, .96], [0, -.3, 0]); add(arm, '#ffd5af', [.86, 1.1, .9], [0, -1.3, 0]); body.add(arm);
    const leg = new THREE.Group(); leg.position.set(s * .5, 2, 0); add(leg, '#3d4a6b', [.95, 2, .96], [0, -1, 0]); body.add(leg);
    limbs[s < 0 ? 'la' : 'ra'] = arm; limbs[s < 0 ? 'll' : 'rl'] = leg;
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 2, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: color('#ffc42e'), transparent: true, depthWrite: false })); ring.position.y = .08; g.add(ring);
  scene.add(g);
  const tag = sprite(6.2, 1.41, g, 6.9), title = sprite(8, 1.19, g, 8.3);
  return { name, botName: name, me: false, bot: true, remote: false, look: { snack: 'cookie', dance: 'dance1', desk: 'wood', title: '' }, warp: 0, shirt, hair, g, body, limbs, ring, tag, title, emoji: sprite(3.8, 3.8, g, 9.5), t: Math.random() * 9 };
}
function pose(s, dt) {
  s.t += dt; const L = s.limbs, t = s.t; let la = 0, ra = 0, ll = 0, rl = 0, lz = 0, rz = 0, y = 0, tilt = 0, spin = 0;
  s.point = Math.max(0, (s.point || 0) - dt);
  if (s.point > 0 && !s.detained) { ra = 1.55 + Math.sin(t * 18) * .08; }
  else if (s.detained) { la = ra = Math.PI - .15; lz = -.12; rz = .12; tilt = Math.sin(t * 9) * .03; }
  else if (s.mischief === 'dance') {
    const style = s.bot ? ['dance1', 'dance2', 'dance3', 'cheer'][s.style] : s.look.dance;
    const b = Math.sin(t * 11); y = Math.abs(b) * .5;
    if (style === 'dance1') { la = 1.6 + b * .9; ra = 1.6 - b * .9; ll = b * .5; rl = -b * .5; tilt = b * .1; }
    else if (style === 'dance2') { lz = -1.3 - b * .7; rz = 1.3 - b * .7; tilt = b * .25; ll = b * .3; }
    else if (style === 'dance3') { la = Math.PI + b * .4; ra = b * .7; spin = t * 6; rl = b * .7; }
    else { la = ra = Math.PI + b * .3; y = Math.abs(b) * 1.1; ll = rl = -.3 * Math.abs(b); }
    if (s.moving) { const w = Math.sin(t * 13); ll = w * .8; rl = -w * .8; } // 걸으면서 춤추기
  } else {
    if (s.moving) { const w = Math.sin(t * 11); la = ll = w * .8; ra = rl = -w * .8; rl = -w * .8; }
    if (s.mischief === 'eat') ra = 2.1 + Math.sin(t * 16) * .25;
    if (s.mischief === 'note') ra = 1.5 + Math.sin(t * 20) * .1;
  }
  L.la.rotation.set(la, 0, lz); L.ra.rotation.set(ra, 0, rz); L.ll.rotation.x = ll; L.rl.rotation.x = rl;
  s.body.position.y = y; s.body.rotation.set(0, spin, tilt);
  s.g.position.set(s.x, s.y, s.z);
  let d = s.face - s.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); s.g.rotation.y += d * Math.min(1, dt * 14);
}

/* ───────── 게임 진행 (로블록스 GameServer 와 같은 규칙) ───────── */
const NAMES = ['콩떡이', '번개맨', '두부', '초코', '감자왕', '별사탕', '말랑이'];
const SHIRTS = ['#f97316', '#22b573', '#ec4899', '#eab308', '#8b5cf6', '#14b8a6', '#ef5350'], HAIR = ['#3a2a25', '#6b4226', '#22222c', '#8a5a34'];
let prep = 0, lastLesson = null, lesson = C.CLASSES[0], smoke = false, smokeLeft = 0, final = false, dancers = 0, beat = 0, beatT = 0, stepT = 0;
let me, students = [], phase = 'Menu', left = 0, clock = 0, snacks = [], snackT = 0, held = null, paused = false;
const keys = {}, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 };

function buildStudents() {
  const seats = W.desks.slice();
  const first = makeStudent('나', '#3b82f6', '#3a2a25'); first.seat = seats.splice(1, 1)[0]; first.style = 0; first.skill = .6; students.push(first);
  NAMES.forEach((n, i) => { const s = makeStudent(n, SHIRTS[i], HAIR[i % 4]); s.seat = seats[i]; s.style = i % 4; s.skill = .55 + i * .065; students.push(s); });
  for (const s of students) {
    s.plate = signOn({ f: 'Back', s: [3.6, .8, .2], m: [s.seat[0], 3.5, s.seat[2] - 4.2] }, s.name, '#32324f');
    Object.assign(s, { score: 0, pot: 0, noteReady: 0 }); sit(s);
  }
  first.bot = false; first.look = save.equipped; me = first;
}
/* 이름표, 책상 이름, 칭호를 지금 주인에 맞게 */
function dress(s) {
  s.tag.say(s.name, '#ffffff', s.me ? '#e2343e' : s.bot ? '#24263ecc' : '#238a4c');
  s.plate.material.map = textTexture(s.name, 3.6, .8, '#32324f');
  const b = badge(s.look.title); s.title.say(b ? b.emoji + ' ' + b.name : '', '#ffe07a', '#24263ecc');
  if (s.chip) { s.chip.hidden = s.me; s.chip.querySelector('span').textContent = s.name; s.chip.classList.toggle('human', !s.bot); }
}
function setMe(i) {
  me = students[i];
  for (const s of students) { s.me = s === me; s.ring.visible = s.me; s.emoji.position.y = s.me ? 10.6 : 9.5; dress(s); }
}
const emote = (s, x) => { s.em = x; s.emoji.say(x); };
const ground = s => s.y = !s.detained && Math.abs(s.x) < 25.5 && s.z < -20.5 ? .6 : 0;
function sit(s) { [s.x, s.y, s.z] = s.seat; s.warp++; s.face = 0; s.moving = false; s.detained = false; s.mischief = null; s.want = null; s.stop = null; s.safe = 1.5; s.goal = null; emote(s, ''); }

/* 한 사람의 휴대폰에서만 일어나는 일 (나면 바로, 친구면 친구 휴대폰으로 보내요) */
const FX = {
  toast: (x, bg) => toast(x, bg), sfx: n => sfx(str(n, 12)), stat: id => badge(id) && stat(id),
  bank(n) { save.coins += n; store(); sfx('bank'); toast('🎉 안 걸렸다! +' + n + '점', '#238a4c'); stat('banks'); if (n >= 100) stat('bigbank'); },
  snack(n) { sfx('pop'); toast('🍬 간식 줍기! 주머니 +' + n, '#3a7ae2'); stat('snacks'); },
  jailed(how, lost) {
    release(); held = null; me.want = null; drawHeld(); sfx(how === 'lied' ? 'lie' : 'caught'); buzz([80, 40, 120]);
    if (how !== 'told' && how !== 'lied') { const who = how === 'boss' ? '👠 교장 선생님께 걸렸다!' : '🚨 딱 걸렸다!'; toast(lost ? who + ' 주머니 -' + lost : who, '#e2343e'); }
    stat('jail'); banner();
  },
  results: (rows, slot, coins, win, clean) => showResults(rows, slot, coins, win, clean),
};
function fx(s, name, ...a) { if (s.me) FX[name](...a); else if (s.remote && s.link) s.link.send({ e: [name, ...a] }); }
const news = (x, not = [], bg) => students.forEach(s => { if (!s.bot && !not.includes(s)) fx(s, 'toast', x, bg); });
const humans = () => students.filter(s => !s.bot);

/* 선생님 모습 바꾸기 (모든 휴대폰) / setTeacher 는 방장만 */
function showTeacher(state, line) {
  teacher.state = state; teacher.line = line;
  teacher.bubble.say(line, state === 'Watch' ? '#dc1e28' : '#28283c', '#ffffff');
  teacher.eyes.forEach(m => m.color.copy(color(state === 'Watch' ? '#ff2828' : '#1e1e28')));
}
function teacherSound() { if (phase === 'Playing' && !me.detained) { if (teacher.state === 'Warn') sfx('warn'); if (teacher.state === 'Watch') { sfx('watch'); buzz(60); } } }
function scold(x) { teacher.line = x; teacher.bubble.say(x, '#dc1e28', '#ffffff'); }
function setTeacher(state, time) {
  teacher.left = time; teacher.seen = 0;
  showTeacher(state, state === 'Warn' && smoke ? '콜록콜록…' : pick(C.LINES[state])); teacherSound();
  if (state === 'Warn') { warnFor = 0; students.forEach(s => s.guilty = false); }
  if (state === 'Watch') openTell(); else closeTell();
  if (state === 'Board') students.forEach(s => s.guilty = false);
  for (const s of students) if (s.bot) botReact(s);
  banner();
}
function nextTeacher() {
  const L = LEVELS[save.level], p = 1 - left / C.ROUND_TIME, mix = i => C.WARN_TIME_START[i] + (C.WARN_TIME_END[i] - C.WARN_TIME_START[i]) * p;
  if (teacher.state === 'Board') return setTeacher('Warn', rand(mix(0), mix(1)) * L.warn);
  if (teacher.state === 'Warn' && Math.random() >= L.fake) return setTeacher('Watch', rand(...C.WATCH_TIME) * L.watch);
  const survived = teacher.state === 'Watch';
  setTeacher('Board', rand(...C.BOARD_TIME) * L.board * (lesson.board || 1));
  if (survived) students.forEach(bank);
}
function bank(s) {
  const n = Math.floor(s.pot); s.pot = 0; if (!n) return; s.score += n;
  fx(s, 'bank', n);
}
/* 도감 */
function stat(id) {
  const b = badge(id); save.stats[id]++;
  if (save.stats[id] === b.goal) { save.coins += b.reward; sfx('badge'); toast(b.emoji + ' 칭호 획득! [' + b.name + '] 🪙+' + b.reward, '#7a3ebe'); }
  store();
}
function showTitle() { dress(me); sendLook(); }

/* 지금 몇 배? (Rules.multiplier 와 같아요) */
function multi(s) {
  if (teacher.state === 'Watch' || boss.state === 'Here') return 0;
  let m = boss.state === 'Coming' ? C.PRINCIPAL_BONUS : teacher.state === 'Warn' ? C.BRAVE_BONUS : 1;
  if (dancers >= C.GROUP_SIZE && s.mischief === 'dance') m *= C.GROUP_BONUS;
  if (final) m *= C.FINAL_BONUS;
  return Math.min(m * (lesson.points || 1), C.MAX_BONUS);
}
function gain(s, n) { s.pot += n; if (boss.state === 'Coming') s.brave += n; }

/* 교장 선생님: 발소리(5배) → 지나가기(장난치면 걸림) */
function setBoss(state, time) {
  boss.left = time; boss.seen = 0; showBoss(state, state === 'Here' ? pick(C.LINES.Principal) : '');
  if (state) for (const s of students) if (s.bot) s.react = state === 'Here' ? s.react : Math.random() < s.skill ? rand(.8, 1.9) : rand(2, 5);
}
function showBoss(state, line) {
  boss.state = state; boss.line = line; stepT = 0; boss.group.visible = state === 'Here';
  if (state === 'Here') { boss.bubble.say(line, '#6e32b4', '#ffffff'); if (!me.detained) { sfx('boss'); buzz(80); } }
  banner();
}
function bossSound(dt) { if (boss.state === 'Coming' && (stepT -= dt) <= 0) { stepT = .35; sfx('heel'); } }
/* 인터넷으로 온 친구는 화면이 살짝 늦으니까 조금 더 봐줘요 */
const late = s => s.remote ? .25 : 0;
function updateBoss(dt) {
  if (!boss.state) {
    if (boss.times.length && C.ROUND_TIME - left >= boss.times[0]) {
      if (left < C.FINAL_TIME + 7) boss.times.shift();
      else if (teacher.state === 'Board') { boss.times.shift(); teacher.left = Math.max(teacher.left, C.PRINCIPAL_COMING + C.PRINCIPAL_HERE + 1); students.forEach(s => s.brave = 0); setBoss('Coming', C.PRINCIPAL_COMING); }
    }
    return;
  }
  boss.left -= dt;
  bossSound(dt);
  if (boss.state === 'Here') { boss.seen += dt; for (const s of students) if (boss.seen >= C.GRACE + late(s) && !s.detained && s.safe <= 0 && s.mischief) caught(s, 'boss'); }
  if (boss.left <= 0) {
    if (boss.state === 'Coming') return setBoss('Here', C.PRINCIPAL_HERE);
    setBoss('', 0);
    for (const s of humans()) if (s.brave >= C.PRINCIPAL_BRAVE && !s.detained) fx(s, 'stat', 'brave');
    students.forEach(s => { s.brave = 0; bank(s); if (s.bot) { s.react = null; s.think = rand(.3, 1.2); } });
  }
}
function updateExtras(dt) {
  if (lesson.smoke && (smokeLeft -= dt) <= 0) { smoke = !smoke; if (smoke) for (const s of humans()) fx(s, 'sfx', 'smoke'); smokeLeft = smoke ? C.SMOKE_TIME : rand(...C.SMOKE_EVERY); banner(); }
  const n = students.filter(s => s.mischief === 'dance').length; if (n !== dancers) { dancers = n; banner(); }
  if (n >= C.GROUP_SIZE) for (const s of humans()) if (s.mischief === 'dance' && !s.grouped) { s.grouped = true; fx(s, 'stat', 'groups'); }
  if (!final && left <= C.FINAL_TIME) { final = true; beatT = 0; for (const s of humans()) fx(s, 'sfx', 'final'); news('🔥 역전 시간! 점수 ' + C.FINAL_BONUS + '배!', [], '#e2343e'); }
  finalSound(dt);
}
function finalSound(dt) {
  if (final && (beatT -= dt) <= 0) { beatT = .16; sfx('lead', [392, 494, 587, 784, 587, 494][beat++ % 6], .8); }
}
const info = k => C.MISCHIEF[k];
function near(s) {
  const r = info('note').range; let best = null, bd = r;
  for (const o of students) if (o !== s && !o.detained) { const d = Math.hypot(o.x - s.x, o.z - s.z); if (d <= bd) { best = o; bd = d; } }
  return best || W.friends.map(f => ({ name: f.n, npc: true, x: f.p[0], z: f.p[2] })).find(f => Math.hypot(f.x - s.x, f.z - s.z) <= r);
}
function startMischief(s) {
  const k = s.want;
  if (k === 'note') {
    if (clock < s.noteReady) { s.want = null; return; }
    if (!near(s)) { s.want = null; fx(s, 'toast', '가까이에 친구가 없어요! 친구 옆으로 가요'); return; }
    s.channel = info(k).channel;
  }
  s.mischief = k; s.stop = null;
  emote(s, k === 'eat' ? (s.bot ? '🍪' : item('snack', s.look.snack).emoji) : k === 'dance' ? (s.bot ? '💃' : item('dance', s.look.dance).emoji) : '✉️');
}
function endMischief(s) { s.mischief = null; s.stop = null; emote(s, s.detained ? '🙋' : ''); }
function finishNote(s) {
  const f = near(s), I = info('note'); s.want = null; endMischief(s);
  if (!f) { fx(s, 'toast', '앗, 친구가 너무 멀어졌어요!'); return; }
  s.noteReady = clock + I.cooldown; gain(s, I.points * Math.max(1, multi(s))); fx(s, 'stat', 'notes');
  if (!f.npc) f.pot += I.friendPoints;
  fx(s, 'sfx', 'sent'); fx(s, 'toast', '✉️ ' + f.name + '에게 쪽지 전달 성공!');
  if (!f.npc) fx(f, 'toast', '✉️ ' + s.name + '의 쪽지 도착! +' + I.friendPoints);
}
function mischief(s, dt) {
  if (!s.mischief) { if (s.want && !s.detained) startMischief(s); return; }
  const k = s.mischief, I = info(k);
  if (I.perSecond) {
    const power = s.bot ? 1 : k === 'eat' ? item('snack', s.look.snack).power : item('dance', s.look.dance).power;
    gain(s, I.perSecond * power * multi(s) * dt);
  }
  if (s.want !== k) { s.stop = (s.stop ?? I.stopDelay ?? 0) - dt; if (s.stop <= 0) endMischief(s); }
  else { s.stop = null; if (k === 'note' && (s.channel -= dt) <= 0) finishNote(s); }
}
function caught(s, how = '') {
  const lost = Math.floor(s.pot); s.brave = 0; s.failed = true; s.pot = 0; s.want = null; s.detained = true; s.jail = C.DETENTION_TIME; endMischief(s);
  const spot = W.detention[students.indexOf(s) % W.detention.length];
  s.x = spot[0]; s.y = 0; s.z = spot[2]; s.warp++; s.face = Math.PI / 2; s.moving = false; s.goal = null;
  fx(s, 'jailed', how, lost); if (how !== 'told' && how !== 'lied') news('🚨 ' + s.name + ' 딱 걸렸다!', [s]);
  drawTell();
}

/* ───────── 쟤가 그랬어요! ───────── */
let warnFor = 0, tell = null; // tell = { at, suspects, done, plans }
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b); // 받침에 맞는 조사
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
const free = () => students.filter(s => !s.detained);
function openTell() {
  const start = C.GRACE + (smoke ? C.SMOKE_GRACE : 0) + .05 + (humans().length > 1 ? .25 : 0);
  tell = { at: 0, start, open: false, plans: [] }; for (const s of students) { s.told = false; s.suspects = []; }
  teacher.left = Math.max(teacher.left, start + TELL.time + .1);
}
function closeTell() { tell = null; drawTell(); }
function pickSuspects(by) {
  // 진짜 친구가 있으면 먼저 용의자로!
  const all = shuffle(free().filter(s => s !== by)).sort((a, b) => a.bot - b.bot), bad = all.filter(s => s.guilty), good = all.filter(s => !s.guilty);
  // 되도록 범인은 딱 한 명! 그래야 찍지 않고 잘 봐야 해요
  return shuffle(bad.splice(0, 1).concat(good, bad).slice(0, 3));
}
function planBots() {
  const bots = shuffle(free().filter(s => s.bot)); if (bots.length < 2) return;
  const when = () => tell.start + rand(.5, TELL.time - .4);
  for (const s of shuffle(free().filter(s => !s.bot))) if (bots.length && Math.random() < (s.guilty ? TELL.onMe[save.level] : TELL.wrong)) tell.plans.push({ by: bots.pop(), who: s, at: when() });
  if (bots.length > 1 && Math.random() < TELL.rival) {
    const by = bots.pop(), bad = bots.filter(s => s.guilty), who = bad.length && Math.random() < .8 ? pick(bad) : pick(bots);
    tell.plans.push({ by, who, at: when() });
  }
}
function accuse(by, who) {
  if (by.detained || who.detained) return;
  for (const s of humans()) if (s !== by && s !== who) fx(s, 'sfx', 'point');
  by.point = 1.2; by.face = Math.atan2(by.x - who.x, by.z - who.z); emote(by, '👉'); setTimeout(() => { if (!by.detained && !by.mischief) emote(by, ''); }, 1200);
  if (who.guilty) {
    const loot = Math.floor(who.pot); who.pot = 0; by.pot += loot;
    scold(who.name === '나' ? '너였구나!!' : who.name + ', 너였구나!!');
    caught(who, 'told');
    fx(by, 'sfx', 'right'); fx(by, 'toast', '🕵️ 범인은 ' + who.name + '! 주머니 +' + loot + ' 빼앗기', '#238a4c'); fx(by, 'stat', 'detective');
    fx(who, 'toast', '👉 ' + by.name + ': "쟤가 그랬어요!" 주머니 ' + loot + '점을 뺏겼어요', '#e2343e');
    news('👉 ' + josa(by.name, '이', '가') + ' ' + josa(who.name, '을', '를') + ' 일렀다!', [by, who]);
  } else {
    scold('거짓말하면 못써요!');
    caught(by, 'lied');
    fx(by, 'toast', '😱 ' + josa(who.name, '은', '는') + ' 죄가 없었어요! 내가 복도로…', '#e2343e');
    fx(who, 'toast', '😎 ' + josa(by.name, '이', '가') + ' 나를 모함하다 쫓겨났다!', '#238a4c');
    news('😱 ' + josa(by.name, '이', '가') + ' 거짓말하다 걸렸다!', [by, who]);
  }
  drawTell();
}
function updateTell(dt) {
  if (teacher.state === 'Warn') { warnFor += dt; for (const s of students) if (warnFor >= TELL.react + late(s) * .6 && s.mischief && !s.detained) s.guilty = true; }
  if (!tell) return;
  tell.at += dt;
  if (!tell.open && tell.at >= tell.start) { tell.open = true; for (const s of humans()) s.suspects = pickSuspects(s); planBots(); drawTell(); banner(); }
  for (const p of tell.plans) if (!p.used && tell.at >= p.at) { p.used = true; accuse(p.by, p.who); }
  if (tell.open && tell.at >= tell.start + TELL.time) for (const s of humans()) if (!s.told) { s.told = true; if (s.me) drawTell(); }
  tellBar();
}
function tellBar() {
  if (tell && tell.open) $('tellBar').style.width = clamp(1 - (tell.at - tell.start) / TELL.time, 0, 1) * 100 + '%';
}
function chooseTell(i) {
  // 버튼이 바뀌자마자 잘못 누르는 걸 막으려고 아주 잠깐 기다려요
  if (!tell || !tell.open || me.told || me.detained || tell.at < tell.start + .25) return;
  const who = me.suspects[i]; if (!who || who.detained) return;
  if (isGuest()) { me.told = true; net.link.send({ t: students.indexOf(who) }); drawTell(); } else tellOn(me, who);
}
function tellOn(by, who) { if (!tell || !tell.open || by.told || by.detained || !by.suspects.includes(who) || who.detained) return; by.told = true; accuse(by, who); }
const faceHTML = '<i class="face"><u></u><em></em><em></em></i>';
function face(el, s) { el.querySelector('.face').style.setProperty('--hair', s.hair); el.style.setProperty('--shirt', s.shirt); }
function drawTell() {
  const on = !!(tell && tell.open && !me.told && !me.detained && phase === 'Playing');
  if (on && $('tell').hidden) sfx('tell'); $('tell').hidden = !on; $('acts').hidden = $('pot').hidden = on || prep > 0; if (!on) return;
  [...$('suspects').children].forEach((b, i) => {
    const s = me.suspects[i]; b.hidden = !s; if (!s) return;
    face(b, s); b.querySelector('span').textContent = s.detained ? '복도로!' : s.name; b.disabled = s.detained;
  });
}
function buildTell() {
  for (let i = 0; i < 3; i++) { const b = document.createElement('button'); b.innerHTML = faceHTML + '<span></span>'; b.addEventListener('pointerdown', e => { e.preventDefault(); chooseTell(i); }); $('suspects').append(b); }
  for (const s of students) { const d = document.createElement('div'); d.innerHTML = faceHTML + '<b></b><span></span>'; d.querySelector('span').textContent = s.name; face(d, s); s.chip = d; $('class').append(d); }
}
function drawClass() {
  for (const s of students) if (s.chip) {
    const x = s.detained ? '🚪' : s.mischief ? { eat: '🍪', dance: '💃', note: '✉️' }[s.mischief] : '';
    if (s.shown !== x) { s.shown = x; s.chip.querySelector('b').textContent = x; s.chip.classList.toggle('out', s.detained); s.chip.classList.toggle('busy', !s.detained && !!x); }
  }
}

/* 봇: 가끔 욕심내다가 걸려요 */
function botReact(s) {
  if (teacher.state === 'Warn') s.react = Math.random() < s.skill ? rand(.15, .5) : rand(.6, 2);
  else if (teacher.state === 'Board') { s.react = null; s.think = rand(.3, 1.2); }
}
function bot(s, dt) {
  if (s.detained) return;
  if (s.react != null) { if ((s.react -= dt) <= 0) { s.want = null; s.goal = null; s.react = null; } return; }
  if (teacher.state === 'Board' && boss.state !== 'Here' && (s.think -= dt) <= 0) {
    s.think = rand(1.5, 3.5); s.goal = null; const r = Math.random();
    const d = dancers ? .42 : .25; // 누가 춤추면 따라 춰요
    s.want = r < d ? 'dance' : r < .72 ? 'eat' : r < .86 ? 'note' : null;
    if (!s.want) { const sn = pick(snacks.length ? snacks : [null]); s.goal = sn && Math.random() < .6 ? [sn.x, sn.z] : [s.seat[0], s.seat[2]]; }
  }
}

/* 움직임 + 부딪힘 */
function speedOf(s) { return (s.mischief ? info(s.mischief).walkSpeed : C.WALK_SPEED) * (lesson.speed || 1); }
function walk(s, dx, dz, dt) {
  const len = Math.hypot(dx, dz), v = speedOf(s); s.moving = len > .12 && v > 0; if (!s.moving) return;
  const k = Math.min(1, len) * v * dt / len; s.face = Math.atan2(-dx, -dz);
  let x = s.x + dx * k, z = s.z + dz * k;
  if (s.detained) { s.x = clamp(x, 38, 51.5); s.z = clamp(z, -28, 28); return; }
  for (const [cx, cz, hx, hz] of theme.solid.length ? W.solid.concat(theme.solid) : W.solid) {
    const ox = hx + .9 - Math.abs(x - cx), oz = hz + .7 - Math.abs(z - cz);
    if (ox > 0 && oz > 0) { if (ox < oz) x += x < cx ? -ox : ox; else z += z < cz ? -oz : oz; }
  }
  s.x = clamp(x, -34.5, 34.5); s.z = clamp(z, -28, 27); ground(s);
}

/* 간식 */
const disc = new THREE.CylinderGeometry(1.5, 1.5, .25, 28);
function dropSnack() {
  const gold = Math.random() < C.GOLD_CHANCE, free = (gold ? W.goldSpots : W.snackSpots).filter(p => !snacks.some(s => s.x === p[0] && s.z === p[2]));
  if (free.length) addSnack(pick(free), gold);
}
function addSnack(p, gold) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: color(gold ? '#ffc828' : '#ff96be') }))); g.position.set(...p);
  sprite(2.4, 2.4, g, 2).say(gold ? '🏆' : '🍬'); scene.add(g); snacks.push({ g, x: p[0], z: p[2], gold });
}
function updateSnacks(dt) {
  if ((snackT += dt) >= C.SNACK_EVERY) { snackT = 0; if (snacks.length < C.SNACK_MAX) dropSnack(); }
  snacks = snacks.filter(n => {
    const s = students.find(s => !s.detained && Math.hypot(s.x - n.x, s.z - n.z) < 3); if (!s) return true;
    const pts = (n.gold ? C.GOLD_SNACK_POINTS : C.SNACK_POINTS) * (lesson.snack || 1) * (final ? C.FINAL_BONUS : 1); s.pot += pts; scene.remove(n.g);
    fx(s, 'snack', pts); return false;
  });
}

const wakeAudio = Sound.wake; for (const n of ['pointerup', 'touchend', 'keydown']) addEventListener(n, wakeAudio, { capture: true, passive: true });
/* 판이 시작될 때 모든 휴대폰에서 하는 일 */
function openRound(next) {
  lesson = lastLesson = next; setRoom(lesson.id);
  $('start').hidden = $('result').hidden = $('lobby').hidden = true; $('hud').hidden = false;
  snacks.forEach(n => scene.remove(n.g)); snacks = []; smoke = final = false; dancers = 0; beat = 0; boss.state = ''; boss.group.visible = false;
  $('lessonT').textContent = lesson.emoji + ' ' + lesson.name; $('lessonD').textContent = lesson.desc; $('lesson').hidden = false;
  clock = 0; phase = 'Playing'; left = C.ROUND_TIME; held = null; me.noteReady = 0; release(); drawHeld();
  prep = C.PREP_TIME + .01; $('cam').hidden = false; document.body.classList.add('prep'); drawTell(); updatePrep(.02); sfx('bell');
}
/* 화면 한가운데 커다란 숫자 */
function bigCount(x) {
  const c = $('count'); clearTimeout(bigCount.t); c.hidden = !x; if (!x) return;
  const b = c.firstElementChild; b.textContent = x; c.className = x === '시작!' ? 'go2' : x <= 3 ? 'soon' : '';
  b.style.animation = 'none'; b.offsetWidth; b.style.animation = ''; // 숫자가 바뀔 때마다 통통 튀게
  if (x === '시작!') bigCount.t = setTimeout(() => c.hidden = true, 800);
}
/* 준비 시간: 모두 멈춰 있고 화면만 맞춰요. 아직 준비 중이면 true */
function updatePrep(dt) {
  if (prep <= 0) return false; const was = Math.ceil(prep); prep = Math.max(0, prep - dt);
  if (prep > 0) { if (Math.ceil(prep) !== was) { sfx('tick'); bigCount(Math.ceil(prep)); banner(); } return true; }
  endPrep(); return true;
}
function endPrep() { prep = 0; dragId = null; document.body.classList.remove('prep'); $('cam').hidden = $('lesson').hidden = true; if (phase === 'Playing') sfx('go'); bigCount(phase === 'Playing' ? '시작!' : ''); drawTell(); banner(); }
function begin() {
  if (isGuest()) return; wakeAudio();
  const other = C.CLASSES.filter(c => c !== lastLesson), wish = C.CLASSES.find(c => c.id === save.lesson);
  openRound(wish || pick(other.length ? other : C.CLASSES)); snackT = 0; smokeLeft = rand(...C.SMOKE_EVERY);
  for (const s of students) { sit(s); s.score = s.pot = s.noteReady = s.brave = 0; s.failed = s.grouped = s.guilty = false; s.point = 0; s.think = rand(.5, 2); s.react = null; }
  const count = C.PRINCIPAL_COUNT[0] + Math.floor(Math.random() * (C.PRINCIPAL_COUNT[1] - C.PRINCIPAL_COUNT[0] + 1)), size = (C.ROUND_TIME - C.FINAL_TIME - 25) / Math.max(1, count);
  boss.times = Array.from({ length: count }, (_, i) => 10 + size * (i + Math.random() * .8));
  setTeacher('Board', 4);
}
function closeRound() { phase = 'Results'; if (prep > 0) endPrep(); smoke = final = false; dancers = 0; boss.state = ''; boss.group.visible = false; $('lesson').hidden = true; held = null; release(); drawHeld(); closeTell(); }
function finish() {
  closeRound(); students.forEach(s => { bank(s); sit(s); }); setTeacher('Rest', 0);
  for (const s of students) { s.perfect = !s.failed && s.score >= 30; if (s.perfect) s.score += TELL.perfect; }
  const rank = students.slice().sort((a, b) => b.score - a.score), prize = i => rank[i].score > 0 ? C.RANK_BONUS[i] || 0 : 0;
  const rows = rank.map((s, i) => [s.name, s.score, prize(i), !!s.perfect, students.indexOf(s), s.bot]);
  for (const s of humans()) fx(s, 'results', rows, students.indexOf(s), prize(rank.indexOf(s)) + (s.perfect ? TELL.perfect : 0), rank[0] === s && s.score > 0, s.score >= 50 && !s.failed);
}
function showResults(list, slot, coins, win, clean) {
  save.coins += coins; const rows = $('rows'); rows.textContent = '';
  list.forEach(([name, score, bonus, perfect, who, bot], i) => {
    if (i > 4 && bot) return;
    const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('span');
    a.textContent = (['🥇', '🥈', '🥉'][i] || i + 1 + '등') + ' ' + name + (perfect ? ' 🥷' : ''); b.textContent = score + '점' + (bonus ? ' (+🪙' + bonus + ')' : ''); d.append(a, b); if (who === slot) d.className = 'me'; else if (!bot) d.className = 'human'; rows.append(d);
  });
  sfx(win ? 'win' : 'end'); if (win) stat('wins'); if (clean) stat('clean');
  store(); numbers(); $('tip').textContent = '🥷 = 완전범죄! 한 번도 안 쫓겨나면 +' + TELL.perfect + '점'; $('result').hidden = false;
}

/* ───────── 화면 글씨 ───────── */
function toast(x, bg) { const d = document.createElement('div'); d.textContent = x; if (bg) d.style.background = bg; $('toasts').append(d); const all = [...$('toasts').children]; if (all.length > 2) (all.find(t => !t.style.background) || all[0]).remove(); /* 친구 소식부터 지워요 */ setTimeout(() => d.remove(), 2200); }
function banner() {
  const b = $('banner'), t = teacher.state; let x = '🔔 쉬는 시간', c = '#767488';
  if (phase === 'Playing') {
    if (net && net.wait) x = '⏳ 방장을 기다리는 중…';
    else if (prep > 0) { x = '🎥 내 화면을 맞춰요!'; c = '#3a7ae2'; }
    else if (me.detained) x = '🙋 복도에서 반성 중…';
    else if (t === 'Watch') { x = me.guilty ? '👀 얼음! 누가 봤을지도…' : '👀 얼음! 움직이지 마!'; c = '#e2343e'; }
    else if (boss.state === 'Here') { x = '👠 교장 선생님! 장난 멈춰!'; c = '#7a3ebe'; }
    else if (boss.state === 'Coming') { x = '👠 또각또각… (점수 ' + C.PRINCIPAL_BONUS + '배!)'; c = '#ffc42e'; }
    else if (smoke) x = '💨 연기! 소리를 잘 들어요';
    else if (t === 'Warn') { x = '❗ 멈칫…! (점수 ' + C.BRAVE_BONUS + '배)'; c = '#ffc42e'; }
    else if (dancers >= C.GROUP_SIZE) { x = '🕺 단체 댄스 ' + dancers + '명! 점수 ' + C.GROUP_BONUS + '배'; c = '#238a4c'; }
    else { x = '😈 지금이야! 장난치자!'; c = '#238a4c'; }
  }
  if (b.textContent !== x) b.textContent = x; b.style.background = c; b.style.color = c === '#ffc42e' ? '#3a3042' : '#fff';
  $('danger').className = phase !== 'Playing' || me.detained ? '' : t === 'Watch' ? 'on' : boss.state === 'Here' ? 'on boss' : '';
  $('cctv').hidden = boss.state !== 'Here' || me.detained;
}
const shown = {};
function put(id, x) { if (shown[id] !== x) { shown[id] = x; $(id).textContent = x; } }
function numbers() {
  put('coins', '🪙 ' + save.coins); const m = phase === 'Playing' ? multi(me) : 1; put('pot', '🎒 주머니 ' + Math.floor(me.pot) + (m > 1 ? ' (x' + m + ')' : '') + '   ⭐ ' + me.score + '점');
  const s = Math.max(0, Math.ceil(left)); $('time').classList.toggle('hot', final); put('time', lesson.emoji + ' ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
}
function icons() { const q = k => document.querySelector(`#acts [data-k=${k}] b`); q('eat').textContent = item('snack').emoji; q('dance').textContent = item('dance').emoji; }

/* 상점 */
let tab = 'snack';
function drawShop() {
  $('tabs').textContent = ''; $('items').textContent = '';
  for (const c of C.SHOP_ORDER) { const b = document.createElement('button'); b.textContent = C.SHOP_NAMES[c]; b.setAttribute('aria-pressed', c === tab); b.onclick = () => { tab = c; drawShop(); }; $('tabs').append(b); }
  for (const it of C.SHOP[tab]) {
    const own = save.owned[it.id], eq = save.equipped[tab] === it.id, d = document.createElement('div'), b = document.createElement('button');
    d.className = eq ? 'eq' : ''; const e = document.createElement('b'), n = document.createElement('span'), p = document.createElement('small');
    e.textContent = it.emoji; n.textContent = it.name; p.textContent = it.power ? '점수 x' + it.power : '내 책상 꾸미기';
    b.textContent = eq ? '사용 중' : own ? '사용하기' : '🪙 ' + it.price; b.className = eq ? 'use' : own ? 'own' : '';
    b.onclick = () => {
      if (!own) { if (save.coins < it.price) { b.textContent = (it.price - save.coins) + '개 모자라요'; return; } save.coins -= it.price; save.owned[it.id] = true; sfx('buy'); }
      save.equipped[tab] = it.id; store(); paintDesk(); icons(); numbers(); drawShop(); sendLook();
    };
    d.append(e, n, p, b); $('items').append(d);
  }
}
function pause() { paused = !net; /* 친구랑 할 때는 멈추지 않아요 */ held = null; me.want = null; release(); drawHeld(); }
$('shopB').onclick = () => { pause(); drawShop(); $('shop').hidden = false; };
$('bookB').onclick = () => { pause(); drawBook(); $('book').hidden = false; };
$('closeB').onclick = () => { paused = false; $('book').hidden = true; };
function drawBook() {
  $('badges').textContent = '';
  for (const b of C.BADGES) {
    const done = earned(b.id), on = save.equipped.title === b.id, d = document.createElement('div'), e = document.createElement('b'), t = document.createElement('span'), s = document.createElement('small'), k = document.createElement('button');
    d.className = done ? 'done' : ''; e.textContent = b.emoji; t.textContent = b.name; s.textContent = b.desc + ' (🪙\u2060' + b.reward + ')'; t.append(s);
    k.textContent = on ? '칭호 떼기' : done ? '칭호 달기' : Math.min(save.stats[b.id], b.goal) + ' / ' + b.goal; k.disabled = !done; k.className = on ? 'use' : '';
    k.onclick = () => { save.equipped.title = on ? '' : b.id; store(); showTitle(); drawBook(); };
    d.append(e, t, k); $('badges').append(d);
  }
}
$('close').onclick = () => { paused = false; $('shop').hidden = true; };
function drawLevel() { for (const b of document.querySelectorAll('[data-l]')) b.setAttribute('aria-pressed', b.dataset.l === save.level); }
document.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { save.level = b.dataset.l; store(); drawLevel(); });
function drawLessons() {
  for (const box of document.querySelectorAll('.lessons')) {
    box.textContent = '';
    for (const c of [{ id: 'random', emoji: '🎲', name: '아무거나' }, ...C.CLASSES]) {
      const b = document.createElement('button'), s = document.createElement('small'); b.textContent = c.emoji; s.textContent = c.name.replace(' 시간', ''); b.append(s);
      b.setAttribute('aria-pressed', c.id === save.lesson); b.onclick = () => { save.lesson = c.id; store(); drawLessons(); if (c.id !== 'random') setRoom(c.id); }; box.append(b);
    }
  }
}
$('go').onclick = $('again').onclick = $('goAll').onclick = begin;

/* ───────── 조작 ───────── */
function drawHeld() { document.querySelectorAll('#acts button').forEach(b => b.classList.toggle('on', b.dataset.k === held)); }
function hold(k) { held = k; if (phase === 'Playing' && !me.detained && prep <= 0) { me.want = k; if (isGuest()) { net.press++; guestSend(); } } drawHeld(); }
document.querySelectorAll('#acts button').forEach(b => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} hold(b.dataset.k); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { if (held === b.dataset.k) hold(null); });
});
function release() { stick.id = null; stick.x = stick.y = 0; $('stick').hidden = true; }
const view = $('view');
// 한 손가락 = 걷기 (준비 시간에는 화면 돌리기)
let dragId = null, dragX = 0, dragY = 0;
view.addEventListener('pointerdown', e => {
  if (phase !== 'Playing' || pinch || stick.id !== null) return; e.preventDefault(); try { view.setPointerCapture(e.pointerId); } catch (x) {}
  if (prep > 0) { dragId = e.pointerId; dragX = e.clientX; dragY = e.clientY; return; }
  Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px'; $('stick').firstElementChild.style.transform = ''; $('stick').hidden = false;
});
view.addEventListener('pointermove', e => {
  if (e.pointerId === dragId && prep > 0) { if (!pinch) turnEye(1, (dragX - e.clientX) * .35, (e.clientY - dragY) * .25); dragX = e.clientX; dragY = e.clientY; return; }
  if (e.pointerId !== stick.id) return; let x = e.clientX - stick.ox, y = e.clientY - stick.oy; const d = Math.hypot(x, y), m = 42; if (d > m) { x *= m / d; y *= m / d; } stick.x = x / m; stick.y = y / m; $('stick').firstElementChild.style.transform = `translate(${x}px,${y}px)`; });
for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, e => { if (e.pointerId === stick.id) release(); });
// 두 손가락 = 확대하고 돌리기 (아이폰·안드로이드 모두 되는 touch 방식)
let pinch = null;
const spread = t => ({ d: Math.max(20, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)), x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
function onTouch(e) {
  if (e.cancelable) e.preventDefault(); const t = e.targetTouches; // 교실 화면에 닿은 손가락만 (장난 버튼은 빼고)
  if (t.length < 2) { pinch = null; return; }
  const n = spread(t); if (stick.id !== null) release();
  if (pinch && e.type === 'touchmove') turnEye(pinch.d / n.d, (pinch.x - n.x) * .35, (n.y - pinch.y) * .25);
  pinch = n;
}
for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) view.addEventListener(n, onTouch, { passive: false });
for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault()); // 아이폰이 페이지를 통째로 확대하지 않게
view.addEventListener('wheel', e => { e.preventDefault(); if (phase === 'Playing') turnEye(e.deltaY > 0 ? 1.1 : 1 / 1.1, 0, 0); }, { passive: false });
// 화면 조절 버튼: 걷는 중에도 눌리고, 꾹 누르면 계속 움직여요
const EYE = { near: [.9, 0, 0], far: [1.11, 0, 0], left: [1, -8, 0], right: [1, 8, 0], top: [1, 0, 6], side: [1, 0, -6] }; let turning = 0;
const stopTurn = () => { clearInterval(turning); turning = 0; };
document.querySelectorAll('[data-c]').forEach(b => {
  const act = () => { const k = b.dataset.c; if (k === 'tray') $('cam').hidden = !$('cam').hidden; else if (k === 'close') $('cam').hidden = true; else if (k === 'reset') { Object.assign(eye, { zoom: 1, yaw: 0, tilt: 0 }); turnEye(1, 0, 0); } else turnEye(...EYE[k]); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); stopTurn(); act(); if (EYE[b.dataset.c]) turning = setInterval(act, 130); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave', 'touchend', 'touchcancel']) b.addEventListener(n, stopTurn);
  b.addEventListener('click', e => { if (!e.detail) act(); }); // 키보드로 누를 때
});
document.addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
addEventListener('keydown', e => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0) chooseTell(i); });
const KEY = { KeyE: 'eat', KeyR: 'dance', KeyF: 'note' };
addEventListener('keydown', e => { if (e.repeat || e.target.tagName === 'INPUT') return; keys[e.code] = true; if (KEY[e.code]) hold(KEY[e.code]); });
addEventListener('keyup', e => { keys[e.code] = false; if (KEY[e.code] && held === KEY[e.code]) hold(null); });
addEventListener('blur', () => { stopTurn(); for (const k in keys) keys[k] = false; hold(null); release(); });

/* ───────── 친구랑 같이하기 ─────────
   방장 휴대폰이 선생님·점수·봇을 모두 계산하고, 친구 휴대폰은 내 움직임과 버튼만 보내요. */
let net = null; // { role, code, link, press, wait, heard, search }
const isGuest = () => !!net && net.role === 'guest', isHost = () => !!net && net.role === 'host';
const r2 = v => Math.round(v * 100) / 100, num = v => typeof v === 'number' && isFinite(v) ? v : 0, str = (v, n) => String(v ?? '').slice(0, n);
const cleanName = x => Array.from(String(x ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim()).slice(0, 6).join('');
const cleanLook = l => { const o = {}; for (const c of C.SHOP_ORDER) o[c] = (C.SHOP[c].find(i => l && i.id === l[c]) || C.SHOP[c][0]).id; o.title = l && badge(l.title) ? l.title : ''; return o; };
const MIS = [null, 'eat', 'dance', 'note'];
const sid = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(36).padStart(2, '0')).join('');

function sendLook() { if (isGuest() && net.link) net.link.send({ l: cleanLook(save.equipped) }); else if (isHost()) roster(); }
function uniqueName(n, s) { let x = n || '친구', i = 2; while (students.some(o => o !== s && o.name === x)) x = Array.from(n || '친구').slice(0, 5).join('') + i++; return x; }

/* 방장 */
function openRoom() {
  net = { role: 'host', code: '', wait: false }; me.name = ''; me.name = uniqueName(save.name, me); setMe(0); document.body.className = 'online host'; drawLobby();
  net.door = Net.host({ ready: code => { net.code = code; drawLobby(); }, join: welcome });
  let last = performance.now(), n = 0;
  net.timer = setInterval(() => {
    const now = performance.now(), slept = now - last > 2500; last = now; n++;
    const base = snapshot();
    for (const s of students) if (s.remote) {
      if (slept) s.link.at = now; // 내 휴대폰이 잠깐 쉬었으면 친구 탓이 아니에요
      if (now - s.link.at > 8000) { goodbye(s.link); continue; }
      if (now - s.link.at > 1000) { s.want = null; s.moving = false; }
      if (!s.link.busy && n % (phase !== 'Playing' ? 5 : s.link.relay ? 2 : 1) === 0) s.link.send({ s: Object.assign({}, base, mine(s)) });
    }
  }, 80);
}
function welcome(link) { link.at = performance.now(); link.on('data', d => { try { hear(link, d); } catch (e) { console.warn(e); } }); link.on('close', () => goodbye(link)); }
function hear(link, d) {
  if (!d || typeof d !== 'object') return; link.at = performance.now(); let s = link.who;
  if (d.h && !s) {
    const id = str(d.h.sid, 30), old = id && students.find(o => o.sid === id);
    s = old || students.find(o => o.bot && !o.sid) || students.find(o => o.bot);
    if (!s) { link.send({ x: 'full' }); return; }
    if (s.link) { const l = s.link; l.who = null; l.close(); }
    const back = s === old; Object.assign(s, { sid: id, link, bot: false, remote: true, look: cleanLook(d.h.look), want: null, press: 0, goal: null, react: null }); link.who = s;
    s.name = ''; s.name = uniqueName(cleanName(d.h.name), s);
    if (!back) { s.score = s.pot = s.brave = 0; s.failed = s.grouped = s.guilty = false; sit(s); }
    dress(s); paintDesk(); roster(); news('👋 ' + s.name + ' 들어왔어요!', [s], '#238a4c'); for (const o of humans()) fx(o, 'sfx', 'hello'); return;
  }
  if (!s || s.link !== link) return;
  if (Array.isArray(d.i)) {
    const [x, z, face, moving, warp, want, press] = d.i;
    if (warp === s.warp) { s.x = s.detained ? clamp(num(x), 38, 51.5) : clamp(num(x), -34.5, 34.5); s.z = clamp(num(z), -28, s.detained ? 28 : 27); s.face = num(face); s.moving = !!moving; ground(s); }
    if (press !== s.press) { s.press = press; if (phase === 'Playing' && !s.detained && prep <= 0) s.want = MIS[want] || null; }
  }
  if (d.l) { s.look = cleanLook(d.l); dress(s); paintDesk(); roster(); }
  if (d.t !== undefined) tellOn(s, students[d.t]);
  if (d.x === 'bye') goodbye(link);
}
function goodbye(link) {
  const s = link.who; link.who = null; link.close(); if (!s || s.link !== link) return;
  const n = s.name; Object.assign(s, { link: null, remote: false, bot: true, name: s.botName, want: null, moving: false, goal: null, think: 1, react: null, look: cleanLook(null) });
  s.name = uniqueName(s.botName, s); dress(s); paintDesk(); roster(); news('🚪 ' + n + ' 나갔어요');
}
function roster() {
  const list = students.map(s => [s.name, s.bot ? 1 : 0, cleanLook(s.look)]);
  students.forEach((s, i) => { if (s.remote) s.link.send({ w: { you: i, list } }); }); drawLobby();
}
function snapshot() {
  return { p: phase, z: r2(prep), c: lesson.id, L: r2(left), t: [teacher.state, r2(teacher.left), teacher.line || ''], b: [boss.state, r2(boss.left), boss.line || ''], f: [smoke ? 1 : 0, final ? 1 : 0, dancers],
    n: snacks.map(n => [n.x, n.z, n.gold ? 1 : 0]), q: students.map(s => [r2(s.x), r2(s.z), r2(s.face), s.moving ? 1 : 0, s.detained ? 1 : 0, MIS.indexOf(s.mischief), s.warp, Math.floor(s.pot), s.score, s.point > 0 ? 1 : 0, s.em || '']) };
}
const mine = s => ({ o: [s.guilty ? 1 : 0, r2(Math.max(0, s.noteReady - clock))], k: tell ? [r2(tell.at), tell.start, tell.open ? 1 : 0, s.told ? 1 : 0, s.suspects.map(o => students.indexOf(o))] : 0 });

/* 친구(손님) */
function enterRoom(code) {
  net = { role: 'guest', code, link: null, press: 0, wait: false, heard: performance.now(), since: performance.now() }; document.body.className = 'online guest'; drawLobby(); seek();
  let last = performance.now();
  net.timer = setInterval(() => {
    const now = performance.now(); if (now - last > 2500) net.heard = Math.max(net.heard, now - 4000); last = now;
    const quiet = now - net.heard, wait = quiet > 2500; if (wait !== net.wait) { net.wait = wait; banner(); drawLobby(); }
    if (net.link && quiet > 6000) { net.link.close(); net.link = null; seek(); }
    if (quiet > 180000) return endRoom('방장을 찾지 못했어요. 방 코드를 확인하고 다시 해 봐요.');
    guestSend();
  }, 80);
}
function seek() {
  if (net.search) net.search.stop();
  net.search = Net.join(net.code, link => {
    net.search = null; net.link = link; net.heard = performance.now(); net.joined = false;
    link.on('data', d => { if (net && net.link === link) try { follow(d); } catch (e) { console.warn(e); } });
    link.on('close', () => { if (net && net.link === link) { net.link = null; net.heard = Math.min(net.heard, performance.now() - 3000); seek(); } });
    link.send({ h: { sid, name: save.name, look: cleanLook(save.equipped) } });
  });
}
function guestSend() { if (net.link && net.joined && !net.link.busy) net.link.send({ i: [r2(me.x), r2(me.z), r2(me.face), me.moving ? 1 : 0, me.warp, Math.max(0, MIS.indexOf(me.want)), net.press] }); }
function follow(d) {
  if (!d || typeof d !== 'object') return; net.heard = performance.now();
  if (d.x === 'full') return endRoom('방이 꽉 찼어요! (최대 8명)');
  if (d.x === 'bye') return endRoom('방장이 방을 닫았어요.');
  if (d.w) {
    d.w.list.slice(0, 8).forEach((r, i) => { const s = students[i]; s.name = str(r[0], 12); s.bot = !!r[1]; s.look = i === d.w.you ? save.equipped : cleanLook(r[2]); });
    if (students[d.w.you]) setMe(d.w.you); paintDesk(); net.joined = true; drawLobby();
  }
  if (Array.isArray(d.e) && Object.hasOwn(FX, d.e[0])) {
    const [n, ...a] = d.e; if (n === 'toast') { a[0] = str(a[0], 90); if (a[1] && !/^#[0-9a-f]{3,8}$/.test(a[1])) a[1] = ''; }
    if (n === 'results') closeRound(); FX[n](...a);
  }
  if (d.s && net.joined) applySnap(d.s);
}
function applySnap(d) {
  const next = C.CLASSES.find(c => c.id === d.c);
  if (d.p === 'Playing' && phase !== 'Playing' && next) openRound(next);
  if (d.p !== 'Playing') { if (phase === 'Playing') closeRound(); if (phase === 'Menu' && next) setRoom(next.id); if (teacher.state !== 'Rest') showTeacher('Rest', str(d.t[2], 40)); banner(); }
  d.q.slice(0, 8).forEach((r, i) => {
    const s = students[i]; s.detained = !!r[4]; s.mischief = MIS[r[5]] || null; s.pot = num(r[7]); s.score = num(r[8]); s.tx = num(r[0]); s.tz = num(r[1]);
    if (r[9] && !s.point) s.point = .3; if (s.em !== r[10]) emote(s, str(r[10], 8));
    if (s !== me || r[6] !== s.warp) { s.face = num(r[2]); s.moving = !!r[3]; if (r[6] !== s.warp || Math.hypot(s.tx - s.x, s.tz - s.z) > 9) { s.x = s.tx; s.z = s.tz; } } s.warp = r[6]; ground(s);
  });
  if (phase !== 'Playing') return;
  if (prep > 0) { if (num(d.z) <= 0) endPrep(); else prep = num(d.z); }
  left = num(d.L); [smoke, final, dancers] = [!!d.f[0], !!d.f[1], num(d.f[2])];
  const moved = teacher.state !== d.t[0]; if (moved && YAW[d.t[0]] !== undefined) { showTeacher(d.t[0], str(d.t[2], 40)); teacherSound(); } else if (teacher.line !== d.t[2]) scold(str(d.t[2], 40)); teacher.left = num(d.t[1]);
  if (boss.state !== d.b[0]) showBoss(str(d.b[0], 6), str(d.b[2], 40)); boss.left = num(d.b[1]);
  const keep = new Set(d.n.slice(0, 20).map(n => n.join())); snacks = snacks.filter(n => keep.delete([n.x, n.z, n.gold ? 1 : 0].join()) || (scene.remove(n.g), false));
  for (const k of keep) { const [x, z, g] = k.split(',').map(Number), p = (g ? W.goldSpots : W.snackSpots).find(p => p[0] === x && p[2] === z); if (p) addSnack(p, !!g); }
  me.guilty = !!d.o[0]; me.noteReady = clock + num(d.o[1]);
  if (d.k) { tell = { at: num(d.k[0]), start: num(d.k[1]), open: !!d.k[2] }; me.told = !!d.k[3]; me.suspects = d.k[4].map(i => students[i]).filter(Boolean); } else tell = null;
  drawTell(); banner();
}
function guestStep(dt) {
  if (net.wait || updatePrep(dt)) return;
  clock += dt; left = Math.max(0, left - dt); boss.left -= dt; if (tell) { tell.at += dt; tellBar(); } const was = me.moving; walkMe(dt); if (was !== me.moving) guestSend();
  for (const s of students) if (s !== me && s.tx !== undefined) { const k = Math.min(1, dt * 12); s.x += (s.tx - s.x) * k; s.z += (s.tz - s.z) * k; ground(s); }
  bossSound(dt); finalSound(dt);
}
function endRoom(why) { clearInterval(net.timer); if (net.search) net.search.stop(); if (net.link) net.link.close(); net = { role: 'guest', over: why, wait: true }; phase = 'Menu'; $('hud').hidden = $('result').hidden = true; $('lobby').hidden = false; drawLobby(); }
function leaveRoom() {
  if (net && net.link) net.link.send({ x: 'bye' }); for (const s of students) if (s.remote) s.link.send({ x: 'bye' });
  history.replaceState(null, '', location.pathname + location.search); setTimeout(() => location.reload(), net ? 250 : 0);
}

/* 대기실 화면 */
const roomLink = () => location.origin + location.pathname + '#' + net.code;
function drawLobby() {
  const inRoom = !!net; $('lobbyIn').hidden = inRoom; $('lobbyRoom').hidden = !inRoom; if (!inRoom) return;
  const ok = isHost() ? !!net.code : net.joined && !net.over && !net.wait;
  $('lobbyMsg').textContent = net.over || (isHost() ? (ok ? '링크를 보내고 친구를 기다려요' : '방을 만드는 중…') : ok ? '들어왔어요! 방장이 시작하면 바로 시작돼요' : '방을 찾는 중… 방장이 게임 화면을 켜 두어야 해요');
  $('codeBig').textContent = (net.code || '').toUpperCase(); $('codeBig').hidden = !net.code; $('share').hidden = !(isHost() && net.code); $('goAll').hidden = !isHost(); $('goAll').disabled = !ok;
  const w = $('who'); w.textContent = ''; if (ok) for (const s of students) if (!s.bot) { const d = document.createElement('span'); d.textContent = s.name + (s === me ? ' (나)' : ''); d.style.borderColor = s.shirt; w.append(d); }
  const bots = students.filter(s => s.bot).length; if (ok && bots) { const d = document.createElement('small'); d.textContent = '빈자리 ' + bots + '개는 컴퓨터 친구가 채워요'; w.append(d); }
}
function bootOnline() {
  if (!window.Net || !window.Peer || (window.claude && window.claude.use) || /claude/.test(location.hostname)) { $('together').hidden = true; return; }
  $('nick').value = save.name; const invited = Net.clean(location.hash.slice(1));
  const nick = () => { save.name = cleanName($('nick').value); if (!save.name) { $('nickMsg').textContent = '별명을 먼저 적어 주세요!'; $('nick').focus(); return false; } store(); wakeAudio(); return true; };
  $('together').onclick = () => { $('start').hidden = true; $('lobby').hidden = false; drawLobby(); };
  $('make').onclick = () => { if (nick()) openRoom(); };
  $('join').onclick = () => { const c = Net.clean($('code').value); if (!nick()) return; if (c.length < Net.SIZE) { $('nickMsg').textContent = '방 코드 ' + Net.SIZE + '글자를 적어 주세요!'; return; } enterRoom(c); };
  $('lobbyX').onclick = $('leave').onclick = $('leave2').onclick = leaveRoom;
  $('share').onclick = async () => {
    const url = roomLink(), b = $('share'), old = '🔗 친구에게 링크 보내기'; $('linkText').textContent = url; $('linkText').hidden = false;
    try { if (navigator.share) { await navigator.share({ title: '선생님 몰래!', text: '같이 하자! 누르면 바로 들어와져', url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); b.textContent = '✅ 복사했어요! 카톡에 붙여넣기'; } catch (e) { b.textContent = '아래 링크를 꾹 눌러 복사해요'; } setTimeout(() => b.textContent = old, 3500);
  };
  addEventListener('pagehide', () => { if (!net) return; if (net.link) net.link.send({ x: 'bye' }); for (const s of students) if (s.remote) s.link.send({ x: 'bye' }); });
  if (invited.length === Net.SIZE) { $('code').value = invited.toUpperCase(); $('lobby').classList.add('invited'); $('together').onclick(); }
}

/* ───────── 장난치는 동안 나는 소리 ───────── */
const SONG = [131, 0, 131, 165, 196, 0, 196, 165, 110, 0, 110, 131, 147, 0, 196, 147], TUNE = [523, 659, 0, 784, 659, 0, 523, 0, 440, 523, 0, 659, 587, 0, 494, 0]; let noiseT = 0, noiseN = 0;
function naughtySound(dt) {
  const k = phase === 'Playing' && !me.detained && !paused ? me.mischief : null, party = phase === 'Playing' && dancers >= C.GROUP_SIZE;
  if (!k && !party) { noiseT = 0; return; } if ((noiseT -= dt) > 0) return;
  const duck = teacher.state === 'Board' ? 1 : .4; // 선생님이 멈칫하면 작아져요
  if (k === 'eat') { noiseT = .3; sfx('crunch'); } else if (k === 'note') { noiseT = .16; sfx('paper'); }
  else { // 춤 음악: 셋이 같이 추면 멜로디까지!
    const v = duck * (k === 'dance' ? 1 : .3), i = noiseN++ % 16; noiseT = .14; if (i % 4 === 0) sfx('kick', v); if (i % 8 === 4) sfx('clap', v); if (i % 2) sfx('hat', v); if (SONG[i]) sfx('bass', SONG[i], v); if (party && TUNE[i]) sfx('lead', TUNE[i], v);
  }
}
function drawMute() { Sound.muted = save.mute; for (const b of document.querySelectorAll('.mute')) { b.textContent = save.mute ? '🔇' : '🔊'; b.setAttribute('aria-label', save.mute ? '소리 켜기' : '소리 끄기'); } }
document.querySelectorAll('.mute').forEach(b => b.addEventListener('click', () => { save.mute = !save.mute; store(); drawMute(); wakeAudio(); sfx('hello'); })); drawMute();
document.addEventListener('click', e => { if (e.target.closest('.panel button')) sfx('click'); });

/* ───────── 매 순간 ───────── */
let fog = 0, camYaw = 0; const camPos = new THREE.Vector3(0, 15, 34), look = new THREE.Vector3(0, 4, -14), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
function walkMe(dt) {
  const k = (a, b) => (keys[a] || keys[b] ? 1 : 0); let ix = stick.x + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), iz = stick.y + k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
  if (Math.hypot(ix, iz) < .2) ix = iz = 0;
  const c = Math.cos(camYaw), s = Math.sin(camYaw); walk(me, ix * c + iz * s, -ix * s + iz * c, dt);
}
function step(dt) {
  if (updatePrep(dt)) return;
  clock += dt; left -= dt;
  walkMe(dt);
  for (const b of students) if (b.bot) {
    bot(b, dt); if (b.goal) { const dx = b.goal[0] - b.x, dz = b.goal[1] - b.z; if (Math.hypot(dx, dz) < 1.2) { b.goal = null; b.moving = false; } else walk(b, dx, dz, dt); } else b.moving = false;
  }
  updateBoss(dt);
  teacher.left -= dt;
  if (teacher.state === 'Watch') { teacher.seen += dt; for (const s of students) if (teacher.seen >= C.GRACE + (smoke ? C.SMOKE_GRACE : 0) + late(s) && !s.detained && s.safe <= 0 && (s.mischief || s.moving)) caught(s); }
  if (teacher.left <= 0) nextTeacher();
  for (const s of students) {
    s.safe = Math.max(0, s.safe - dt);
    if (s.detained && (s.jail -= dt) <= 0 && teacher.state === 'Board' && !boss.state) { sit(s); s.think = 1; if (s.me) banner(); }
    mischief(s, dt);
  }
  updateTell(dt); updateSnacks(dt); updateExtras(dt);
  if (left <= 0) finish();
}
const YAW = { Board: 0, Warn: 40, Watch: 180, Rest: 180 }, TURN = { Board: 7, Warn: 14, Watch: 16, Rest: 5 };
/* 내가 고른 확대·각도 (zoom 작을수록 가까이, yaw 옆으로 돌리기, tilt 위아래) */
const eye = { zoom: 1, yaw: 0, tilt: 0 }; for (const k in eye) if (save.view && isFinite(save.view[k])) eye[k] = +save.view[k];
const off = new THREE.Vector3(), mine3 = new THREE.Vector3();
function turnEye(zoom, yaw, tilt) { eye.zoom = clamp(eye.zoom * zoom, .3, 1.35); eye.yaw = clamp(eye.yaw + yaw, -80, 80); eye.tilt = clamp(eye.tilt + tilt, -35, 45); save.view = { ...eye }; clearTimeout(turnEye.t); turnEye.t = setTimeout(store, 400); }
function orbit() {
  off.copy(wantPos).sub(wantLook); const d = off.length() * eye.zoom, a = Math.atan2(off.x, off.z) + eye.yaw * Math.PI / 180;
  const up = clamp(Math.asin(off.y / off.length()) * 180 / Math.PI + eye.tilt, 10, 85) * Math.PI / 180;
  wantLook.lerp(mine3.set(me.x, 3, me.z - 2), clamp((1 - eye.zoom) / .5, 0, 1)); // 가까이 볼수록 나를 가운데에
  wantPos.set(wantLook.x + Math.sin(a) * Math.cos(up) * d, wantLook.y + Math.sin(up) * d, wantLook.z + Math.cos(a) * Math.cos(up) * d);
  wantPos.y = Math.max(wantPos.y, 5); const side = 33 + Math.max(0, wantPos.y - 18) * .7; wantPos.x = clamp(wantPos.x, -side, side); // 벽 밖으로 나가지 않게
}
const VIEW = { tall: [50, 50, -1, .25], wide: [27, 32, -18, .6] };
function animate(dt, now) {
  const T = teacher, s = T.state; T.yaw += (YAW[s] - T.yaw) * Math.min(1, dt * TURN[s]); if (s === 'Board') T.walk += dt;
  const arm = { Board: 130 + Math.sin(now * 14) * 8, Warn: 130, Watch: 85, Rest: 0 }[s]; T.a += (arm - T.a) * Math.min(1, dt * 14);
  T.group.position.x = T.home[0] + Math.sin(T.walk * .7) * 3; T.group.rotation.y = T.yaw * Math.PI / 180; T.arm.rotation.x = T.a * Math.PI / 180;
  // 가까이 볼 때는 이름표와 그림을 작게
  const near = phase === 'Playing' ? clamp(.25 + eye.zoom * .75, .45, 1) : 1;
  for (const st of students) { pose(st, dt); for (const p of [st.tag, st.title, st.emoji]) p.scale.set(p.w * near, p.h * near, 1); }
  if (boss.group.visible) boss.group.position.set(40.5, 5.2 + Math.abs(Math.sin(now * 9)) * .35, 24 - 48 * clamp(1 - boss.left / C.PRINCIPAL_HERE, 0, 1));
  fog += ((smoke ? 1 : 0) - fog) * Math.min(1, dt * 4);
  puffs.forEach((p, i) => { p.m.visible = fog > .02; p.m.material.opacity = fog * .96; p.m.position.x = p.x + Math.sin(now + i) * .8; p.m.position.y = p.y + Math.sin(now * 1.3 + i * 2) * .6; });
  // 카메라: 나와 선생님이 항상 같이 보이게
  // VIEW = [높이, 뒤로, 바라보는 곳, 나를 따라가는 정도] 숫자가 클수록 멀리서 봐요
  const tall = innerHeight > innerWidth, [up, back, aim, follow] = window.CAM || (tall ? VIEW.tall : VIEW.wide);
  if (phase === 'Menu') { wantPos.set(Math.sin(now * .25) * 8, tall ? 22 : 16, tall ? 40 : 24); wantLook.set(0, tall ? -6 : 1, -18); camYaw = 0; }
  else if (me.detained) { wantPos.set(47.5, 11, me.z + 16); wantLook.set(42, 4, me.z - 8); camYaw = .3; wantPos.sub(wantLook).multiplyScalar(clamp(eye.zoom, .45, 1.35)).add(wantLook); }
  else { const fz = me.z * follow; wantPos.set(me.x * .75, up, back + fz); wantLook.set(me.x * .6, 0, aim + fz * .9); orbit(); camYaw = Math.atan2(wantPos.x - wantLook.x, wantPos.z - wantLook.z); }
  const e = wantPos.distanceTo(camPos) > 30 && phase === 'Playing' ? 1 : 1 - Math.exp(-dt * 7); camPos.lerp(wantPos, e); look.lerp(wantLook, e); cam.position.copy(camPos); cam.lookAt(look);
}
// 교장 선생님이 지나갈 때 복도를 보여 주는 작은 화면
const cam2 = new THREE.PerspectiveCamera(42, 1, .5, 200);
function cctv() {
  if ($('cctv').hidden) return;
  const r = $('cctv').getBoundingClientRect(), b = boss.group.position, x = r.left + 5, w = r.width - 10, h = r.height - 10, y = innerHeight - r.bottom + 5;
  cam2.aspect = w / h; cam2.updateProjectionMatrix(); cam2.position.set(27, 9.5, b.z * .8); cam2.lookAt(b.x, 7.5, b.z);
  renderer.setScissorTest(true); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, cam2);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 66 : 60; cam.updateProjectionMatrix(); }
addEventListener('resize', resize);
let last = 0;
function frame(ms) {
  const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms;
  if (!paused && phase === 'Playing') (isGuest() ? guestStep : step)(dt);
  naughtySound(dt); if (phase !== 'Menu') { numbers(); drawClass(); }
  document.querySelector('#acts [data-k=note]').classList.toggle('cool', clock < me.noteReady);
  animate(dt, ms / 1000); renderer.render(scene, cam); cctv(); requestAnimationFrame(frame);
}
function boot() { buildRoom(); buildTeacher(); buildBoss(); buildStudents(); setRoom(save.lesson in W.themes ? save.lesson : 'korean'); drawLessons(); buildTell(); setMe(0); icons(); drawLevel(); setTeacher('Rest', 0); numbers(); resize(); camPos.set(0, 20, 38); bootOnline(); requestAnimationFrame(frame); }
// 글꼴을 잠깐 기다렸다가 시작 (못 받아도 시작해요)
Promise.race([document.fonts ? document.fonts.load('20px Jua', '선생님') : 0, new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(boot);
}
