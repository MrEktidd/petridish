# petridish

A glowing alien petri dish. Creatures built from parts eat, hunt, split, mutate and catch viruses. Nobody scripts who wins.

**Play:** https://mrektidd.github.io/petridish/

## Run it
You need Node 22 and Rust with `rustup target add wasm32-unknown-unknown`.
`npm install`, then `npm run dev`. `npm test` checks the simulation; `node --experimental-strip-types tests/balance.ts` runs it headless for tuning.

Publishing needs **Settings → Pages → Source: GitHub Actions** (once).

## Controls
Drag to pan, scroll or pinch to zoom. With a tool selected, use two fingers (or right-drag) to pan. `F` to fit, `Space` to pause, `1`–`8` pick tools, `Esc` back to Inspect.

## Layout
| Folder | Job |
|---|---|
| `core` | The simulation, in Rust, compiled to WebAssembly. |
| `core/src/systems` | One file per mechanic, run in order by `step.rs`. |
| `src/sim` | The worker that runs the core, and the types the interface shares with it. |
| `src/sim/parts.json` | The body-part registry, read by both languages. |
| `src/render` | WebGL2 and GLSL shaders. |
| `src/ui` | Panels and pages; `pages/index.ts` registers departments. |
| `src/protocol.ts` | The only link between simulation and interface.  |

Languages: Rust, TypeScript, GLSL, CSS.
