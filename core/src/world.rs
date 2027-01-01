use crate::regions;
use crate::scent;
use crate::genome::{body_cost, complete, founder, max_health, traits, Genome, Kind};
use crate::names;
use crate::rng::Rng;
use crate::spatial::Grid;
use crate::state::*;
use std::collections::HashMap;
use std::f32::consts::{PI, TAU};

/// The slice of a creature its neighbours need.
#[derive(Clone, Copy, Default)]
pub struct Near { pub i: u32, pub x: f32, pub y: f32, pub size: f32, pub species: u32, pub armed: bool }
#[derive(Clone, Copy, Default)]
pub struct NearMote { pub i: u32, pub x: f32, pub y: f32 }

/// Runtime wrapper around the saveable state: indexes, lookups and spawning.
pub struct World {
    pub state: State,
    pub rng: Rng,
    pub cell_grid: Grid<Near>,
    pub mote_grid: Grid<NearMote>,
    pub species_at: HashMap<u32, usize>,
}

impl World {
    pub fn new(mut state: State) -> World {
        for c in &mut state.cells { complete(&mut c.genome); c.traits = traits(&c.genome); }
        for s in &mut state.species { complete(&mut s.founder); }
        if state.scent.len() != scent::empty().len() { state.scent = scent::empty(); }
        if state.regions.is_empty() { state.regions = regions::scatter(state.rng); }
        let mut w = World {
            rng: Rng(state.rng), state,
            cell_grid: Grid::new(WIDTH, HEIGHT, 48.0), mote_grid: Grid::new(WIDTH, HEIGHT, 48.0),
            species_at: HashMap::new(),
        };
        w.index_species();
        w
    }

    pub fn index_species(&mut self) {
        self.species_at = self.state.species.iter().enumerate().map(|(i, s)| (s.id, i)).collect();
    }
    pub fn id(&mut self) -> u32 { let id = self.state.next_id; self.state.next_id += 1; id }

    pub fn add_species(&mut self, founder: Genome, parent: u32) -> u32 {
        let id = self.id();
        let name = names::species(&mut self.rng);
        self.species_at.insert(id, self.state.species.len());
        self.state.species.push(Species { id, name, parent, born: self.state.tick, died: None, founder,
            count: 0, peak: 0, total: 0, history: Vec::new() });
        id
    }

    pub fn add_cell(&mut self, genome: Genome, x: f32, y: f32, species: u32, energy: Option<f32>, generation: u32) -> bool {
        if self.state.cells.len() >= MAX_CELLS { return false; }
        let t = traits(&genome);
        let id = self.id();
        let cell = Cell { id, species, x, y, vx: 0.0, vy: 0.0, heading: self.rng.signed() * PI, spin: 0.0,
            energy: energy.unwrap_or_else(|| body_cost(&genome) * 1.1), health: max_health(&genome, &t),
            age: 0.0, children: 0, generation, genome, effort: 1.0, infection: None, traits: t };
        self.state.cells.push(cell);
        let s = &mut self.state.species[self.species_at[&species]];
        s.count += 1; s.total += 1; s.died = None; s.peak = s.peak.max(s.count);
        true
    }

    pub fn add_mote(&mut self, x: f32, y: f32, energy: f32) {
        if self.state.motes.len() >= MAX_MOTES { return; }
        let (vx, vy) = (self.rng.signed() * 0.15, self.rng.signed() * 0.15);
        self.state.motes.push(Mote { x, y, vx, vy, energy, age: 0.0 });
    }

    pub fn random_point(&mut self) -> (f32, f32) {
        let a = self.rng.next() * TAU;
        let r = self.rng.next().sqrt() * RADIUS * 0.95;
        (WIDTH / 2.0 + a.cos() * r, HEIGHT / 2.0 + a.sin() * r)
    }

    pub fn seed_colony(&mut self, mut genome: Genome, x: f32, y: f32, count: usize) {
        complete(&mut genome);
        let species = self.add_species(genome.clone(), 0);
        for _ in 0..count {
            let (dx, dy) = (self.rng.signed() * 90.0, self.rng.signed() * 90.0);
            self.add_cell(genome.clone(), x + dx, y + dy, species, None, 0);
        }
    }
}

pub fn create(seed: u32) -> World {
    use Kind::*;
    let mut world = World::new(State {
        tick: 0, rng: seed, next_id: 1,
        conditions: Conditions { light: 0.6, heat: 0.5, food: 0.5, mutation: 1.0 },
        cells: vec![], motes: vec![], virions: vec![], walls: vec![], currents: vec![], species: vec![], strains: vec![],
        births: 0, deaths: 0, history: History::default(), regions: vec![], scent: vec![],
    });
    let starters: [(&[Kind], f32); 6] = [
        (&[Lumen, Lumen], 0.33),
        (&[Lumen, Flagellum, Membrane], 0.47),
        (&[Mouth, Flagellum, Eye], 0.56),
        (&[Mouth, Flagellum, Flagellum], 0.12),
        (&[Lumen, Toxin], 0.80),
        (&[Mouth, Spike, Flagellum, Eye], 0.96),
    ];
    for (i, (kinds, hue)) in starters.iter().enumerate() {
        let a = i as f32 / starters.len() as f32 * TAU;
        let mut g = founder(&mut world.rng, kinds, *hue);
        let (x, y) = (WIDTH / 2.0 + a.cos() * 1240.0, HEIGHT / 2.0 + a.sin() * 1240.0);
        // Each founder starts out suited to where it lands.
        g.thermal = regions::climate(&regions::patches(&world.state.regions, 0), world.state.conditions.heat, x, y).0;
        let count = if kinds.contains(&Spike) { 16 } else { 80 };
        world.seed_colony(g, x, y, count);
    }
    for _ in 0..5600 { let (x, y) = world.random_point(); world.add_mote(x, y, 14.0); }
    world.state.rng = world.rng.0;
    world
}
