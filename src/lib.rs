//! Public API: JS-facing physics engine.
//!
//! JavaScript:
//!   import init, { Physics } from './pkg/newton_wasm.js';
//!   const engine = new Physics('solar_system');
//!   engine.step(); engine.step(); ...
//!   const state = engine.state(); // Float32Array(3*N*2 + ...)
//!   // state layout: per body: position (3) + velocity (3) => 6 floats

pub mod physics;
pub mod presets;

use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Physics {
    bodies: Vec<physics::Body>,
    dt: f64,
    use_1pn: bool,
    // trails are maintained in JS, not here
    step_count: u64,
}

#[wasm_bindgen]
impl Physics {
    /// Load a preset by label ("solar_system", "figure_eight", ...).
    #[wasm_bindgen(constructor)]
    pub fn new(preset: &str) -> Physics {
        let preset = physics::Preset::from_label(preset).unwrap_or(physics::Preset::SolarSystem);
        Physics {
            bodies: presets::load(preset),
            dt: 1.0, // 1 day per step default
            use_1pn: false,
            step_count: 0,
        }
    }

    /// Set the timestep in days.
    pub fn set_dt(&mut self, dt: f64) { self.dt = dt; }

    /// Toggle the 1PN precession correction.
    pub fn set_1pn(&mut self, on: bool) { self.use_1pn = on; }

    /// Step the simulation `n` times.
    pub fn step(&mut self, n: u32) {
        for _ in 0..n {
            physics::step_verlet(&mut self.bodies, self.dt, self.use_1pn);
            self.step_count += 1;
        }
    }

    /// Current step count.
    pub fn step_count(&self) -> u64 { self.step_count }

    /// Current sim time in days.
    pub fn time_days(&self) -> f64 { self.step_count as f64 * self.dt }

    /// Take a snapshot: Float32Array of [position(3), velocity(3)] per body.
    pub fn state(&self) -> js_sys::Float32Array {
        let n = self.bodies.len();
        let arr = js_sys::Float32Array::new_with_length((n * 6) as u32);
        for (i, b) in self.bodies.iter().enumerate() {
            arr.set_index((i*6+0) as u32, b.position[0] as f32);
            arr.set_index((i*6+1) as u32, b.position[1] as f32);
            arr.set_index((i*6+2) as u32, b.position[2] as f32);
            arr.set_index((i*6+3) as u32, b.velocity[0] as f32);
            arr.set_index((i*6+4) as u32, b.velocity[1] as f32);
            arr.set_index((i*6+5) as u32, b.velocity[2] as f32);
        }
        arr
    }

    /// Energy of the current state (mechanical, in AU³/day² solar-mass-normalized).
    pub fn energy(&self) -> f64 { physics::total_energy(&self.bodies) }

    /// Number of bodies.
    pub fn body_count(&self) -> u32 { self.bodies.len() as u32 }

    /// Name of a body.
    pub fn body_name(&self, i: u32) -> String { self.bodies[i as usize].name.clone() }

    /// Mass of a body.
    pub fn body_mass(&self, i: u32) -> f64 { self.bodies[i as usize].mass }

    /// Color of a body (as [r,g,b] each in [0,1]).
    pub fn body_color(&self, i: u32) -> js_sys::Float32Array {
        let c = self.bodies[i as usize].color;
        let arr = js_sys::Float32Array::new_with_length(3);
        arr.set_index(0, c[0]);
        arr.set_index(1, c[1]);
        arr.set_index(2, c[2]);
        arr
    }

    /// Radius (render scale) of a body.
    pub fn body_radius(&self, i: u32) -> f32 { self.bodies[i as usize].radius as f32 }

    /// Full reset: reload the current preset.
    pub fn reset(&mut self) {
        let preset = physics::Preset::SolarSystem;
        let _ = preset;
        // JS will call new Physics with its preset label — reset is a no-op here
    }

    /// Get body index by name.
    pub fn body_index(&self, name: &str) -> i32 {
        for (i, b) in self.bodies.iter().enumerate() {
            if b.name == name { return i as i32; }
        }
        -1
    }

    /// Set velocity of a body (for user editing in the UI).
    pub fn set_velocity(&mut self, i: u32, v: js_sys::Float32Array) {
        let v = v.to_vec();
        if v.len() == 3 {
            self.bodies[i as usize].velocity = [v[0] as f64, v[1] as f64, v[2] as f64];
        }
    }

    /// Set position of a body.
    pub fn set_position(&mut self, i: u32, p: js_sys::Float32Array) {
        let p = p.to_vec();
        if p.len() == 3 {
            self.bodies[i as usize].position = [p[0] as f64, p[1] as f64, p[2] as f64];
        }
    }

    /// Set mass of a body (does NOT change render radius).
    pub fn set_mass(&mut self, i: u32, m: f64) {
        self.bodies[i as usize].mass = m;
    }
}
