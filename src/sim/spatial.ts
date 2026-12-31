/** Uniform grid for neighbour queries, rebuilt each tick without reallocating. */
export class Grid<T extends {x: number; y: number}> {
  private cells: T[][];
  private cols: number;
  private rows: number;
  private cell: number;
  constructor(width: number, height: number, cell: number) {
    this.cell = cell;
    this.cols = Math.ceil(width / cell);
    this.rows = Math.ceil(height / cell);
    this.cells = Array.from({length: this.cols * this.rows}, () => []);
  }
  fill(items: T[]) {
    for (const c of this.cells) c.length = 0;
    for (const item of items) this.cells[this.index(item.x, item.y)]!.push(item);
  }
  private index(x: number, y: number) {
    const cx = Math.min(this.cols - 1, Math.max(0, (x / this.cell) | 0));
    const cy = Math.min(this.rows - 1, Math.max(0, (y / this.cell) | 0));
    return cy * this.cols + cx;
  }
  near(x: number, y: number, radius: number, visit: (item: T) => void) {
    const x0 = Math.max(0, ((x - radius) / this.cell) | 0), x1 = Math.min(this.cols - 1, ((x + radius) / this.cell) | 0);
    const y0 = Math.max(0, ((y - radius) / this.cell) | 0), y1 = Math.min(this.rows - 1, ((y + radius) / this.cell) | 0);
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++)
        for (const item of this.cells[cy * this.cols + cx]!) visit(item);
  }
}
