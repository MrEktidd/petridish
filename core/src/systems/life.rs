//! Division, speciation and death.
use crate::genome::{body_cost, distance, mutate};
use crate::state::*;
use crate::world::World;
use std::f32::consts::FRAC_PI_2;

const SPECIATION: f32 = 1.25;

fn divide(world: &mut World, i: usize) {
    let strength = world.state.conditions.mutation;
    let child = mutate(&world.state.cells[i].genome, &mut world.rng, strength);
    let parent = world.state.cells[i].species;
    // Far enough from the founder of its line: a new species branches off.
    let split = distance(&child, &world.state.species[world.species_at[&parent]].founder) > SPECIATION;
    let species = if split { world.add_species(child.clone(), parent) } else { parent };
    let c = &mut world.state.cells[i];
    c.energy /= 2.0;
    let away = c.heading + FRAC_PI_2;
    let (x, y, e, g) = (c.x + away.cos() * c.genome.size, c.y + away.sin() * c.genome.size, c.energy, c.generation + 1);
    if world.add_cell(child, x, y, species, Some(e), g) {
        world.state.cells[i].children += 1;
        world.state.births += 1;
    }
}

fn die(world: &mut World, c: &Cell) {
    let tick = world.state.tick;
    let s = &mut world.state.species[world.species_at[&c.species]];
    s.count -= 1;
    if s.count == 0 { s.died = Some(tick); }
    world.state.deaths += 1;
    // Bodies return to the food web.
    let value = body_cost(&c.genome) * 0.45 + c.energy.max(0.0) * 0.3;
    let bits = (1.0 + (value / 22.0).floor()).min(6.0);
    for _ in 0..bits as usize {
        let (dx, dy) = (world.rng.signed() * c.genome.size, world.rng.signed() * c.genome.size);
        world.add_mote(c.x + dx, c.y + dy, value / bits);
    }
}

pub fn run(world: &mut World) {
    let cells = std::mem::take(&mut world.state.cells);
    let (alive, dead): (Vec<Cell>, Vec<Cell>) = cells.into_iter().partition(|c| c.health > 0.0);
    world.state.cells = alive;
    for c in &dead { die(world, c); }
    let n = world.state.cells.len();
    for i in 0..n {
        if world.state.cells.len() >= MAX_CELLS { break; }
        let c = &world.state.cells[i];
        if c.age > 90.0 && c.infection.is_none() && c.energy > body_cost(&c.genome) * c.genome.split_at { divide(world, i); }
    }
}
