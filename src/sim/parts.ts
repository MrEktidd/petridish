/**
 * Every body part is one entry here. Systems read the numbers, the renderer
 * reads `shape`, the UI reads the text. Add an entry to add a part.
 */
export type PartKind = 'flagellum' | 'mouth' | 'spike' | 'lumen' | 'toxin' | 'membrane' | 'eye';

export interface PartDef { id: PartKind; label: string; shape: number; upkeep: number; about: string }

export const PARTS: Record<PartKind, PartDef> = {
  flagellum: {id: 'flagellum', label: 'Lash', shape: 1, upkeep: 0.10, about: 'Pushes from where it grows. Off-centre lashes make the body turn.'},
  mouth:     {id: 'mouth',     label: 'Maw', shape: 2, upkeep: 0.08, about: 'Swallows motes, and bites bodies it faces.'},
  spike:     {id: 'spike',     label: 'Lance', shape: 3, upkeep: 0.09, about: 'Wounds whatever it touches and drinks some of the loss.'},
  lumen:     {id: 'lumen',     label: 'Lumen', shape: 4, upkeep: 0.03, about: 'Makes energy from light. Crowding shades it.'},
  toxin:     {id: 'toxin',     label: 'Venom sac', shape: 5, upkeep: 0.14, about: 'Poisons strangers that touch.'},
  membrane:  {id: 'membrane',  label: 'Shell plate', shape: 6, upkeep: 0.07, about: 'Reduces damage.'},
  eye:       {id: 'eye',       label: 'Eye spot', shape: 7, upkeep: 0.06, about: 'Sees farther.'},
};
export const PART_KINDS = Object.keys(PARTS) as PartKind[];
export const MAX_PARTS = 8;
