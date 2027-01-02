// Makes the clips of foley.js beside the game, so that no frame is ever late because of a sound.
import { bake } from './foley.js';
onmessage = e => { for (const n of e.data) { const L = bake(n); postMessage([n, L], L.map(a => a.buffer)); } };
