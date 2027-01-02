// The pictures of beaten bosses: a wall of small ones, and one at a time over the whole screen.
import { STAGES } from './maps.js';
import { KINDS } from './minions.js';
import { LORDS } from './bosses.js';
import { TALE } from './story.js';
import { sfx } from './sound.js';
// what is on the wall, in the order of the cells of thumbs.webp (five in a row, five rows)
const WALL = [...STAGES.map((s, i) => ({ id: s.boss, pic: s.boss, n: i + 1 })), { id: 'mage', pic: 'mage_w', wild: true }, { id: 'tyrant', pic: 'tyrant_s', n: 11, calm: '열 명을 쓰러뜨렸더군. 잘했다. 정말 잘했어.' }], OWN = { tree: '둥지의 주인', rust: '고철장의 주인' };
const cellAt = (e, i) => { e.style.backgroundPosition = `${i % 5 * 25}% ${(i / 5 | 0) * 25}%`; };
export function gallery({ G, $, store, show, poster, shelf, back, top }) {
  const count = id => store.get('book', {})[id] | 0, has = w => w.wild ? shelf.woke(w.id) : count(w.id) > 0, looked = () => store.get('artSeen', []), fresh = w => has(w) && !looked().includes(w.pic), name = w => (w.wild ? '각성한 ' : '') + KINDS[w.id].name;
  let at = 0, turn = 0;
  function marks() { const any = WALL.some(fresh); $('#bBook').classList.toggle('dot', any); $('#bGallery').classList.toggle('dot', any); $('#bGallery').textContent = `보스 그림 ${WALL.filter(has).length}/${WALL.length}`; }
  function open() {
    G.state = 'book'; const box = $('#wall'), y = box.scrollTop; box.textContent = ''; $('#wallN').textContent = `${WALL.filter(has).length} / ${WALL.length}`; $('#wallMsg').textContent = WALL.some(has) ? '그림을 누르면 크게 볼 수 있습니다.' : '보스를 이기면 그림이 하나씩 열립니다.';
    WALL.forEach((w, i) => {
      const b = document.createElement('button'), f = document.createElement('i'), t = document.createElement('span'), got = has(w); b.type = 'button'; b.className = (got ? '' : 'lock') + (fresh(w) ? ' dot' : ''); cellAt(f, i); t.textContent = got ? name(w) : '???'; b.append(f, t);
      b.onclick = () => { if (got) view(i); else { sfx('guard'); $('#wallMsg').textContent = w.wild ? count(w.id) ? '각성한 무지개 마법사를 이기면 열립니다.' : '각성한 보스를 이기면 열리는 그림입니다.' : `${w.n}단계 보스를 이기면 열립니다.`; } }; box.append(b);
    });
    show('gallery'); box.scrollTop = y;
  }
  function view(i) {
    at = i; const w = WALL[i], e = $('#view'), pic = e.querySelector('i'), blur = e.querySelector('b'), mine = ++turn, put = () => { if (mine !== turn) return; const u = `url("assets/art/${w.pic}.webp")`; pic.style.backgroundImage = blur.style.backgroundImage = u; e.classList.remove('wait'); };
    G.state = 'book'; sfx('pick'); if (!looked().includes(w.pic)) store.set('artSeen', [...looked(), w.pic]); marks();
    const im = poster(w.pic); pic.style.backgroundImage = blur.style.backgroundImage = 'none'; e.classList.add('wait'); $('#viewWait').textContent = '불러오는 중입니다.'; if (im.ok || (im.complete && im.naturalWidth)) put(); else { im.addEventListener('load', put, { once: true }); im.addEventListener('error', () => { if (mine === turn) $('#viewWait').textContent = '그림을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'; }, { once: true }); }
    e.querySelector('em').textContent = w.wild ? '각성' : `${w.n}단계`; $('#viewTitle').textContent = LORDS[w.id]?.title || OWN[w.id] || ''; e.querySelector('strong').textContent = KINDS[w.id].name; e.querySelector('q').textContent = w.calm || TALE[w.id].cry; $('#viewN').textContent = w.wild ? '' : `${count(w.id)}번 이겼습니다`;
    const many = WALL.filter(has).length > 1; $('#bViewL').hidden = $('#bViewR').hidden = !many; if (top() !== 'view') show('view'); if (many) poster(WALL[next(1)].pic);
  }
  const next = d => { let i = at; do i = (i + d + WALL.length) % WALL.length; while (!has(WALL[i]) && i !== at); return i; }, go = d => { const i = next(d); if (i !== at) view(i); };
  function leave() { $('#view').classList.remove('bare'); turn++; open(); $('#wall').children[at]?.focus({ preventScroll: true }); }
  // a tap on the picture hides the words, a sideways swipe turns to the next one
  let from = null; const V = $('#view'); V.addEventListener('pointerdown', e => { from = e.target.closest('button') ? null : [e.clientX, e.clientY]; });
  V.addEventListener('pointerup', e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y)) go(x < 0 ? 1 : -1); else if (Math.hypot(x, y) < 12) V.classList.toggle('bare'); }); V.addEventListener('pointercancel', () => { from = null; });
  addEventListener('keydown', e => { if (V.hidden) return; if (e.code === 'ArrowLeft') go(-1); else if (e.code === 'ArrowRight') go(1); });
  $('#bGallery').onclick = open; $('#bWallBack').onclick = () => back(); $('#bViewL').onclick = () => go(-1); $('#bViewR').onclick = () => go(1); $('#bViewBack').onclick = leave;
  return { open, leave, marks };
}
