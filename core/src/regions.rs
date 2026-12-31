//! Patches of the dish with their own heat, light or food. They orbit slowly,
//! so where it is good to live keeps changing.
use crate::rng::Rng;
use crate::state::*;
use serde::{Deserialize, Serialize};
use std::f32::consts::TAU;

#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Zone { Shallows, Vent, Cold, Bloom }

/// `phase` and `orbit` place it; `spin` is radians per tick.
#[derive(Clone, Serialize, Deserialize)]
pub struct Region { pub zone: Zone, pub phase: f32, pub orbit: f32, pub spin: f32, pub r: f32 }

#[derive(Clone, Copy)]
pub struct Patch { pub zone: Zone, pub x: f32, pub y: f32, pub r: f32 }

pub fn scatter(seed: u32) -> Vec<Region> {
    use Zone::*;
    // Its own generator, so laying out regions never disturbs the dish's.
    let mut rng = Rng(seed ^ 0x5eed_1234);
    let zones = [Shallows, Vent, Bloom, Cold, Shallows, Bloom, Vent, Cold, Bloom];
    zones.iter().enumerate().map(|(i, &zone)| {
        // Alternate inner and outer rings so neighbours differ.
        let orbit = if i % 2 == 0 { 0.68 } else { 0.36 } * RADIUS + rng.signed() * 160.0;
        let way = if i % 2 == 0 { 1.0 } else { -1.0 };
        Region {
            zone, orbit, spin: way * TAU / rng.range(30000.0, 60000.0),
            phase: i as f32 / zones.len() as f32 * TAU + rng.signed() * 0.25,
            r: rng.range(520.0, 720.0),
        }
    }).collect()
}

pub fn patches(regions: &[Region], tick: u32) -> Vec<Patch> {
    regions.iter().map(|g| {
        let a = g.phase + g.spin * tick as f32;
        Patch { zone: g.zone, x: WIDTH / 2.0 + a.cos() * g.orbit, y: HEIGHT / 2.0 + a.sin() * g.orbit, r: g.r }
    }).collect()
}

/// Local temperature (0..1) and light multiplier.
pub fn climate(patches: &[Patch], heat: f32, x: f32, y: f32) -> (f32, f32) {
    let (mut temp, mut light) = (heat, 0.5);
    for p in patches {
        let d2 = ((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y)) / (p.r * p.r);
        if d2 >= 1.0 { continue; }
        let w = 1.0 - d2;
        match p.zone {
            Zone::Vent => temp += 0.45 * w,
            Zone::Cold => temp -= 0.45 * w,
            Zone::Shallows => light += 1.1 * w,
            Zone::Bloom => {}
        }
    }
    (temp.clamp(0.0, 1.0), light.min(1.6))
}
