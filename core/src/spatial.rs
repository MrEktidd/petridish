/// Uniform grid stored as two flat arrays, so neighbours sit together in memory.
pub struct Grid<T: Copy> {
    cell: f32, cols: usize, rows: usize,
    start: Vec<u32>,
    items: Vec<T>,
    keys: Vec<u32>,
}

impl<T: Copy + Default> Grid<T> {
    pub fn new(width: f32, height: f32, cell: f32) -> Self {
        let (cols, rows) = ((width / cell).ceil() as usize, (height / cell).ceil() as usize);
        Grid { cell, cols, rows, start: vec![0; cols * rows + 1], items: Vec::new(), keys: Vec::new() }
    }
    fn col(&self, x: f32) -> usize { ((x / self.cell) as isize).clamp(0, self.cols as isize - 1) as usize }
    fn row(&self, y: f32) -> usize { ((y / self.cell) as isize).clamp(0, self.rows as isize - 1) as usize }

    /// Counting sort: two passes, no per-bucket allocations.
    pub fn fill(&mut self, source: impl Iterator<Item = (f32, f32, T)> + Clone) {
        self.start.fill(0);
        self.keys.clear();
        for (x, y, _) in source.clone() {
            let k = self.row(y) * self.cols + self.col(x);
            self.keys.push(k as u32);
            self.start[k] += 1;
        }
        let mut sum = 0;
        for s in &mut self.start { sum += *s; *s = sum; }
        self.items.clear();
        self.items.resize(self.keys.len(), T::default());
        for (i, (_, _, item)) in source.enumerate() {
            let k = self.keys[i] as usize;
            self.start[k] -= 1;
            self.items[self.start[k] as usize] = item;
        }
    }

    pub fn near(&self, x: f32, y: f32, radius: f32, mut visit: impl FnMut(&T)) {
        let (x0, x1, y0, y1) = (self.col(x - radius), self.col(x + radius), self.row(y - radius), self.row(y + radius));
        for cy in y0..=y1 {
            let from = self.start[cy * self.cols + x0] as usize;
            let to = self.start[cy * self.cols + x1 + 1] as usize;
            for item in &self.items[from..to] { visit(item); }
        }
    }
}
