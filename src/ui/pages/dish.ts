import type {Department} from '../context.ts';
import {chart, el, heading, note, slider, stats} from '../dom.ts';

export const dish: Department = {id: 'dish', label: 'Dish', glyph: '◎', pages: [
  {id: 'overview', label: 'Overview', live: true, render(app) {
    const s = app.summary();
    if (!s) return [];
    return [stats([['Organisms', s.cells], ['Living species', s.living], ['Extinct species', s.extinct],
      ['Births', s.births], ['Deaths', s.deaths], ['Motes', s.motes], ['Virions', s.virions]]),
      heading('Organisms'), chart(s.history.cells, '#7fe8d0'),
      heading('Food motes'), chart(s.history.motes, '#e8d77f'),
      heading('Virions'), chart(s.history.virions, '#e87fc8')];
  }},
  {id: 'climate', label: 'Climate', live: false, render(app) {
    const c = app.summary()?.conditions;
    if (!c) return [];
    const set = (key: keyof typeof c) => (v: number) => app.send({type: 'conditions', conditions: {[key]: v}});
    return [slider('Light', 0, 1.2, 0.05, c.light, set('light')), note('Feeds anything with a lumen. Much stronger in the green-blue shallows.'),
      slider('Heat', 0, 1, 0.05, c.heat, set('heat')), note('Base water temperature. Orange vents run hotter, blue patches colder. Creatures pay extra away from the heat they are built for.'),
      slider('Food rain', 0, 1, 0.05, c.food, set('food')),
      note('Falls thickest in the yellow-green blooms, and swells and thins in seasons.'),
      slider('Mutation', 0, 4, 0.1, c.mutation, set('mutation')), el('p', {className: 'note'}, 'Turn it up to watch body plans change quickly.')];
  }},
]};
