//! Viruses: infection, bursts, mutation and carrying body parts between species.
use crate::genome::{ring_distance, traits, wrap01, Part, MAX_PARTS};
use crate::names;
use crate::state::*;
use crate::systems::environment::{contain, drift};
use crate::world::World;
use std::collections::BTreeMap;

const MATCH: f32 = 0.14;
const INCUBATION: f32 = 260.0;

pub fn add_strain(world: &mut World, key: f32, hue: f32, cargo: Option<Part>) -> u32 {
    let id = world.id();
    let name = names::strain(&mut world.rng);
    world.state.strains.push(Strain { id, name, key, hue, cargo, infections: 0, count: 0 });
    id
}

pub fn scatter(world: &mut World, strain: u32, x: f32, y: f32, spread: f32, count: usize) {
    for _ in 0..count {
        if world.state.virions.len() >= MAX_VIRIONS { return; }
        let (dx, dy) = (world.rng.signed() * spread, world.rng.signed() * spread);
        world.state.virions.push(Virion { x: x + dx, y: y + dy, strain, age: 0.0 });
    }
}

/// A burst releases copies, sometimes mutated or carrying a stolen body part.
fn burst(world: &mut World, i: usize, strain: &Strain) {
    let mut next = strain.id;
    if world.rng.next() < 0.08 && world.state.strains.len() < 60 {
        let parts = &world.state.cells[i].genome.parts;
        let stolen = if parts.is_empty() { None } else { Some(parts[world.rng.int(parts.len())]) };
        let key = wrap01(strain.key + world.rng.signed() * 0.12);
        let hue = wrap01(strain.hue + world.rng.signed() * 0.08);
        let cargo = if world.rng.next() < 0.5 { stolen } else { strain.cargo };
        next = add_strain(world, key, hue, cargo);
    }
    let c = &world.state.cells[i];
    let (x, y, copies) = (c.x, c.y, 3 + (c.genome.size / 4.0) as usize);
    scatter(world, next, x, y, 20.0, copies);
}

/// A species that takes over invites disease, so one winner cannot erase the rest.
fn outbreak(world: &mut World) {
    let State { cells, tick, .. } = &world.state;
    if tick % 600 != 0 || cells.len() < 800 { return; }
    let mut counts = BTreeMap::new();
    for c in cells { *counts.entry(c.species).or_insert(0usize) += 1; }
    let Some((&id, &count)) = counts.iter().max_by_key(|(_, &n)| n) else { return };
    if (count as f32) < cells.len() as f32 * 0.4 { return; }
    let hosts: Vec<(f32, f32, f32)> = cells.iter().filter(|c| c.species == id).map(|c| (c.x, c.y, c.genome.immunity)).collect();
    let first = hosts[world.rng.int(hosts.len())];
    let hue = world.rng.next();
    let strain = add_strain(world, first.2, hue, None);
    // Several outbreak sites, so it cannot be outrun.
    for _ in 0..12 {
        let h = hosts[world.rng.int(hosts.len())];
        scatter(world, strain, h.0, h.1, 30.0, 12);
    }
}

pub fn run(world: &mut World) {
    outbreak(world);
    let virions = std::mem::take(&mut world.state.virions);
    let at: BTreeMap<u32, usize> = world.state.strains.iter().enumerate().map(|(i, s)| (s.id, i)).collect();
    let mut keep = Vec::with_capacity(virions.len());
    for mut v in virions {
        let Some(&si) = at.get(&v.strain) else { continue };
        let (mut vx, mut vy) = (world.rng.signed() * 1.4, world.rng.signed() * 1.4);
        drift(&world.state.currents, v.x, v.y, &mut vx, &mut vy);
        v.x += vx; v.y += vy;
        contain(&world.state.walls, &mut v.x, &mut v.y, &mut vx, &mut vy, 1.0);
        v.age += 1.0;
        let key = world.state.strains[si].key;
        let mut host = None;
        let cells = &world.state.cells;
        world.cell_grid.near(v.x, v.y, 20.0, |n| {
            if host.is_some() { return; }
            let (dx, dy) = (n.x - v.x, n.y - v.y);
            if dx * dx + dy * dy > (n.size + 3.0) * (n.size + 3.0) { return; }
            let c = &cells[n.i as usize];
            if c.infection.is_none() && ring_distance(c.genome.immunity, key) <= MATCH { host = Some(n.i as usize); }
        });
        match host {
            Some(i) => {
                let strain = &mut world.state.strains[si];
                strain.infections += 1;
                let cargo = strain.cargo;
                let c = &mut world.state.cells[i];
                c.infection = Some(Infection { strain: v.strain, clock: INCUBATION });
                // Horizontal gene transfer: the host may keep what the virus carried.
                if let Some(part) = cargo {
                    if c.genome.parts.len() < MAX_PARTS && world.rng.next() < 0.2 {
                        c.genome.parts.push(part);
                        c.traits = traits(&c.genome);
                    }
                }
            }
            None => if v.age < 380.0 { keep.push(v) },
        }
    }
    world.state.virions = keep;
    for i in 0..world.state.cells.len() {
        let c = &mut world.state.cells[i];
        let Some(mut inf) = c.infection else { continue };
        c.energy -= 0.05;
        inf.clock -= 1.0;
        c.infection = Some(inf);
        if inf.clock > 0.0 { continue; }
        let strain = world.state.strains.iter().find(|s| s.id == inf.strain).cloned();
        // Some hosts fight it off; the rest burst.
        match strain {
            Some(s) if world.rng.next() < 0.75 => { burst(world, i, &s); world.state.cells[i].health = 0.0; }
            _ => world.state.cells[i].infection = None,
        }
    }
}
