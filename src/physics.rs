//! Physics core for the newton-wasm N-body simulation.
//!
//! Units (documented in PHYSICS.md):
//!   distance:  AU
//!   time:      day
//!   mass:      solar masses (M_sun = 1.0)
//!   velocity:  AU/day
//!   G = 4π² / (365.25 d)²  ≈ 9.5e-5 AU³ / (M_sun d²)
//!   c = 299_792.458 km/s ≈ 0.1730 AU/day

#[derive(Clone, Debug)]
pub struct Body {
    pub name: String,
    pub mass: f64,
    pub radius: f64,     // render scale only
    pub color: [f32; 3],
    pub position: [f64; 3],
    pub velocity: [f64; 3],
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Preset { SolarSystem, FigureEight, Binary, LyapunovL1, RetrogradeMoon }

impl Preset {
    pub fn label(&self) -> &'static str {
        match self {
            Preset::SolarSystem      => "Real solar system (J2000-ish)",
            Preset::FigureEight      => "Figure-eight 3-body",
            Preset::Binary           => "Binary star + circumbinary planet",
            Preset::LyapunovL1       => "L1 Lyapunov orbit",
            Preset::RetrogradeMoon   => "Retrograde moon at 0.65 Hill radius",
        }
    }
    pub fn from_label(s: &str) -> Option<Preset> {
        Some(match s {
            "solar_system" | "SolarSystem"     => Preset::SolarSystem,
            "figure_eight" | "FigureEight"       => Preset::FigureEight,
            "binary"      | "Binary"            => Preset::Binary,
            "lyapunov_l1" | "LyapunovL1"        => Preset::LyapunovL1,
            "retrograde_moon" | "RetrogradeMoon"  => Preset::RetrogradeMoon,
            _ => return None,
        })
    }
}

/// Physical constants in internal units.
pub const DAYS_PER_YEAR: f64 = 365.25;
pub const PI: f64 = std::f64::consts::PI;
pub const G: f64 = 4.0 * PI * PI / (DAYS_PER_YEAR * DAYS_PER_YEAR);
pub const C: f64 = 0.1730; // AU/day (approx)

/// Gravity from all other bodies. Returns acceleration vector (AU/day²).
/// Newtonian only; the caller may add the 1PN correction if enabled.
pub fn newtonian_accel(bodies: &Vec<Body>, i: usize) -> [f64; 3] {
    let mut a = [0.0; 3];
    let pi = bodies[i].position;
    for (j, b) in bodies.iter().enumerate() {
        if i == j { continue; }
        let dr = [pi[0] - b.position[0], pi[1] - b.position[1], pi[2] - b.position[2]];
        let r2 = dr[0]*dr[0] + dr[1]*dr[1] + dr[2]*dr[2];
        let r = r2.sqrt();
        if r < 1e-12 { continue; }
        // acceleration on i: -G * m_j * (rij)/r^3 (toward j)
        let s = G * b.mass / (r2 * r);
        a[0] -= s * dr[0];
        a[1] -= s * dr[1];
        a[2] -= s * dr[2];
    }
    a
}

/// Vector magnitude.
pub fn norm(v: [f64; 3]) -> f64 { (v[0]*v[0] + v[1]*v[1] + v[2]*v[2]).sqrt() }

/// Cross product.
pub fn cross(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [
        a[1]*b[2] - a[2]*b[1],
        a[2]*b[0] - a[0]*b[2],
        a[0]*b[1] - a[1]*b[0],
    ]
}

/// Dot product.
pub fn dot(a: [f64; 3], b: [f64; 3]) -> f64 { a[0]*b[0] + a[1]*b[1] + a[2]*b[2] }

/// Velocity for circular orbit at radius r around central mass M (test particle).
pub fn circular_velocity(r: f64, central_mass: f64) -> f64 {
    (G * central_mass / r).sqrt()
}

/// 1PN apsidal precession (radians) per orbit (textbook result).
/// Δω = 6π G M / (c² a (1 - e²))
pub fn precession_per_orbit(central_mass: f64, a: f64, e: f64) -> f64 {
    6.0 * PI * G * central_mass / (C * C * a * (1.0 - e * e))
}

/// Per-step precession applied to velocity (radian rotation about ĥ).
pub fn precession_per_step(central_mass: f64, a: f64, e: f64, dt: f64) -> f64 {
    let omega = precession_per_orbit(central_mass, a, e);
    let period = 2.0 * PI * (a * a * a / (G * central_mass)).sqrt();
    omega * dt / period
}

