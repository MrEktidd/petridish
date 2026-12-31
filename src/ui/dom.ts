type Child = Node | string | number | null | undefined | false;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('data-') || k.startsWith('aria-')) node.setAttribute(k, String(v));
    else (node as unknown as Record<string, unknown>)[k] = v;
  }
  node.append(...children.filter(c => c !== null && c !== undefined && c !== false).map(c => typeof c === 'number' ? String(c) : c as Node | string));
  return node;
}
export const button = (label: string, onclick: () => void, className = '') =>
  el('button', {type: 'button', textContent: label, onclick, className});
export const hue = (h: number) => `hsl(${Math.round(h * 360)} 85% 65%)`;
export const dot = (h: number) => { const d = el('i', {className: 'dot'}); d.style.background = hue(h); return d; };
export const stats = (rows: [string, Child][]) =>
  el('dl', {className: 'stats'}, ...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
export const heading = (text: string) => el('h3', {}, text);
export const note = (text: string) => el('p', {className: 'note'}, text);

export function slider(label: string, min: number, max: number, step: number, value: number, onInput: (v: number) => void) {
  const out = el('output', {}, value.toFixed(2));
  const input = el('input', {type: 'range', min: String(min), max: String(max), step: String(step), value: String(value)});
  input.oninput = () => { out.textContent = Number(input.value).toFixed(2); onInput(Number(input.value)); };
  return el('label', {className: 'slider'}, el('span', {}, label), out, input);
}

export function chart(series: number[], colour: string, height = 56) {
  const canvas = el('canvas', {width: 320, height, className: 'chart'});
  const g = canvas.getContext('2d')!, max = Math.max(1, ...series);
  g.strokeStyle = colour; g.lineWidth = 2; g.beginPath();
  series.forEach((v, i) => {
    const x = (i / Math.max(1, series.length - 1)) * 318 + 1, y = height - 3 - (v / max) * (height - 8);
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  });
  g.stroke();
  return canvas;
}
