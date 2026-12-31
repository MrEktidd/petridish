import {bodyCost, maxHealth, partTotal, upkeep} from '../body.ts';
import type {Part} from '../genome.ts';
import {HEIGHT, RADIUS, WIDTH, type Cell} from '../state.ts';
import type {World} from '../world.ts';

/** True if a part at `angle` on `c` faces the point `dx,dy`. */
const faces = (c: Cell, p: Part, dx: number, dy: number) =>
  Math.cos(Math.atan2(dy, dx) - c.heading - p.angle) > 0.55;

function touch(c: Cell, o: Cell, dx: number, dy: number, d: number, kin: boolean) {
  if (kin) return;
  const armour = 1 / (1 + partTotal(o.genome, 'membrane') * 0.8);
  for (const p of c.genome.parts) {
    if (p.kind === 'toxin') o.health -= 0.22 * p.size * armour;
    else if (p.kind === 'spike' && d < c.genome.size + o.genome.size + 5 * p.size && faces(c, p, dx, dy)) {
      const hit = 0.8 * p.size * armour;
      o.health -= hit; c.energy += hit * 0.35;
    } else if (p.kind === 'mouth' && o.genome.size < c.genome.size * 1.15 && faces(c, p, dx, dy)) {
      const bite = 0.55 * p.size * armour;
      o.health -= bite; c.energy += bite * 0.8;
    }
  }
}

export function interaction(world: World) {
  const {cells, conditions} = world.state;
  for (const c of cells) {
    const g = c.genome, r = g.size;
    let crowd = 0;
    world.cellGrid.near(c.x, c.y, r + 26, o => {
      if (o === c) return;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      if (d < 26) crowd++;
      const overlap = r + o.genome.size - d;
      if (overlap > -4) touch(c, o, dx, dy, d, o.species === c.species);
      if (overlap > 0) {
        const push = overlap * 0.04;
        c.vx -= (dx / d) * push; c.vy -= (dy / d) * push;
      }
    });
    let mouth = 0;
    for (const p of g.parts) if (p.kind === 'mouth') mouth += p.size;
    const reach = r + 3 + mouth * 3;
    world.moteGrid.near(c.x, c.y, reach, m => {
      if (m.energy <= 0 || (m.x - c.x) ** 2 + (m.y - c.y) ** 2 > reach * reach) return;
      c.energy += m.energy * (mouth ? 1 : 0.55);
      m.energy = 0;
    });
    // Light is brightest at the centre of the dish.
    const lumen = partTotal(g, 'lumen');
    if (lumen) {
      const fromCentre = Math.hypot(c.x - WIDTH / 2, c.y - HEIGHT / 2) / RADIUS;
      c.energy += lumen * conditions.light * (1.15 - fromCentre * 0.6) * 0.14 / (1 + crowd * 0.45);
    }
    c.energy -= upkeep(g, conditions.heat);
    c.age++;
    if (c.energy <= 0) c.health -= 0.5;
    else if (c.health < maxHealth(g)) c.health += 0.04;
    if (c.age > 5000 + r * 250) c.health -= 0.3;
    c.energy = Math.min(c.energy, bodyCost(g) * 4);
  }
}
