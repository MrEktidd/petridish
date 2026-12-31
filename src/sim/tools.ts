import {cloneGenome, type Genome} from './genome.ts';
import {HEIGHT, MAX_CURRENTS, MAX_WALLS, RADIUS, WIDTH} from './state.ts';
import {addStrain, addVirion} from './systems/virus.ts';
import type {World} from './world.ts';

export type ToolId = 'inspect' | 'feed' | 'virus' | 'toxin' | 'wall' | 'current' | 'grab' | 'erase';
export interface ToolUse { tool: ToolId; x: number; y: number; dx: number; dy: number; radius: number; start: boolean }

const within = (x: number, y: number, t: ToolUse, r = t.radius) => (x - t.x) ** 2 + (y - t.y) ** 2 < r * r;
const inDish = (x: number, y: number) => Math.hypot(x - WIDTH / 2, y - HEIGHT / 2) < RADIUS;

export function applyTool(world: World, t: ToolUse, selected: number) {
  const s = world.state;
  if (!inDish(t.x, t.y) && t.tool !== 'grab') return;
  if (t.tool === 'feed') {
    for (let i = 0; i < 6; i++) world.addMote(t.x + world.rng.signed() * t.radius * 0.7, t.y + world.rng.signed() * t.radius * 0.7);
  } else if (t.tool === 'virus' && t.start) {
    // Tuned to whatever it is dropped on, so it always has a first host.
    const host = s.cells.find(c => within(c.x, c.y, t)) ?? s.cells[world.rng.int(s.cells.length || 1)];
    const strain = addStrain(world, host?.genome.immunity ?? world.rng.next(), world.rng.next(), null);
    for (let i = 0; i < 40; i++) addVirion(world, strain.id, t.x + world.rng.signed() * t.radius, t.y + world.rng.signed() * t.radius);
  } else if (t.tool === 'toxin') {
    for (const c of s.cells) if (within(c.x, c.y, t)) c.health -= 2.5;
  } else if (t.tool === 'wall') {
    if (s.walls.length < MAX_WALLS && !s.walls.some(w => within(w.x, w.y, t, 14))) s.walls.push({x: t.x, y: t.y, r: 18});
  } else if (t.tool === 'current') {
    const d = Math.hypot(t.dx, t.dy);
    if (d > 2 && s.currents.length < MAX_CURRENTS && !s.currents.some(c => within(c.x, c.y, t, 60)))
      s.currents.push({x: t.x, y: t.y, dx: t.dx / d, dy: t.dy / d});
  } else if (t.tool === 'grab') {
    const c = s.cells.find(c => c.id === selected);
    if (c && inDish(t.x, t.y)) { c.x = t.x; c.y = t.y; c.vx = c.vy = 0; }
  } else if (t.tool === 'erase') {
    s.walls = s.walls.filter(w => !within(w.x, w.y, t));
    s.currents = s.currents.filter(c => !within(c.x, c.y, t));
    for (const c of s.cells) if (within(c.x, c.y, t)) { c.health = 0; c.energy = 0; }
  }
}

/** Drop a saved or edited creature into the dish as a new line. */
export function release(world: World, genome: Genome, x: number, y: number, count: number) {
  world.seedColony(cloneGenome(genome), x, y, count);
}

/** Rewrite one creature's genes in place. */
export function edit(world: World, id: number, genome: Genome) {
  const c = world.state.cells.find(c => c.id === id);
  if (c) c.genome = cloneGenome(genome);
}
