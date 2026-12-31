export type ToolId = 'inspect' | 'feed' | 'virus' | 'toxin' | 'wall' | 'current' | 'grab' | 'erase';
/** One application of a tool; `core/src/tools.rs` carries it out. */
export interface ToolUse { tool: ToolId; x: number; y: number; dx: number; dy: number; radius: number; start: boolean }
