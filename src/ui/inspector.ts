import type {Summary} from '../protocol.ts';
import {cloneGenome} from '../sim/genome.ts';
import {MAX_PARTS, PART_KINDS, PARTS, type PartKind} from '../sim/parts.ts';
import {saveSpecimens, specimens} from '../storage.ts';
import type {App} from './context.ts';
import {button, el, heading, leanings, note, slider, stats} from './dom.ts';
import {URGES} from '../protocol.ts';

const warmth = (t: number) => `${t < 0.3 ? 'cold' : t < 0.45 ? 'cool' : t < 0.58 ? 'mild' : t < 0.72 ? 'warm' : 'hot'} (${t.toFixed(2)})`;
const diet = (d: number) => `${d < 0.33 ? 'plant' : d < 0.66 ? 'mixed' : 'flesh'} (${d.toFixed(2)})`;

type Tab = 'overview' | 'mind' | 'genes' | 'edit';

/** The right-hand panel for the selected creature. */
export function inspector(panel: HTMLElement, app: App) {
  let tab: Tab = 'overview', shown = 0, editing = false;
  const title = el('h2'), tabs = el('nav', {className: 'tabs'}), content = el('div', {className: 'body'});
  const close = button('×', () => app.send({type: 'select', id: 0}), 'icon');
  close.setAttribute('aria-label', 'Close creature panel');
  panel.append(el('header', {}, title, close), tabs, content);

  return function paint(s: Summary | null) {
    const c = s?.selected;
    panel.hidden = !c;
    if (!c) { shown = 0; return; }
    // Don't rebuild controls under the pointer while genes are being edited.
    if (editing && shown === c.id && tab === 'edit') return;
    shown = c.id; editing = tab === 'edit';
    title.textContent = c.speciesName;
    tabs.replaceChildren(...(['overview', 'mind', 'genes', 'edit'] as Tab[]).map(t => {
      const b = button(t === 'edit' ? 'Edit' : t === 'genes' ? 'Genes' : t === 'mind' ? 'Mind' : 'Overview', () => { tab = t; editing = false; paint(app.summary()); });
      b.setAttribute('aria-pressed', String(t === tab));
      return b;
    }));
    const g = c.genome;
    if (tab === 'overview') {
      content.replaceChildren(stats([['Energy', c.energy.toFixed(0)], ['Health', `${Math.max(0, c.health).toFixed(0)} / ${c.maxHealth.toFixed(0)}`],
        ['Age', Math.round(c.age / 60) + 's'], ['Generation', c.generation], ['Children', c.children],
        ['Infected', c.infection ? 'yes' : 'no'], ['Water here', warmth(c.temperature)],
        ['Comfort', Math.abs(c.temperature - g.thermal) <= 0.09 ? 'at home' : c.temperature > g.thermal ? 'too hot' : 'too cold']]),
        button(app.following() ? 'Stop following' : 'Follow', () => {
          app.follow(!app.following()); paint(app.summary());
        }, 'action'),
        button('Save specimen', () => saveSpecimens([{id: crypto.randomUUID(), name: c.speciesName, genome: g}, ...specimens()]), 'action'),
        note('Choose the Grab tool to drag this creature around.'));
    } else if (tab === 'mind') {
      content.replaceChildren(heading('Leanings when calm'), leanings(URGES, c.urges),
        note('Right is drawn toward, left is avoiding. Instinct plus what its brain has evolved. Hunger, injury, crowding, heat and nearby animals shift these from moment to moment.'));
    } else if (tab === 'genes') {
      content.replaceChildren(stats([['Size', g.size.toFixed(1)], ['Seeks food', g.seekFood.toFixed(2)], ['Hunts', g.seekPrey.toFixed(2)],
        ['Flees', g.flee.toFixed(2)], ['Restlessness', g.wander.toFixed(2)], ['Splits at', g.splitAt.toFixed(1) + '× body cost'],
        ['Built for', warmth(g.thermal)], ['Diet', diet(g.diet)], ['Immunity key', g.immunity.toFixed(2)]]), heading('Body'),
        stats(g.parts.map(p => [PARTS[p.kind].label, `${Math.round(p.angle * 180 / Math.PI)}° · ×${p.size.toFixed(2)}`])));
    } else {
      const next = cloneGenome(g);
      const apply = () => app.send({type: 'edit', id: c.id, genome: next});
      const gene = (label: string, key: 'size' | 'hue' | 'seekFood' | 'seekPrey' | 'flee' | 'thermal' | 'diet', min: number, max: number) =>
        slider(label, min, max, 0.01, next[key], v => { next[key] = v; apply(); });
      const add = el('select', {'aria-label': 'Add a part'}, el('option', {value: ''}, 'Grow a part…'),
        ...PART_KINDS.map(k => el('option', {value: k}, PARTS[k].label)));
      const rebuild = () => { apply(); editing = false; };
      add.onchange = () => {
        if (!add.value || next.parts.length >= MAX_PARTS) return;
        next.parts.push({kind: add.value as PartKind, angle: add.value === 'flagellum' ? Math.PI : 0, size: 1});
        rebuild();
      };
      content.replaceChildren(gene('Size', 'size', 3.5, 16), gene('Colour', 'hue', 0, 1), gene('Seeks food', 'seekFood', -1, 1),
        gene('Hunts', 'seekPrey', -1, 1), gene('Flees', 'flee', -1, 1),
        gene('Heat it likes', 'thermal', 0, 1), gene('Diet: plant to flesh', 'diet', 0, 1), heading(`Body (${next.parts.length}/${MAX_PARTS})`),
        ...next.parts.map((p, i) => el('div', {className: 'card'},
          slider(PARTS[p.kind].label + ' angle', -3.14, 3.14, 0.05, Math.atan2(Math.sin(p.angle), Math.cos(p.angle)), v => { p.angle = v; apply(); }),
          button('Remove', () => { next.parts.splice(i, 1); rebuild(); }, 'action'))),
        add, note('Edits change this one creature. Its children inherit them.'));
    }
  };
}
