//! What the interface is shown: a sprite buffer for the GPU and a small summary.
use crate::genome::{max_health, part_def, Kind};
use crate::regions::{climate, patches};
use crate::world::World;
use crate::brain::{INPUTS, OUTPUTS};
use crate::scent::{CELL, SIDE};
use crate::systems::behaviour::urges;
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

/// Floats per drawn thing; must match STRIDE in `src/protocol.ts`.
const STRIDE: usize = 8;

pub fn frame(world: &World, out: &mut Vec<f32>, trails: bool) {
    let s = &world.state;
    out.clear();
    let mut put = |x: f32, y: f32, r: f32, rot: f32, hue: f32, shape: f32, light: f32, seed: f32| {
        out.extend_from_slice(&[x, y, r, rot, hue, shape, light, seed]);
    };
    if trails {
        for (i, &v) in s.scent.iter().enumerate() {
            if v < 7 { continue; }
            let (channel, at) = (i / (SIDE * SIDE), i % (SIDE * SIDE));
            let (x, y) = ((at % SIDE) as f32 * CELL + CELL / 2.0, (at / SIDE) as f32 * CELL + CELL / 2.0);
            put(x, y, 40.0, 0.0, if channel == 0 { 0.45 } else { 0.0 }, 12.0, (v as f32 / 45.0).min(1.0), 0.0);
        }
    }
    for w in &s.walls { put(w.x, w.y, w.r, 0.0, 0.6, 10.0, 0.5, 0.0); }
    for c in &s.currents { put(c.x, c.y, 34.0, c.dy.atan2(c.dx), 0.55, 11.0, 0.5, 0.0); }
    for m in &s.motes { put(m.x, m.y, 1.6 + m.energy.sqrt() * 0.45, 0.0, 0.22, 8.0, 0.7, 0.0); }
    let hues: HashMap<u32, f32> = s.strains.iter().map(|x| (x.id, x.hue)).collect();
    for c in &s.cells {
        let g = &c.genome;
        let light = if c.infection.is_some() { 1.4 } else { 0.55 + (c.energy.max(0.0) / 250.0).min(0.45) };
        put(c.x, c.y, g.size, c.heading, g.hue, 0.0, light, 0.0);
        for p in &g.parts {
            let a = c.heading + p.angle;
            let inside = matches!(p.kind, Kind::Lumen | Kind::Toxin);
            let long = matches!(p.kind, Kind::Flagellum | Kind::Spike);
            let size = g.size * p.size * if long { 0.95 } else if p.kind == Kind::Membrane { 0.7 } else { 0.45 };
            let d = if inside { g.size * 0.45 } else if long { g.size + size * 0.85 } else { g.size * 0.92 };
            let hue = match p.kind { Kind::Lumen => 0.3, Kind::Toxin => 0.78, _ => g.hue };
            let (rot, seed) = if long { (a, (c.id % 100) as f32) } else { (a + (c.id % 7) as f32, 0.0) };
            let (sin, cos) = a.sin_cos();
            put(c.x + cos * d, c.y + sin * d, size, rot, hue, part_def(p.kind).shape, light, seed);
        }
    }
    for v in &s.virions { put(v.x, v.y, 3.2, v.age * 0.05, hues.get(&v.strain).copied().unwrap_or(0.0), 9.0, 1.0, 0.0); }
    debug_assert_eq!(out.len() % STRIDE, 0);
}

/// Average urges of the living when fed, unhurt and alone: what evolution has taught them.
fn temperament(world: &World) -> [f32; OUTPUTS] {
    let mut sum = [0.0; OUTPUTS];
    let cells = &world.state.cells;
    let step = (cells.len() / 600).max(1);
    let mut n = 0.0;
    for c in cells.iter().step_by(step) {
        let g = urges(&c.genome, &[0.0; INPUTS]).gains;
        for (s, v) in sum.iter_mut().zip(g) { *s += v; }
        n += 1.0;
    }
    sum.map(|s| if n > 0.0 { s / n } else { 0.0 })
}

pub fn summary(world: &World, selected: u32) -> Value {
    let s = &world.state;
    let mut living: Vec<_> = s.species.iter().filter(|x| x.died.is_none()).collect();
    living.sort_by(|a, b| b.count.cmp(&a.count));
    let total_living = living.len();
    living.truncate(40);
    let chosen = s.cells.iter().find(|c| c.id == selected).map(|c| {
        let mut v = serde_json::to_value(c).unwrap_or(Value::Null);
        v["speciesName"] = json!(s.species[world.species_at[&c.species]].name);
        v["urges"] = json!(urges(&c.genome, &[0.0; INPUTS]).gains);
        v["maxHealth"] = json!(max_health(&c.genome, &c.traits));
        v["temperature"] = json!(climate(&patches(&s.regions, s.tick), s.conditions.heat, c.x, c.y).0);
        v
    });
    // The family tree: the biggest living species and everyone they descend from.
    let mut keep: HashSet<u32> = HashSet::new();
    for x in living.iter().take(16) {
        let mut id = x.id;
        while let Some(&i) = world.species_at.get(&id) {
            if !keep.insert(id) { break; }
            id = s.species[i].parent;
        }
    }
    let tree: Vec<Value> = s.species.iter().filter(|x| keep.contains(&x.id)).map(|x| json!({
        "id": x.id, "name": x.name, "parent": x.parent, "born": x.born, "died": x.died,
        "hue": x.founder.hue, "count": x.count,
    })).collect();
    let regions: Vec<Value> = patches(&s.regions, s.tick).iter()
        .map(|p| json!({"zone": p.zone, "x": p.x, "y": p.y, "r": p.r})).collect();
    json!({
        "tree": tree, "regions": regions, "temperament": temperament(world),
        "tick": s.tick, "cells": s.cells.len(), "motes": s.motes.len(), "virions": s.virions.len(),
        "births": s.births, "deaths": s.deaths, "conditions": s.conditions, "species": living,
        "living": total_living, "extinct": s.species.len() - total_living, "strains": s.strains,
        "history": s.history, "selected": chosen,
    })
}
