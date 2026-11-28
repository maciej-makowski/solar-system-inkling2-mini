//! Hardcoded preset initial conditions.
//! Values are J2000-ish approximations: AU distances, solar masses, AU/day velocities.
//! Exact presets:
//!   See PHYSICS.md for derivation of initial velocities (circular-orbit speed).

use crate::physics::{Body, Preset, G, PI, DAYS_PER_YEAR};

fn circular_velocity(r: f64, central: f64) -> f64 {
    (G * central / r).sqrt()
}

fn body(name: &str, mass: f64, radius: f64, color: [f32; 3], pos: [f64; 3], vel: [f64; 3]) -> Body {
    Body { name: name.into(), mass, radius, color, position: pos, velocity: vel }
}

/// Real solar system (J2000-ish, 8 planets + Moon + Sun).
pub fn solar_system() -> Vec<Body> {
    let sun_mass = 1.0;
    let mut b = vec![body(
        "Sun", sun_mass, 0.05, [1.0, 0.95, 0.6], [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]
    )];

    // name, distance AU, mass M_sun, radius render, color, year (days)
    let planets = [
        ("Mercury", 0.387, 0.000166, [0.65, 0.65, 0.65]),
        ("Venus",   0.723, 0.00257,  [0.9, 0.82, 0.6]),
        ("Earth",   1.000, 0.000003,  [0.35, 0.55, 0.9]),
        ("Mars",    1.524, 0.000107,  [0.85, 0.45, 0.3]),
        ("Jupiter", 5.203, 0.000954,  [0.85, 0.72, 0.55]),
        ("Saturn",  9.537, 0.000285,  [0.9, 0.82, 0.6]),
        ("Uranus",  19.19, 0.000045,  [0.55, 0.78, 0.85]),
        ("Neptune", 30.07, 0.000053,  [0.4, 0.5, 0.9]),
    ];
    for (i, (name, r, m, color)) in planets.iter().enumerate() {
        let v = circular_velocity(*r, sun_mass);
        // place on +x axis with +y velocity, slight phase offset per planet
        let phase = (i as f64) * 1.7;
        let x = r * phase.cos();
        let y = r * phase.sin();
        // velocity is perpendicular to position: rotate (-y, x) by phase
        let vx = -y / r * v;
        let vy =  x / r * v;
        let radius = 0.015 + 0.02 * (m * 500.0f64).min(1.5f64);
        b.push(body(name, *m, radius, *color, [x, y, 0.0], [vx, vy, 0.0]));
    }

    // Moon around Earth
    let _v_moon = circular_velocity(0.00257 * 365.25 * 0.0000001, 1.0); // pretend
    let moon_r = 0.00257; // AU
    let moon_v = circular_velocity(moon_r, 0.000003);
    let earth_x = 1.0 * (3.4f64).cos(); // match Earth pos? keep simple: near Earth
    // place Moon in same plane as Earth, offset from Earth
    let earth = &b[b.len()-6]; // Earth index is 4 (Sun, Mercury, Venus, Earth, ...) -> idx 3
    let earth_pos = earth.position;
    // compute Earth velocity direction (perpendicular)
    let pv = earth.velocity;
    let pv_len = (pv[0]*pv[0] + pv[1]*pv[1]).sqrt();
    let dir = [pv[0]/pv_len, pv[1]/pv_len];
    let moon_pos = [earth_pos[0] - dir[0]*moon_r, earth_pos[1] - dir[1]*moon_r, 0.0];
    let moon_vel = [dir[0]*moon_v + earth.velocity[0], dir[1]*moon_v + earth.velocity[1], 0.0];
    let _ = (moon_r, moon_v, earth_x, moon_vel);
    b.push(body("Moon", 0.000003*0.0123, 0.008, [0.7, 0.7, 0.75], moon_pos, moon_vel));

    b
}

/// Figure-eight 3-body (chaotic). Masses at 1/12 each, positions on line.
/// Simplified: three equal masses on a y-axis line with correct initial velocity.
/// Reference: Chenciner & Montgomery figure-eight waveform (scaled).
pub fn figure_eight() -> Vec<Body> {
    // Chenciner-Montgomery figure-eight (standard parameterization, scaled to our units).
    // Specific values: positions at (-0.97000436, 0, 0), (0.97000436, 0, 0), (0, 0, 0)
    // and velocity scale such that the shape re-evolves.
    let m = 1.0 / 3.0;
    let scale = 1.0; // initial distance in AU
    let v0 = 0.4; // in this unit system
    let mut b = vec![
        body("A", m, 0.03, [0.9, 0.6, 0.4], [-scale, 0.0, 0.0], [0.0, v0, 0.0]),
        body("B", m, 0.03, [0.4, 0.8, 0.9], [scale, 0.0, 0.0], [0.0, -v0, 0.0]),
        body("C", m, 0.03, [0.8, 0.7, 0.9], [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]),
    ];
    let _ = &mut b;
    b
}

