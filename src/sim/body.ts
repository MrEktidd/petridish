import type {Genome} from './genome.ts';
import {PARTS, type PartKind} from './parts.ts';

export const partTotal = (g: Genome, kind: PartKind) => {
  let s = 0;
  for (const p of g.parts) if (p.kind === kind) s += p.size;
  return s;
};
/** Energy that building one of these bodies is worth. */
export const bodyCost = (g: Genome) => g.size * g.size * 0.9 + g.parts.length * 8;
/** Energy burned per tick. */
export function upkeep(g: Genome, heat: number) {
  let parts = 0;
  for (const p of g.parts) parts += PARTS[p.kind].upkeep * p.size;
  return (g.size * g.size * 0.0016 + parts * 0.22) * (0.5 + heat) * 0.22;
}
export const maxHealth = (g: Genome) => 10 + g.size * g.size * 0.6 + partTotal(g, 'membrane') * 25;
export const sight = (g: Genome) => 55 + g.size * 2 + partTotal(g, 'eye') * 70;
