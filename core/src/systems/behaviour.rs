//! Each creature senses a few times a second and steers with its genome's weights.
use crate::regions::{climate, patches};
use crate::state::*;
use crate::systems::environment::{contain, drift};
use crate::world::World;

fn steer(world: &mut World, i: usize) {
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
    world.cell_grid.near(x, y, range, |o| {
        if o.species == species { return; }
        let (dx, dy) = (o.x - x, o.y - y);
        let d = dx * dx + dy * dy;
        if o.size < size * 1.1 && d < prey { prey = d; px = dx; py = dy; }
        if o.armed && o.size > size * 0.8 && d < threat { threat = d; tx = dx; ty = dy; }
    });
    let jitter = world.rng.signed();
    let c = &mut world.state.cells[i];
    let (mut ax, mut ay) = (0.0f32, 0.0f32);
    for (dx, dy, w) in [(fx, fy, c.genome.seek_food), (px, py, c.genome.seek_prey), (tx, ty, -c.genome.flee)] {
        let d = (dx * dx + dy * dy).sqrt();
        if d > 0.0 { ax += dx / d * w; ay += dy / d * w; }
    }
    let want = if ax != 0.0 || ay != 0.0 { ay.atan2(ax) } else { c.heading };
    let turn = (want - c.heading).sin().atan2((want - c.heading).cos());
    c.spin += turn * 0.035 + jitter * c.genome.wander * 0.05;
}

pub fn run(world: &mut World) {
    let heat = world.state.conditions.heat;
    let patches = patches(&world.state.regions, world.state.tick);
    let tick = world.state.tick;
    for i in 0..world.state.cells.len() {
        if (tick + world.state.cells[i].id) % 8 == 0 { steer(world, i); }
        let State { cells, walls, currents, .. } = &mut world.state;
        let c = &mut cells[i];
        let pace = 0.55 + climate(&patches, heat, c.x, c.y).0 * 0.9;
        let power = c.traits.thrust.max(0.0) * pace * (7.0 / (c.genome.size + 2.0 + c.traits.membrane * 3.0));
        c.spin = c.spin * 0.86 + c.traits.torque;
        c.heading += c.spin;
        c.vx = c.vx * 0.9 + c.heading.cos() * power;
        c.vy = c.vy * 0.9 + c.heading.sin() * power;
        drift(currents, c.x, c.y, &mut c.vx, &mut c.vy);
        c.x += c.vx; c.y += c.vy;
        contain(walls, &mut c.x, &mut c.y, &mut c.vx, &mut c.vy, c.genome.size);
    }
}
