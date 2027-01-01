import type {Department} from '../context.ts';
import {button, chart, dot, el, heading, hue, leanings, note, stacked, stats} from '../dom.ts';
import {URGES, type Summary} from '../../protocol.ts';
import {PARTS} from '../../sim/parts.ts';
import type {Species} from '../../sim/state.ts';

let open = 0;
const body = (s: Species) => s.founder.parts.map(p => PARTS[p.kind].label).join(', ') || 'bare cell';

/** Indented list: each species sits under the one it branched from. */
function familyTree(tree: Summary['tree']) {
  const known = new Set(tree.map(t => t.id)), rows: Node[] = [];
  const walk = (parent: number, depth: number) => {
    for (const t of tree.filter(t => known.has(t.parent) ? t.parent === parent : parent === 0)) {
      const row = el('div', {className: 'row branch' + (t.died === null ? '' : ' gone')}, dot(t.hue),
        el('span', {}, el('b', {}, t.name), el('small', {}, `appeared ${clock(t.born)}` + (t.died === null ? '' : ` · died out ${clock(t.died)}`))),
        el('strong', {}, t.died === null ? String(t.count) : '†'));
      row.style.paddingLeft = 6 + Math.min(depth, 8) * 12 + 'px';
      rows.push(row);
      walk(t.id, depth + 1);
    }
  };
  walk(0, 0);
  return rows;
}
const clock = (tick: number) => `${Math.floor(tick / 3600)}:${String(Math.floor(tick / 60) % 60).padStart(2, '0')}`;

export const life: Department = {id: 'life', label: 'Life', glyph: '❋', pages: [
  {id: 'species', label: 'Species', live: true, render(app) {
    const s = app.summary();
    if (!s) return [];
    return s.species.map(sp => {
      const row = button('', () => { open = open === sp.id ? 0 : sp.id; app.refresh(); }, 'row');
      row.append(dot(sp.founder.hue), el('span', {}, el('b', {}, sp.name), el('small', {}, body(sp))), el('strong', {}, String(sp.count)));
      if (open !== sp.id) return row;
      const parent = s.species.find(p => p.id === sp.parent);
      return el('div', {className: 'open'}, row,
        stats([['Peak', sp.peak], ['Ever born', sp.total], ['Appeared at', Math.round(sp.born / 60) + 's'],
          ['Descended from', sp.parent ? parent?.name ?? 'an extinct or minor line' : 'the first seeding']]),
        chart(sp.history, hue(sp.founder.hue)),
        button('Release 12 more', () => app.releaseAtCentre(sp.founder, 12), 'action'));
    });
  }},
  {id: 'history', label: 'History', live: true, render(app) {
    const s = app.summary();
    if (!s) return [];
    return [heading('Population by species'),
      stacked(s.species.slice(0, 10).map(x => ({values: x.history, colour: hue(x.founder.hue)})), s.history.cells),
      note('The ten largest living species over the last few minutes. Grey is everyone else.'),
      heading('Family tree'), ...familyTree(s.tree),
      note('The largest living species and their ancestors. † has died out.')];
  }},
  {id: 'behaviour', label: 'Behaviour', live: true, render(app) {
    const s = app.summary();
    if (!s) return [];
    return [heading('How the dish behaves'), leanings(URGES, s.temperament),
      note('The average calm creature. Brains start almost blank, so movement here over many generations is behaviour that evolved.'),
      button('Show scent trails', () => app.send({type: 'trails', on: true}), 'action'),
      button('Hide scent trails', () => app.send({type: 'trails', on: false}), 'action'),
      note('Green-blue trails are left by plant-eaters, red by hunters.')];
  }},
  {id: 'parts', label: 'Body parts', live: false, render() {
    return [note('Mutation adds, loses, moves and swaps these.'),
      ...Object.values(PARTS).map(p => el('div', {className: 'card'}, el('b', {}, p.label), el('p', {}, p.about)))];
  }},
]};
