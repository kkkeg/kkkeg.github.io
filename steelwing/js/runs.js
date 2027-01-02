// What changes from run to run: monsters with a stage's own trick, rooms to choose between, and the workshop.
// trick of each stage's monsters
export const TRICKS = [
  null,
  { id: 'rage', name: '광폭한', text: '체력이 절반 아래로 떨어지면 빨라집니다', col: 0xff4a2a },
  { id: 'curse', name: '저주받은', text: '쓰러진 자리가 잠시 뒤 터집니다. 붉은 원에서 나오세요', rim: 0xff3a5a, tint: [1.15, .78, .9], col: 0xff3050 },
  { id: 'shard', name: '별 조각', text: '쓰러지면 별 조각이 사방으로 튑니다', col: 0xc08aff },
  { id: 'plate', name: '철갑', text: '처음 몇 대는 철갑이 막습니다. 벗겨질 때까지 때리세요', rim: 0xffc890, tint: [1.05, .98, .9], col: 0xffb060 },
  { id: 'tide', name: '물결', text: '쓰러지면 물결이 주변 부하를 치료합니다', col: 0x5affe0 },
  { id: 'frost', name: '서리', text: '맞으면 잠깐 얼어서 느려집니다', rim: 0x8fe4ff, tint: [.78, .98, 1.25], col: 0x8fe4ff },
  { id: 'blink', name: '그림자', text: '처음 맞으면 그림자로 사라져 옆에서 나타납니다', col: 0xa86aff },
  { id: 'fire', name: '불타는', text: '공격한 자리에 불길이 남습니다', rim: 0xff8a2a, tint: [1.25, .88, .7], col: 0xff7a2a },
  { id: 'bolt', name: '번개', text: '공격하면서 머리 위로 벼락을 부릅니다', rim: 0xa8c8ff, tint: [.88, .96, 1.25], col: 0x9fc4ff },
];
const i = d => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`;
export const ROOMS = {
  fight: { name: '' },
  rest: { name: '쉼터', text: '체력 회복, 장비 없음', col: 0x58e0a0, icon: i('<path d="M18 5h12v13h13v12H30v13H18V30H5V18h13z"/>') },
  danger: { name: '위험한 방', text: '대장 등장, 장비 두 개', col: 0xff5a4a, icon: i('<path d="M24 4C13 4 6 12 6 21c0 7 4 11 8 13v8h6v-5h3v5h3v-5h3v5h5v-8c4-2 8-6 8-13C42 12 35 4 24 4zm-8 15a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm16 0a5 5 0 1 1 0 10 5 5 0 0 1 0-10z" fill-rule="evenodd"/>') },
  supply: { name: '부품 창고', text: '부품 세 배, 장비 하나', col: 0xffc24a, icon: i('<path d="M20 3h8l1 6 4 2 5-3 5 6-4 5 1 4 6 2v7l-6 1-2 4 3 5-6 5-5-4-4 1-2 5h-7l-2-6-4-2-5 3-5-6 4-5-1-4-6-2v-7l6-1 2-4-3-5 6-5 5 4 4-1zm4 13a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" fill-rule="evenodd"/>') },
};
export const KINDS_OF_ROOM = Object.keys(ROOMS);
// two doors after the first and second rooms; someone badly hurt always sees the shelter
export function twoDoors(hurt, rnd = Math.random, dry) { const a = (dry ? ['danger', 'supply'] : ['rest', 'danger', 'supply']).map(k => [rnd() + (k === 'rest' && hurt ? 1 : 0), k]).sort((p, q) => q[0] - p[0]).slice(0, 2).map(p => p[1]); return rnd() < .5 ? a : a.reverse(); }
// `lord`: the letter of the big one who comes with the last wave on the hardest level
export const wavesFor = (ws, kind, tier, lord) => kind === 'rest' ? ws.slice(0, 1) : kind === 'danger' ? [...ws, tier ? 'A C' : 'A b1'] : lord ? ws.map((w, i) => i === ws.length - 1 ? w + ' ' + lord : w) : ws;
// the workshop: bought with parts, kept for good
export const SHOP = [
  { id: 'hp', name: '몸체 보강', unit: '시작 체력 +8', max: 5, icon: 'armor' },
  { id: 'pow', name: '검 연마', unit: '공격력 +4%', max: 5, icon: 'big' },
  { id: 'start', name: '동력 저장', unit: '시작 필살기 +15%', max: 5, icon: 'core' },
  { id: 'mend', name: '수리 키트', unit: '방을 비울 때 회복 +6', max: 5, icon: 'nano' },
  { id: 'luck', name: '보급 계약', unit: '장비 다시 뽑기 +1', max: 3, icon: 'bolt' },
];
export const price = n => [25, 50, 90, 140, 200][n];
export const LOOT = [.7, 1, 1.4, 1.8, 2.5];