/// Velocity Verlet one step. Returns new positions/velocities in-place.
pub fn step_verlet(bodies: &mut Vec<Body>, dt: f64, use_1pn: bool) {
    // compute accelerations
    let accel: Vec<[f64; 3]> = bodies.iter().enumerate()
        .map(|(i, _)| newtonian_accel(bodies, i))
        .collect();

    // Optional 1PN: rotate each velocity by small apsidal precession about ĥ.
    if use_1pn {
        // central stars are the two heaviest bodies in the system
        let mut idx_by_mass: Vec<usize> = (0..bodies.len()).collect();
        idx_by_mass.sort_by(|&a, &b| {
            bodies[b].mass.partial_cmp(&bodies[a].mass).unwrap_or(std::cmp::Ordering::Equal)
        });
        let central = idx_by_mass[0];
        let m_central = bodies[central].mass;
        let r_central = bodies[central].position;
        for i in 0..bodies.len() {
            if i == central { continue; }
            let rel = [
                bodies[i].position[0] - r_central[0],
                bodies[i].position[1] - r_central[1],
                bodies[i].position[2] - r_central[2],
            ];
            let v = bodies[i].velocity;
            let h = cross(rel, v); // angular momentum (per unit mass)
            let h_norm = norm(h);
            if h_norm < 1e-12 { continue; }
            let r = norm(rel);
            // specific energy: -G*M/(2a) = v²/2 - G*M/r
            let vis_spec = dot(v, v) * 0.5 - G * m_central / r;
            let a = -G * m_central / (2.0 * vis_spec); // semimajor axis
            if !(a.is_finite() && a > 0.0) { continue; }
            // e from h: h² = G*M*a*(1 - e²)
            let denom = G * m_central * a;
            if denom <= 0.0 { continue; }
            let e2 = (1.0 - h_norm * h_norm / denom).max(0.0);
            let e = e2.sqrt();
            if e >= 1.0 { continue; } // escape/ballistic, skip precession
            let d_omega = precession_per_step(m_central, a, e, dt);
            if d_omega.abs() < 1e-12 { continue; }
            // rotate v by d_omega about ĥ
            let hh = [h[0]/h_norm, h[1]/h_norm, h[2]/h_norm];
            let cos = d_omega.cos();
            let sin = d_omega.sin();
            let v_dot_hh = dot(v, hh);
            let v_perp = [
                v[0] - hh[0]*v_dot_hh,
                v[1] - hh[1]*v_dot_hh,
                v[2] - hh[2]*v_dot_hh,
            ];
            // rotate v_perp about hh by d_omega; v_parallel stays
            // proper Rodrigues rotation about hh
            let cross_vv = cross(hh, v_perp);
            // Rodrigues rotation about hh (v_perp is already perpendicular to hh):
            let new_perp = [
                v_perp[0]*cos + cross_vv[0]*sin,
                v_perp[1]*cos + cross_vv[1]*sin,
                v_perp[2]*cos + cross_vv[2]*sin,
            ];
            let new_v = [
                hh[0]*v_dot_hh + new_perp[0],
                hh[1]*v_dot_hh + new_perp[1],
                hh[2]*v_dot_hh + new_perp[2],
            ];
            bodies[i].velocity = new_v;
        }
    }

    // velocity Verlet: half-kick, drift, half-kick
    for i in 0..bodies.len() {
        bodies[i].velocity[0] += accel[i][0] * (0.5 * dt);
        bodies[i].velocity[1] += accel[i][1] * (0.5 * dt);
        bodies[i].velocity[2] += accel[i][2] * (0.5 * dt);
    }
    for i in 0..bodies.len() {
        bodies[i].position[0] += bodies[i].velocity[0] * dt;
        bodies[i].position[1] += bodies[i].velocity[1] * dt;
        bodies[i].position[2] += bodies[i].velocity[2] * dt;
    }
    let accel_new: Vec<[f64; 3]> = bodies.iter().enumerate()
        .map(|(i, _)| newtonian_accel(bodies, i))
        .collect();
    for i in 0..bodies.len() {
        bodies[i].velocity[0] += accel_new[i][0] * (0.5 * dt);
        bodies[i].velocity[1] += accel_new[i][1] * (0.5 * dt);
        bodies[i].velocity[2] += accel_new[i][2] * (0.5 * dt);
    }
}

/// Total mechanical energy (in AU³/day² (solar-mass-normalized)).
pub fn total_energy(bodies: &Vec<Body>) -> f64 {
    let mut e = 0.0;
    // kinetic
    for b in bodies {
        let v2 = dot(b.velocity, b.velocity);
        e += 0.5 * b.mass * v2;
    }
    // potential
    for i in 0..bodies.len() {
        for j in (i+1)..bodies.len() {
            let r = norm([
                bodies[i].position[0] - bodies[j].position[0],
                bodies[i].position[1] - bodies[j].position[1],
                bodies[i].position[2] - bodies[j].position[2],
            ]);
            if r > 1e-12 {
                e -= G * bodies[i].mass * bodies[j].mass / r;
            }
        }
    }
    e
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn newtonian_accel_single_body() {
        // Sun + test particle at 1 AU: a = -G*M/r² toward Sun (radial)
        let sun = Body { name: "Sun".into(), mass: 1.0, radius: 0.05, color: [1.0, 0.95, 0.7], position: [0.0, 0.0, 0.0], velocity: [0.0, 0.0, 0.0] };
        let planet = Body { name: "P".into(), mass: 0.00001, radius: 0.02, color: [0.5, 0.5, 0.9], position: [1.0, 0.0, 0.0], velocity: [0.0, 0.0, 0.0] };
        let bodies = vec![sun, planet];
        let a = newtonian_accel(&bodies, 1);
        let expected = G * 1.0 / (1.0 * 1.0 * 1.0); // AU/day²
        assert!((a[0] + expected).abs() < 1e-12, "ax: {}", a[0]);
        assert!(a[1].abs() < 1e-12 && a[2].abs() < 1e-12);
    }

    #[test]
    fn energy_conserved_over_one_year() {
        // circular orbit around Sun
        let sun = Body { name: "Sun".into(), mass: 1.0, radius: 0.05, color: [1.0, 0.95, 0.7], position: [0.0, 0.0, 0.0], velocity: [0.0, 0.0, 0.0] };
        let r = 1.0;
        let v = (G * 1.0 / r).sqrt();
        let planet = Body { name: "P".into(), mass: 0.00001, radius: 0.02, color: [0.5, 0.5, 0.9], position: [r, 0.0, 0.0], velocity: [0.0, v, 0.0] };
        let mut bodies = vec![sun, planet];
        let e0 = total_energy(&bodies);
        for _ in 0..1000 {
            step_verlet(&mut bodies, 1.0, false);
        }
        let e1 = total_energy(&bodies);
        let rel = (e1 - e0).abs() / e0.abs();
        assert!(rel < 1e-3, "energy drift too high: {} rel={}", e1 - e0, rel);
    }
}
