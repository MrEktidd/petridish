use crate::systems::*;
use crate::world::{Near, NearMote, World};
use std::collections::{BTreeMap, HashSet};

/// The tick pipeline. New mechanics are new systems added to this list.
const SYSTEMS: [fn(&mut World); 5] = [environment::run, behaviour::run, interaction::run, virus::run, life::run];

fn index(world: &mut World) {
    let World { state, cell_grid, mote_grid, .. } = world;
    cell_grid.fill(state.cells.iter().enumerate().map(|(i, c)| (c.x, c.y,
        Near { i: i as u32, x: c.x, y: c.y, size: c.genome.size, species: c.species, armed: c.traits.armed })));
    mote_grid.fill(state.motes.iter().enumerate().map(|(i, m)| (m.x, m.y, NearMote { i: i as u32, x: m.x, y: m.y })));
}

pub fn step(world: &mut World) {
    world.state.tick += 1;
    for (n, system) in SYSTEMS.iter().enumerate() {
        // Food moves and expires in the first system; index after it so slots stay valid.
        if n == 1 { index(world); }
        system(world);
    }
    if world.state.tick % 60 == 0 { record(world); }
    world.state.rng = world.rng.0;
}

fn push(list: &mut Vec<u32>, v: u32) { list.push(v); if list.len() > 240 { list.remove(0); } }

fn record(world: &mut World) {
    let s = &mut world.state;
    push(&mut s.history.cells, s.cells.len() as u32);
    push(&mut s.history.motes, s.motes.len() as u32);
    push(&mut s.history.virions, s.virions.len() as u32);
    for sp in s.species.iter_mut().filter(|sp| sp.died.is_none()) { let n = sp.count; push(&mut sp.history, n); }
    let mut counts: BTreeMap<u32, u32> = BTreeMap::new();
    for v in &s.virions { *counts.entry(v.strain).or_default() += 1; }
    for c in &s.cells { if let Some(i) = c.infection { *counts.entry(i.strain).or_default() += 1; } }
    for st in &mut s.strains { st.count = counts.get(&st.id).copied().unwrap_or(0); }
    s.strains.retain(|st| st.count > 0);
    // Keep the family tree bounded: forget short-lived dead branches.
    if s.species.len() > 400 {
        let parents: HashSet<u32> = s.species.iter().map(|x| x.parent).collect();
        s.species.retain(|x| x.died.is_none() || x.total > 4 || parents.contains(&x.id));
        world.index_species();
    }
}
