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

/** Population over time: one band per series, stacked. Series are aligned to their latest sample. */
export function stacked(bands: {values: number[]; colour: string}[], total: number[], height = 120) {
  const canvas = el('canvas', {width: 320, height, className: 'chart tall'});
  const g = canvas.getContext('2d')!, n = total.length, max = Math.max(1, ...total);
  const x = (i: number) => (i / Math.max(1, n - 1)) * 320, y = (v: number) => height - (v / max) * (height - 4);
  const area = (top: number[], base: number[], colour: string) => {
    g.fillStyle = colour; g.beginPath();
    top.forEach((v, i) => i ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v)));
    for (let i = base.length - 1; i >= 0; i--) g.lineTo(x(i), y(base[i]!));
    g.fill();
  };
  // Everyone else shows as grey behind the named bands.
  area(total, total.map(() => 0), '#2a3448');
  let base = total.map(() => 0);
  for (const band of bands) {
    const top = base.map((b, i) => b + (band.values[band.values.length - n + i] ?? 0));
    area(top, base, band.colour);
    base = top;
  }
  return canvas;
}

/** Bars either side of zero: drawn to the right is "toward", to the left "away". */
export function leanings(labels: string[], values: number[]) {
  return el('div', {className: 'leanings'}, ...labels.flatMap((label, i) => {
    const v = Math.max(-1.5, Math.min(1.5, values[i] ?? 0));
    const bar = el('i');
    Object.assign(bar.style, {left: 50 + Math.min(0, v) / 1.5 * 50 + '%', width: Math.abs(v) / 1.5 * 50 + '%',
      background: v < 0 ? '#e88a7f' : '#7fe8d0'});
    return [el('span', {}, label), el('div', {}, bar), el('output', {}, (values[i] ?? 0).toFixed(2))];
  }));
}
