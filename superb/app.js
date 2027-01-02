// The game as an app: an install button, and updates that come by themselves.
(() => {
  const el = (t, o) => Object.assign(document.createElement(t), o), inApp = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
  const note = el('p', { id: 'appNote', hidden: true }); note.setAttribute('role', 'status'); let hide; const say = (t, s) => { note.textContent = t; note.hidden = !t; clearTimeout(hide); if (s) hide = setTimeout(() => { note.hidden = true; }, s * 1000); };
  document.head.append(el('style', { textContent: '#appNote{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 10px);transform:translateX(-50%);z-index:99;margin:0;padding:9px 16px;max-width:92vw;border-radius:10px;background:#1d1129ee;color:#ffe9b0;font-size:15px;text-align:center;pointer-events:none}#appNote[hidden]{display:none}' })); document.body.append(note);
  // ---- Install ----
  let ask = null; const b = el('button', { className: 'alt', id: 'mApp', textContent: '앱 설치', hidden: !!inApp }); document.querySelector('#title .menu .row:last-child').append(b);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); addEventListener('appinstalled', () => { b.hidden = true; say('설치했습니다. 홈 화면의 초강철 B로 여세요.', 6); });
  b.onclick = async () => {
    if (ask) { const q = ask; ask = null; q.prompt(); await q.userChoice; return; }
    const a = navigator.userAgent; say(/KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(a) ? '오른쪽 아래나 위의 메뉴에서 "다른 브라우저로 열기"를 눌러 크롬으로 연 다음 설치해 주세요.' : /iPhone|iPad/.test(a) ? '사파리의 공유 버튼을 누르고 "홈 화면에 추가"를 고르세요.' : '크롬 오른쪽 위 점 세 개를 누르고 "홈 화면에 추가"나 "앱 설치"를 고르세요.', 9);
  };
  // ---- Updates ----
  if (!('serviceWorker' in navigator)) return; const SW = navigator.serviceWorker; let reg, first = !SW.controller, going = false;
  // A new version takes over on the first screen only, never in the middle of a fight or a room.
  const turn = () => { if (reg && reg.waiting && SW.controller && !going && S.mode === 'title' && !document.hidden) { going = true; try { sessionStorage.setItem('superbNew', '1'); } catch { } reg.waiting.postMessage('go'); } };
  SW.addEventListener('controllerchange', () => { if (first) { first = false; return; } location.reload(); });
  SW.addEventListener('message', e => { const m = e.data; if (!m || !m.all || S.mode !== 'title') return; if (m.done === m.all) say(first ? '게임을 모두 받았습니다. 이제 인터넷이 없어도 혼자 할 수 있습니다.' : '', 5); else say((first ? '게임을 폰에 담는 중입니다 ' : '새 버전을 받는 중입니다 ') + Math.floor(100 * m.done / m.all) + '%', 20); });
  try { if (sessionStorage.getItem('superbNew')) { sessionStorage.removeItem('superbNew'); say('새 버전으로 바뀌었습니다. ' + (($('oVer') || {}).textContent || '').split(' (')[0], 6); } } catch { }
  const look = () => { if (reg && !document.hidden && navigator.onLine !== false) reg.update().catch(() => { }); };
  SW.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); setInterval(turn, 1500); setInterval(look, 10 * 60e3); document.addEventListener('visibilitychange', look); look(); }).catch(() => { });
})();
