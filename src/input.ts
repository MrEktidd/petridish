import type {ToSim} from './protocol.ts';
import type {Renderer} from './render/renderer.ts';
import {SPEEDS, TOOLS, type shell} from './ui/shell.ts';

/** Pointer, wheel and keyboard: turns gestures into camera moves and tool messages. */
export function bindInput(ui: ReturnType<typeof shell>, renderer: Renderer, send: (m: ToSim) => void) {
  const canvas = ui.canvas;
  const pointers = new Map<number, {x: number; y: number}>();
  let down: {x: number; y: number; wx: number; wy: number; moved: number; pan: boolean; started: boolean} | null = null;
  let held = 0, delay = 0, pinched = false;

  const apply = (x: number, y: number, dx: number, dy: number, start: boolean) => {
    const tool = ui.tool;
    if (tool !== 'inspect') send({type: 'tool', use: {tool, x, y, dx, dy, radius: ui.radius, start}});
  };
  const start = () => {
    clearTimeout(delay);
    if (!down || down.started || down.pan) return;
    down.started = true;
    if (ui.tool === 'grab') send({type: 'pick', x: down.wx, y: down.wy});
    else apply(down.wx, down.wy, 0, 0, true);
    // Holding still keeps feeding and poisoning.
    if (ui.tool === 'feed' || ui.tool === 'toxin') held = window.setInterval(() => down && apply(down.wx, down.wy, 0, 0, false), 100);
  };
  const end = () => { down = null; clearInterval(held); clearTimeout(delay); };

  const zoomAt = (clientX: number, clientY: number, factor: number) => {
    const before = renderer.toWorld(clientX, clientY);
    renderer.camera.zoom = Math.min(8, Math.max(0.05, renderer.camera.zoom * factor));
    const after = renderer.toWorld(clientX, clientY);
    renderer.camera.x += before.x - after.x;
    renderer.camera.y += before.y - after.y;
  };
  const panBy = (dx: number, dy: number) => {
    renderer.camera.x -= dx / renderer.camera.zoom;
    renderer.camera.y -= dy / renderer.camera.zoom;
  };
  /** Midpoint and spread of the first two fingers. */
  const pinch = () => {
    const [a, b] = [...pointers.values()] as [{x: number; y: number}, {x: number; y: number}];
    return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))};
  };

  canvas.onpointerdown = e => {
    // Middle or right drag pans whichever tool is selected.
    if (e.button > 2) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (pointers.size > 1) { pinched = true; end(); return; }
    const w = renderer.toWorld(e.clientX, e.clientY);
    const pan = e.button !== 0 || ui.tool === 'inspect';
    down = {x: e.clientX, y: e.clientY, wx: w.x, wy: w.y, moved: 0, pan, started: false};
    // A finger waits a moment, so the first half of a pinch does not fire the tool.
    if (e.pointerType === 'touch') delay = window.setTimeout(start, 120);
    else start();
  };
  canvas.onpointermove = e => {
    const w = renderer.toWorld(e.clientX, e.clientY);
    ui.coords.textContent = `X ${Math.round(w.x)} · Y ${Math.round(w.y)}`;
    const point = pointers.get(e.pointerId);
    if (!point) return;
    if (pointers.size > 1) {
      const from = pinch();
      point.x = e.clientX; point.y = e.clientY;
      const to = pinch();
      panBy(to.x - from.x, to.y - from.y);
      zoomAt(to.x, to.y, to.size / from.size);
      return;
    }
    point.x = e.clientX; point.y = e.clientY;
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down.moved += Math.hypot(dx, dy);
    if (down.pan) panBy(dx, dy);
    else {
      if (!down.started && down.moved < 8) { Object.assign(down, {x: e.clientX, y: e.clientY}); return; }
      start();
      apply(w.x, w.y, w.x - down.wx, w.y - down.wy, false);
    }
    Object.assign(down, {x: e.clientX, y: e.clientY, wx: w.x, wy: w.y});
  };
  const release = (e: PointerEvent, cancelled: boolean) => {
    if (!pointers.delete(e.pointerId)) return;
    if (down && !cancelled) {
      const tap = down.moved < (e.pointerType === 'touch' ? 12 : 5);
      if (tap && ui.tool === 'inspect' && e.button === 0) {
        const w = renderer.toWorld(e.clientX, e.clientY);
        send({type: 'pick', x: w.x, y: w.y});
      } else start(); // a quick tap with a tool still counts
    }
    // After a pinch, the finger left behind does nothing until it lifts.
    if (!pointers.size) pinched = false;
    if (!pinched) end();
  };
  canvas.onpointerup = e => release(e, false);
  canvas.onpointercancel = e => release(e, true);
  canvas.onlostpointercapture = e => release(e, true);
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0012));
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
