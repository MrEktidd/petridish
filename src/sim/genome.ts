import {MAX_PARTS, PART_KINDS, type PartKind} from './parts.ts';
import type {Rng} from './rng.ts';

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

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const wrap01 = (v: number) => v - Math.floor(v);
export const ringDistance = (a: number, b: number) => { const d = Math.abs(a - b); return Math.min(d, 1 - d); };
export const cloneGenome = (g: Genome): Genome => ({...g, parts: g.parts.map(p => ({...p}))});

export function randomPart(rng: Rng, kind = PART_KINDS[rng.int(PART_KINDS.length)]!): Part {
  return {kind, angle: rng.signed() * Math.PI, size: rng.range(0.7, 1.3)};
}

export function founderGenome(rng: Rng, kinds: PartKind[], hue: number): Genome {
  return {
    size: rng.range(5, 8), hue,
    parts: kinds.map(kind => {
      const p = randomPart(rng, kind);
      if (kind === 'flagellum') p.angle = Math.PI + rng.signed() * 0.3;
      if (kind === 'mouth') p.angle = rng.signed() * 0.2;
      return p;
    }),
    seekFood: rng.range(0.3, 1), seekPrey: rng.range(-0.2, 0.6), flee: rng.range(0, 0.8),
    wander: rng.range(0.2, 0.8), splitAt: rng.range(1.6, 2.4), immunity: rng.next(),
  };
}

export function mutate(parent: Genome, rng: Rng, strength = 1): Genome {
  const g = cloneGenome(parent);
  const nudge = (v: number, s: number, a: number, b: number) => clamp(v + rng.signed() * s * strength, a, b);
  g.size = nudge(g.size, 0.35, 3.5, 16);
  g.hue = wrap01(g.hue + rng.signed() * 0.012 * strength);
  g.seekFood = nudge(g.seekFood, 0.08, -1, 1);
  g.seekPrey = nudge(g.seekPrey, 0.08, -1, 1);
  g.flee = nudge(g.flee, 0.08, -1, 1);
  g.wander = nudge(g.wander, 0.05, 0, 1);
  g.splitAt = nudge(g.splitAt, 0.08, 1.3, 3.5);
  g.immunity = wrap01(g.immunity + rng.signed() * 0.03 * strength);
  for (const p of g.parts) {
    p.angle += rng.signed() * 0.12 * strength;
    p.size = nudge(p.size, 0.06, 0.5, 1.8);
  }
  // Rare structural changes are where new body plans come from.
  if (rng.next() < 0.05 * strength && g.parts.length < MAX_PARTS) g.parts.push(randomPart(rng));
  if (rng.next() < 0.04 * strength && g.parts.length) g.parts.splice(rng.int(g.parts.length), 1);
  if (rng.next() < 0.02 * strength && g.parts.length) g.parts[rng.int(g.parts.length)]!.kind = PART_KINDS[rng.int(PART_KINDS.length)]!;
  return g;
}

/** Roughly 0 for siblings, above 1 for clearly different creatures. */
export function distance(a: Genome, b: Genome): number {
  let d = Math.abs(a.size - b.size) / 6 + ringDistance(a.hue, b.hue) * 3
    + (Math.abs(a.seekFood - b.seekFood) + Math.abs(a.seekPrey - b.seekPrey) + Math.abs(a.flee - b.flee)) / 4;
  for (const kind of PART_KINDS) {
    const n = (g: Genome) => g.parts.reduce((s, p) => s + (p.kind === kind ? 1 : 0), 0);
    d += Math.abs(n(a) - n(b)) * 0.45;
  }
  return d;
}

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
