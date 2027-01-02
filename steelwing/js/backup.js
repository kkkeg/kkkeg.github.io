// Everything this phone remembers, as one piece of text to keep somewhere or to carry to another phone. Bringing it in
// never throws anything away: saves are added, the newer copy of the same save wins, and records take the better of two.
import { wider, clean, CAP } from './saves.js';
import { HEROES, clamp } from './actors.js';
import { KINDS } from './minions.js';
import { byId, TOP } from './upgrades.js';
import { KINDS_OF_ROOM, SHOP } from './runs.js';
import { LEVELS } from './options.js';
import { FEATS } from './feats.js';
import { GLOWS } from './glow.js';
const PRE = 'SW1-', SHELF = { run: 'runs', crew: 'crews' }, RECORDS = ['wins', 'tier', 'parts'], BEST = LEVELS.map((_, i) => i === 1 ? 'best2' : 'best2.' + i);
const ST = ['combo', 'calm', 'sig', 'save', 'day', 'duo', 'crew', 'duel', 'quick', 'hard', 'rush', 'rushCrew'];
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
export async function pack(store, runs) {
  const o = { v: 2, t: Date.now(), book: store.get('book', {}), perks: store.get('perks', {}), best: BEST.map(k => store.get(k, 0)), nick: store.get('nick', ''), st: store.get('st', {}), feats: store.get('feats', []), paint: store.get('paint', {}), glow: store.get('glow', 0) }; for (const k of RECORDS) o[k] = store.get(k, 0); for (const k in SHELF) o[k] = runs.all(k);
  const u = new TextEncoder().encode(JSON.stringify(o)); if (typeof CompressionStream === 'undefined') return PRE + '0' + b64(u); return PRE + '1' + b64(await pipe(u, new CompressionStream('deflate')));
}
const hero = k => typeof k === 'string' && Object.hasOwn(HEROES, k);
const num = (v, a, b, d = a) => { v = +v; return Number.isFinite(v) ? clamp(v, a, b) : d; }, int = (...a) => Math.round(num(...a)), obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
// The text may come from anywhere, so every save is rebuilt from the few things a save can hold.
function tidy(r, deep = true) {
  if (!r || typeof r !== 'object' || !hero(r.id) || !/^[a-z0-9]{3,12}$/i.test(r.key)) return null; const mods = [...new Set(Array.isArray(r.mods) ? r.mods : [])].filter(m => typeof m === 'string' && byId(m)), lvl = {}; for (const m of mods) lvl[m] = int(obj(r.lvl)[m], 1, TOP);
  const max = num(r.maxHp, 1, 1e5, 100), won = Array.isArray(r.won) ? [...new Set(r.won)].filter(hero) : undefined, bond = {}; for (const k in obj(r.bond)) if (hero(k)) bond[k] = int(r.bond[k], 0, 9999);
  const q = { v: r.v === 5 ? 5 : 4, key: r.key, sid: r.sid ? r.key : undefined, name: clean(r.name), lv: int(r.lv, 0, LEVELS.length - 1, 1), lo: int(r.lo, 0, LEVELS.length - 1, 1), id: r.id, kd: KINDS_OF_ROOM.includes(r.kd) ? r.kd : 'fight', lvl, mods, ph: int(r.ph, 0, 5), rr: int(r.rr, 0, 9), got: int(r.got, 0, 1e6), hp: num(r.hp, 1, max, max), maxHp: max, boost: int(r.boost, 0, 999), gauge: num(r.gauge, 0, 100), sp: r.sp ? 1 : 0, bond, room: int(r.room, 0, 3), pick: !!r.pick, won, tier: int(r.tier, 0, 9999), runT: num(r.runT, 0, 1e7), kills: int(r.kills, 0, 1e7), with: Array.isArray(r.with) ? r.with.slice(0, 3).map(clean) : undefined, t: num(r.t, 0, Date.now(), 0) };
  if (deep && r.cp) q.cp = tidy({ ...r.cp, key: r.key }, false) || undefined; return q;
}
export async function open(text) { // the text back into what it holds, or an Error that says what is wrong
  const s = String(text).replace(/\s+/g, ''), m = /SW1-([01])([A-Za-z0-9_-]+)/.exec(s); if (!m) throw new Error('백업 코드가 아닙니다. SW1-로 시작하는 글을 처음부터 끝까지 붙여 넣어 주세요.');
  let o; try { let u = un64(m[2]); if (m[1] === '1') u = await pipe(u, new DecompressionStream('deflate')); o = JSON.parse(new TextDecoder().decode(u)); } catch { throw new Error('코드가 중간에 잘렸거나 글자가 바뀌었습니다. 처음부터 끝까지 다시 복사해 주세요.'); }
  const book = {}, perks = {}; for (const k in obj(o.book)) if (Object.hasOwn(KINDS, k)) book[k] = int(o.book[k], 0, 1e6); for (const q of SHOP) perks[q.id] = int(obj(o.perks)[q.id], 0, q.max);
  const out = { t: num(o.t, 0, 1e14), book, perks, best: BEST.map((_, i) => num(Array.isArray(o.best) ? o.best[i] : 0, 0, 1e6)), nick: clean(o.nick).slice(0, 10), st: {}, paint: {}, feats: (Array.isArray(o.feats) ? o.feats : []).filter(k => FEATS.some(f => f.id === k)), glow: int(o.glow, 0, GLOWS.length - 1) }; for (const k of ST) if (obj(o.st)[k]) out.st[k] = int(o.st[k], 0, 1e6); out.st.awake = (Array.isArray(obj(o.st).awake) ? o.st.awake : []).filter(hero); out.st.who = (Array.isArray(obj(o.st).who) ? o.st.who : []).filter(hero); for (const k in obj(o.paint)) if (hero(k)) out.paint[k] = int(o.paint[k], 0, 4); for (const k of RECORDS) out[k] = int(o[k], 0, 1e7); if (!(o.v > 1)) out.tier = wider(out.tier); for (const k in SHELF) out[k] = (Array.isArray(o[k]) ? o[k] : []).slice(0, 60).map(r => tidy(r)).filter(Boolean); return out;
}
export function bring(o, store, runs) { // -> how many saves are new or newer here
  let n = 0; for (const k in SHELF) n += runs.merge(k, o[k]); const book = store.get('book', {}), perks = store.get('perks', {});
  for (const k in o.book) book[k] = Math.max(book[k] || 0, o.book[k]); for (const k in o.perks) perks[k] = Math.max(perks[k] || 0, o.perks[k]); store.set('book', book); store.set('perks', perks); const st = store.get('st', {}); for (const k of ST) if (o.st[k]) st[k] = Math.max(st[k] | 0, o.st[k]); st.awake = [...new Set([...(st.awake || []), ...o.st.awake])]; for (const k of ['rush', 'rushCrew']) if ((o.st[k] | 0) > (store.get(k, {}).n | 0)) store.set(k, { n: o.st[k], t: 0 }); st.who = [...new Set([...(st.who || []), ...o.st.who])]; store.set('st', st); store.set('feats', [...new Set([...store.get('feats', []), ...o.feats])]); store.set('paint', { ...o.paint, ...store.get('paint', {}) }); if (!store.get('glow', 0) && o.glow) store.set('glow', o.glow); for (const k of RECORDS) store.set(k, Math.max(store.get(k, 0), o[k]));
  BEST.forEach((k, i) => { const a = store.get(k, 0), b = o.best[i]; if (b && (!a || b < a)) store.set(k, b); }); if (o.nick && !store.get('nick', '')) store.set('nick', o.nick); return n;
}
