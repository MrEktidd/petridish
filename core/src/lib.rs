//! The petri dish simulation. JavaScript talks to it through the few exports
//! below: JSON in for commands, JSON or a float buffer out.
mod brain;
mod genome;
mod names;
mod regions;
mod rng;
mod scent;
mod spatial;
mod state;
mod step;
mod systems;
mod tools;
mod view;
mod world;

use genome::Genome;
use serde::Deserialize;
use std::cell::RefCell;

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum Command {
    New { seed: u32 },
    Load { state: Box<state::State> },
    Conditions { conditions: serde_json::Value },
    Tool { r#use: tools::ToolUse },
    Pick { x: f32, y: f32 },
    Select { id: u32 },
    Release { genome: Genome, x: f32, y: f32, count: usize },
    Edit { id: u32, genome: Genome },
    Trails { on: bool },
}

struct Core { world: world::World, selected: u32, trails: bool, input: Vec<u8>, text: Vec<u8>, sprites: Vec<f32> }

thread_local! {
    static CORE: RefCell<Core> = RefCell::new(Core {
        world: world::create(1), selected: 0, trails: true, input: Vec::new(), text: Vec::new(), sprites: Vec::new(),
    });
}
fn with<T>(f: impl FnOnce(&mut Core) -> T) -> T { CORE.with(|c| f(&mut c.borrow_mut())) }

fn run(core: &mut Core, command: Command) -> bool {
    let w = &mut core.world;
    match command {
        Command::New { seed } => { core.world = world::create(seed); core.selected = 0; }
        Command::Load { state } => {
            // Reject saves that point at species which are not there.
            if !state.cells.iter().all(|c| state.species.iter().any(|s| s.id == c.species)) { return false; }
            core.world = world::World::new(*state);
            core.selected = 0;
        }
        Command::Conditions { conditions } => {
            let c = &mut w.state.conditions;
            let get = |k: &str, old: f32| conditions.get(k).and_then(|v| v.as_f64()).map_or(old, |v| v as f32);
            *c = state::Conditions { light: get("light", c.light), heat: get("heat", c.heat),
                food: get("food", c.food), mutation: get("mutation", c.mutation) };
        }
        Command::Tool { r#use } => tools::apply(w, &r#use, core.selected),
        Command::Pick { x, y } => {
            let mut best = 900.0;
            core.selected = 0;
            for c in &w.state.cells {
                let d = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y);
                if d < best + c.genome.size * c.genome.size { best = d; core.selected = c.id; }
            }
        }
        Command::Select { id } => core.selected = id,
        Command::Release { genome, x, y, count } => w.seed_colony(genome, x, y, count.min(100)),
        Command::Edit { id, genome } => tools::edit(w, id, genome),
        Command::Trails { on } => core.trails = on,
    }
    core.world.state.rng = core.world.rng.0;
    true
}

/// Reserve room for a command of `len` bytes and return where to write it.
#[no_mangle]
pub extern "C" fn input(len: usize) -> *mut u8 {
    with(|c| { c.input.clear(); c.input.resize(len, 0); c.input.as_mut_ptr() })
}
/// Run the command written to `input`. Returns 0 if it was not understood.
#[no_mangle]
pub extern "C" fn command() -> u32 {
    with(|c| match serde_json::from_slice(&c.input) { Ok(cmd) => run(c, cmd) as u32, Err(_) => 0 })
}
#[no_mangle]
pub extern "C" fn step() { with(|c| step::step(&mut c.world)) }

#[no_mangle]
pub extern "C" fn frame() -> usize { with(|c| { view::frame(&c.world, &mut c.sprites, c.trails); c.sprites.len() }) }
#[no_mangle]
pub extern "C" fn frame_ptr() -> *const f32 { with(|c| c.sprites.as_ptr()) }

#[no_mangle]
pub extern "C" fn summary() -> usize {
    with(|c| { c.text = view::summary(&c.world, c.selected).to_string().into_bytes(); c.text.len() })
}
#[no_mangle]
pub extern "C" fn snapshot() -> usize {
    with(|c| { c.text = serde_json::to_vec(&c.world.state).unwrap_or_default(); c.text.len() })
}
#[no_mangle]
pub extern "C" fn text_ptr() -> *const u8 { with(|c| c.text.as_ptr()) }

/// x, y and radius of the selected creature, or a zero radius if there is none.
#[no_mangle]
pub extern "C" fn selected(axis: u32) -> f32 {
    with(|c| c.world.state.cells.iter().find(|x| x.id == c.selected)
        .map_or(0.0, |x| [x.x, x.y, x.genome.size][axis.min(2) as usize]))
}
