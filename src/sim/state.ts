import type {Genome, Part} from './genome.ts';

export const WIDTH = 2400, HEIGHT = 2400;
export const RADIUS = 1180;           // the round dish
export const MAX_CELLS = 3000, MAX_MOTES = 4000, MAX_VIRIONS = 2500, MAX_WALLS = 600, MAX_CURRENTS = 80;

export interface Cell {
  id: number; species: number;
  x: number; y: number; vx: number; vy: number; heading: number; spin: number;
  energy: number; health: number; age: number; children: number; generation: number;
  genome: Genome;
  infection: {strain: number; clock: number} | null;
}
export interface Mote { x: number; y: number; vx: number; vy: number; energy: number; age: number }
export interface Virion { x: number; y: number; strain: number; age: number }
export interface Wall { x: number; y: number; r: number }
export interface Current { x: number; y: number; dx: number; dy: number }
export interface Species {
  id: number; name: string; parent: number; born: number; died: number | null;
  founder: Genome; count: number; peak: number; total: number; history: number[];
}
export interface Strain { id: number; name: string; key: number; hue: number; cargo: Part | null; infections: number; count: number }
export interface Conditions { light: number; heat: number; food: number; mutation: number }

export interface WorldState {
  tick: number; rng: number; nextId: number;
  conditions: Conditions;
  cells: Cell[]; motes: Mote[]; virions: Virion[]; walls: Wall[]; currents: Current[];
  species: Species[]; strains: Strain[];
  births: number; deaths: number;
  history: {cells: number[]; motes: number[]; virions: number[]};
}
