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
}

export const cloneGenome = (g: Genome): Genome => ({...g, parts: g.parts.map(p => ({...p}))});

/** Decodes a genome from a saved file or shared text, rejecting nonsense. */
export function parseGenome(value: unknown): Genome | null {
  const g = value as Genome;
  const num = (v: unknown, a: number, b: number) => typeof v === 'number' && v >= a && v <= b;
  if (!g || !num(g.size, 3, 20) || !num(g.hue, 0, 1) || !Array.isArray(g.parts) || g.parts.length > MAX_PARTS) return null;
  if (!g.parts.every(p => p && PART_KINDS.includes(p.kind) && num(p.angle, -100, 100) && num(p.size, 0.3, 2))) return null;
  if (![g.seekFood, g.seekPrey, g.flee, g.wander].every(v => num(v, -1, 1))) return null;
  if (!num(g.splitAt, 1, 4) || !num(g.immunity, 0, 1)) return null;
  return cloneGenome(g);
}
