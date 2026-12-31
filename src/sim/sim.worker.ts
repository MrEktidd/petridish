import wasmUrl from '../../core/target/wasm32-unknown-unknown/release/petri_core.wasm?url';
import {STRIDE, type FromSim, type ToSim} from '../protocol.ts';
import {loadCore} from './core.ts';

const send = (m: FromSim, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);
// Messages that arrive while the core is still loading wait their turn.
const queue: ToSim[] = [];
let handle = (m: ToSim) => { queue.push(m); };
self.onmessage = ({data}: MessageEvent<ToSim>) => handle(data);

const core = await loadCore(await (await fetch(wasmUrl)).arrayBuffer());
let speed = 1, waiting = false, lastSummary = 0, dirty = true, owed = 0;
let last = performance.now();

handle = m => {
  if (m.type === 'ready') { waiting = false; return; }
  if (m.type === 'speed') speed = m.speed;
  else if (m.type === 'snapshot') send({type: 'snapshot', state: core.snapshot()});
  else if (!core.command(m)) console.warn('The simulation rejected a message', m.type);
  dirty = true; lastSummary = 0;
};
queue.forEach(handle);

function loop() {
  const now = performance.now();
  owed += Math.min(100, now - last) / (1000 / 60) * speed;
  last = now;
  // Spend at most 12ms simulating so tools stay responsive at high speed.
  while (owed >= 1 && performance.now() - now < 12) { core.step(); owed--; dirty = true; }
  if (owed >= 1) owed = 0;
  if (dirty && !waiting) {
    const sprites = core.frame();
    const report = now - lastSummary > 250;
    if (report) lastSummary = now;
    send({type: 'frame', sprites, count: sprites.length / STRIDE, selected: core.selected(),
      summary: report ? core.summary(speed) : null}, [sprites.buffer]);
    waiting = true; dirty = false;
  }
  setTimeout(loop, 8);
}
loop();
