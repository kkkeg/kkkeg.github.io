import { ownOf } from './sigs.js';
// Modules offered between rooms. `id` is what Hero.has() checks.
const i = d => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`;
export const UPGRADES = [
  { id: 'wings', name: '에너지 날개', text: '돌진을 2번 이어서 쓰고, 돌진에 닿은 적을 벱니다.', type: 'move', up: ['돌진을 3번 이어서 쓰고, 돌진 피해가 28로 오릅니다.', '돌진이 훨씬 빨리 다시 차고, 돌진 피해가 40으로 오릅니다.'], icon: i('<path d="M43 9C29 9 15 14 6 27l11-3-7 10 11-5-4 10 12-9c8-5 13-12 14-21z"/>') },
  { id: 'cannon', name: '어깨 대포', text: '양쪽 어깨에서 포탄이 저절로 나갑니다.', type: 'gun', up: ['포탄이 더 세고 자주 나갑니다.', '포탄이 두 배 넘게 세지고 쉴 새 없이 나갑니다.'], icon: i('<path d="M5 14h24v9H5zM31 15h12v7H31zM5 28h24v9H5zM31 29h12v7H31z"/>') },
  { id: 'big', name: '거대 검', text: '검이 커집니다. 사거리 +35%, 공격력 +25%.', type: 'blade', up: ['사거리 +45%, 공격력 +40%.', '사거리 +55%, 공격력 +55%.'], icon: i('<path d="M39 4 17 24l7 7L44 9l-1-5zM14 25l9 9-3 3-3-3-8 9-4-4 9-8-3-3z"/>') },
  { id: 'bolt', name: '번개 검', text: '베인 적에게서 옆의 적 둘에게 번개가 튑니다.', type: 'blade', up: ['번개가 적 셋에게 튀고 더 셉니다.', '번개가 적 넷에게 튀고 피해가 두 배입니다.'], icon: i('<path d="M28 3 9 27h12l-4 18 21-26H26z"/>') },
  { id: 'wave', name: '검기', text: '세 번째 베기가 앞으로 날아가 뒤의 적까지 벱니다.', type: 'blade', up: ['검기가 커지고 피해가 1.5배입니다.', '검기가 아주 커지고 피해가 두 배입니다.'], icon: i('<path d="M17 4c20 8 20 32 0 40 8-12 8-28 0-40zM8 11c10 5 10 21 0 26 4-8 4-18 0-26z"/>') },
  { id: 'shield', name: '수호 방패', text: '7초마다 공격을 한 번 막습니다.', type: 'guard', up: ['5.5초마다 한 번 막습니다.', '4초마다 한 번 막습니다.'], icon: i('<path d="M24 4 42 11v12c0 11-8 18-18 22C14 41 6 34 6 23V11zm0 7-11 4v8c0 7 4 11 11 15z" fill-rule="evenodd"/>') },
  { id: 'nano', name: '수리 나노봇', text: '적을 쓰러뜨리면 체력 4, 보스를 칠 때도 조금씩 회복합니다.', type: 'guard', up: ['쓰러뜨릴 때마다 체력 6을 회복합니다.', '쓰러뜨릴 때마다 체력 8을 회복합니다.'], icon: i('<path d="M18 5h12v13h13v12H30v13H18V30H5V18h13z"/>') },
  { id: 'core', name: '출력 강화', text: '필살기가 60% 빨리 차고 더 세고 넓어집니다.', type: 'gun', up: ['필살기가 90% 빨리 차고 더 셉니다.', '필살기가 두 배 넘게 빨리 차고 아주 셉니다.'], icon: i('<path d="M24 3a21 21 0 1 0 0 42 21 21 0 0 0 0-42zm0 7a14 14 0 1 1 0 28 14 14 0 0 1 0-28zm0 6a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" fill-rule="evenodd"/>') },
  { id: 'armor', name: '강화 장갑', text: '최대 체력이 40 늘고, 늘어난 만큼 바로 회복합니다.', type: 'guard', up: ['최대 체력이 40 더 늘어납니다.', '최대 체력이 또 40 늘어납니다.'], icon: i('<path d="M14 5 5 12l4 10 5-2v23h20V20l5 2 4-10-9-7-5 5H19zM21 20h6v6h6v6h-6v6h-6v-6h-6v-6h6z" fill-rule="evenodd"/>') },
  { id: 'frost', name: '서리 날', text: '벤 졸개가 잠깐 느려집니다. 보스에게는 피해 +15%.', type: 'blade', up: ['더 오래 느려집니다. 보스에게 피해 +25%.', '아주 오래 느려집니다. 보스에게 피해 +35%.'], icon: i('<path d="M22 3h4v8l5-4 2 3-7 6v5l5-3 1-9h4l-1 7 7-3 2 4-7 3 6 3-2 4-9-4-4 2 4 2 9-4 2 4-6 3 7 3-2 4-7-3 1 7h-4l-1-9-5-3v5l7 6-2 3-5-4v8h-4v-8l-5 4-2-3 7-6v-5l-5 3-1 9H8l1-7-7 3-2-4 7-3-6-3 2-4 9 4 4-2-4-2-9 4-2-4 6-3-7-3 2-4 7 3-1-7h4l1 9 5 3v-5l-7-6 2-3 5 4z" transform="translate(4.6 4.8) scale(.81)"/>') },
  { id: 'quick', name: '가속 장치', text: '공격이 20%, 이동이 10% 빨라집니다.', type: 'move', up: ['공격이 30%, 이동이 15% 빨라집니다.', '공격이 40%, 이동이 20% 빨라집니다.'], icon: i('<path d="M24 6a20 20 0 0 0-17 31l5-3a14 14 0 1 1 24 0l5 3A20 20 0 0 0 24 6zm11 10L20 27a5 5 0 1 0 7 7z"/>') },
  { id: 'orbit', name: '회전 칼날', text: '칼날 두 개가 몸 주위를 돌며 닿은 적을 벱니다.', type: 'blade', up: ['칼날이 세 개가 되고 더 셉니다.', '칼날이 네 개가 되고 피해가 두 배 가까이 됩니다.'], icon: i('<path d="M24 17a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM7 22C7 12 15 5 25 5l9-3-3 10c-9-3-18 1-24 10zM41 26c0 10-8 17-18 17l-9 3 3-10c9 3 18-1 24-10z"/>') },
  { id: 'drone', name: '지원 드론', text: '작은 드론이 따라다니며 가까운 적을 쏩니다.', type: 'gun', up: ['더 빨리 쏘고 더 셉니다.', '쉬지 않고 쏘고 아주 셉니다.'], icon: i('<path d="M3 12h16v4H3zM29 12h16v4H29zM9 16h4v6h-4zM35 16h4v6h-4zM12 20h24l4 8-7 11H15L8 28zm12 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" fill-rule="evenodd"/>') },
  { id: 'trail', name: '불꽃 발자국', text: '돌진한 길에 불길이 남아 적을 태웁니다.', type: 'move', up: ['불길 피해가 1.5배입니다.', '불길 피해가 두 배입니다.'], icon: i('<path d="M26 2c2 9 13 14 13 27 0 10-7 17-15 17S9 39 9 29c0-6 3-10 7-14 0 5 2 7 4 8 1-8 2-14 6-21zm-2 25c-4 4-6 7-6 11 0 4 3 6 6 6s6-2 6-6c0-4-2-7-6-11z" fill-rule="evenodd"/>') },
  { id: 'crit', name: '정밀 조준기', text: '공격이 15% 확률로 두 배의 피해를 줍니다.', type: 'gun', up: ['확률이 22%로 오릅니다.', '확률이 30%로 오릅니다.'], icon: i('<path d="M22 2h4v6a16 16 0 0 1 14 14h6v4h-6a16 16 0 0 1-14 14v6h-4v-6A16 16 0 0 1 8 26H2v-4h6A16 16 0 0 1 22 8zm2 10a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm0 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z" fill-rule="evenodd"/>') },
  { id: 'quake', name: '대지 강타', text: '세 번째 공격이 땅을 울려 둘레의 적을 치고 느리게 합니다.', type: 'blade', up: ['울림이 넓어지고 피해가 1.5배입니다.', '울림이 아주 넓어지고 피해가 두 배입니다.'], icon: i('<path d="M18 2h12v14h8L24 30 10 16h8zM2 33l9-3 5 6 8-3 8 3 5-6 9 3-6 4 4 7-10-3-4 5-6-5-6 5-4-5-10 3 4-7z"/>') },
  { id: 'mine', name: '지뢰 설치기', text: '걸어 다니면 지뢰를 놓고, 적이 밟으면 터집니다.', type: 'gun', up: ['더 자주 놓고 피해가 1.5배입니다.', '아주 자주 놓고 피해가 두 배입니다.'], icon: i('<path d="M22 4h4v8h-4zM7 11l3-3 6 6-3 3zM41 11l-3-3-6 6 3 3zM12 26a12 12 0 0 1 24 0h4l4 10H4l4-10zm12-7a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM6 39h36v4H6z" fill-rule="evenodd"/>') },
  { id: 'rage', name: '분노 회로', text: '체력이 절반 아래로 내려가면 공격력이 30% 오릅니다.', type: 'guard', up: ['공격력이 45% 오릅니다.', '공격력이 60% 오릅니다.'], icon: i('<path d="M5 6l14 8h10l14-8-3 14 4 8-9 3-3 13H16l-3-13-9-3 4-8zm9 15 2 6 7-2zm20 0-9 4 7 2zM18 34v5h12v-5z" fill-rule="evenodd"/>') },
  { id: 'phoenix', name: '비상 전원', text: '쓰러질 공격을 맞으면 체력 30%로 버팁니다. 단계마다 한 번.', type: 'guard', up: ['체력 50%로 버팁니다.', '체력 70%로 버팁니다.'], icon: i('<path d="M17 3h14v5h5v37H12V8h5zm9 10-10 15h7l-2 12 11-16h-8z" fill-rule="evenodd"/>') },
  { id: 'blast', name: '연쇄 폭발', text: '쓰러진 적이 폭발해 주변 적에게 피해를 줍니다.', type: 'blade', up: ['폭발이 커지고 피해가 1.5배입니다.', '폭발이 아주 커지고 피해가 두 배입니다.'], icon: i('<path d="m24 2 5 11 10-6-4 11 11 3-10 6 7 10-12-2-1 11-6-9-8 8v-12L4 34l7-9-9-7 11-1L10 6l10 7z"/>') },
  // what it is called and does depends on who wears it: see sigs.js
  { id: 'sig', name: '전용 장비', text: '이 영웅만 쓸 수 있는 장비입니다.', type: 'sig', up: ['더 강해집니다.', '아주 강해집니다.'], icon: i('<path d="M24 3l6 14 15 2-11 10 3 15-13-8-13 8 3-15L3 19l15-2z"/>') },
];
// Repeatable parts, offered once everything above is fully grown.
const ic = id => UPGRADES.find(u => u.id === id).icon;
export const PARTS = [
  { id: '+power', name: '출력 부품', text: '공격력이 10% 오릅니다. 여러 번 붙일 수 있습니다.', icon: ic('big') },
  { id: '+hp', name: '장갑 부품', text: '최대 체력이 25 늘고, 늘어난 만큼 회복합니다. 여러 번 붙일 수 있습니다.', icon: ic('armor') },
  { id: '+fix', name: '전체 수리', text: '체력을 모두 회복합니다.', icon: ic('nano') },
];
export const byId = id => UPGRADES.find(u => u.id === id), modOf = (id, hero) => id === 'sig' ? { ...byId(id), name: ownOf(hero).name, text: ownOf(hero).text, up: ownOf(hero).up } : byId(id);

export const TOP = 3; // how far one module can grow
// Two modules that do something new together.
export const COMBOS = [
  { id: 'thunder', a: 'bolt', b: 'wave', name: '뇌전 검기', text: '날아가는 검기에서 번개가 튑니다.' },
  { id: 'nova', a: 'frost', b: 'blast', name: '얼음 폭발', text: '폭발이 훨씬 커지고 1.5배 아픕니다.' },
  { id: 'gale', a: 'wings', b: 'quick', name: '질풍 돌진', text: '돌진이 끝나는 자리에서 바람이 터집니다.' },
  { id: 'over', a: 'cannon', b: 'core', name: '과충전 포', text: '포탄이 적을 뚫고, 맞힐 때마다 필살기가 찹니다.' },
  { id: 'spike', a: 'shield', b: 'armor', name: '반격 장갑', text: '공격을 막으면 주변 적에게 충격을 줍니다.' },
  { id: 'icebolt', a: 'bolt', b: 'frost', name: '얼음 번개', text: '번개가 한 명 더 튀고 1.5배 아픕니다.' },
  { id: 'inferno', a: 'trail', b: 'blast', name: '지옥불', text: '불길이 훨씬 넓어지고 1.5배 아픕니다.' },
  { id: 'swarm', a: 'drone', b: 'cannon', name: '드론 편대', text: '드론이 두 대로 늘어납니다.' },
  { id: 'saw', a: 'orbit', b: 'big', name: '거대 톱날', text: '회전 칼날이 커지고 더 멀리 돌며 1.5배 아픕니다.' },
  { id: 'kill', a: 'crit', b: 'rage', name: '필살 본능', text: '체력이 절반 아래면 두 배 피해가 두 배로 자주 나옵니다.' },
  { id: 'after', a: 'quake', b: 'wave', name: '여진', text: '땅 울림이 한 번 더, 더 넓게 퍼집니다.' },
  { id: 'recycle', a: 'mine', b: 'nano', name: '회수 지뢰', text: '지뢰가 적을 맞힐 때마다 체력 4를 회복합니다.' },
  { id: 'rebirth', a: 'phoenix', b: 'core', name: '불사조', text: '비상 전원이 켜질 때 큰 폭발이 나고 필살기가 가득 찹니다.' },
  { id: 'drain', a: 'nano', b: 'big', name: '흡혈 대검', text: '세 번째 베기가 맞힌 적마다 체력 3을 가져옵니다.' },
];
