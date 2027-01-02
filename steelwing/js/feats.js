// Goals that fill up while playing, and what they open: colours for the body, a colour for the blade's light, or parts.
import { KINDS } from './minions.js';
import { STAGES } from './maps.js';
import { LEVELS } from './options.js';
import { GLOWS } from './glow.js';
const glow = id => ({ glow: GLOWS.findIndex(g => g?.id === id) }), body = n => ({ body: n }), parts = n => ({ parts: n }), lords = o => STAGES.filter(s => o.book[s.boss]).length;
// get(o): how far along. o.book: enemies beaten, o.st: counters kept by note()
export const FEATS = [
  { id: 'boss1', name: '첫 승리', text: '보스 이기기', goal: 1, get: lords, win: body(1) },
  { id: 'boss5', name: '보스 사냥꾼', text: '서로 다른 보스 5명 이기기', goal: 5, get: lords, win: body(2) },
  { id: 'boss10', name: '악당들의 악몽', text: '서로 다른 보스 10명 이기기', goal: 10, get: lords, win: body(3) },
  { id: 'boss19', name: '세상을 구한 자', text: `보스 ${STAGES.length}명 모두 이기기`, goal: STAGES.length, get: lords, win: glow('rain') },
  { id: 'kill300', name: '청소 시작', text: '부하 300마리 처치', goal: 300, get: o => Object.entries(o.book).reduce((a, [k, n]) => a + (KINDS[k]?.boss ? 0 : n), 0), win: glow('rose') },
  { id: 'combo', name: '멈추지 않는 검', text: '50연타 이어 가기', goal: 50, get: o => o.st.combo | 0, win: glow('gold') },
  { id: 'calm', name: '침착한 전사', text: '보스전에서 다섯 번까지만 맞고 이기기', goal: 1, get: o => o.st.calm | 0, win: glow('ice') },
  { id: 'sig', name: '나만의 무기', text: '전용 장비를 3급까지 키우기', goal: 3, get: o => o.st.sig | 0, win: glow('violet') },
  { id: 'save', name: '구조대', text: '쓰러진 친구 5번 일으키기', goal: 5, get: o => o.st.save | 0, win: glow('green') },
  { id: 'day1', name: '오늘의 영웅', text: '오늘의 도전에서 보스 이기기', goal: 1, get: o => o.st.day | 0, win: glow('red') },
  { id: 'duo', name: '조합의 달인', text: '조합 3개를 한꺼번에 갖추기', goal: 3, get: o => o.st.duo | 0, win: parts(100) },
  { id: 'crew', name: '함께라면', text: '친구와 단계 3번 마치기', goal: 3, get: o => o.st.crew | 0, win: parts(120) },
  { id: 'duel', name: '승부사', text: '대결에서 한 번 이기기', goal: 1, get: o => o.st.duel | 0, win: parts(80) },
  { id: 'many', name: '팔방미인', text: '서로 다른 영웅 5명으로 보스 이기기', goal: 5, get: o => (o.st.who || []).length, win: parts(150) },
  { id: 'quick', name: '번개처럼', text: '한 단계를 4분 안에 마치기', goal: 1, get: o => o.st.quick | 0, win: parts(100) },
  { id: 'hard', name: '겁 없는 자', text: `${LEVELS[2].name} 이상에서 보스 이기기`, goal: 1, get: o => o.st.hard | 0, win: parts(150) },
  { id: 'rush5', name: '연속 사냥', text: '보스 연속전에서 5명 이기기', goal: 5, get: o => Math.max(o.st.rush | 0, o.st.rushCrew | 0), win: parts(150) },
  { id: 'rush10', name: '멈추지 않는 도전', text: '보스 연속전에서 10명 이기기', goal: 10, get: o => Math.max(o.st.rush | 0, o.st.rushCrew | 0), win: parts(400) },
  { id: 'rush19', name: '전설', text: `보스 연속전에서 ${STAGES.length}명 모두 이기기`, goal: STAGES.length, get: o => Math.max(o.st.rush | 0, o.st.rushCrew | 0), win: parts(1000) },
  { id: 'wake1', name: '각성을 넘어', text: '각성한 보스 이기기', goal: 1, get: o => (o.st.awake || []).length, win: parts(150) },
  { id: 'wake10', name: '각성 사냥꾼', text: '서로 다른 각성 보스 10명 이기기', goal: 10, get: o => (o.st.awake || []).length, win: parts(600) },
  { id: 'day5', name: '꾸준함의 힘', text: '오늘의 도전 5일 성공하기', goal: 5, get: o => o.st.day | 0, win: parts(300) },
];
export const prize = w => w.parts ? `부품 ${w.parts}개` : w.body ? `몸 색 ${w.body + 1}` : `${GLOWS[w.glow].name} 빛`;
export function shelfOf(store) {
  const st = store.get('st', {}), got = new Set(store.get('feats', [])), put = () => store.set('st', st);
  return {
    st, got, add(k, n = 1) { st[k] = (st[k] | 0) + n; put(); }, top(k, v) { if (v > (st[k] | 0)) { st[k] = v; put(); } }, woke: id => (st.awake || []).includes(id), wake(id) { const a = st.awake ||= []; if (!a.includes(id)) { a.push(id); put(); } }, who(id) { const a = st.who ||= []; if (!a.includes(id)) { a.push(id); put(); } },
    // those reached since the last look; their parts are paid out at once
    check(book) { const o = { book, st }, now = FEATS.filter(f => !got.has(f.id) && f.get(o) >= f.goal); if (!now.length) return now; for (const f of now) { got.add(f.id); if (f.win.parts) store.set('parts', store.get('parts', 0) + f.win.parts); } store.set('feats', [...got]); return now; },
    bodies: () => Math.max(0, ...FEATS.filter(f => got.has(f.id)).map(f => f.win.body || 0)), glows: () => FEATS.filter(f => got.has(f.id) && f.win.glow).map(f => f.win.glow),
  };
}
