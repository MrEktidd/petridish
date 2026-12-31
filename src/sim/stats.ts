import type {World} from './world.ts';

const push = (list: number[], v: number) => { list.push(v); if (list.length > 240) list.shift(); };

export function record(world: World) {
  const s = world.state;
  push(s.history.cells, s.cells.length);
  push(s.history.motes, s.motes.length);
  push(s.history.virions, s.virions.length);
  for (const sp of s.species) if (sp.died === null) push(sp.history, sp.count);
  const counts = new Map<number, number>();
  for (const v of s.virions) counts.set(v.strain, (counts.get(v.strain) ?? 0) + 1);
  for (const c of s.cells) if (c.infection) counts.set(c.infection.strain, (counts.get(c.infection.strain) ?? 0) + 1);
  for (const st of s.strains) st.count = counts.get(st.id) ?? 0;
  s.strains = s.strains.filter(st => st.count > 0);
  // Keep the family tree bounded: forget short-lived dead branches.
  if (s.species.length > 400) {
    const parents = new Set(s.species.map(x => x.parent));
    s.species = s.species.filter(x => x.died === null || x.total > 4 || parents.has(x.id));
    world.speciesById = new Map(s.species.map(x => [x.id, x]));
  }
}
