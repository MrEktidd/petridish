use crate::brain;
use crate::rng::Rng;
use serde::{Deserialize, Serialize};
use std::f32::consts::PI;
use std::sync::OnceLock;

pub const MAX_PARTS: usize = 8;

#[derive(Clone, Copy, PartialEq, Debug, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind { Flagellum, Mouth, Spike, Lumen, Toxin, Membrane, Eye }
pub const KINDS: [Kind; 7] = [Kind::Flagellum, Kind::Mouth, Kind::Spike, Kind::Lumen, Kind::Toxin, Kind::Membrane, Kind::Eye];

#[derive(Deserialize)]
pub struct PartDef { pub id: Kind, pub shape: f32, pub upkeep: f32 }

/// Shared with the interface, so a part's numbers live in one place.
pub fn part_def(kind: Kind) -> &'static PartDef {
    static TABLE: OnceLock<Vec<PartDef>> = OnceLock::new();
    let table = TABLE.get_or_init(|| serde_json::from_str(include_str!("../../src/sim/parts.json")).expect("parts.json"));
    table.iter().find(|p| p.id == kind).expect("every kind is listed")
}

#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Part { pub kind: Kind, pub angle: f32, pub size: f32 }

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Genome {
    pub size: f32,
    pub hue: f32,
    pub parts: Vec<Part>,
    pub seek_food: f32,
    pub seek_prey: f32,
    pub flee: f32,
    pub wander: f32,
    pub split_at: f32,
    pub immunity: f32,
    /// Temperature it is built for. Negative means "not recorded" (old saves).
    #[serde(default = "unset")]
    pub thermal: f32,
    /// 0 digests motes, 1 digests flesh.
    #[serde(default = "unset")]
    pub diet: f32,
    #[serde(default)]
    pub brain: Vec<i8>,
}

fn unset() -> f32 { -1.0 }

/// Fill in genes that older saves and shared creatures do not carry.
pub fn complete(g: &mut Genome) {
    if g.brain.len() != brain::WEIGHTS { g.brain = vec![0; brain::WEIGHTS]; }
    if g.thermal < 0.0 { g.thermal = 0.5; }
    if g.diet < 0.0 {
        let has = |k| g.parts.iter().any(|p| p.kind == k);
        g.diet = if has(Kind::Spike) { 0.8 } else if has(Kind::Mouth) { 0.35 } else { 0.1 };
    }
}

pub fn wrap01(v: f32) -> f32 { v - v.floor() }
pub fn ring_distance(a: f32, b: f32) -> f32 { let d = (a - b).abs(); d.min(1.0 - d) }

pub fn random_part(rng: &mut Rng, kind: Kind) -> Part {
    Part { kind, angle: rng.signed() * PI, size: rng.range(0.7, 1.3) }
}
fn any_kind(rng: &mut Rng) -> Kind { KINDS[rng.int(KINDS.len())] }

pub fn founder(rng: &mut Rng, kinds: &[Kind], hue: f32) -> Genome {
    let size = rng.range(5.0, 8.0);
    let parts = kinds.iter().map(|&kind| {
        let mut p = random_part(rng, kind);
        if kind == Kind::Flagellum { p.angle = PI + rng.signed() * 0.3; }
        if kind == Kind::Mouth { p.angle = rng.signed() * 0.2; }
        p
    }).collect();
    Genome {
        size, hue, parts,
        seek_food: rng.range(0.3, 1.0), seek_prey: rng.range(-0.2, 0.6), flee: rng.range(0.0, 0.8),
        wander: rng.range(0.2, 0.8), split_at: rng.range(1.6, 2.4), immunity: rng.next(),
        thermal: 0.5, diet: if kinds.contains(&Kind::Spike) { 0.85 } else { rng.range(0.05, 0.35) },
        brain: brain::random(rng),
    }
}

