import type {Department} from '../context.ts';
import {dot, el, note} from '../dom.ts';
import {PARTS} from '../../sim/parts.ts';

export const viruses: Department = {id: 'viruses', label: 'Viruses', glyph: '✳', pages: [
  {id: 'strains', label: 'Strains', live: true, render(app) {
    const list = app.summary()?.strains ?? [];
    if (!list.length) return [note('The dish is clean. Pick the Virus tool and click a crowd to start an outbreak.')];
    return [note('A strain only enters hosts whose immunity is close to its key. Survivors drift away from it.'),
      ...[...list].sort((a, b) => b.count - a.count).map(s => el('div', {className: 'row'}, dot(s.hue),
        el('span', {}, el('b', {}, s.name), el('small', {}, `${s.infections} infections · ` + (s.cargo ? 'carries ' + PARTS[s.cargo.kind].label : 'no cargo'))),
        el('strong', {}, String(s.count))))];
  }},
]};
