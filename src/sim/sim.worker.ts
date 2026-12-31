import type {FromSim, Summary, ToSim} from '../protocol.ts';
import {maxHealth} from './body.ts';
import {buildFrame} from './frame.ts';
import {step} from './step.ts';
import {applyTool, edit, release} from './tools.ts';
import {createWorld, World} from './world.ts';

let world = createWorld(1);
let speed = 1, selected = 0, waiting = false, lastSummary = 0, dirty = true, owed = 0;
let last = performance.now();
const send = (m: FromSim, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

function summary(): Summary {
  const s = world.state;
  const living = s.species.filter(x => x.died === null).sort((a, b) => b.count - a.count);
  const c = s.cells.find(c => c.id === selected);
  return {tick: s.tick, speed, cells: s.cells.length, motes: s.motes.length, virions: s.virions.length,
    births: s.births, deaths: s.deaths, conditions: s.conditions, species: living.slice(0, 40),
    extinct: s.species.length - living.length, strains: s.strains, history: s.history,
    selected: c ? {...c, speciesName: world.speciesById.get(c.species)!.name, maxHealth: maxHealth(c.genome)} : null};
}

function loop() {
  const now = performance.now();
  owed += Math.min(100, now - last) / (1000 / 60) * speed;
  last = now;
  // Spend at most 12ms simulating so tools stay responsive at high speed.
  while (owed >= 1 && performance.now() - now < 12) { step(world); owed--; dirty = true; }
  if (owed >= 1) owed = 0;
  if (dirty && !waiting) {
    const {sprites, count} = buildFrame(world);
    const c = world.state.cells.find(c => c.id === selected);
    const report = now - lastSummary > 250;
    if (report) lastSummary = now;
    send({type: 'frame', sprites, count, selected: c ? {x: c.x, y: c.y, r: c.genome.size} : null,
      summary: report ? summary() : null}, [sprites.buffer]);
    waiting = true; dirty = false;
  }
  setTimeout(loop, 8);
}

self.onmessage = ({data: m}: MessageEvent<ToSim>) => {
  if (m.type === 'ready') { waiting = false; return; }
  if (m.type === 'new') { world = createWorld(m.seed); selected = 0; }
  else if (m.type === 'load') { world = new World(m.state); selected = 0; }
  else if (m.type === 'speed') speed = m.speed;
  else if (m.type === 'conditions') Object.assign(world.state.conditions, m.conditions);
  else if (m.type === 'tool') applyTool(world, m.use, selected);
  else if (m.type === 'select') selected = m.id;
  else if (m.type === 'pick') {
    let best = 30 ** 2; selected = 0;
    for (const c of world.state.cells) {
      const d = (c.x - m.x) ** 2 + (c.y - m.y) ** 2;
      if (d < best + c.genome.size ** 2) { best = d; selected = c.id; }
    }
  } else if (m.type === 'release') release(world, m.genome, m.x, m.y, m.count);
  else if (m.type === 'edit') edit(world, m.id, m.genome);
  else if (m.type === 'snapshot') send({type: 'snapshot', state: world.state});
  dirty = true; lastSummary = 0;
};
loop();
