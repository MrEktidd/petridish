// Headless long run for tuning: node --experimental-strip-types tests/balance.ts [seed] [ticks]
import {readFileSync} from 'node:fs';
import {loadCore} from '../src/sim/core.ts';

const core = await loadCore(readFileSync(new URL('../core/target/wasm32-unknown-unknown/release/petri_core.wasm', import.meta.url)));
core.command({type: 'new', seed: Number(process.argv[2] ?? 1)});
const ticks = Number(process.argv[3] ?? 30000);
const t0 = performance.now();
for (let i = 1; i <= ticks; i++) {
  core.step();
  if (i % (ticks / 10) === 0) {
    const s = core.summary(1);
    console.log(i, 'cells', s.cells, 'motes', s.motes, s.species.slice(0, 5)
      .map(x => x.count + ':' + [...new Set(x.founder.parts.map(p => p.kind.slice(0, 3)))].join('+')).join(' '));
  }
}
console.log(((performance.now() - t0) / ticks).toFixed(2), 'ms/tick');
