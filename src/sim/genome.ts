import {MAX_PARTS, PART_KINDS, type PartKind} from './parts.ts';

/** `angle` is radians from the nose. */
export interface Part { kind: PartKind; angle: number; size: number }
export interface Genome {
  size: number;
  hue: number;          // 0..1
  parts: Part[];
  seekFood: number;     // -1..1 steering weights: the whole "brain"
  seekPrey: number;
  flee: number;
  wander: number;
  splitAt: number;      // energy, as a multiple of body cost
  immunity: number;     // 0..1 on a ring; viruses with a close key get in
  thermal: number;      // 0..1 temperature it is built for
  diet: number;         // 0 digests motes, 1 digests flesh
  brain?: number[];     // neural net weights, in 32nds
}

export const cloneGenome = (g: Genome): Genome => ({...g, parts: g.parts.map(p => ({...p})), ...(g.brain && {brain: [...g.brain]})});

/** Decodes a genome from a saved file or shared text, rejecting nonsense. */
export function parseGenome(value: unknown): Genome | null {
  const g = value as Genome;
  const num = (v: unknown, a: number, b: number) => typeof v === 'number' && v >= a && v <= b;
  if (!g || !num(g.size, 3, 20) || !num(g.hue, 0, 1) || !Array.isArray(g.parts) || g.parts.length > MAX_PARTS) return null;
  if (!g.parts.every(p => p && PART_KINDS.includes(p.kind) && num(p.angle, -100, 100) && num(p.size, 0.3, 2))) return null;
  if (![g.seekFood, g.seekPrey, g.flee, g.wander].every(v => num(v, -1, 1))) return null;
  if (!num(g.splitAt, 1, 4) || !num(g.immunity, 0, 1)) return null;
  // Creatures shared before these genes existed leave the sim to choose them (-1).
  const optional = (v: unknown) => v === undefined || num(v, -1, 1);
  if (!optional(g.thermal) || !optional(g.diet)) return null;
  if (g.brain !== undefined && !(Array.isArray(g.brain) && g.brain.length <= 200 && g.brain.every(w => Number.isInteger(w) && num(w, -128, 127)))) return null;
  return cloneGenome({...g, thermal: g.thermal ?? -1, diet: g.diet ?? -1});
}
