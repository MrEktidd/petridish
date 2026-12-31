import {bodyCost} from '../body.ts';
import {distance, mutate} from '../genome.ts';
import {MAX_CELLS, type Cell} from '../state.ts';
import type {World} from '../world.ts';

const SPECIATION = 1.25;

function divide(world: World, c: Cell) {
  const child = mutate(c.genome, world.rng, world.state.conditions.mutation);
  const parent = world.speciesById.get(c.species)!;
  let species = parent.id;
  // Far enough from the founder of its line: a new species branches off.
  if (distance(child, parent.founder) > SPECIATION) species = world.addSpecies(child, parent.id).id;
  c.energy /= 2;
  const away = c.heading + Math.PI / 2;
  const born = world.addCell(child, c.x + Math.cos(away) * c.genome.size, c.y + Math.sin(away) * c.genome.size,
    species, c.energy, c.generation + 1);
  if (born) { c.children++; world.state.births++; }
}

function die(world: World, c: Cell) {
  const s = world.speciesById.get(c.species)!;
  s.count--;
  if (!s.count) s.died = world.state.tick;
  world.state.deaths++;
  // Bodies return to the food web.
  const value = bodyCost(c.genome) * 0.45 + Math.max(0, c.energy) * 0.3;
  const bits = Math.min(6, 1 + Math.floor(value / 22));
  for (let i = 0; i < bits; i++)
    world.addMote(c.x + world.rng.signed() * c.genome.size, c.y + world.rng.signed() * c.genome.size, value / bits);
}

export function life(world: World) {
  const alive: Cell[] = [];
  for (const c of world.state.cells) (c.health > 0 ? alive : (die(world, c), [])).push(c);
  world.state.cells = alive;
  for (let i = 0, n = alive.length; i < n && world.state.cells.length < MAX_CELLS; i++) {
    const c = alive[i]!;
    if (c.age > 90 && !c.infection && c.energy > bodyCost(c.genome) * c.genome.splitAt) divide(world, c);
  }
}
