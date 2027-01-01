//! A small neural net that decides how much each sense matters right now.
//!
//! Inputs describe the creature's situation. Outputs are added to its inborn
//! instincts, so a blank brain behaves exactly on instinct and evolution takes
//! it from there. Weights are whole numbers (in 32nds) to keep saves small.
use crate::rng::Rng;

pub const INPUTS: usize = 6;   // hunger, hurt, crowding, temperature strain, prey close, threat close
pub const HIDDEN: usize = 4;
pub const OUTPUTS: usize = 7;  // food, prey, danger, kin, grazer scent, hunter scent, effort
pub const WEIGHTS: usize = INPUTS * HIDDEN + HIDDEN + HIDDEN * OUTPUTS + OUTPUTS;

pub fn think(weights: &[i8], inputs: &[f32; INPUTS]) -> [f32; OUTPUTS] {
    let mut out = [0.0; OUTPUTS];
    if weights.len() != WEIGHTS { return out; }
    let w = |i: usize| weights[i] as f32 / 32.0;
    let mut hidden = [0.0f32; HIDDEN];
    for (h, value) in hidden.iter_mut().enumerate() {
        let mut sum = w(INPUTS * HIDDEN + h);
        for (i, x) in inputs.iter().enumerate() { sum += w(h * INPUTS + i) * x; }
        *value = sum / (1.0 + sum.abs());
    }
    let base = INPUTS * HIDDEN + HIDDEN;
    for (o, value) in out.iter_mut().enumerate() {
        let mut sum = w(base + HIDDEN * OUTPUTS + o);
        for (h, x) in hidden.iter().enumerate() { sum += w(base + o * HIDDEN + h) * x; }
        *value = sum.clamp(-2.0, 2.0);
    }
    out
}

/// A founder's brain: small random weights.
pub fn random(rng: &mut Rng) -> Vec<i8> { (0..WEIGHTS).map(|_| (rng.signed() * 10.0) as i8).collect() }

pub fn mutate(weights: &mut [i8], rng: &mut Rng, k: f32) {
    for w in weights {
        if rng.next() < 0.06 * k { *w = w.saturating_add((rng.signed() * 14.0) as i8); }
    }
}
