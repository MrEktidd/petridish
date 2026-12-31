import type {Department} from '../context.ts';
import {button, el, note} from '../dom.ts';

export const settings: Department = {id: 'settings', label: 'Settings', glyph: '⚙', pages: [
  {id: 'dish-file', label: 'This dish', live: false, render(app) {
    const status = el('p', {className: 'note'});
    const fresh = button('Start a new dish', () => {
      if (fresh.textContent !== 'Click again to replace this dish') { fresh.textContent = 'Click again to replace this dish'; return; }
      app.newDish();
    }, 'action');
    return [note('The dish saves in this browser every 30 seconds and when you leave the tab.'),
      button('Save now', async () => { await app.saveNow(); status.textContent = 'Saved.'; }, 'action'), fresh, status];
  }},
]};
