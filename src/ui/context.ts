import type {Summary, ToSim} from '../protocol.ts';
import type {Genome} from '../sim/genome.ts';

/** What a page may see and do. Pages never touch the worker or renderer directly. */
export interface App {
  summary(): Summary | null;
  send(message: ToSim): void;
  releaseAtCentre(genome: Genome, count: number): void;
  newDish(): void;
  saveNow(): Promise<void>;
  refresh(): void;
  follow(on: boolean): void;
  following(): boolean;
}
export interface Page { id: string; label: string; live: boolean; render(app: App): Node[] }
export interface Department { id: string; label: string; glyph: string; pages: Page[] }
