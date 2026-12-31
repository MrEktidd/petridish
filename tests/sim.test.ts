import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildFrame} from '../src/sim/frame.ts';
import {parseGenome} from '../src/sim/genome.ts';
import {step} from '../src/sim/step.ts';
import {applyTool} from '../src/sim/tools.ts';
import {createWorld, World} from '../src/sim/world.ts';
import {STRIDE} from '../src/protocol.ts';

const run = (w: World, n: number) => { for (let i = 0; i < n; i++) step(w); };

test('same seed gives the same dish', () => {
  const a = createWorld(7), b = createWorld(7);
  run(a, 600); run(b, 600);
  assert.deepEqual(a.state, b.state);
});

test('a save resumes exactly', () => {
  const a = createWorld(3);
  run(a, 300);
  const b = new World(structuredClone(a.state));
  run(a, 300); run(b, 300);
  assert.deepEqual(a.state, b.state);
});

test('species counts match the living, and numbers stay finite', () => {
  const w = createWorld(11);
  run(w, 1500);
  applyTool(w, {tool: 'virus', x: 2400, y: 2400, dx: 0, dy: 0, radius: 60, start: true}, 0);
  run(w, 600);
  for (const s of w.state.species) assert.equal(s.count, w.state.cells.filter(c => c.species === s.id).length);
  assert.ok(w.state.cells.every(c => Number.isFinite(c.x + c.y + c.energy + c.health)));
  assert.ok(w.state.cells.every(c => parseGenome(c.genome) !== null || c.genome.size > 0));
  const f = buildFrame(w);
  assert.equal(f.sprites.length, f.count * STRIDE);
});

test('bad shared genomes are rejected', () => {
  assert.equal(parseGenome({size: 9999}), null);
  assert.equal(parseGenome(null), null);
});
