import './ui/theme.css';
import {bindInput} from './input.ts';
import type {FromSim, Summary, ToSim} from './protocol.ts';
import {Renderer} from './render/renderer.ts';
import {decodeGenome, loadDish, saveDish, saveSpecimens, specimens} from './storage.ts';
import type {App} from './ui/context.ts';
import {shell} from './ui/shell.ts';

const worker = new Worker(new URL('./sim/sim.worker.ts', import.meta.url), {type: 'module'});
const send = (m: ToSim) => worker.postMessage(m);
let summary: Summary | null = null, ready = false, pendingSave: (() => void)[] = [];
let following = false;
let frame: Extract<FromSim, {type: 'frame'}> | null = null;

const app: App = {
  summary: () => summary,
  send,
  releaseAtCentre(genome, count) { send({type: 'release', genome, x: renderer.camera.x, y: renderer.camera.y, count}); },
  newDish() { send({type: 'new', seed: crypto.getRandomValues(new Uint32Array(1))[0]!}); renderer.fit(ui.openArea()); },
  saveNow: () => new Promise<void>(resolve => { pendingSave.push(resolve); send({type: 'snapshot'}); }),
  refresh: () => ui.refresh(),
  follow(on) { following = on; },
  following: () => following,
};
const root = document.getElementById('app')!;
const ui = shell(root, app);
let renderer: Renderer;
try {
  renderer = new Renderer(ui.canvas);
} catch (error) {
  root.textContent = (error as Error).message;
  throw error;
}
renderer.fit(ui.openArea());
bindInput(ui, renderer, send);
// Taking hold of the dish lets go of whoever was being followed.
ui.canvas.addEventListener('pointerdown', () => { following = false; });

worker.onmessage = async ({data}: MessageEvent<FromSim>) => {
  if (data.type === 'frame') {
    if (!ready) return send({type: 'ready'});
    frame = data;
    if (data.summary) { summary = data.summary; ui.update(data.summary); }
  } else {
    const waiting = pendingSave;
    pendingSave = [];
    try { await saveDish(data.state); ui.status.textContent = 'Dish saved in this browser'; }
    catch { ui.status.textContent = 'Could not save the dish'; }
    waiting.forEach(done => done());
  }
};
worker.onerror = e => { ui.status.textContent = 'Simulation error: ' + e.message; };

// Draw on the display's clock; only then ask the simulation for another frame.
let pending = false;
function draw(now: number) {
  if (frame) {
    const sel = frame.selected;
    ui.ring.hidden = !sel;
    if (following && !sel) following = false;
    if (following && sel) {
      // Ease toward it, centred in the part of the screen no panel covers.
      const r = ui.canvas.getBoundingClientRect(), a = ui.openArea();
      const shift = a.left + a.width / 2 - (r.left + r.width / 2);
      renderer.camera.x += (sel.x - shift / renderer.camera.zoom - renderer.camera.x) * 0.15;
      renderer.camera.y += (sel.y - renderer.camera.y) * 0.15;
    }
    renderer.draw(frame.sprites, frame.count, now / 1000, summary?.conditions.light ?? 0.6, summary?.conditions.heat ?? 0.5, summary?.regions);
    if (sel) {
      const p = renderer.toScreen(sel.x, sel.y), d = Math.max(18, sel.r * renderer.camera.zoom * 4.5);
      Object.assign(ui.ring.style, {left: p.x + 'px', top: p.y + 'px', width: d + 'px', height: d + 'px'});
    }
    if (!pending) { pending = true; send({type: 'ready'}); setTimeout(() => { pending = false; }, 0); }
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

const saved = await loadDish();
if (saved) send({type: 'load', state: saved});
ready = true;
send({type: 'ready'});

const shared = location.hash.startsWith('#creature=') ? decodeGenome(location.hash) : null;
if (shared) {
  saveSpecimens([shared, ...specimens()]);
  app.releaseAtCentre(shared.genome, 8);
  history.replaceState(null, '', location.pathname);
  ui.status.textContent = shared.name + ' arrived in your dish';
}
setInterval(() => { if (!document.hidden) send({type: 'snapshot'}); }, 30000);
document.addEventListener('visibilitychange', () => { if (document.hidden) send({type: 'snapshot'}); });
