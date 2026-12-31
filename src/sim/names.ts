import type {Rng} from './rng.ts';
const A = ['Vel', 'Oru', 'Ny', 'Cal', 'Ith', 'Zo', 'Mir', 'Qua', 'Ser', 'Ux', 'Lum', 'Thal', 'Eph', 'Kor'];
const B = ['a', 'i', 'o', 'u', 'ae', 'y', 'ie'];
const C = ['lith', 'mera', 'dusa', 'phage', 'nid', 'vora', 'zoa', 'thrix', 'bloom', 'ciliate', 'plax', 'wisp'];
const pick = (rng: Rng, list: string[]) => list[rng.int(list.length)]!;
export const speciesName = (rng: Rng) => pick(rng, A) + pick(rng, B) + pick(rng, C);
export const strainName = (rng: Rng) => pick(rng, A) + pick(rng, B).toLowerCase() + ' virus ' + (1 + rng.int(99));
