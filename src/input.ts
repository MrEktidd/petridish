import type {ToSim} from './protocol.ts';
import type {Renderer} from './render/renderer.ts';
import {SPEEDS, TOOLS, type shell} from './ui/shell.ts';

/** Pointer, wheel and keyboard: turns gestures into camera moves and tool messages. */
export function bindInput(ui: ReturnType<typeof shell>, renderer: Renderer, send: (m: ToSim) => void) {
  const canvas = ui.canvas;
  let down: {x: number; y: number; wx: number; wy: number; moved: number} | null = null;
  let held = 0;
  const apply = (x: number, y: number, dx: number, dy: number, start: boolean) => {
    const tool = ui.tool;
    if (tool !== 'inspect') send({type: 'tool', use: {tool, x, y, dx, dy, radius: ui.radius, start}});
  };
  canvas.onpointerdown = e => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    const w = renderer.toWorld(e.clientX, e.clientY);
    down = {x: e.clientX, y: e.clientY, wx: w.x, wy: w.y, moved: 0};
    if (ui.tool === 'grab') send({type: 'pick', x: w.x, y: w.y});
    else apply(w.x, w.y, 0, 0, true);
    // Holding still keeps feeding and poisoning.
    if (ui.tool === 'feed' || ui.tool === 'toxin') held = window.setInterval(() => down && apply(down.wx, down.wy, 0, 0, false), 100);
  };
  canvas.onpointermove = e => {
    const w = renderer.toWorld(e.clientX, e.clientY);
    ui.coords.textContent = `X ${Math.round(w.x)} · Y ${Math.round(w.y)}`;
    if (!down) return;
    down.moved += Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (ui.tool === 'inspect') {
      renderer.camera.x -= (e.clientX - down.x) / renderer.camera.zoom;
      renderer.camera.y -= (e.clientY - down.y) / renderer.camera.zoom;
    } else apply(w.x, w.y, w.x - down.wx, w.y - down.wy, false);
    Object.assign(down, {x: e.clientX, y: e.clientY, wx: w.x, wy: w.y});
  };
  const end = () => { down = null; clearInterval(held); };
  canvas.onpointerup = e => {
    if (down && down.moved < 5 && ui.tool === 'inspect') {
      const w = renderer.toWorld(e.clientX, e.clientY);
      send({type: 'pick', x: w.x, y: w.y});
    }
    end();
  };
  canvas.onlostpointercapture = end;
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const before = renderer.toWorld(e.clientX, e.clientY);
    renderer.camera.zoom = Math.min(8, Math.max(0.15, renderer.camera.zoom * Math.exp(-e.deltaY * 0.0012)));
    const after = renderer.toWorld(e.clientX, e.clientY);
    renderer.camera.x += before.x - after.x;
    renderer.camera.y += before.y - after.y;
  }, {passive: false});
  window.addEventListener('keydown', e => {
    if ((e.target as HTMLElement).closest('input,select,textarea') || e.ctrlKey || e.metaKey) return;
    if (e.code === 'Space') { e.preventDefault(); ui.togglePause(); }
    else if (e.key === 'Escape') { ui.setTool('inspect'); send({type: 'select', id: 0}); }
    else if (e.key === 'f') renderer.fit(ui.openArea());
    else if (e.key === '+' || e.key === '=') ui.setSpeed(SPEEDS[SPEEDS.length - 1]!);
    else if (e.key === '-') ui.setSpeed(1);
    else if (TOOLS[Number(e.key) - 1]) ui.setTool(TOOLS[Number(e.key) - 1]!.id);
  });
}
