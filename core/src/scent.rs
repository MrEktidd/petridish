//! Trails left in the water: one channel for plant-eaters, one for hunters.
use crate::state::*;

pub const CELL: f32 = 48.0;
pub const SIDE: usize = 100;   // covers WIDTH and HEIGHT
pub const CHANNELS: usize = 2;

fn slot(channel: usize, x: f32, y: f32) -> usize {
    let at = |v: f32| ((v / CELL) as isize).clamp(0, SIDE as isize - 1) as usize;
    channel * SIDE * SIDE + at(y) * SIDE + at(x)
}

pub fn deposit(field: &mut [u8], channel: usize, x: f32, y: f32) {
    let v = &mut field[slot(channel, x, y)];
    *v = v.saturating_add(6);
}

/// Direction the smell grows stronger, with length 0..1.
pub fn gradient(field: &[u8], channel: usize, x: f32, y: f32) -> (f32, f32) {
    let at = |dx: f32, dy: f32| field[slot(channel, x + dx, y + dy)] as f32;
    let (gx, gy) = (at(CELL, 0.0) - at(-CELL, 0.0), at(0.0, CELL) - at(0.0, -CELL));
    let len = (gx * gx + gy * gy).sqrt();
    if len < 1.0 { return (0.0, 0.0); }
    let scale = (len / 40.0).min(1.0) / len;
    (gx * scale, gy * scale)
}

pub fn fade(state: &mut State) {
    if state.tick % 12 != 0 { return; }
    for v in &mut state.scent { *v -= (*v >> 4) + (*v > 0) as u8; }
}

pub fn empty() -> Vec<u8> { vec![0; SIDE * SIDE * CHANNELS] }
