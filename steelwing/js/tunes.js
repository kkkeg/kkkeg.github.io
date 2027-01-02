// What is played where. Every stage has its own scale, pace, chords, tune and instruments; sound.js turns them into notes.
// A tune is 32 sixteenth steps of scale degrees (0 is the keynote, 7 its octave in a seven-note scale), `-` is a rest.
const MIN = [0, 2, 3, 5, 7, 8, 10], MAJ = [0, 2, 4, 5, 7, 9, 11], DOR = [0, 2, 3, 5, 7, 9, 10], PHR = [0, 1, 3, 5, 7, 8, 10], HAR = [0, 2, 3, 5, 7, 8, 11], LYD = [0, 2, 4, 6, 7, 9, 11], HIJ = [0, 1, 4, 5, 7, 8, 10], PEN = [0, 3, 5, 7, 10], PMA = [0, 2, 4, 7, 9];
// how the drums fall in one bar: kick, snare, hat (x loud, o soft)
const KIT = { rock: ['x-----x-x-------', '----x-------x---', 'x-o-x-o-x-o-x-o-'], run: ['x---x---x---x---', '----x-------x--o', '--x---x---x---x-'], march: ['x-------x-------', '----x-oo----x-oo', 'x---x---x---x---'], sway: ['x-----x---x-----', '------x-----x---', 'x--o--x--o--x--o'], toy: ['x-------x-------', '----x-------x---', '--x---x---x---x-'], heavy: ['x--x----x-x-----', '--------x-------', 'x-------x-------'], tribe: ['x--x--x-x--x--x-', '--o---o-----x-o-', 'o-o-o-o-o-o-o-o-'], gallop: ['x-xxx-xxx-xxx-xx', '----x-------x---', 'x---x---x---x---'] };
const BASS = { drive: '0-0-7-0-0-5-0-7-', hop: '0---4---7---4---', long: '0-------0-----4-', gallop: '0-000-000-000-07', walk: '0---2---4---6---', pulse: '0-0-0-0-0-0-0-0-', sway: '0--4--7-0--4--7-' };
const T = (key, sc, bpm, prog, tune, hook, kit, bass, lead = 'triangle', low = 'sawtooth') => ({ key, sc, bpm, prog, tune, hook, kit: KIT[kit], bass: BASS[bass], lead, low });
export const TUNES = {
  title: T(38, MIN, 92, [0, 5, 2, 6], '4---7-6-4---2---3---5-4-2-------', '7-6-4-2-3-4-2---7-6-4-2-1-2-0---', 'march', 'long'),
  // the twenty stages, in the order they are met
  s: [
    T(38, MIN, 132, [0, 5, 2, 6], '--0-2---4--3-2---4-5-4-2-1--0---', '0-0-4---3-2-1---0-0-5---4-3-1---', 'rock', 'drive'), // wasteland
    T(48, MAJ, 138, [0, 3, 4, 0], '4-4-5-4-2-0-2---3-3-4-3-1---4---', '7-4-7-4-9-7-4-2-3-5-7-5-4-2-1---', 'toy', 'hop', 'square', 'triangle'), // toy factory
    T(38, DOR, 126, [0, 6, 0, 3], '0--2-3--4--3-2--0--2-3--4-6-4---', '4-4-4-3-2-3-4---6-6-6-4-3-2-0---', 'sway', 'sway', 'sawtooth', 'triangle'), // viking harbour
    T(43, PMA, 128, [0, 3, 1, 4], '2--3--4-3--2--1-2--3--5-4-------', '5-4-3-4-5---7---5-4-3-2-3-------', 'sway', 'hop', 'triangle', 'triangle'), // beach
    T(33, HAR, 140, [0, 3, 5, 4], '0-2-4-7-6-4-2-1-0-2-4-7-8-7-6---', '7-7-6-7-8-7-6-4-5-5-4-5-6-4-1---', 'gallop', 'gallop', 'sawtooth'), // demon castle
    T(40, LYD, 122, [0, 1, 4, 0], '7-4-2-4-8-4-3-4-9-6-4-6-8-6-3---', 'b-9-7-4-a-8-6-3-9-7-4-2-3-4-7---', 'march', 'walk', 'triangle', 'triangle'), // star tower
    T(36, PHR, 104, [0, 1, 0, 6], '0-----1---0-----3-----2---1-----', '4---5---4-3-1---0---1---3-1-0---', 'heavy', 'long', 'sawtooth'), // drowned chapel
    T(35, MIN, 130, [0, 0, 5, 6], '0-0---3-0-0---4-0-0---6-4---3---', '7-7-0-7-6-0-4-0-7-7-0-7-9-7-6---', 'run', 'pulse', 'square'), // scrapyard
    T(37, PHR, 124, [0, 1, 5, 1], '0-1-0---3-1-0---0-1-3-4-3-1-0---', '4-3-4---5-4-3-1-4-3-4---7-5-4---', 'tribe', 'drive', 'square'), // poison basin
    T(40, DOR, 118, [0, 3, 6, 4], '4---6-7---6-4---3---4-6---4-2---', '7-9-7-6-4---6-7-9---b-9-7-------', 'sway', 'sway', 'triangle', 'triangle'), // sunken temple
    T(35, HAR, 136, [0, 5, 0, 4], '0-0-7---6-4---3-4---2---1---4---', '7-9-b---9-7-8---7-6-4---6-7-4---', 'march', 'gallop', 'sawtooth'), // amethyst keep
    T(34, HIJ, 142, [0, 1, 0, 3], '0-1-2-1-0-1-2-1-3-2-1-2-1---0---', '7-6-7-8-7-6-5-4-5-4-5-6-5-4-2-1-', 'run', 'pulse', 'square'), // spider nest
    T(41, MIN, 112, [0, 2, 5, 6], '7---9---b---9---7---6---4-------', 'b-9-7---9-7-6---7-6-4---6-4-2---', 'march', 'long', 'triangle', 'triangle'), // ice cave
    T(39, HIJ, 120, [0, 3, 1, 0], '0---2-3-4---3-2-1---2-3-2-------', '4-5-7---5-4-2---4-5-7-8-7-------', 'tribe', 'walk', 'sawtooth', 'triangle'), // altar of the seer
    T(36, MIN, 128, [0, 5, 3, 4], '0--2--4-----3---2--3--5-----4---', '7--6--4--2--3---5--4--2--1--0---', 'rock', 'long', 'triangle'), // shadow forest
    T(38, HAR, 134, [0, 5, 3, 4], '4-7-6-7-4---5-7-6-7-5---4-3-2-1-', '9-8-7-6-7---8-7-6-5-6---7-4-6-7-', 'gallop', 'sway', 'triangle'), // crow castle
    T(33, PEN, 144, [0, 0, 3, 4], '0-0-2-0-3-0-2-0-0-0-2-0-4-3-2---', '5-5-3-5-6-5-3-2-5-5-3-5-7-6-5---', 'tribe', 'pulse', 'sawtooth'), // volcano
    T(43, LYD, 130, [0, 1, 5, 4], '4-5-7---9-7-5---4-5-7---b-9-7---', 'b---9-b-d---b---9---7-9-b-------', 'run', 'hop', 'triangle', 'triangle'), // cloud ruins
    T(34, HAR, 126, [0, 3, 0, 4], '0---4-3-4---6-7-5---4-3-1-------', '7-7-7-6-4---5---7-7-7-8-b---7---', 'heavy', 'drive', 'sawtooth'), // dark palace
    { ...T(33, PHR, 108, [0, 5, 1, 0], '0-------4---3---5-------4---1---', '7---8---7---5---4---5-4-3---1---', 'heavy', 'long', 'sawtooth'), choir: true }, // the end of the world
  ],
  last: { ...T(33, HAR, 116, [0, 5, 3, 4], '7---7-8-7---4---5---5-7-6---4---', 'b-9-7---8---7---9-8-7-5-6-4-6-8-', 'gallop', 'gallop', 'sawtooth'), choir: true }, // the black sun itself
  duel: T(40, MIN, 146, [0, 5, 6, 0], '0-0-4-3-0-0-5-4-0-0-7-6-4-3-2---', '7-4-7-4-8-7-6-4-7-4-7-4-9-8-6---', 'run', 'pulse', 'square'),
  dawn: T(43, MAJ, 76, [0, 4, 5, 3], '4---2---4---7---6---4---2-------', '7---6---4---5---4---2---1---0---', 'march', 'long', 'triangle', 'triangle'),
};
