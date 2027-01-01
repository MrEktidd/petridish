//! Each creature senses a few times a second; its instincts and brain decide where to go.
use crate::brain::{think, INPUTS, OUTPUTS};
use crate::genome::{body_cost, max_health, Genome};
use crate::regions::{climate, patches, Patch};
use crate::scent::{deposit, fade, gradient};
use crate::state::*;
use crate::systems::environment::{contain, drift};
use crate::world::World;

/// What a creature can sense, and what its instincts and brain make of it.
pub struct Urges { pub gains: [f32; OUTPUTS] }

pub fn urges(g: &Genome, senses: &[f32; INPUTS]) -> Urges {
    let mut gains = think(&g.brain, senses);
    gains[0] += g.seek_food;
    gains[1] += g.seek_prey;
    gains[2] -= g.flee;
    Urges { gains }
}

fn steer(world: &mut World, i: usize, patches: &[Patch]) {
    let c = &world.state.cells[i];
    let (x, y, size, species) = (c.x, c.y, c.genome.size, c.species);
    let range = 55.0 + size * 2.0 + c.traits.eye * 70.0;
    let limit = range * range;
    let (mut fx, mut fy, mut best) = (0.0, 0.0, limit);
    world.mote_grid.near(x, y, range, |m| {
        let (dx, dy) = (m.x - x, m.y - y);
        let d = dx * dx + dy * dy;
        if d < best { best = d; fx = dx; fy = dy; }
    });
    let (mut px, mut py, mut prey) = (0.0, 0.0, limit);
    let (mut tx, mut ty, mut threat) = (0.0, 0.0, limit);
    let (mut kx, mut ky, mut kin, mut crowd) = (0.0, 0.0, 0.0f32, 0.0f32);
    world.cell_grid.near(x, y, range, |o| {
        let (dx, dy) = (o.x - x, o.y - y);
        let d = dx * dx + dy * dy;
        if d > 0.0 && d < 40.0 * 40.0 { crowd += 1.0; }
        if o.species == species {
            if d > 0.0 && d < limit { kx += dx; ky += dy; kin += 1.0; }
            return;
        }
        if o.size < size * 1.1 && d < prey { prey = d; px = dx; py = dy; }
        if o.armed && o.size > size * 0.8 && d < threat { threat = d; tx = dx; ty = dy; }
    });
    let (temp, _) = climate(patches, world.state.conditions.heat, x, y);
    let closeness = |d: f32| (1.0 - d.sqrt() / range).max(0.0);
    let senses = [
        (1.0 - c.energy / (body_cost(&c.genome) * 2.0)).clamp(0.0, 1.0),
        (1.0 - c.health / max_health(&c.genome, &c.traits)).clamp(0.0, 1.0),
        (crowd / 8.0).min(1.0),
        ((temp - c.genome.thermal).abs() * 3.0).min(1.0),
        closeness(prey),
        closeness(threat),
    ];
    let Urges { gains } = urges(&c.genome, &senses);
    // Keep a little distance from the middle of a kin group, or they pile up.
    let (kx, ky) = if kin > 0.0 && (kx * kx + ky * ky).sqrt() / kin > size * 3.0 { (kx, ky) } else { (0.0, 0.0) };
    let field = &world.state.scent;
    let pulls = [(fx, fy), (px, py), (tx, ty), (kx, ky)];
    let (mut ax, mut ay) = (0.0f32, 0.0f32);
    for ((dx, dy), w) in pulls.into_iter().zip(gains) {
        let d = (dx * dx + dy * dy).sqrt();
        if d > 0.0 { ax += dx / d * w; ay += dy / d * w; }
    }
    // Smells are fainter evidence than something in plain sight.
    for channel in 0..2 {
        let (gx, gy) = gradient(field, channel, x, y);
        ax += gx * gains[4 + channel] * 0.7;
        ay += gy * gains[4 + channel] * 0.7;
    }
    let jitter = world.rng.signed();
    let c = &mut world.state.cells[i];
    c.effort = (1.0 + gains[6] * 0.5).clamp(0.25, 1.6);
    let want = if ax != 0.0 || ay != 0.0 { ay.atan2(ax) } else { c.heading };
    let turn = (want - c.heading).sin().atan2((want - c.heading).cos());
    c.spin += turn * 0.035 + jitter * c.genome.wander * 0.05;
}

pub fn run(world: &mut World) {
    fade(&mut world.state);
    let heat = world.state.conditions.heat;
    let patches = patches(&world.state.regions, world.state.tick);
    let tick = world.state.tick;
    for i in 0..world.state.cells.len() {
        if (tick + world.state.cells[i].id) % 8 == 0 { steer(world, i, &patches); }
        let State { cells, walls, currents, scent, .. } = &mut world.state;
        let c = &mut cells[i];
        let pace = 0.55 + climate(&patches, heat, c.x, c.y).0 * 0.9;
        let power = c.traits.thrust.max(0.0) * pace * c.effort * (7.0 / (c.genome.size + 2.0 + c.traits.membrane * 3.0));
        c.spin = c.spin * 0.86 + c.traits.torque;
        c.heading += c.spin;
        c.vx = c.vx * 0.9 + c.heading.cos() * power;
        c.vy = c.vy * 0.9 + c.heading.sin() * power;
        drift(currents, c.x, c.y, &mut c.vx, &mut c.vy);
        c.x += c.vx; c.y += c.vy;
        // Trying harder burns more.
        c.energy -= (c.effort - 1.0).max(0.0) * c.traits.upkeep * 0.6;
        if (tick + c.id) % 16 == 0 { deposit(scent, (c.genome.diet > 0.5) as usize, c.x, c.y); }
        contain(walls, &mut c.x, &mut c.y, &mut c.vx, &mut c.vy, c.genome.size);
    }
}
