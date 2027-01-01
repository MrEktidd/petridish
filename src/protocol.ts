/**
 * The only contract between simulation and interface. A core written in another
 * language (Rust/WASM, say) just has to speak these messages.
 */
import type {Genome} from './sim/genome.ts';
import type {ToolUse} from './sim/tools.ts';
import type {Cell, Conditions, Species, Strain, WorldState, Zone} from './sim/state.ts';

/** What the brain's outputs steer, in order. */
export const URGES = ['Food', 'Prey', 'Danger', 'Own kind', 'Grazer scent', 'Hunter scent', 'Effort'];

/** Floats per drawn thing: x, y, radius, rotation, hue, shape, brightness, spare. */
export const STRIDE = 8;

export type ToSim =
  | {type: 'new'; seed: number}
  | {type: 'load'; state: WorldState}
  | {type: 'speed'; speed: number}
  | {type: 'conditions'; conditions: Partial<Conditions>}
  | {type: 'tool'; use: ToolUse}
  | {type: 'pick'; x: number; y: number}
  | {type: 'select'; id: number}
  | {type: 'release'; genome: Genome; x: number; y: number; count: number}
  | {type: 'edit'; id: number; genome: Genome}
  | {type: 'trails'; on: boolean}
  | {type: 'snapshot'}
  | {type: 'ready'};          // interface finished drawing; send the next frame

export interface Summary {
  tick: number; speed: number; cells: number; motes: number; virions: number; births: number; deaths: number;
  conditions: Conditions;
  species: Species[];        // the 40 largest living
  living: number;
  extinct: number;
  strains: Strain[];
  history: WorldState['history'];
  selected: (Cell & {speciesName: string; maxHealth: number; temperature: number; urges: number[]}) | null;
  temperament: number[];      // see URGES
  tree: {id: number; name: string; parent: number; born: number; died: number | null; hue: number; count: number}[];
  regions: {zone: Zone; x: number; y: number; r: number}[];
}

export type FromSim =
  | {type: 'frame'; sprites: Float32Array; count: number; selected: {x: number; y: number; r: number} | null; summary: Summary | null}
  | {type: 'snapshot'; state: WorldState};
