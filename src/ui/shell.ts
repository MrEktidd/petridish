import type {Summary} from '../protocol.ts';
import type {ToolId} from '../sim/tools.ts';
import {readPreference, savePreference} from '../storage.ts';
import type {App, Department, Page} from './context.ts';
import {resizable} from './docks.ts';
import {button, el} from './dom.ts';
import {inspector} from './inspector.ts';
import {departments} from './pages/index.ts';

export const TOOLS: {id: ToolId; label: string; hint: string}[] = [
  {id: 'inspect', label: 'Inspect', hint: 'Click a creature. Drag to pan, scroll to zoom.'},
  {id: 'feed', label: 'Feed', hint: 'Drag to scatter food.'},
  {id: 'virus', label: 'Virus', hint: 'Click a creature or crowd to start an outbreak.'},
  {id: 'toxin', label: 'Toxin', hint: 'Drag to poison an area.'},
  {id: 'wall', label: 'Wall', hint: 'Drag to draw barriers.'},
  {id: 'current', label: 'Current', hint: 'Drag in the direction the water should flow.'},
  {id: 'grab', label: 'Grab', hint: 'Press on a creature and drag it.'},
  {id: 'erase', label: 'Erase', hint: 'Remove walls, currents and anything alive.'},
];
export const SPEEDS = [1, 2, 4, 8];

export function shell(root: HTMLElement, app: App) {
  let tool: ToolId = 'inspect', radius = 60, speed = 1, lastSpeed = 1;
  // On a phone the dish gets the whole screen until a panel is asked for.
  const narrow = matchMedia('(max-width:760px)').matches;
  let current = readPreference('page', {dept: 'dish', page: 'overview', open: true});
  if (narrow) current.open = false;

  // Top bar
  const stat = (label: string, open: [string, string]) => {
    const value = el('strong', {}, '—');
    const b = button('', () => show(open[0], open[1], true), 'stat');
    b.append(el('small', {}, label), value);
    return {node: b, value};
  };
  const organisms = stat('Organisms', ['dish', 'overview']), species = stat('Species', ['life', 'species']),
    food = stat('Food', ['dish', 'overview']), virions = stat('Virions', ['viruses', 'strains']);
  const time = el('time', {}, '0:00');
  const setSpeed = (v: number) => {
    speed = v; if (v) lastSpeed = v;
    app.send({type: 'speed', speed});
    pause.textContent = speed ? 'Pause' : 'Resume';
    select.value = String(lastSpeed);
  };
  const pause = button('Pause', () => setSpeed(speed ? 0 : lastSpeed), 'clock');
  const select = el('select', {'aria-label': 'Speed'}, ...SPEEDS.map(v => el('option', {value: String(v)}, v + '×')));
  select.onchange = () => setSpeed(Number(select.value));
  const top = el('header', {className: 'top'}, el('div', {className: 'brand'}, el('small', {}, 'Petri'), el('b', {}, 'Dish')),
    organisms.node, species.node, food.node, virions.node, el('div', {className: 'time'}, time, pause, select));

  // Left: rail, submenu, page
  const rail = el('nav', {className: 'rail', 'aria-label': 'Departments'});
  const submenu = el('nav', {className: 'submenu'});
  const title = el('h2'), body = el('div', {className: 'body'});
  const fold = button('«', () => { current.open = false; paintNav(); }, 'icon');
  fold.setAttribute('aria-label', 'Close panel');
  const left = el('section', {className: 'dock left-dock'}, el('header', {}, title, fold), body);

  const find = (): [Department, Page] => {
    const d = departments.find(d => d.id === current.dept) ?? departments[0]!;
    return [d, d.pages.find(p => p.id === current.page) ?? d.pages[0]!];
  };
  function paintPage() {
    if (!current.open) return;
    const scroll = body.scrollTop;
    body.replaceChildren(...find()[1].render(app));
    body.scrollTop = scroll;
  }
  function paintNav() {
    const [d, p] = find();
    for (const b of rail.children) b.setAttribute('aria-pressed', String(current.open && (b as HTMLElement).dataset.id === d.id));
    submenu.hidden = left.hidden = !current.open;
    submenu.replaceChildren(el('h4', {}, d.label), ...d.pages.map(page => {
      const b = button(page.label, () => show(d.id, page.id, true));
      b.setAttribute('aria-pressed', String(page === p));
      return b;
    }));
    title.textContent = p.label;
    body.scrollTop = 0;
    paintPage();
    savePreference('page', current);
  }
  function show(dept: string, page: string, open: boolean) { current = {dept, page, open}; paintNav(); }
  for (const d of departments) {
    const b = button('', () => show(d.id, d.pages[0]!.id, !(current.open && current.dept === d.id)), 'rail-btn');
    b.dataset.id = d.id;
    b.append(el('span', {'aria-hidden': 'true'}, d.glyph), el('small', {}, d.label));
    rail.append(b);
  }

  // Tool bar over the dish
  const hint = el('p', {className: 'hint'}, TOOLS[0]!.hint);
  const toolButtons = TOOLS.map((t, i) => {
    const b = button(t.label, () => setTool(t.id));
    b.title = `${t.label} (${i + 1})`;
    return b;
  });
  const size = el('input', {type: 'range', min: '20', max: '200', value: String(radius), 'aria-label': 'Brush size', title: 'Brush size'});
  size.oninput = () => { radius = Number(size.value); };
  const toolbar = el('div', {className: 'toolbar', role: 'toolbar'}, ...toolButtons, size);
  function setTool(id: ToolId) {
    tool = id;
    TOOLS.forEach((t, i) => { toolButtons[i]!.setAttribute('aria-pressed', String(t.id === id)); if (t.id === id) hint.textContent = t.hint; });
  }

  const right = el('section', {className: 'dock right-dock', hidden: true});
  const status = el('span', {}, ''), coords = el('span', {}, ''), toolName = el('span', {}, '');
  const footer = el('footer', {}, el('span', {}, 'ALPHA 0.2.0'), status, coords, toolName);

  const canvas = el('canvas', {id: 'dish', 'aria-label': 'The petri dish'});
  const ring = el('div', {className: 'ring', hidden: true});
  const stage = el('main', {}, canvas, ring,
    el('div', {className: 'overlay'}, rail, submenu, left, el('div', {className: 'gap'}, toolbar, hint), right));
  root.append(top, stage, footer);
  const paintInspector = inspector(right, app);
  resizable(left, 'left', 360, () => {});
  resizable(right, 'right', 330, () => {});
  setTool('inspect');
  paintNav();

  return {
    canvas, ring, coords, status,
    openArea: () => toolbar.parentElement!.getBoundingClientRect(),
    get tool() { return tool; }, get radius() { return radius; }, setTool, setSpeed,
    togglePause: () => setSpeed(speed ? 0 : lastSpeed),
    refresh() { paintPage(); },
    update(s: Summary) {
      organisms.value.textContent = String(s.cells);
      species.value.textContent = String(s.species.length);
      food.value.textContent = String(s.motes);
      virions.value.textContent = String(s.virions);
      const seconds = Math.floor(s.tick / 60);
      time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      toolName.textContent = tool.toUpperCase();
      // Live pages repaint; pages with form controls stay put.
      if (find()[1].live && !left.matches(':active')) paintPage();
      paintInspector(s);
    },
  };
}
