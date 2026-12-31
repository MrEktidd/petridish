import {cloneGenome, ringDistance, wrap01, type Part} from '../genome.ts';
import {strainName} from '../names.ts';
import {MAX_PARTS} from '../parts.ts';
import {MAX_VIRIONS, type Cell, type Strain} from '../state.ts';
import type {World} from '../world.ts';
import {contain, drift} from './environment.ts';

const MATCH = 0.14, INCUBATION = 260;

export function addStrain(world: World, key: number, hue: number, cargo: Part | null): Strain {
  const s: Strain = {id: world.state.nextId++, name: strainName(world.rng), key, hue, cargo, infections: 0, count: 0};
  world.state.strains.push(s);
  return s;
}
export function addVirion(world: World, strain: number, x: number, y: number) {
  if (world.state.virions.length < MAX_VIRIONS) world.state.virions.push({x, y, strain, age: 0});
}

/** A burst releases copies, sometimes mutated or carrying a stolen body part. */
function burst(world: World, c: Cell, strain: Strain) {
  let next = strain;
  if (world.rng.next() < 0.08 && world.state.strains.length < 60) {
    const stolen = c.genome.parts.length ? {...c.genome.parts[world.rng.int(c.genome.parts.length)]!} : null;
    next = addStrain(world, wrap01(strain.key + world.rng.signed() * 0.12), wrap01(strain.hue + world.rng.signed() * 0.08),
      world.rng.next() < 0.5 ? stolen : strain.cargo);
  }
  const copies = 4 + Math.floor(c.genome.size / 2);
  for (let i = 0; i < copies; i++)
    addVirion(world, next.id, c.x + world.rng.signed() * 20, c.y + world.rng.signed() * 20);
}

/**
 * A species that takes over the dish invites disease. This keeps one winner
 * from erasing everything else.
 */
function outbreak(world: World) {
  const {cells, tick} = world.state;
  if (tick % 600 || cells.length < 800) return;
  const counts = new Map<number, number>();
  for (const c of cells) counts.set(c.species, (counts.get(c.species) ?? 0) + 1);
  const [id, count] = [...counts].sort((a, b) => b[1] - a[1])[0]!;
  if (count < cells.length * 0.4) return;
  const hosts = cells.filter(c => c.species === id);
  const first = hosts[world.rng.int(hosts.length)]!;
  const strain = addStrain(world, first.genome.immunity, world.rng.next(), null);
  // Several outbreak sites, so it cannot be outrun.
  for (let i = 0; i < 12; i++) {
    const host = hosts[world.rng.int(hosts.length)]!;
    for (let j = 0; j < 12; j++) addVirion(world, strain.id, host.x + world.rng.signed() * 30, host.y + world.rng.signed() * 30);
  }
}

export function virus(world: World) {
  outbreak(world);
  const strains = new Map(world.state.strains.map(s => [s.id, s]));
  const keep = [];
  for (const v of world.state.virions) {
    const strain = strains.get(v.strain)!;
    const p = {x: v.x, y: v.y, vx: world.rng.signed() * 1.4, vy: world.rng.signed() * 1.4};
    drift(world, p);
    p.x += p.vx; p.y += p.vy;
    contain(world, p, 1);
    v.x = p.x; v.y = p.y; v.age++;
    let taken = false;
    world.cellGrid.near(v.x, v.y, 18, c => {
      if (taken || c.infection || (c.x - v.x) ** 2 + (c.y - v.y) ** 2 > (c.genome.size + 3) ** 2) return;
      if (ringDistance(c.genome.immunity, strain.key) > MATCH) return;
      taken = true;
      c.infection = {strain: strain.id, clock: INCUBATION};
      strain.infections++;
      // Horizontal gene transfer: the host may keep what the virus carried.
      if (strain.cargo && c.genome.parts.length < MAX_PARTS && world.rng.next() < 0.2) {
        c.genome = cloneGenome(c.genome);
        c.genome.parts.push({...strain.cargo});
      }
    });
    if (!taken && v.age < 900) keep.push(v);
  }
  world.state.virions = keep;
  for (const c of world.state.cells) {
    if (!c.infection) continue;
    c.energy -= 0.05;
    if (--c.infection.clock > 0) continue;
    const strain = strains.get(c.infection.strain);
    // Some hosts fight it off; the rest burst.
    if (strain && world.rng.next() < 0.75) { burst(world, c, strain); c.health = 0; }
    else c.infection = null;
  }
}
