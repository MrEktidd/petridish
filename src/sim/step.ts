import {record} from './stats.ts';
import {behaviour} from './systems/behaviour.ts';
import {environment} from './systems/environment.ts';
import {interaction} from './systems/interaction.ts';
import {life} from './systems/life.ts';
import {virus} from './systems/virus.ts';
import type {World} from './world.ts';

/** The tick pipeline. New mechanics are new systems added to this list. */
export const systems = [environment, behaviour, interaction, virus, life];

export function step(world: World) {
  world.state.tick++;
  world.moteGrid.fill(world.state.motes);
  world.cellGrid.fill(world.state.cells);
  for (const system of systems) system(world);
  if (world.state.tick % 60 === 0) record(world);
  world.state.rng = world.rng.state;
}
