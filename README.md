# petridish

A glowing alien petri dish. Creatures built from parts eat, hunt, split, mutate and catch viruses. Nobody scripts who wins.

**Play:** https://mrektidd.github.io/petridish/

## Run it
`npm install`, then `npm run dev`. `npm test` checks the simulation; `node --experimental-strip-types tests/balance.ts` runs it headless for tuning.

Publishing needs **Settings → Pages → Source: GitHub Actions** (once).

## Controls
Drag to pan, scroll or pinch to zoom. With a tool selected, use two fingers (or right-drag) to pan. `F` to fit, `Space` to pause, `1`–`8` pick tools, `Esc` back to Inspect.

## Layout
| Folder | Job |
|---|---|
| `src/sim` | Simulation in a Web Worker. No browser UI code. |
| `src/sim/systems` | One file per mechanic, run in order by `step.ts`. |
| `src/sim/parts.ts` | The body-part registry. |
| `src/render` | WebGL2 and GLSL shaders. |
| `src/ui` | Panels and pages; `pages/index.ts` registers departments. |
| `src/protocol.ts` | The only link between simulation and interface. A Rust/WASM core would plug in here. |

Languages: TypeScript, GLSL, CSS. Rust joins if profiling shows the simulation needs it.
