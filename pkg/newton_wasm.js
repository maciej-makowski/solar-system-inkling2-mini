/* @ts-self-types="./newton_wasm.d.ts" */

export class Physics {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PhysicsFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_physics_free(ptr, 0);
    }
    /**
     * Color of a body (as [r,g,b] each in [0,1]).
     * @param {number} i
     * @returns {Float32Array}
     */
    body_color(i) {
        const ret = wasm.physics_body_color(this.__wbg_ptr, i);
        return ret;
    }
    /**
     * Number of bodies.
     * @returns {number}
     */
    body_count() {
        const ret = wasm.physics_body_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Get body index by name.
     * @param {string} name
     * @returns {number}
     */
    body_index(name) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.physics_body_index(this.__wbg_ptr, ptr0, len0);
        return ret;
    }
    /**
     * Mass of a body.
     * @param {number} i
     * @returns {number}
     */
    body_mass(i) {
        const ret = wasm.physics_body_mass(this.__wbg_ptr, i);
        return ret;
    }
    /**
     * Name of a body.
     * @param {number} i
     * @returns {string}
     */
    body_name(i) {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.physics_body_name(this.__wbg_ptr, i);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Radius (render scale) of a body.
     * @param {number} i
     * @returns {number}
     */
    body_radius(i) {
        const ret = wasm.physics_body_radius(this.__wbg_ptr, i);
        return ret;
    }
    /**
     * Energy of the current state (mechanical, in AU³/day² solar-mass-normalized).
     * @returns {number}
     */
    energy() {
        const ret = wasm.physics_energy(this.__wbg_ptr);
        return ret;
    }
    /**
     * Load a preset by label ("solar_system", "figure_eight", ...).
     * @param {string} preset
     */
    constructor(preset) {
        const ptr0 = passStringToWasm0(preset, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.physics_new(ptr0, len0);
        this.__wbg_ptr = ret;
        PhysicsFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Full reset: reload the current preset.
     */
    reset() {
        wasm.physics_reset(this.__wbg_ptr);
    }
    /**
     * Toggle the 1PN precession correction.
     * @param {boolean} on
     */
    set_1pn(on) {
        wasm.physics_set_1pn(this.__wbg_ptr, on);
    }
    /**
     * Set the timestep in days.
     * @param {number} dt
     */
    set_dt(dt) {
        wasm.physics_set_dt(this.__wbg_ptr, dt);
    }
    /**
     * Set mass of a body (does NOT change render radius).
     * @param {number} i
     * @param {number} m
     */
    set_mass(i, m) {
        wasm.physics_set_mass(this.__wbg_ptr, i, m);
    }
    /**
     * Set position of a body.
     * @param {number} i
     * @param {Float32Array} p
     */
    set_position(i, p) {
        wasm.physics_set_position(this.__wbg_ptr, i, p);
    }
    /**
     * Set velocity of a body (for user editing in the UI).
     * @param {number} i
     * @param {Float32Array} v
     */
    set_velocity(i, v) {
        wasm.physics_set_velocity(this.__wbg_ptr, i, v);
    }
    /**
     * Take a snapshot: Float32Array of [position(3), velocity(3)] per body.
     * @returns {Float32Array}
     */
    state() {
        const ret = wasm.physics_state(this.__wbg_ptr);
        return ret;
    }
    /**
     * Step the simulation `n` times.
     * @param {number} n
     */
    step(n) {
        wasm.physics_step(this.__wbg_ptr, n);
    }
    /**
     * Current step count.
     * @returns {bigint}
     */
    step_count() {
        const ret = wasm.physics_step_count(this.__wbg_ptr);
        return BigInt.asUintN(64, ret);
    }
    /**
     * Current sim time in days.
     * @returns {number}
     */
    time_days() {
        const ret = wasm.physics_time_days(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) Physics.prototype[Symbol.dispose] = Physics.prototype.free;
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbg_length_6e9d2869242cabf3: function(arg0) {
            const ret = arg0.length;
            return ret;
        },
        __wbg_new_with_length_5c0c9043ebd9ec32: function(arg0) {
            const ret = new Float32Array(arg0 >>> 0);
            return ret;
        },
        __wbg_prototypesetcall_22b1bb88c4ec5c5a: function(arg0, arg1, arg2) {
            Float32Array.prototype.set.call(getArrayF32FromWasm0(arg0, arg1), arg2);
        },
        __wbg_set_index_839acc297b0f8e94: function(arg0, arg1, arg2) {
            arg0[arg1 >>> 0] = arg2;
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            table.set(0, undefined);
            table.set(1024, undefined);
            table.set(1025, null);
            table.set(1026, true);
            table.set(1027, false);
        },
    };
    return {
        __proto__: null,
        "./newton_wasm_bg.js": import0,
    };
}

const PhysicsFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_physics_free(ptr, 1));

function getArrayF32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

let cachedFloat32ArrayMemory0 = null;
function getFloat32ArrayMemory0() {
    if (cachedFloat32ArrayMemory0 === null || cachedFloat32ArrayMemory0.byteLength === 0) {
        cachedFloat32ArrayMemory0 = new Float32Array(wasm.memory.buffer);
    }
    return cachedFloat32ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === undefined) {
        const buf = cachedTextEncoder.encode(arg);
        const ptr = malloc(buf.length, 1) >>> 0;
        getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
        WASM_VECTOR_LEN = buf.length;
        return ptr;
    }

    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;

    const mem = getUint8ArrayMemory0();

    let offset = 0;

    for (; offset < len; offset++) {
        const code = arg.charCodeAt(offset);
        if (code > 0x7F) break;
        mem[ptr + offset] = code;
    }
    if (offset !== len) {
        if (offset !== 0) {
            arg = arg.slice(offset);
        }
        ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
        const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
        const ret = cachedTextEncoder.encodeInto(arg, view);

        offset += ret.written;
        ptr = realloc(ptr, len, offset, 1) >>> 0;
    }

    WASM_VECTOR_LEN = offset;
    return ptr;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(bytes) {
    numBytesDecoded += bytes.length;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
        cachedTextDecoder.decode();
        numBytesDecoded = bytes.length;
    }
    return cachedTextDecoder.decode(bytes);
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function (arg, view) {
        const buf = cachedTextEncoder.encode(arg);
        view.set(buf);
        return {
            read: arg.length,
            written: buf.length
        };
    };
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedFloat32ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

let __wbg_init_promise;
async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;
    if (__wbg_init_promise === undefined) {
        __wbg_init_promise = __wbg_init_once(module_or_path);
        __wbg_init_promise.catch(() => { __wbg_init_promise = undefined; });
    }
    return __wbg_init_promise;
}

async function __wbg_init_once(module_or_path) {

    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('newton_wasm_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
