# newton-wasm: 3D N-body solar-system sim (design)

Date: 2026-11-28. Status: approved design, not yet implemented.

## Purpose
A self-contained, visually rich 3D N-body solar-system simulation.
Single HTML page + Rust→WASM physics + raw WebGL2 viewer. No frameworks, no npm.
Physics and numerics fully documented in PHYSICS.md.
Initial conditions are curated presets AND editable in-app.

## Architecture
```
newton-wasm/
  Cargo.toml           # Rust crate, cdylib + wasm-bindgen
  src/physics.rs       # N-body integrator, 1PN correction, presets, unit tests
  src/lib.rs           # wasm-bindgen exports: init(preset), set_body(), step(n), state()
  web/index.html       # single page, UI panel + canvas
  web/viewer.js        # raw WebGL2: camera, starfield, spheres, trails, bloom, HUD
  web/style.css
  PHYSICS.md           # math + numerics + verification notes
  README.md            # build/run instructions
```
Data flow: JS builds preset → Rust integrates N steps → returns Float32Array of
positions/velocities each frame → JS uploads to VBOs and draws.

## Physics
- Units: internal simulation units (documented in PHYSICS.md), e.g. AU + yr-ish scaling.
- Newtonian acceleration: a_i = -G * sum_j m_j (r_i - r_j)/|r_i-r_j|^3
- Optional 1PN GR correction (toggle). For a body m_i orbiting central star M at
  separation r with relative velocity v:
    a_i = Newtonian term + 1PN correction (formula in PHYSICS.md)
  Exact 1PN expansion is documented in PHYSICS.md; applied to the Sun-centered preset.
- Integrator: velocity Verlet with substeps (configurable substeps, adaptive if
  min-separation collapses). Documented in PHYSICS.md.
- Energy (total mechanical) tracked and shown; expected drift over runs.
- Verification: Mercury perihelion precession (~43"/century direction) and
  solar-system RMS-radius drift; cargo test for accelerations and energy conservation.

## Presets (editable in-app)
1. Real solar system (J2000-ish) [default]
2. Figure-eight 3-body (chaotic)
3. Binary star + circumbinary planet
4. L1 planar Lyapunov orbit (shooting method)
5. Retrograde moon at 0.65 Hill radius

Per-body editing: mass, radius, initial position components, velocity components.
"Reset to preset" button restores.

## Visuals (raw WebGL2)
- Perspective camera: free orbit/pan/zoom via mouse + wheel; optional follow-body mode.
- Sphere rendering (instanced/simple shader) with per-body color + simple fresnel rim.
- 3D trail ribbons (strip of recent positions) per body.
- Spherical starfield background (procedural points).
- Cheap bloom (bright-pass + blur) — toggleable.
- HUD: FPS, step count, sim time, energy drift, pause/play, speed, camera modes.

## Testing
- cargo test: Newtonian acceleration vs hand-computed values; energy conservation
  over N steps; 1PN precession sign/magnitude sanity.
- Viewer: headless screenshot smoke test (browser_exec).

## Non-goals
No ephemeris data files, no GPU-side integration, no physics beyond Newtonian+1PN,
no mobile/touch layout beyond basic pointer support.
