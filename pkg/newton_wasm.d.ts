/* tslint:disable */
/* eslint-disable */

export class Physics {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Color of a body (as [r,g,b] each in [0,1]).
     */
    body_color(i: number): Float32Array;
    /**
     * Number of bodies.
     */
    body_count(): number;
    /**
     * Get body index by name.
     */
    body_index(name: string): number;
    /**
     * Mass of a body.
     */
    body_mass(i: number): number;
    /**
     * Name of a body.
     */
    body_name(i: number): string;
    /**
     * Radius (render scale) of a body.
     */
    body_radius(i: number): number;
    /**
     * Energy of the current state (mechanical, in AU³/day² solar-mass-normalized).
     */
    energy(): number;
    /**
     * Load a preset by label ("solar_system", "figure_eight", ...).
     */
    constructor(preset: string);
    /**
     * Full reset: reload the current preset.
     */
    reset(): void;
    /**
     * Toggle the 1PN precession correction.
     */
    set_1pn(on: boolean): void;
    /**
     * Set the timestep in days.
     */
    set_dt(dt: number): void;
    /**
     * Set mass of a body (does NOT change render radius).
     */
    set_mass(i: number, m: number): void;
    /**
     * Set position of a body.
     */
    set_position(i: number, p: Float32Array): void;
    /**
     * Set velocity of a body (for user editing in the UI).
     */
    set_velocity(i: number, v: Float32Array): void;
    /**
     * Take a snapshot: Float32Array of [position(3), velocity(3)] per body.
     */
    state(): Float32Array;
    /**
     * Step the simulation `n` times.
     */
    step(n: number): void;
    /**
     * Current step count.
     */
    step_count(): bigint;
    /**
     * Current sim time in days.
     */
    time_days(): number;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_physics_free: (a: number, b: number) => void;
    readonly physics_body_color: (a: number, b: number) => any;
    readonly physics_body_count: (a: number) => number;
    readonly physics_body_index: (a: number, b: number, c: number) => number;
    readonly physics_body_mass: (a: number, b: number) => number;
    readonly physics_body_name: (a: number, b: number) => [number, number];
    readonly physics_body_radius: (a: number, b: number) => number;
    readonly physics_energy: (a: number) => number;
    readonly physics_new: (a: number, b: number) => number;
    readonly physics_reset: (a: number) => void;
    readonly physics_set_1pn: (a: number, b: number) => void;
    readonly physics_set_dt: (a: number, b: number) => void;
    readonly physics_set_mass: (a: number, b: number, c: number) => void;
    readonly physics_set_position: (a: number, b: number, c: any) => void;
    readonly physics_set_velocity: (a: number, b: number, c: any) => void;
    readonly physics_state: (a: number) => any;
    readonly physics_step: (a: number, b: number) => void;
    readonly physics_step_count: (a: number) => bigint;
    readonly physics_time_days: (a: number) => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
