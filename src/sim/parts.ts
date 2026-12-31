/** Body parts are listed once, in parts.json, which the Rust core reads too. */
import table from './parts.json' with {type: 'json'};

export type PartKind = 'flagellum' | 'mouth' | 'spike' | 'lumen' | 'toxin' | 'membrane' | 'eye';
export interface PartDef { id: PartKind; label: string; shape: number; upkeep: number; about: string }

export const PARTS = Object.fromEntries((table as PartDef[]).map(p => [p.id, p])) as Record<PartKind, PartDef>;
export const PART_KINDS = (table as PartDef[]).map(p => p.id);
export const MAX_PARTS = 8;
