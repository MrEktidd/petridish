//! What the player's hands can do to the dish.
use crate::genome::{complete, traits, Genome};
use crate::state::*;
use crate::systems::virus::{add_strain, scatter};
use crate::world::World;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct ToolUse { pub tool: String, pub x: f32, pub y: f32, pub dx: f32, pub dy: f32, pub radius: f32, pub start: bool }

pub fn apply(world: &mut World, t: &ToolUse, selected: u32) {
    let (cx, cy) = (t.x - WIDTH / 2.0, t.y - HEIGHT / 2.0);
    if cx * cx + cy * cy >= RADIUS * RADIUS { return; }
    let within = |x: f32, y: f32, r: f32| (x - t.x) * (x - t.x) + (y - t.y) * (y - t.y) < r * r;
    match t.tool.as_str() {
        "feed" => for _ in 0..6 {
            let (dx, dy) = (world.rng.signed() * t.radius * 0.7, world.rng.signed() * t.radius * 0.7);
            world.add_mote(t.x + dx, t.y + dy, 14.0);
        },
        "virus" if t.start => {
            // Tuned to whatever it is dropped on, so it always has a first host.
            let mut key = world.state.cells.iter().find(|c| within(c.x, c.y, t.radius)).map(|c| c.genome.immunity);
            if key.is_none() && !world.state.cells.is_empty() {
                let i = world.rng.int(world.state.cells.len());
                key = Some(world.state.cells[i].genome.immunity);
            }
            let key = key.unwrap_or_else(|| world.rng.next());
            let hue = world.rng.next();
            let strain = add_strain(world, key, hue, None);
            scatter(world, strain, t.x, t.y, t.radius, 40);
        }
        "toxin" => for c in &mut world.state.cells { if within(c.x, c.y, t.radius) { c.health -= 2.5; } },
        "wall" => {
            if world.state.walls.len() < MAX_WALLS && !world.state.walls.iter().any(|w| within(w.x, w.y, 14.0)) {
                world.state.walls.push(Wall { x: t.x, y: t.y, r: 18.0 });
            }
        }
        "current" => {
            let d = (t.dx * t.dx + t.dy * t.dy).sqrt();
            if d > 2.0 && world.state.currents.len() < MAX_CURRENTS && !world.state.currents.iter().any(|c| within(c.x, c.y, 60.0)) {
                world.state.currents.push(Current { x: t.x, y: t.y, dx: t.dx / d, dy: t.dy / d });
            }
        }
        "grab" => if let Some(c) = world.state.cells.iter_mut().find(|c| c.id == selected) {
            c.x = t.x; c.y = t.y; c.vx = 0.0; c.vy = 0.0;
        },
        "erase" => {
            world.state.walls.retain(|w| !within(w.x, w.y, t.radius));
            world.state.currents.retain(|c| !within(c.x, c.y, t.radius));
            for c in &mut world.state.cells { if within(c.x, c.y, t.radius) { c.health = 0.0; c.energy = 0.0; } }
        }
        _ => {}
    }
}

/// Rewrite one creature's genes in place.
pub fn edit(world: &mut World, id: u32, mut genome: Genome) {
    complete(&mut genome);
    if let Some(c) = world.state.cells.iter_mut().find(|c| c.id == id) {
        c.traits = traits(&genome);
        c.genome = genome;
    }
}
