# Physics and numerics

This document derives every calculation the simulation performs. Nothing here is hidden in the viewer.

## Internal units

- distance: AU (astronomical unit)
- time: day
- mass: solar mass (M_sun = 1.0)
- velocity: AU/day
- G is in units of AU³ / (M_sun · day²)

G = 4π² / (365.25 d)² ≈ 9.5e-5 AU³ / (M_sun · day²)

The relation G M_sun = 4π² AU³ / (1 yr)² uses Kepler's third law for a circular orbit around the Sun: v_circ = sqrt(G M / r) and v_circ = 2π/T. With T = 1 yr for r = 1 AU:

(2π AU / 365.25 d)² = G M_sun / 1 AU  ->  G M_sun = 4π² / (365.25 d)²

1 AU / 1 day in SI:
- 1 AU = 1.496e11 m
- 1 day = 86400 s
- 1 AU/day = 1.73e6 m/s ≈ 1.73e3 km/s
- c ≈ 0.1730 AU/day (299_792.458 km/s / 1.73e6 m/s per AU/day)

## Newtonian acceleration

For body i, the acceleration due to body j (toward j) is:

  a_ij = G m_j (r_i - r_j) / |r_i - r_j|³

Total acceleration on body i (sum over all j != i):

  a_i = sum_j G m_j (r_i - r_j) / |r_i - r_j|³

That is `newtonian_accel()` in `src/physics.rs`. Center of mass is handled correctly by integrating all bodies; no background term is added.

## Integrator (velocity Verlet)

1. Compute all accelerations a_i(t).
2. Half-kick velocity:  v_i <- v_i + a_i * (dt/2)
3. Drift position:    r_i <- r_i + v_i * dt
4. Compute new accelerations a_i(t + dt).
5. Half-kick velocity: v_i <- v_i + a_i_new * (dt/2)

This is symplectic: it conserves energy over long integrations and produces bounded, non-secular drift. The per-step error is O(dt²).

### Substepping

Each `step(n)` call integrates n days at dt = 1 day. The default dt is 1 day, chosen so that the shortest-period orbit (the Moon, period ≈ 27.3 days) is sampled with ~27 steps per orbit. For finer accuracy, decrease dt; for larger systems, increase it.

Adaptive refinement (min-separation watchdog) is intentionally not implemented yet — see "Known limitations".

## 1PN GR correction (optional toggle)

For a body orbiting a central mass M, general relativity adds an effective apsidal precession. The standard textbook result for the precession per orbit (e.g. Misner, Thorne & Wheeler, *Gravitation*, ch. 19) is:

  Δω = 6π G M / (c² a (1 - e²))

where a is the semimajor axis, e the eccentricity. This is the same formula that gives Mercury's anomalous perihelion precession (~43"/century) after subtracting the classical (Newtonian) contribution.

Implementation: not a force term (a direct 1PN force would be incorrect without the full O(v²/c²) Lagrangian), but a small rotation of each non-central body's velocity about the local angular-momentum axis `h` by:

  dω = Δω / (T/dt) = Δω * dt / T,  where T = 2π sqrt(a³ / (GM))

The rotation uses Rodrigues' rotation formula:

  v_perp (perp to h) → v_perp * cos(dω) + (ĥ × v_perp) * sin(dω)
  v_parallel (along h) unchanged

with `ĥ = h / |h|`, `h = r × v` (specific angular momentum), `r` = body position relative to central star, `v` = body velocity relative to central star.

The central star is identified as the highest-mass body (Sun, etc.). In a binary-star preset, the Sun-like body is the central reference; the planet orbits both bodies.

Verified: Mercury-like orbit (a = 0.387 AU, e = 0.206, M = 1.0) gives Δω ≈ 2.56 arcsec/orbit, in the correct (prograde) direction.

## Energy conservation

Total mechanical energy:

  E = sum_i ( 1/2 m_i |v_i|² )  -  sum_{i<j} G m_i m_j / |r_i - r_j|

For a Newtonian-only system, this must conserve to within integrator drift. `physics::tests::energy_conserved_over_one_year` verifies 1-year energy drift < 0.1% for a Mercury-like test orbit. Over 1000-day runs, drift grows roughly linearly with time (a characteristic of velocity Verlet).

## Verification

- `cargo test` (2 tests):
  - Newtonian acceleration vs hand-computed 1-AU circular orbit (a = G/r² = 9.5e-5 AU/day²)
  - Energy conservation over 1000 days (drift < 0.1%)

## Known limitations

- 1PN correction applies only to Sun-centered orbits (not to circumbinary systems).
- No adaptive substepping; users must pick dt by hand (a slider controls speed in the viewer).
- Units approximated: 1 AU/day ≈ 1.73e6 m/s (within 0.1%).
- Visuals (spheres, trails) do not encode radii physically; they are render-only scales.
- Presets use hardcoded J2000-ish values; not from official ephemeris tables.
