import {bodyCost, maxHealth} from './body.ts';
import {cloneGenome, founderGenome, type Genome} from './genome.ts';
import {speciesName} from './names.ts';
import type {PartKind} from './parts.ts';
import {Rng} from './rng.ts';
import {Grid} from './spatial.ts';
import {HEIGHT, MAX_CELLS, MAX_MOTES, RADIUS, WIDTH, type Cell, type Mote, type Species, type WorldState} from './state.ts';

/** Runtime wrapper around the saveable state: indexes, lookups and spawning. */
export class World {
  state: WorldState;
  rng: Rng;
  cellGrid = new Grid<Cell>(WIDTH, HEIGHT, 70);
  moteGrid = new Grid<Mote>(WIDTH, HEIGHT, 60);
  speciesById = new Map<number, Species>();

  constructor(state: WorldState) {
    this.state = state;
    this.rng = new Rng(state.rng);
    for (const s of state.species) this.speciesById.set(s.id, s);
  }

  addSpecies(founder: Genome, parent: number): Species {
    const s: Species = {id: this.state.nextId++, name: speciesName(this.rng), parent, born: this.state.tick, died: null,
      founder: cloneGenome(founder), count: 0, peak: 0, total: 0, history: []};
    this.state.species.push(s);
    this.speciesById.set(s.id, s);
    return s;
  }

  addCell(genome: Genome, x: number, y: number, species: number, energy = bodyCost(genome) * 1.1, generation = 0): Cell | null {
    if (this.state.cells.length >= MAX_CELLS) return null;
    const c: Cell = {id: this.state.nextId++, species, x, y, vx: 0, vy: 0, heading: this.rng.signed() * Math.PI, spin: 0,
      energy, health: maxHealth(genome), age: 0, children: 0, generation, genome, infection: null};
    this.state.cells.push(c);
    const s = this.speciesById.get(species)!;
    s.count++; s.total++; s.died = null; s.peak = Math.max(s.peak, s.count);
    return c;
  }

  addMote(x: number, y: number, energy = 14) {
    if (this.state.motes.length < MAX_MOTES)
      this.state.motes.push({x, y, vx: this.rng.signed() * 0.15, vy: this.rng.signed() * 0.15, energy, age: 0});
  }

  randomPoint(radius = RADIUS * 0.95) {
    const a = this.rng.next() * Math.PI * 2, r = Math.sqrt(this.rng.next()) * radius;
    return {x: WIDTH / 2 + Math.cos(a) * r, y: HEIGHT / 2 + Math.sin(a) * r};
  }

  seedColony(genome: Genome, x: number, y: number, count: number) {
    const s = this.addSpecies(genome, 0);
    for (let i = 0; i < count; i++)
      this.addCell(cloneGenome(genome), x + this.rng.signed() * 90, y + this.rng.signed() * 90, s.id);
  }
}

const STARTERS: [PartKind[], number][] = [
  [['lumen', 'lumen'], 0.33],
  [['lumen', 'flagellum', 'membrane'], 0.47],
  [['mouth', 'flagellum', 'eye'], 0.56],
  [['mouth', 'flagellum', 'flagellum'], 0.12],
  [['lumen', 'toxin'], 0.80],
  [['mouth', 'spike', 'flagellum', 'eye'], 0.96],
];

export function createWorld(seed: number): World {
  const world = new World({
    tick: 0, rng: seed, nextId: 1, conditions: {light: 0.6, heat: 0.5, food: 0.5, mutation: 1},
    cells: [], motes: [], virions: [], walls: [], currents: [], species: [], strains: [],
    births: 0, deaths: 0, history: {cells: [], motes: [], virions: []},
  });
  STARTERS.forEach(([kinds, hue], i) => {
    const a = (i / STARTERS.length) * Math.PI * 2;
    world.seedColony(founderGenome(world.rng, kinds, hue), WIDTH / 2 + Math.cos(a) * 1240, HEIGHT / 2 + Math.sin(a) * 1240,
      kinds.includes('spike') ? 16 : 80);
  });
  for (let i = 0; i < 5600; i++) { const p = world.randomPoint(); world.addMote(p.x, p.y); }
  return world;
}
