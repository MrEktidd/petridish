import type {Department} from '../context.ts';
import {button, dot, el, note} from '../dom.ts';
import {PARTS} from '../../sim/parts.ts';
import {decodeGenome, encodeGenome, saveSpecimens, specimens} from '../../storage.ts';

export const specimenShelf: Department = {id: 'specimens', label: 'Specimens', glyph: '⚗', pages: [
  {id: 'saved', label: 'Saved creatures', live: false, render(app) {
    const list = specimens();
    const status = el('p', {className: 'note'});
    const code = el('input', {type: 'text', placeholder: 'Paste a creature link or code', 'aria-label': 'Creature code'});
    const add = button('Add', () => {
      const s = decodeGenome(code.value);
      if (!s) { status.textContent = 'That code could not be read.'; return; }
      saveSpecimens([s, ...specimens()]); app.refresh();
    }, 'action');
    return [el('div', {className: 'inline'}, code, add), status,
      ...(list.length ? list.map(s => el('div', {className: 'card'},
        el('div', {className: 'row'}, dot(s.genome.hue), el('span', {}, el('b', {}, s.name),
          el('small', {}, s.genome.parts.map(p => PARTS[p.kind].label).join(', ') || 'bare cell'))),
        el('div', {className: 'inline'},
          button('Release 8', () => app.releaseAtCentre(s.genome, 8), 'action'),
          button('Copy link', async () => {
            const link = location.origin + location.pathname + '#creature=' + encodeGenome(s.name, s.genome);
            try { await navigator.clipboard.writeText(link); status.textContent = 'Link copied.'; }
            catch { code.value = link; status.textContent = 'Copy the link from the box above.'; }
          }, 'action'),
          button('Remove', () => { saveSpecimens(specimens().filter(x => x.id !== s.id)); app.refresh(); }, 'action'))))
        : [note('Click a creature in the dish, then “Save specimen”.')])];
  }},
]};
