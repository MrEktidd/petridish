/** Thin, typed handle on the Rust simulation compiled to WebAssembly. */
import type {Summary, ToSim} from '../protocol.ts';
import type {WorldState} from './state.ts';

interface Exports {
  memory: WebAssembly.Memory;
  input(len: number): number; command(): number; step(): void;
  frame(): number; frame_ptr(): number;
  summary(): number; snapshot(): number; text_ptr(): number;
  selected(axis: number): number;
}
export type Command = Extract<ToSim, {type: 'new' | 'load' | 'conditions' | 'tool' | 'pick' | 'select' | 'release' | 'edit' | 'trails'}>;

export async function loadCore(source: BufferSource) {
  const {instance} = await WebAssembly.instantiate(source);
  const x = instance.exports as unknown as Exports;
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  // Views are made fresh: WebAssembly memory can move when it grows.
  const text = (len: number) => JSON.parse(decoder.decode(new Uint8Array(x.memory.buffer, x.text_ptr(), len)));
  return {
    command(command: Command): boolean {
      const bytes = encoder.encode(JSON.stringify(command));
      const at = x.input(bytes.length);
      new Uint8Array(x.memory.buffer, at, bytes.length).set(bytes);
      return x.command() === 1;
    },
    step: () => x.step(),
    /** A copy, so it can be handed to the interface thread. */
    frame(): Float32Array {
      const length = x.frame();
      return new Float32Array(x.memory.buffer, x.frame_ptr(), length).slice();
    },
    summary: (speed: number): Summary => ({...text(x.summary()), speed}),
    snapshot: (): WorldState => text(x.snapshot()),
    selected() {
      const r = x.selected(2);
      return r ? {x: x.selected(0), y: x.selected(1), r} : null;
    },
  };
}
export type Core = Awaited<ReturnType<typeof loadCore>>;
