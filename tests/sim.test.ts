import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {STRIDE} from '../src/protocol.ts';
import {loadCore} from '../src/sim/core.ts';
import {parseGenome} from '../src/sim/genome.ts';

const wasm = readFileSync(new URL('../core/target/wasm32-unknown-unknown/release/petri_core.wasm', import.meta.url));
const dish = async (seed: number) => {
  const core = await loadCore(wasm);
  core.command({type: 'new', seed});
  return core;
};
const run = (core: Awaited<ReturnType<typeof dish>>, n: number) => { for (let i = 0; i < n; i++) core.step(); };

test('same seed gives the same dish', async () => {
  const a = await dish(7), b = await dish(7);
  run(a, 600); run(b, 600);
  assert.deepEqual(a.snapshot(), b.snapshot());
});

test('a save resumes exactly', async () => {
  const a = await dish(3);
  run(a, 300);
  const b = await dish(99);
  assert.ok(b.command({type: 'load', state: a.snapshot()}));
  run(a, 300); run(b, 300);
  assert.deepEqual(a.snapshot(), b.snapshot());
});

test('species counts match the living, and numbers stay finite', async () => {
  const core = await dish(11);
  run(core, 1500);
  core.command({type: 'tool', use: {tool: 'virus', x: 2400, y: 2400, dx: 0, dy: 0, radius: 60, start: true}});
  run(core, 600);
  const s = core.snapshot();
  for (const sp of s.species) assert.equal(sp.count, s.cells.filter(c => c.species === sp.id).length);
  assert.ok(s.cells.every(c => [c.x, c.y, c.energy, c.health].every(Number.isFinite)));
  assert.equal(core.frame().length % STRIDE, 0);
});

test('tools and edits reach the dish', async () => {
  const core = await dish(5);
  const first = core.snapshot().cells[0]!;
  core.command({type: 'pick', x: first.x, y: first.y});
  const picked = core.summary(1).selected!;
  assert.ok(picked);
  core.command({type: 'edit', id: picked.id, genome: {...picked.genome, size: 12}});
  assert.equal(core.summary(1).selected!.genome.size, 12);
  core.command({type: 'conditions', conditions: {light: 1}});
  assert.equal(core.summary(1).conditions.light, 1);
});

test('bad shared genomes are rejected', () => {
  assert.equal(parseGenome({size: 9999}), null);
  assert.equal(parseGenome(null), null);
});

test('old saves and creatures gain the new genes', async () => {
  const a = await dish(2), old = a.snapshot() as any;
  delete old.regions;
  delete old.scent;
  for (const c of old.cells) { delete c.genome.thermal; delete c.genome.diet; delete c.genome.brain; delete c.effort; }
  for (const s of old.species) { delete s.founder.thermal; delete s.founder.diet; delete s.founder.brain; }
  const b = await dish(3);
  assert.ok(b.command({type: 'load', state: old}));
  run(b, 100);
  const s = b.snapshot();
  assert.ok(s.regions.length > 0);
  assert.ok(s.cells.every(c => c.genome.thermal >= 0 && c.genome.diet >= 0));
  const {thermal, diet, ...shared} = s.cells[0]!.genome;
  assert.ok(parseGenome(shared));
});

test('brains mutate and scent is laid down', async () => {
  const core = await dish(4);
  run(core, 2000);
  const s = core.snapshot();
  assert.ok(s.scent.some(v => v > 0));
  assert.ok(s.cells.every(c => c.genome.brain!.length === s.cells[0]!.genome.brain!.length));
  assert.ok(new Set(s.cells.map(c => c.genome.brain!.join())).size > 6);
  assert.equal(core.summary(1).temperament.length, 7);
});
