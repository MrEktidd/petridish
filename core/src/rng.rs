/// Small seeded generator; its whole state is one number so saves replay exactly.
pub struct Rng(pub u32);

impl Rng {
    pub fn next(&mut self) -> f32 {
        self.0 = self.0.wrapping_add(0x6d2b79f5);
        let s = self.0;
        let mut t = (s ^ (s >> 15)).wrapping_mul(s | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        // 24 bits so the result can never round up to 1.0.
        ((t ^ (t >> 14)) >> 8) as f32 / 16_777_216.0
    }
    pub fn range(&mut self, a: f32, b: f32) -> f32 { a + (b - a) * self.next() }
    pub fn int(&mut self, n: usize) -> usize { ((self.next() * n as f32) as usize).min(n.saturating_sub(1)) }
    pub fn signed(&mut self) -> f32 { self.next() * 2.0 - 1.0 }
}
