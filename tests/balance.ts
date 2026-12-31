// Headless long run for tuning: node --experimental-strip-types tests/balance.ts [seed] [ticks]
import {step} from '../src/sim/step.ts';
import {createWorld} from '../src/sim/world.ts';
const w = createWorld(Number(process.argv[2] ?? 1)), ticks = Number(process.argv[3] ?? 30000);
const t0 = performance.now();
for (let i = 1; i <= ticks; i++) {
  step(w);
  if (i % (ticks / 10) === 0) {
    const living = w.state.species.filter(s => s.died === null).sort((a, b) => b.count - a.count);
    console.log(i, 'cells', w.state.cells.length, 'motes', w.state.motes.length, 'species', living.length,
      living.slice(0, 5).map(s => s.count + ':' + [...new Set(s.founder.parts.map(p => p.kind.slice(0, 3)))].join('+')).join(' '));
  }
}
console.log(((performance.now() - t0) / ticks).toFixed(2), 'ms/tick');