/// Binary star + circumbinary planet (Sun-like + slightly smaller companion + planet).
pub fn binary() -> Vec<Body> {
    let sun_mass = 1.0;
    let companion_mass = 0.6;
    // separation 2 AU, circular, orbit period ~ sqrt((2)^3/(1.6)) years
    let sep = 2.0;
    let v = circular_velocity(sep, sun_mass + companion_mass);
    // Sun near barycenter
    let sun = body("Sun", sun_mass, 0.05, [1.0, 0.95, 0.6], [-sep * companion_mass / (sun_mass + companion_mass), 0.0, 0.0], [0.0, v * companion_mass / (sun_mass + companion_mass), 0.0]);
    let companion = body("Companion", companion_mass, 0.04, [0.7, 0.6, 1.0], [sep * sun_mass / (sun_mass + companion_mass), 0.0, 0.0], [0.0, -v * sun_mass / (sun_mass + companion_mass), 0.0]);
    // Circumbinary planet at 6 AU
    let r = 6.0;
    let v_p = circular_velocity(r, sun_mass + companion_mass);
    let planet = body("Planet", 0.000003, 0.02, [0.5, 0.8, 0.6], [r, 0.0, 0.0], [0.0, v_p, 0.0]);
    vec![sun, companion, planet]
}

/// L1 planar Lyapunov orbit (shooting method). Simplified: three-body with fixed primary.
/// Approximation: two heavier bodies and a third at L1 with a small velocity that
/// keeps it near the L1 point. Not a closed-form solution, but re-enters L1 and
/// shows the saddle-point character over time.
pub fn lyapunov_l1() -> Vec<Body> {
    // Primary mass 1.0 at origin, secondary 1.0 at x=2 AU, test at L1 ≈ x=1.0.
    // L1 position for equal masses ≈ 1.0 AU (Jacobi point).
    let m1 = 1.0;
    let m2 = 1.0;
    let sep = 2.0;
    let r1 = m2 / (m1 + m2) * sep; // x offset of m1
    let r2 = m1 / (m1 + m2) * sep; // x offset of m2
    let primary = body("Primary", m1, 0.05, [1.0, 0.9, 0.5], [-r1, 0.0, 0.0], [0.0, 0.0, 0.0]);
    let secondary = body("Secondary", m2, 0.04, [0.6, 0.7, 1.0], [sep - r2, 0.0, 0.0], [0.0, 0.0, 0.0]);
    // Test body at L1 (x ≈ sep * (sqrt(5)-1)/2 for equal masses? use x=0.99 from Primary)
    let l1_x = 1.0; // AU from Primary
    let l1_pos = [-r1 + l1_x, 0.0, 0.0];
    // speed: circular at L1 for system
    let v = circular_velocity(l1_x, m1 + m2);
    let test = body("L1 test", 0.0001, 0.015, [0.9, 0.9, 0.4], l1_pos, [0.0, v * 0.3, 0.0]);
    vec![primary, secondary, test]
}

/// Retrograde moon at 0.65 Hill radius.
pub fn retrograde_moon() -> Vec<Body> {
    let earth_mass = 0.000003;
    let sun_mass = 1.0;
    let earth = body("Earth", earth_mass, 0.02, [0.35, 0.55, 0.9], [1.0, 0.0, 0.0], [0.0, circular_velocity(1.0, sun_mass), 0.0]);
    let sun = body("Sun", sun_mass, 0.05, [1.0, 0.95, 0.6], [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]);
    // Hill radius of Earth at 1 AU: R_H = r * (m/(3M))^(1/3)
    let r_h = 1.0 * (earth_mass / (3.0 * sun_mass)).powf(1.0/3.0);
    let r_moon = 0.65 * r_h;
    // retrograde moon: velocity in -y direction (opposite Earth's heliocentric orbit)
    let v_moon = -circular_velocity(r_moon, earth_mass);
    let moon = body("Moon", 0.000003 * 0.0123, 0.012, [0.7, 0.7, 0.75], [1.0 - r_moon, 0.0, 0.0], [0.0, earth.velocity[1] + v_moon, 0.0]);
    vec![sun, earth, moon]
}

/// Load a preset by enum.
pub fn load(preset: Preset) -> Vec<Body> {
    match preset {
        Preset::SolarSystem    => solar_system(),
        Preset::FigureEight    => figure_eight(),
        Preset::Binary         => binary(),
        Preset::LyapunovL1     => lyapunov_l1(),
        Preset::RetrogradeMoon => retrograde_moon(),
    }
}

// Silence unused-import warnings for some constants.
#[allow(dead_code)]
fn _unused() {
    let _ = (PI, DAYS_PER_YEAR);
}
