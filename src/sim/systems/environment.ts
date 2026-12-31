import {HEIGHT, RADIUS, WIDTH} from '../state.ts';
import type {World} from '../world.ts';

/** Food rain, mote drift, currents, walls and the edge of the glass. */
export function contain(world: World, p: {x: number; y: number; vx: number; vy: number}, r: number) {
  for (const w of world.state.walls) {
    const dx = p.x - w.x, dy = p.y - w.y, min = w.r + r;
    if (dx > min || dx < -min || dy > min || dy < -min) continue;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < min) { p.x += (dx / d) * (min - d); p.y += (dy / d) * (min - d); }
  }
  const dx = p.x - WIDTH / 2, dy = p.y - HEIGHT / 2, d = Math.sqrt(dx * dx + dy * dy), max = RADIUS - r;
  if (d > max) {
    p.x = WIDTH / 2 + (dx / d) * max; p.y = HEIGHT / 2 + (dy / d) * max;
    const out = (p.vx * dx + p.vy * dy) / d;
    if (out > 0) { p.vx -= (out * dx) / d * 1.6; p.vy -= (out * dy) / d * 1.6; }
  }
}

export function drift(world: World, p: {x: number; y: number; vx: number; vy: number}) {
  for (const c of world.state.currents) {
    const dx = p.x - c.x, dy = p.y - c.y;
    if (dx * dx + dy * dy < 120 * 120) { p.vx += c.dx * 0.03; p.vy += c.dy * 0.03; }
  }
}

export function environment(world: World) {
  const {motes, conditions} = world.state;
  let rain = conditions.food * 9.6;
  while (rain > 0) {
    if (world.rng.next() < rain) { const p = world.randomPoint(); world.addMote(p.x, p.y); }
    rain--;
  }
  for (const m of motes) {
    m.age++;
    drift(world, m);
    m.x += m.vx; m.y += m.vy; m.vx *= 0.985; m.vy *= 0.985;
    m.vx += world.rng.signed() * 0.02; m.vy += world.rng.signed() * 0.02;
    contain(world, m, 2);
  }
  world.state.motes = motes.filter(m => m.energy > 0 && m.age < 4000);
}
