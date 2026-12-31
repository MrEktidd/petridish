/** Draggable, keyboard-friendly side panels that float over the dish (ported from World Sim). */
import {readPreference, savePreference} from '../storage.ts';
import {el} from './dom.ts';

export function resizable(panel: HTMLElement, side: 'left' | 'right', fallback: number, onResize: () => void) {
  const key = 'dock.' + side;
  const set = (w: number) => {
    const width = Math.round(Math.min(Math.max(270, w), Math.max(270, innerWidth - 500)));
    panel.style.width = width + 'px';
    onResize();
    return width;
  };
  set(readPreference(key, {width: fallback}).width);
  const edge = el('div', {className: 'edge ' + side, tabIndex: 0, title: 'Drag to resize · Double-click to reset',
    role: 'separator', 'aria-orientation': 'vertical'});
  const direction = side === 'left' ? 1 : -1;
  const commit = (w: number) => savePreference(key, {width: set(w)});
  edge.onpointerdown = event => {
    event.preventDefault();
    const start = panel.offsetWidth, x = event.clientX;
    edge.setPointerCapture(event.pointerId);
    edge.onpointermove = e => set(start + direction * (e.clientX - x));
    edge.onlostpointercapture = () => { edge.onpointermove = null; commit(panel.offsetWidth); };
  };
  edge.ondblclick = () => commit(fallback);
  edge.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); commit(panel.offsetWidth + (e.key === 'ArrowRight' ? 16 : -16) * direction); }
  };
  panel.append(edge);
}