pub fn mutate(parent: &Genome, rng: &mut Rng, k: f32) -> Genome {
    let mut g = parent.clone();
    let nudge = |rng: &mut Rng, v: f32, s: f32, a: f32, b: f32| (v + rng.signed() * s * k).clamp(a, b);
    g.size = nudge(rng, g.size, 0.35, 3.5, 16.0);
    g.hue = wrap01(g.hue + rng.signed() * 0.012 * k);
    g.seek_food = nudge(rng, g.seek_food, 0.08, -1.0, 1.0);
    g.seek_prey = nudge(rng, g.seek_prey, 0.08, -1.0, 1.0);
    g.flee = nudge(rng, g.flee, 0.08, -1.0, 1.0);
    g.wander = nudge(rng, g.wander, 0.05, 0.0, 1.0);
    g.split_at = nudge(rng, g.split_at, 0.08, 1.3, 3.5);
    g.immunity = wrap01(g.immunity + rng.signed() * 0.03 * k);
    g.thermal = nudge(rng, g.thermal, 0.04, 0.0, 1.0);
    g.diet = nudge(rng, g.diet, 0.05, 0.0, 1.0);
    brain::mutate(&mut g.brain, rng, k);
    for p in &mut g.parts {
        p.angle += rng.signed() * 0.12 * k;
        p.size = nudge(rng, p.size, 0.06, 0.5, 1.8);
    }
    // Rare structural changes are where new body plans come from.
    if rng.next() < 0.05 * k && g.parts.len() < MAX_PARTS { let kind = any_kind(rng); g.parts.push(random_part(rng, kind)); }
    if rng.next() < 0.04 * k && !g.parts.is_empty() { let i = rng.int(g.parts.len()); g.parts.remove(i); }
    if rng.next() < 0.02 * k && !g.parts.is_empty() { let i = rng.int(g.parts.len()); g.parts[i].kind = any_kind(rng); }
    g
}

/// Roughly 0 for siblings, above 1 for clearly different creatures.
pub fn distance(a: &Genome, b: &Genome) -> f32 {
    let mut d = (a.size - b.size).abs() / 6.0 + ring_distance(a.hue, b.hue) * 3.0
        + (a.thermal - b.thermal).abs() * 1.5 + (a.diet - b.diet).abs() * 1.2
        + ((a.seek_food - b.seek_food).abs() + (a.seek_prey - b.seek_prey).abs() + (a.flee - b.flee).abs()) / 4.0;
    for kind in KINDS {
        let n = |g: &Genome| g.parts.iter().filter(|p| p.kind == kind).count() as f32;
        d += (n(a) - n(b)).abs() * 0.45;
    }
    d
}

/// What a body does, worked out once per genome instead of every tick.
#[derive(Clone, Copy, Default)]
pub struct Traits {
    pub lumen: f32, pub mouth: f32, pub membrane: f32, pub toxin: f32, pub eye: f32,
    pub thrust: f32, pub torque: f32, pub upkeep: f32, pub armed: bool, pub touches: bool,
}

pub fn traits(g: &Genome) -> Traits {
    let mut t = Traits { thrust: 0.012, ..Traits::default() };
    let mut parts = 0.0;
    for p in &g.parts {
        parts += part_def(p.kind).upkeep * p.size;
        match p.kind {
            Kind::Lumen => t.lumen += p.size,
            Kind::Mouth => { t.mouth += p.size; t.armed = true; t.touches = true; }
            Kind::Membrane => t.membrane += p.size,
            Kind::Toxin => { t.toxin += p.size; t.armed = true; t.touches = true; }
            Kind::Spike => { t.armed = true; t.touches = true; }
            Kind::Eye => t.eye += p.size,
            Kind::Flagellum => {
                // Lashes push from where they sit, so lopsided bodies curve.
                t.thrust += -p.angle.cos() * p.size * 0.11 + p.size * 0.02;
                t.torque += p.angle.sin() * p.size * 0.004;
            }
        }
    }
    t.upkeep = (g.size * g.size * 0.0016 + parts * 0.22) * 0.22;
    t
}

pub fn body_cost(g: &Genome) -> f32 { g.size * g.size * 0.9 + g.parts.len() as f32 * 8.0 }
pub fn max_health(g: &Genome, t: &Traits) -> f32 { 10.0 + g.size * g.size * 0.6 + t.membrane * 25.0 }
