// Runs in progress, as many as the player likes: one shelf for playing alone, one for playing with friends. Every run keeps
// itself at each room door under its own key (for a party the key is shared by everyone in it, and each phone keeps its own
// kit). A name makes a run stay for good; of the nameless ones only the latest few are kept.
const KEY = { run: 'runs', crew: 'crews' }, LOOSE = 5; export const CAP = 20;
export const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, '').trim().slice(0, 14);
// a stage was put in after the tenth: where a count made with nineteen of them stands now
export const wider = t => t + (t / 19 | 0) + (t % 19 > 9 ? 1 : 0);
export const newKey = () => Math.random().toString(36).slice(2, 8).padEnd(6, '0');
export function shelf(store, check) { // check(r): brings an old save up to date; false when it cannot be used
  const read = k => { let a = store.get(KEY[k], null); if (!Array.isArray(a)) { const o = store.get(k, null); a = o && typeof o === 'object' ? [{ ...o, key: o.sid || newKey(), name: '', t: Date.now() }] : []; store.set(KEY[k], a); } return a.filter(r => r && typeof r.key === 'string' && check(r)); };
  const write = (k, a) => { let n = 0; store.set(KEY[k], a.sort((p, q) => (q.t || 0) - (p.t || 0)).filter(r => r.name || ++n <= LOOSE)); };
  return {
    all: k => read(k).sort((p, q) => (q.t || 0) - (p.t || 0)),
    get: (k, key) => read(k).find(r => r.key === key) || null,
    put(k, r) { write(k, [...read(k).filter(q => q.key !== r.key), { ...r, t: Date.now() }]); },
    merge(k, list) { const now = read(k), add = list.filter(r => check(r) && !now.some(q => q.key === r.key && (q.t || 0) >= (r.t || 0))); if (add.length) write(k, [...now.filter(q => !add.some(r => r.key === q.key)), ...add]); return add.length; }, // saves from a backup
    del(k, key) { write(k, read(k).filter(q => q.key !== key)); },
  };
}
