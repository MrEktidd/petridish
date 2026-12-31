//! Touching, biting, eating, sunlight and the cost of staying alive.
use crate::genome::{body_cost, max_health, Kind};
use crate::regions::{climate, patches};
use crate::state::*;
use crate::world::{Near, World};

const REACH: f32 = 26.0;
const SUNLIGHT: f32 = 0.095;
pub const COMFORT: f32 = 0.09;

pub fn run(world: &mut World) {
    let World { state, cell_grid, mote_grid, .. } = world;
    let State { cells, motes, conditions, regions, tick, .. } = state;
    let patches = patches(regions, *tick);
    let mut touching: Vec<(Near, f32, f32, f32)> = Vec::with_capacity(64);
    for i in 0..cells.len() {
        let (x, y, r, species) = { let c = &cells[i]; (c.x, c.y, c.genome.size, c.species) };
        let mut crowd = 0.0f32;
        touching.clear();
        cell_grid.near(x, y, r + REACH, |o| {
            if o.i as usize == i { return; }
            let (dx, dy) = (o.x - x, o.y - y);
            let d2 = dx * dx + dy * dy;
            if d2 < REACH * REACH { crowd += 1.0; }
            let range = r + o.size + 4.0;
            if d2 < range * range { touching.push((*o, dx, dy, d2.sqrt().max(0.01))); }
        });
        for &(o, dx, dy, d) in &touching {
            let overlap = r + o.size - d;
            if overlap > 0.0 {
                let push = overlap * 0.04;
                cells[i].vx -= dx / d * push; cells[i].vy -= dy / d * push;
            }
            if o.species == species || !cells[i].traits.touches { continue; }
            let armour = 1.0 / (1.0 + cells[o.i as usize].traits.membrane * 0.8);
            let (mut hurt, mut gain) = (0.0, 0.0);
            let c = &cells[i];
            // Flesh feeds a body built to digest it.
            let flesh = 0.2 + c.genome.diet * 1.3;
            let toward = dy.atan2(dx) - c.heading;
            for p in &c.genome.parts {
                let faces = || (toward - p.angle).cos() > 0.55;
                match p.kind {
                    Kind::Toxin => hurt += 0.22 * p.size * armour,
                    Kind::Spike if d < r + o.size + 5.0 * p.size && faces() => {
                        let hit = 0.8 * p.size * armour; hurt += hit; gain += hit * 0.35 * flesh;
                    }
                    Kind::Mouth if o.size < r * 1.15 && faces() => {
                        let bite = 0.55 * p.size * armour; hurt += bite; gain += bite * 0.8 * flesh;
                    }
                    _ => {}
                }
            }
            cells[o.i as usize].health -= hurt;
            cells[i].energy += gain;
        }
        let c = &mut cells[i];
        let reach = r + 3.0 + c.traits.mouth * 3.0;
        let taste = if c.traits.mouth > 0.0 { 1.0 } else { 0.55 } * (1.0 - c.genome.diet * 0.8);
        mote_grid.near(x, y, reach, |n| {
            let (dx, dy) = (n.x - x, n.y - y);
            if dx * dx + dy * dy > reach * reach { return; }
            let m = &mut motes[n.i as usize];
            if m.energy > 0.0 { c.energy += m.energy * taste; m.energy = 0.0; }
        });
        let (temp, light) = climate(&patches, conditions.heat, c.x, c.y);
        if c.traits.lumen > 0.0 {
            c.energy += c.traits.lumen * conditions.light * light * SUNLIGHT / (1.0 + crowd * 0.7);
        }
        // Living away from the temperature you are built for costs extra.
        let strain = ((temp - c.genome.thermal).abs() - COMFORT).max(0.0);
        c.energy -= c.traits.upkeep * (0.5 + temp) * (1.0 + strain * 6.0);
        c.age += 1.0;
        if c.energy <= 0.0 { c.health -= 0.5; }
        else if c.health < max_health(&c.genome, &c.traits) { c.health += 0.04; }
        if c.age > 5000.0 + r * 250.0 { c.health -= 0.3; }
        c.energy = c.energy.min(body_cost(&c.genome) * 4.0);
    }
}
