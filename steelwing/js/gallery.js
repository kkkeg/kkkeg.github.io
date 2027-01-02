// The pictures of beaten bosses: a wall of small ones, and one at a time over the whole screen.
import { STAGES } from './maps.js';
import { KINDS } from './minions.js';
import { LORDS } from './bosses.js';
import { TALE } from './story.js';
import { sfx } from './sound.js';
// the wall has one cell for each boss, in the order of the cells of thumbs.webp (five in a row, five rows); a second picture stands behind the first
const MORE = { mage: { pic: 'mage_w', wild: true }, tyrant: { pic: 'tyrant_s', calm: '열 명을 쓰러뜨렸더군. 잘했다. 정말 잘했어.' } }, OWN = { tree: '둥지의 주인', rust: '고철장의 주인' };
const WALL = STAGES.map((s, i) => ({ id: s.boss, pic: s.boss, n: i + 1 })), ART = WALL.flatMap(w => MORE[w.id] ? [w, { ...w, ...MORE[w.id] }] : [w]);
const cellAt = (e, i) => { e.style.backgroundPosition = `${i % 5 * 25}% ${(i / 5 | 0) * 25}%`; };
export function gallery({ G, $, store, show, poster, shelf, back, top }) {
  const count = id => store.get('book', {})[id] | 0, has = w => w.wild ? shelf.woke(w.id) : count(w.id) > 0, looked = () => store.get('artSeen', []), fresh = w => has(w) && !looked().includes(w.pic), of = w => ART.filter(a => a.id === w.id && has(a)), news = w => of(w).some(fresh);
  let at = 0, turn = 0;
  function marks() { const any = ART.some(fresh); $('#bBook').classList.toggle('dot', any); $('#bGallery').classList.toggle('dot', any); $('#bGallery').textContent = `보스 그림 ${WALL.filter(has).length}/${WALL.length}`; }
  function open() {
    G.state = 'book'; const box = $('#wall'), y = box.scrollTop; box.textContent = ''; $('#wallN').textContent = `${WALL.filter(has).length} / ${WALL.length}`; $('#wallMsg').textContent = WALL.some(has) ? '그림을 누르면 크게 볼 수 있습니다.' : '보스를 이기면 그림이 하나씩 열립니다.';
    WALL.forEach((w, i) => {
      const b = document.createElement('button'), f = document.createElement('i'), t = document.createElement('span'), got = has(w); b.type = 'button'; b.className = (got ? '' : 'lock') + (news(w) ? ' dot' : ''); cellAt(f, i); t.textContent = got ? KINDS[w.id].name : '???'; b.append(f, t); if (of(w).length > 1) { const s = document.createElement('small'); s.textContent = of(w).length + '장'; b.append(s); }
      b.onclick = () => { if (got) view(ART.indexOf(of(w).find(fresh) || w)); else { sfx('guard'); $('#wallMsg').textContent = `${w.n}단계 보스를 이기면 열립니다.`; } }; box.append(b);
    });
    show('gallery'); box.scrollTop = y;
  }
  function view(i) {
    at = i; const w = ART[i], e = $('#view'), pic = e.querySelector('i'), blur = e.querySelector('b'), mine = ++turn, put = () => { if (mine !== turn) return; const u = `url("assets/art/${w.pic}.webp")`; pic.style.backgroundImage = blur.style.backgroundImage = u; e.classList.remove('wait'); };
    G.state = 'book'; sfx('pick'); if (!looked().includes(w.pic)) store.set('artSeen', [...looked(), w.pic]); marks();
    const im = poster(w.pic); pic.style.backgroundImage = blur.style.backgroundImage = 'none'; e.classList.add('wait'); $('#viewWait').textContent = '불러오는 중입니다.'; if (im.ok || (im.complete && im.naturalWidth)) put(); else { im.addEventListener('load', put, { once: true }); im.addEventListener('error', () => { if (mine === turn) $('#viewWait').textContent = '그림을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'; }, { once: true }); }
    e.querySelector('em').textContent = w.wild ? '각성' : `${w.n}단계`; $('#viewTitle').textContent = LORDS[w.id]?.title || OWN[w.id] || ''; e.querySelector('strong').textContent = KINDS[w.id].name; e.querySelector('q').textContent = w.calm || TALE[w.id].cry; { const A = of(w), one = MORE[w.id] && A.length < 2; $('#viewN').textContent = one ? '각성한 모습까지 이기면 그림이 한 장 더 열립니다' : (A.length > 1 ? `그림 ${A.indexOf(w) + 1} / ${A.length}` : '') + (w.wild ? '' : `${A.length > 1 ? ', ' : ''}${count(w.id)}번 이겼습니다`); }
    const many = ART.filter(has).length > 1; $('#bViewL').hidden = $('#bViewR').hidden = !many; if (top() !== 'view') show('view'); if (many) poster(ART[next(1)].pic);
  }
  const next = d => { let i = at; do i = (i + d + ART.length) % ART.length; while (!has(ART[i]) && i !== at); return i; }, go = d => { const i = next(d); if (i !== at) view(i); };
  function leave() { $('#view').classList.remove('bare'); turn++; open(); $('#wall').children[ART[at].n - 1]?.focus({ preventScroll: true }); }
  // a tap on the picture hides the words, a sideways swipe turns to the next one
  let from = null; const V = $('#view'); V.addEventListener('pointerdown', e => { from = e.target.closest('button') ? null : [e.clientX, e.clientY]; });
  V.addEventListener('pointerup', e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y)) go(x < 0 ? 1 : -1); else if (Math.hypot(x, y) < 12) V.classList.toggle('bare'); }); V.addEventListener('pointercancel', () => { from = null; });
  addEventListener('keydown', e => { if (V.hidden) return; if (e.code === 'ArrowLeft') go(-1); else if (e.code === 'ArrowRight') go(1); });
  $('#bGallery').onclick = open; $('#bWallBack').onclick = () => back(); $('#bViewL').onclick = () => go(-1); $('#bViewR').onclick = () => go(1); $('#bViewBack').onclick = leave;
  return { open, leave, marks };
}
