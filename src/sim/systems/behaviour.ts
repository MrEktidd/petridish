import {partTotal, sight} from '../body.ts';
import type {Cell} from '../state.ts';
import type {World} from '../world.ts';
import {contain, drift} from './environment.ts';

const angleTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Each creature senses a few times a second and steers with its genome's weights. */
function steer(world: World, c: Cell) {
  const g = c.genome, range = sight(g);
  let fx = 0, fy = 0, best = Infinity;
  world.moteGrid.near(c.x, c.y, range, m => {
    const d = (m.x - c.x) ** 2 + (m.y - c.y) ** 2;
    if (d < best && d < range * range) { best = d; fx = m.x - c.x; fy = m.y - c.y; }
  });
  let px = 0, py = 0, preyBest = Infinity, tx = 0, ty = 0, threatBest = Infinity;
  world.cellGrid.near(c.x, c.y, range, o => {
    if (o === c || o.species === c.species) return;
    const d = (o.x - c.x) ** 2 + (o.y - c.y) ** 2;
    if (d > range * range) return;
    if (o.genome.size < g.size * 1.1 && d < preyBest) { preyBest = d; px = o.x - c.x; py = o.y - c.y; }
    const armed = o.genome.parts.some(p => p.kind === 'spike' || p.kind === 'toxin' || p.kind === 'mouth');
    if (armed && o.genome.size > g.size * 0.8 && d < threatBest) { threatBest = d; tx = o.x - c.x; ty = o.y - c.y; }
  });
  let x = 0, y = 0;
  const add = (dx: number, dy: number, w: number) => { const d = Math.sqrt(dx * dx + dy * dy); if (d) { x += (dx / d) * w; y += (dy / d) * w; } };
  add(fx, fy, g.seekFood);
  add(px, py, g.seekPrey);
  add(tx, ty, -g.flee);
  const want = x || y ? Math.atan2(y, x) : c.heading;
  c.spin += angleTo(c.heading, want) * 0.035 + world.rng.signed() * g.wander * 0.05;
}

export function behaviour(world: World) {
  const heatPace = 0.55 + world.state.conditions.heat * 0.9;
  for (const c of world.state.cells) {
    if ((world.state.tick + c.id) % 8 === 0) steer(world, c);
    // Lashes push from where they sit, so lopsided bodies curve.
    let thrust = 0.012, torque = 0;
    for (const p of c.genome.parts) {
      if (p.kind !== 'flagellum') continue;
      thrust += -Math.cos(p.angle) * p.size * 0.11 + p.size * 0.02;
      torque += Math.sin(p.angle) * p.size * 0.004;
    }
    const power = Math.max(0, thrust) * heatPace * (7 / (c.genome.size + 2 + partTotal(c.genome, 'membrane') * 3));
    c.spin = c.spin * 0.86 + torque;
    c.heading += c.spin;
    c.vx = c.vx * 0.9 + Math.cos(c.heading) * power;
    c.vy = c.vy * 0.9 + Math.sin(c.heading) * power;
    drift(world, c);
    c.x += c.vx; c.y += c.vy;
    contain(world, c, c.genome.size);
  }
}
