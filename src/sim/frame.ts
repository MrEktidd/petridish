import {STRIDE} from '../protocol.ts';
import {PARTS} from './parts.ts';
import type {World} from './world.ts';

/** Flattens the dish into one buffer the GPU can draw with a single call. */
export function buildFrame(world: World): {sprites: Float32Array; count: number} {
  const s = world.state;
  let n = s.walls.length + s.currents.length + s.motes.length + s.virions.length;
  for (const c of s.cells) n += 1 + c.genome.parts.length;
  const out = new Float32Array(n * STRIDE);
  let i = 0;
  const put = (x: number, y: number, r: number, rot: number, hue: number, shape: number, light: number) => {
    out[i] = x; out[i + 1] = y; out[i + 2] = r; out[i + 3] = rot; out[i + 4] = hue; out[i + 5] = shape; out[i + 6] = light;
    i += STRIDE;
  };
  for (const w of s.walls) put(w.x, w.y, w.r, 0, 0.6, 10, 0.5);
  for (const c of s.currents) put(c.x, c.y, 34, Math.atan2(c.dy, c.dx), 0.55, 11, 0.5);
  for (const m of s.motes) put(m.x, m.y, 1.6 + Math.sqrt(m.energy) * 0.45, 0, 0.22, 8, 0.7);
  const hues = new Map(s.strains.map(x => [x.id, x.hue]));
  for (const c of s.cells) {
    const g = c.genome, light = c.infection ? 1.4 : 0.55 + Math.min(0.45, Math.max(0, c.energy) / 250);
    put(c.x, c.y, g.size, c.heading, g.hue, 0, light);
    for (const p of g.parts) {
      const a = c.heading + p.angle, def = PARTS[p.kind];
      const inside = p.kind === 'lumen' || p.kind === 'toxin';
      const long = p.kind === 'flagellum' || p.kind === 'spike';
      const size = g.size * p.size * (long ? 0.95 : p.kind === 'membrane' ? 0.7 : 0.45);
      const d = inside ? g.size * 0.45 : long ? g.size + size * 0.85 : g.size * 0.92;
      const hue = p.kind === 'lumen' ? 0.3 : p.kind === 'toxin' ? 0.78 : g.hue;
      put(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, size, a + (c.id % 7), hue, def.shape, light);
      if (long) out[i - STRIDE + 3] = a, out[i - STRIDE + 7] = c.id % 100;
    }
  }
  for (const v of s.virions) put(v.x, v.y, 3.2, v.age * 0.05, hues.get(v.strain) ?? 0, 9, 1);
  return {sprites: out, count: n};
}
