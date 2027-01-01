use crate::genome::{Genome, Part, Traits};
use serde::{Deserialize, Serialize};

pub const WIDTH: f32 = 4800.0;
pub const HEIGHT: f32 = 4800.0;
pub const RADIUS: f32 = 2360.0;
pub const MAX_CELLS: usize = 12000;
pub const MAX_MOTES: usize = 16000;
pub const MAX_VIRIONS: usize = 6000;
pub const MAX_WALLS: usize = 1500;
pub const MAX_CURRENTS: usize = 200;

#[derive(Clone, Copy, Serialize, Deserialize)]
pub struct Infection { pub strain: u32, pub clock: f32 }

fn full_effort() -> f32 { 1.0 }

/// Field names match `src/sim/state.ts`; that file describes the save format.
#[derive(Clone, Serialize, Deserialize)]
pub struct Cell {
    pub id: u32, pub species: u32,
    pub x: f32, pub y: f32, pub vx: f32, pub vy: f32, pub heading: f32, pub spin: f32,
    pub energy: f32, pub health: f32, pub age: f32, pub children: u32, pub generation: u32,
    pub genome: Genome,
    #[serde(default = "full_effort")]
    pub effort: f32,
    pub infection: Option<Infection>,
    #[serde(skip)]
    pub traits: Traits,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Mote { pub x: f32, pub y: f32, pub vx: f32, pub vy: f32, pub energy: f32, pub age: f32 }
#[derive(Clone, Serialize, Deserialize)]
pub struct Virion { pub x: f32, pub y: f32, pub strain: u32, pub age: f32 }
#[derive(Clone, Serialize, Deserialize)]
pub struct Wall { pub x: f32, pub y: f32, pub r: f32 }
#[derive(Clone, Serialize, Deserialize)]
pub struct Current { pub x: f32, pub y: f32, pub dx: f32, pub dy: f32 }
#[derive(Clone, Serialize, Deserialize)]
pub struct Species {
    pub id: u32, pub name: String, pub parent: u32, pub born: u32, pub died: Option<u32>,
    pub founder: Genome, pub count: u32, pub peak: u32, pub total: u32, pub history: Vec<u32>,
}
#[derive(Clone, Serialize, Deserialize)]
pub struct Strain { pub id: u32, pub name: String, pub key: f32, pub hue: f32, pub cargo: Option<Part>, pub infections: u32, pub count: u32 }
#[derive(Clone, Serialize, Deserialize)]
pub struct Conditions { pub light: f32, pub heat: f32, pub food: f32, pub mutation: f32 }
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct History { pub cells: Vec<u32>, pub motes: Vec<u32>, pub virions: Vec<u32> }

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct State {
    pub tick: u32, pub rng: u32, pub next_id: u32,
    pub conditions: Conditions,
    pub cells: Vec<Cell>, pub motes: Vec<Mote>, pub virions: Vec<Virion>, pub walls: Vec<Wall>, pub currents: Vec<Current>,
    pub species: Vec<Species>, pub strains: Vec<Strain>,
    pub births: u32, pub deaths: u32,
    pub history: History,
    #[serde(default)]
    pub regions: Vec<crate::regions::Region>,
    #[serde(default)]
    pub scent: Vec<u8>,
}
