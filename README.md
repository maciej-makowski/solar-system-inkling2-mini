# newton-wasm

Live demo: https://maciej-makowski.github.io/solar-system-inkling2-mini/

A from-scratch 3D N-body solar-system simulation in Rust + WebAssembly + WebGL2.
No frameworks, no npm build chain. Just `cargo` + `wasm-pack` + a static file server.

## What it does

- Runs the Newtonian N-body problem (velocity Verlet + optional 1PN correction) entirely in Rust-compiled WASM.
- Renders 3D orbits, planet trails, starfield, bloom, a live HUD (FPS / step / time / energy drift / 1PN toggle) and an edit-conditions panel.
- Ships with five presets: real solar system (with Moon), figure-eight 3-body, binary + circumbinary, a Lyapunov L1 halo, and a retrograde moon.

## Run it

```sh
wasm-pack build --target web --out-dir web/pkg
cd web && python3 -m http.server 8123
# open http://localhost:8123/index.html
```

## Controls

- **Left-drag**: orbit camera. **Right-drag** (or Shift+left-drag): pan. **Wheel**: zoom.
- **Pause / Reset**: freeze the sim / reload current preset.
- **Steps per frame**: sub-steps per rendered frame (1-60).
- **1PN correction**: toggle the general-relativistic velocity-rotation term (Sun-centered presets).
- **Bloom / Trails**: toggle post-processing and orbit trails.
- **Camera**: Free orbit (target `[0,0,0]`) or Follow a body.
- **Edit initial conditions**: pick a body, type a new mass / position / velocity, Apply. Presets reload on change.

## Files

- `src/physics.rs` - integrator, energy tracking, 1PN prescription.
- `src/presets.rs` - five presets (positions / velocities).
- `src/lib.rs` - wasm-bindgen API used by the viewer (`Physics`, `state()`, `step(n)`, `total_energy()`, ...).
- `web/index.html`, `web/style.css`, `web/viewer.js` - WebGL2 front end.
- `PHYSICS.md` - full physics and numerical derivation.
- `docs/superpowers/specs/` and `docs/superpowers/plans/` - design spec and plan.

## Physics

Units: AU, day, solar masses (G = 4pi² / (365.25 d)²). See [`PHYSICS.md`](PHYSICS.md) for the equations.
