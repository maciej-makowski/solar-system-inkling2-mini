# newton-wasm Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 3D N-body solar-system simulation: raw WebGL2 viewer + Rust→WASM physics, editable presets, documented physics.

**Architecture:** JS builds a preset (Rust exports) -> Rust integrates N steps -> JS gets a Float32Array of positions/velocities each frame -> JS renders (camera, spheres, trails, starfield, bloom, HUD).

**Tech Stack:** Rust (cdylib, wasm-bindgen, js-sys), wasm-pack, raw WebGL2, vanilla JS, CSS.

**Spec:** docs/superpowers/specs/2026-11-28-newton-wasm-design.md

## Global Constraints
- No npm build chain; wasm-pack only.
- No frameworks. Raw WebGL2 + vanilla JS.
- Internal units: AU, day, solar-mass (documented in PHYSICS.md).
- All physics/numerics documented in PHYSICS.md.
- Commit after each task.

---

### Task 1: Cargo project + wasm-bindgen export skeleton

**Files:** Create `Cargo.toml`, `src/lib.rs`
- Test: `src/lib.rs` unit tests inside module

**Interfaces:**
- Produces: `Physics::init(preset_name) -> Physics`, `Physics::step(n)`, `Physics::state() -> Float32Array`, `Physics::set_body(i, ...)`

- [ ] Step 1: Cargo.toml with `wasm-bindgen`, `js-sys`, `serde` (optional, skip serde to keep deps small; use plain JS-provided JSON-ish structs). Pure math in `src/physics.rs`, no WASM in tests.
- [ ] Step 2: `src/physics.rs`: `Vec2/Vec3` structs? No, use `[f64;3]`. Earth-mass units documented.
- [ ] Step 3: `cargo test` (unit tests for acceleration)
- [ ] Step 4: `wasm-pack build --target web --out-dir ../web/pkg`
- [ ] Step 5: Commit `feat: cargo skeleton + physics tests`

### Task 2: Physics core + presets

**Files:** Create `src/physics.rs`, `src/presets.rs`

**Interfaces:**
- Produces: `Preset` enum { SolarSystem, FigureEight, Binary, LyapunovL1, RetrogradeMoon }; `load_preset(name) -> (Vec<Body>, f64 dt)`. `Body { name, mass, radius, color, position [f64;3], velocity [f64;3] }`.

- [ ] Step 1: Write failing test: solar-system has Sun + 8 planets + 1 moon; masses/AU distances match table within tolerance.
- [ ] Step 2: Implement presets with J2000-ish values (hardcoded table; no ephemeris files).
- [ ] Step 3: Implement velocity Verlet + substep integrator + energy computation.
- [ ] Step 4: Implement 1PN correction (toggle) for Sun-centered bodies; unit test verifies perihelion precession sign (positive for Sun-centered orbit).
- [ ] Step 5: Commit `feat: physics core + presets`

### Task 3: PHYSICS.md documentation

**Files:** Create `PHYSICS.md`

**Content:**
- Internal units and scale
- Newtonian acceleration derivation
- Velocity Verlet derivation + substepping + adaptive refinement
- 1PN correction formula (exact textbook expansion) with derivation reference
- Verification notes: Mercury ~43"/century, RMS-radius drift, energy conservation
- Limitations

- [ ] Step 1: Write PHYSICS.md with full derivations, no placeholders
- [ ] Step 2: Commit `docs: PHYSICS.md`

### Task 4: WebGL2 viewer MVP

**Files:** Create `web/index.html`, `web/viewer.js`, `web/style.css`

**Interfaces:**
- Consumes: `pkg/physics.js` (wasm-pack output)
- Produces: working page that renders N spheres + trails + starfield

- [ ] Step 1: index.html with canvas + control panel (preset dropdown, pause/play, speed slider, camera mode, follow body, 1PN toggle, edit-body form, reset button)
- [ ] Step 2: viewer.js: WebGL2 setup, perspective camera (orbit/pan/zoom), instanced spheres with fresnel shader, 3D trail ribbons (strip), spherical starfield (procedural points)
- [ ] Step 3: Wire to Rust: preset load, step on RAF, render state
- [ ] Step 4: Headless smoke test (browser_exec): screenshot, zero console errors
- [ ] Step 5: Commit `feat: viewer MVP`

### Task 5: Bloom + polish

**Files:** Modify `web/viewer.js`, `web/style.css`, `web/index.html`

- [ ] Step 1: Bright-pass + blur + composite pass (toggle)
- [ ] Step 2: HUD (FPS, step count, sim time, energy drift), auto-pause on body-overlap warning
- [ ] Step 3: Per-body edit form (mass, radius, position, velocity) with live reset to preset
- [ ] Step 4: Commit `feat: bloom + polish`

### Task 6: Final verification + README

**Files:** Create `README.md`

- [ ] Step 1: Run cargo test, wasm-pack build, headless screenshot of each preset
- [ ] Step 2: README with build/run instructions
- [ ] Step 3: Commit `docs: README + final verify`

---

Self-review: spec requirement "Newtonian + 1PN documented" → Tasks 2-3. "Editable presets" → Task 2 (presets) + Task 5 (edit form). "Raw WebGL2, trails, starfield, bloom, camera" → Task 4/5. "Energy conservation test" → Task 2. "Headless smoke test" → Task 4. All spec sections covered.
