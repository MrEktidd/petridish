//! Food rain, mote drift, currents, walls and the edge of the glass.
use crate::regions::{patches, Patch, Zone};
use crate::state::*;
use std::f32::consts::TAU;

pub const SEASON: f32 = 10800.0;
const RAIN: f32 = 5.8;
use crate::world::World;

pub fn contain(walls: &[Wall], x: &mut f32, y: &mut f32, vx: &mut f32, vy: &mut f32, r: f32) {
    for w in walls {
        let (dx, dy, min) = (*x - w.x, *y - w.y, w.r + r);
        if dx > min || dx < -min || dy > min || dy < -min { continue; }
        let d = (dx * dx + dy * dy).sqrt().max(0.001);
        if d < min { *x += dx / d * (min - d); *y += dy / d * (min - d); }
    }
    let (dx, dy) = (*x - WIDTH / 2.0, *y - HEIGHT / 2.0);
    let max = RADIUS - r;
    let d2 = dx * dx + dy * dy;
    if d2 > max * max {
        let d = d2.sqrt();
        *x = WIDTH / 2.0 + dx / d * max; *y = HEIGHT / 2.0 + dy / d * max;
        let out = (*vx * dx + *vy * dy) / d;
        if out > 0.0 { *vx -= out * dx / d * 1.6; *vy -= out * dy / d * 1.6; }
    }
}

pub fn drift(currents: &[Current], x: f32, y: f32, vx: &mut f32, vy: &mut f32) {
    for c in currents {
        let (dx, dy) = (x - c.x, y - c.y);
        if dx * dx + dy * dy < 120.0 * 120.0 { *vx += c.dx * 0.03; *vy += c.dy * 0.03; }
    }
}

pub fn run(world: &mut World) {
    // Seasons: lean and rich spells make populations boom and crash.
    let season = 1.0 + 0.6 * (world.state.tick as f32 * TAU / SEASON).sin();
    let blooms: Vec<Patch> = patches(&world.state.regions, world.state.tick).into_iter().filter(|p| p.zone == Zone::Bloom).collect();
    let mut rain = world.state.conditions.food * RAIN * season;
    while rain > 0.0 {
        if world.rng.next() < rain {
            let (x, y) = if !blooms.is_empty() && world.rng.next() < 0.55 {
                let p = blooms[world.rng.int(blooms.len())];
                let a = world.rng.next() * TAU;
                let d = world.rng.next() * p.r * 0.8;
                (p.x + a.cos() * d, p.y + a.sin() * d)
            } else { world.random_point() };
            let (dx, dy) = (x - WIDTH / 2.0, y - HEIGHT / 2.0);
            if dx * dx + dy * dy < RADIUS * RADIUS { world.add_mote(x, y, 14.0); }
        }
        rain -= 1.0;
    }
    let World { state, rng, .. } = world;
    let State { motes, walls, currents, .. } = state;
    for m in motes.iter_mut() {
        m.age += 1.0;
        drift(currents, m.x, m.y, &mut m.vx, &mut m.vy);
        m.x += m.vx; m.y += m.vy; m.vx *= 0.985; m.vy *= 0.985;
        m.vx += rng.signed() * 0.02; m.vy += rng.signed() * 0.02;
        contain(walls, &mut m.x, &mut m.y, &mut m.vx, &mut m.vy, 2.0);
    }
    motes.retain(|m| m.energy > 0.0 && m.age < 4000.0);
}
