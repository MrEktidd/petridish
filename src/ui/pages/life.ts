import type {Department} from '../context.ts';
import {button, chart, dot, el, hue, note, stats} from '../dom.ts';
import {PARTS} from '../../sim/parts.ts';
import type {Species} from '../../sim/state.ts';

let open = 0;
const body = (s: Species) => s.founder.parts.map(p => PARTS[p.kind].label).join(', ') || 'bare cell';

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
  {id: 'parts', label: 'Body parts', live: false, render() {
    return [note('Mutation adds, loses, moves and swaps these.'),
      ...Object.values(PARTS).map(p => el('div', {className: 'card'}, el('b', {}, p.label), el('p', {}, p.about)))];
  }},
]};
