// newton-wasm: raw WebGL2 viewer.
// Physics in Rust; this JS only renders and drives the RAF loop.

import init, { Physics } from './pkg/newton_wasm.js';

// ----------------------------------------------------------------------------
// WebGL2 helpers
// ----------------------------------------------------------------------------
function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error('Shader error: ' + gl.getShaderInfoLog(sh));
  }
  return sh;
}
function linkProgram(gl, vert, frag) {
  const prog = gl.createProgram();
  gl.attachShader(prog, vert);
  gl.attachShader(prog, frag);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error('Link error: ' + gl.getProgramInfoLog(prog));
  }
  return prog;
}

// ----------------------------------------------------------------------------
// Math helpers (column-major)
// ----------------------------------------------------------------------------
function mat4Create() { return new Float32Array(16); }
function mat4SetScale(x, y, z) {
  const m = new Float32Array(16);
  m[0] = x; m[5] = y; m[10] = z; m[15] = 1;
  return m;
}
function mat4Perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  m[15] = 1;
  return m;
}
function mat4LookAt(eye, center, up) {
  const z = [eye[0]-center[0], eye[1]-center[1], eye[2]-center[2]];
  const zl = Math.hypot(z[0], z[1], z[2]);
  const zz = [z[0]/zl, z[1]/zl, z[2]/zl];
  const x = [up[1]*zz[2] - up[2]*zz[1], up[2]*zz[0] - up[0]*zz[2], up[0]*zz[1] - up[1]*zz[0]];
  const xl = Math.hypot(x[0], x[1], x[2]);
  const xx = [x[0]/xl, x[1]/xl, x[2]/xl];
  const y = [zz[1]*xx[2] - zz[2]*xx[1], zz[2]*xx[0] - zz[0]*xx[2], zz[0]*xx[1] - zz[1]*xx[0]];
  const m = new Float32Array(16);
  m[0]=xx[0]; m[4]=xx[1]; m[8]=xx[2];  m[12]=-(xx[0]*eye[0]+xx[1]*eye[1]+xx[2]*eye[2]);
  m[1]=y[0]; m[5]=y[1]; m[9]=y[2];  m[13]=-(y[0]*eye[0]+y[1]*eye[1]+y[2]*eye[2]);
  m[2]=zz[0]; m[6]=zz[1]; m[10]=zz[2]; m[14]=-(zz[0]*eye[0]+zz[1]*eye[1]+zz[2]*eye[2]);
  m[15]=1;
  return m;
}
function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k*4+r] * b[c*4+k];
      out[c*4+r] = s;
    }
  }
  return out;
}

// ----------------------------------------------------------------------------
// Geometry
// ----------------------------------------------------------------------------
function makeUnitSphere(segments = 24, rings = 16) {
  const positions = [], normals = [], indices = [];
  for (let r = 0; r <= rings; r++) {
    const phi = (r / rings) * Math.PI;
    const y = Math.cos(phi);
    const sr = Math.sin(phi);
    for (let s = 0; s <= segments; s++) {
      const theta = (s / segments) * Math.PI * 2;
      const x = sr * Math.cos(theta);
      const z = sr * Math.sin(theta);
      positions.push(x, y, z);
      normals.push(x, y, z);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * (segments + 1) + s;
      const b = (r + 1) * (segments + 1) + s;
      const c = (r + 1) * (segments + 1) + s + 1;
      const d = r * (segments + 1) + s + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
  };
}
function makeStarfield(count = 3000, radius = 400) {
  const pts = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    pts[i*4+0] = s * Math.cos(theta) * radius;
    pts[i*4+1] = s * Math.sin(theta) * radius;
    pts[i*4+2] = u * radius;
    pts[i*4+3] = 0.3 + 0.7 * Math.random() * Math.random();
  }
  return pts;
}

// ----------------------------------------------------------------------------
// Main
// ----------------------------------------------------------------------------
async function main() {
  await init();

  const canvas = document.getElementById('gl');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) {
    document.body.innerHTML = '<p style="color:#fff;font-family:monospace;padding:2em">WebGL2 not available in this browser.</p>';
    return;
  }

  // Shaders
  const starVert = compileShader(gl, gl.VERTEX_SHADER, `#version 300 es
    in vec3 aPos; in float aBright;
    uniform mat4 uPV;
    out float vBright;
    void main() {
      gl_Position = uPV * vec4(aPos, 1.0);
      gl_PointSize = 1.5 + aBright * 3.0;
      vBright = aBright;
    }`);
  const starFrag = compileShader(gl, gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float;
    in float vBright;
    out vec4 outColor;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      if (d > 0.5) discard;
      outColor = vec4(vBright, vBright, vBright * 0.92, 1.0);
    }`);
  const starProg = linkProgram(gl, starVert, starFrag);
  const starU = { uPV: gl.getUniformLocation(starProg, 'uPV') };
  const starV = { aPos: gl.getAttribLocation(starProg, 'aPos'), aBright: gl.getAttribLocation(starProg, 'aBright') };

  const sphVert = compileShader(gl, gl.VERTEX_SHADER, `#version 300 es
    in vec3 aPos; in vec3 aNormal; in vec3 aColor;
    uniform mat4 uMVP; uniform mat4 uModel; uniform mat3 uModelMat3;
    uniform vec3 uCamPos;
    out vec3 vColor; out vec3 vNormal; out vec3 vViewDir;
    void main() {
      gl_Position = uMVP * vec4(aPos, 1.0);
      vColor = aColor;
      vec3 worldNormal = normalize(uModelMat3 * aNormal);
      vNormal = worldNormal;
      vec4 worldPos = uModel * vec4(aPos, 1.0);
      vViewDir = normalize(uCamPos - worldPos.xyz);
    }`);
  const sphFrag = compileShader(gl, gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float;
    in vec3 vColor; in vec3 vNormal; in vec3 vViewDir;
    out vec4 outColor;
    void main() {
      float ndv = max(dot(vNormal, vViewDir), 0.0);
      float rim = pow(1.0 - ndv, 2.5);
      vec3 base = vColor * (0.25 + 0.75 * ndv);
      vec3 col = base + vec3(0.9, 0.95, 1.0) * rim * 0.5;
      outColor = vec4(col, 1.0);
    }`);
  const sphProg = linkProgram(gl, sphVert, sphFrag);
  const sphU = {
    uMVP: gl.getUniformLocation(sphProg, 'uMVP'),
    uModel: gl.getUniformLocation(sphProg, 'uModel'),
    uModelMat3: gl.getUniformLocation(sphProg, 'uModelMat3'),
    uCamPos: gl.getUniformLocation(sphProg, 'uCamPos'),
  };
  const sphV = { aPos: gl.getAttribLocation(sphProg, 'aPos'), aNormal: gl.getAttribLocation(sphProg, 'aNormal'), aColor: gl.getAttribLocation(sphProg, 'aColor') };

  const lineVert = compileShader(gl, gl.VERTEX_SHADER, `#version 300 es
    in vec3 aPos; in vec3 aColor;
    uniform mat4 uPV;
    out vec3 vColor;
    void main() {
      gl_Position = uPV * vec4(aPos, 1.0);
      vColor = aColor;
    }`);
  const lineFrag = compileShader(gl, gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float;
    in vec3 vColor;
    out vec4 outColor;
    void main() { outColor = vec4(vColor, 0.85); }`);
  const lineProg = linkProgram(gl, lineVert, lineFrag);
  const lineU = { uPV: gl.getUniformLocation(lineProg, 'uPV') };
  const lineV = { aPos: gl.getAttribLocation(lineProg, 'aPos'), aColor: gl.getAttribLocation(lineProg, 'aColor') };

  const quadVert = compileShader(gl, gl.VERTEX_SHADER, `#version 300 es
    in vec2 aPos;
    out vec2 vUV;
    void main() {
      vUV = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }`);
  const quadFrag = compileShader(gl, gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float;
    uniform sampler2D uTex;
    uniform vec2 uTexel;
    in vec2 vUV;
    out vec4 outColor;
    void main() {
      vec3 col = texture(uTex, vUV).rgb;
      col += texture(uTex, vUV + vec2(-1, -1) * uTexel).rgb;
      col += texture(uTex, vUV + vec2( 1, -1) * uTexel).rgb;
      col += texture(uTex, vUV + vec2(-1,  1) * uTexel).rgb;
      col += texture(uTex, vUV + vec2( 1,  1) * uTexel).rgb;
      outColor = vec4(col * 0.45, 1.0);
    }`);
  const quadProg = linkProgram(gl, quadVert, quadFrag);
  const quadU = { uTex: gl.getUniformLocation(quadProg, 'uTex'), uTexel: gl.getUniformLocation(quadProg, 'uTexel') };
  const quadV = { aPos: gl.getAttribLocation(quadProg, 'aPos') };

  // Sphere geometry (shared low-poly)
  const sphere = makeUnitSphere(24, 14);
  const spherePosBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, spherePosBuf);
  gl.bufferData(gl.ARRAY_BUFFER, sphere.positions, gl.STATIC_DRAW);
  const sphereNormalBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sphereNormalBuf);
  gl.bufferData(gl.ARRAY_BUFFER, sphere.normals, gl.STATIC_DRAW);
  const sphereIndexBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sphereIndexBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sphere.indices, gl.STATIC_DRAW);

  // Starfield
  const starPts = makeStarfield(3000, 400);
  const starBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
  gl.bufferData(gl.ARRAY_BUFFER, starPts, gl.STATIC_DRAW);

  // Quad (fullscreen)
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  // Sizing
  let bloomTex = null, bloomFbo = null, bloomDepth = null;
  function resize() {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.floor(w * dpr), ph = Math.floor(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw; canvas.height = ph;
      gl.viewport(0, 0, pw, ph);
      setupBloomTargets();
    }
  }
  function setupBloomTargets() {
    const w = canvas.width, h = canvas.height;
    if (bloomTex) { gl.deleteTexture(bloomTex); gl.deleteFramebuffer(bloomFbo); gl.deleteRenderbuffer(bloomDepth); }
    bloomFbo = gl.createFramebuffer();
    bloomTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, bloomTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bloomTex, 0);
    bloomDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, bloomDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, bloomDepth);
  }
  window.addEventListener('resize', resize);

  // Physics + UI
  const ui = {};
  const $ = (id) => document.getElementById(id);

  let engine = null;
  let trails = []; // { positions: [{x,y,z}], buffer: object }
  let glMode = { bloom: true, trails: true, paused: false };
  let posCache = null;

  const MAX_TRAIL = 500;

  function readState() { if (!posCache) posCache = engine.state(); return posCache; }
  function bodyPos(i) { const s = readState(); return [s[i*6+0], s[i*6+1], s[i*6+2]]; }

  function rebuildTrails() {
    const n = engine.body_count();
    trails = [];
    for (let i = 0; i < n; i++) {
      trails.push({ positions: [], buffer: null, float32: null });
    }
  }

  function loadEngine(preset) {
    engine = new Physics(preset);
    posCache = null;
    rebuildTrails();
    // populate selects
    ui.followBody.innerHTML = '';
    ui.editBody.innerHTML = '';
    for (let i = 0; i < engine.body_count(); i++) {
      const opt = document.createElement('option');
      opt.value = i; opt.textContent = engine.body_name(i);
      ui.followBody.appendChild(opt);
      const opt2 = document.createElement('option');
      opt2.value = i; opt2.textContent = engine.body_name(i);
      ui.editBody.appendChild(opt2);
    }
    const earthIdx = engine.body_index('Earth');
    ui.followBody.value = earthIdx >= 0 ? earthIdx : 0;
    ui.editBody.value = ui.followBody.value;
    refreshEditFields();
    ui.stepVal.textContent = ui.stepRange.value;
  }

  // Camera state
  const camera = {
    orbitTheta: 0.6, orbitPhi: 0.75, orbitDist: 18,
    target: [0, 0, 0],
    fovY: Math.PI / 4, near: 0.01, far: 5000,
    up: [0, 1, 0],
  };

  // UI
  ui.preset = $('preset');
  ui.stepRange = $('step-count');
  ui.stepVal = $('step-count-val');
  ui.pauseBtn = $('pause');
  ui.resetBtn = $('reset');
  ui.pnCb = $('1pn');
  ui.bloomCb = $('bloom');
  ui.trailsCb = $('trails');
  ui.cameraMode = $('camera-mode');
  ui.followBody = $('follow-body');
  ui.editBody = $('edit-body');
  ui.editMass = $('edit-mass');
  ui.editPx = $('edit-px'); ui.editPy = $('edit-py'); ui.editPz = $('edit-pz');
  ui.editVx = $('edit-vx'); ui.editVy = $('edit-vy'); ui.editVz = $('edit-vz');
  ui.editApply = $('edit-apply');

  ui.preset.addEventListener('change', () => loadEngine(ui.preset.value));
  ui.stepRange.addEventListener('input', () => { ui.stepVal.textContent = ui.stepRange.value; });
  ui.pauseBtn.addEventListener('click', () => {
    glMode.paused = !glMode.paused;
    ui.pauseBtn.textContent = glMode.paused ? 'Play' : 'Pause';
  });
  ui.resetBtn.addEventListener('click', () => loadEngine(ui.preset.value));
  ui.pnCb.addEventListener('change', () => {
    engine.set_1pn(ui.pnCb.checked);
    $('hud-1pn').textContent = ui.pnCb.checked ? 'on' : 'off';
  });
  ui.bloomCb.addEventListener('change', () => { glMode.bloom = ui.bloomCb.checked; });
  ui.trailsCb.addEventListener('change', () => { glMode.trails = ui.trailsCb.checked; });

  function refreshEditFields() {
    const i = +ui.editBody.value;
    if (!isFinite(i)) return;
    ui.editMass.value = engine.body_mass(i);
    const p = bodyPos(i);
    const s = readState();
    ui.editPx.value = p[0].toFixed(3); ui.editPy.value = p[1].toFixed(3); ui.editPz.value = p[2].toFixed(3);
    ui.editVx.value = s[i*6+3].toFixed(4); ui.editVy.value = s[i*6+4].toFixed(4); ui.editVz.value = s[i*6+5].toFixed(4);
  }
  ui.editBody.addEventListener('change', refreshEditFields);
  ui.editApply.addEventListener('click', () => {
    const i = +ui.editBody.value;
    const m = parseFloat(ui.editMass.value);
    if (isFinite(m) && m > 0) engine.set_mass(i, m);
    const p = [parseFloat(ui.editPx.value), parseFloat(ui.editPy.value), parseFloat(ui.editPz.value)];
    if (p.every(isFinite)) engine.set_position(i, new Float32Array(p));
    const v = [parseFloat(ui.editVx.value), parseFloat(ui.editVy.value), parseFloat(ui.editVz.value)];
    if (v.every(isFinite)) engine.set_velocity(i, new Float32Array(v));
    posCache = null;
    refreshEditFields();
  });

  // Pointer controls
  const pointer = { dragging: false, lastX: 0, lastY: 0, button: 0 };
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    pointer.dragging = true; pointer.lastX = e.clientX; pointer.lastY = e.clientY; pointer.button = e.button;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointerup', () => { pointer.dragging = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointer.dragging) return;
    const dx = e.clientX - pointer.lastX, dy = e.clientY - pointer.lastY;
    pointer.lastX = e.clientX; pointer.lastY = e.clientY;
    if (pointer.button === 0 && !e.shiftKey) {
      camera.orbitTheta += dx * 0.005;
      camera.orbitPhi = Math.max(0.05, Math.min(Math.PI - 0.05, camera.orbitPhi - dy * 0.005));
    } else {
      const panScale = camera.orbitDist * 0.0012;
      const right = [Math.cos(camera.orbitTheta), 0, -Math.sin(camera.orbitTheta)];
      const fwd = [Math.sin(camera.orbitTheta), 0, Math.cos(camera.orbitTheta)];
      camera.target[0] += (-right[0] * dx + fwd[0] * dy) * panScale;
      camera.target[2] += (-right[2] * dx + fwd[2] * dy) * panScale;
    }
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    camera.orbitDist *= (1 + Math.sign(e.deltaY) * 0.12);
    camera.orbitDist = Math.max(2, Math.min(2000, camera.orbitDist));
  }, { passive: false });

  // Draw helpers
  function drawStars(vp) {
    gl.useProgram(starProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
    gl.enableVertexAttribArray(starV.aPos);
    gl.vertexAttribPointer(starV.aPos, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(starV.aBright);
    gl.vertexAttribPointer(starV.aBright, 1, gl.FLOAT, false, 16, 12);
    gl.uniformMatrix4fv(starU.uPV, false, vp);
    gl.drawArrays(gl.POINTS, 0, 3000);
  }

  function drawSpheres(state, vp, eye) {
    const n = engine.body_count();
    gl.useProgram(sphProg);
    gl.uniform3fv(sphU.uCamPos, new Float32Array(eye));
    for (let i = 0; i < n; i++) {
      const x = state[i*6+0], y = state[i*6+1], z = state[i*6+2];
      const radius = Math.max(engine.body_radius(i) * 8, 0.5);
      const color = engine.body_color(i);
      const model = mat4SetScale(radius, radius, radius);
      model[12] = x; model[13] = y; model[14] = z;
      const modelMat3 = new Float32Array(9);
      modelMat3[0]=radius; modelMat3[4]=radius; modelMat3[8]=radius;
      const mvp = mat4Multiply(vp, model);
      gl.uniformMatrix4fv(sphU.uMVP, false, mvp);
      gl.uniformMatrix4fv(sphU.uModel, false, model);
      gl.uniformMatrix3fv(sphU.uModelMat3, false, modelMat3);
      gl.bindBuffer(gl.ARRAY_BUFFER, spherePosBuf);
      gl.enableVertexAttribArray(sphV.aPos);
      gl.vertexAttribPointer(sphV.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, sphereNormalBuf);
      gl.enableVertexAttribArray(sphV.aNormal);
      gl.vertexAttribPointer(sphV.aNormal, 3, gl.FLOAT, false, 0, 0);
      // color: instanced per-body via a small per-body buffer
      let colorBuf = colorBufs.get(i);
      if (!colorBuf) {
        colorBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, colorBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([color[0], color[1], color[2]]), gl.STATIC_DRAW);
        colorBufs.set(i, colorBuf);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, colorBuf);
      gl.enableVertexAttribArray(sphV.aColor);
      gl.vertexAttribPointer(sphV.aColor, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sphereIndexBuf);
      gl.drawElements(gl.TRIANGLES, sphere.indices.length, gl.UNSIGNED_SHORT, 0);
    }
  }
  const colorBufs = new Map();

  function drawTrails(state, vp) {
    if (!glMode.trails) return;
    gl.useProgram(lineProg);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(lineU.uPV, false, vp);
    for (let i = 0; i < trails.length; i++) {
      const trail = trails[i];
      if (!trail || trail.positions.length < 2) continue;
      const color = engine.body_color(i);
      const r = color[0] * 0.85, g = color[1] * 0.85, b = color[2] * 0.85;
      const nPts = trail.positions.length;
      if (!trail.float32 || trail.float32.length < nPts * 6) {
        trail.float32 = new Float32Array(MAX_TRAIL * 6);
      }
      for (let j = 0; j < nPts; j++) {
        const off = j * 6;
        trail.float32[off+0] = trail.positions[j].x;
        trail.float32[off+1] = trail.positions[j].y;
        trail.float32[off+2] = trail.positions[j].z;
        trail.float32[off+3] = r;
        trail.float32[off+4] = g;
        trail.float32[off+5] = b;
      }
      if (!trail.buffer) trail.buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, trail.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, trail.float32.subarray(0, nPts * 6), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(lineV.aPos);
      gl.vertexAttribPointer(lineV.aPos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(lineV.aColor);
      gl.vertexAttribPointer(lineV.aColor, 3, gl.FLOAT, false, 24, 12);
      gl.drawArrays(gl.LINE_STRIP, 0, nPts);
    }
    gl.disable(gl.BLEND);
  }

  function drawBloomComposite() {
    gl.useProgram(quadProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, bloomTex);
    gl.uniform1i(quadU.uTex, 0);
    gl.uniform2f(quadU.uTexel, 1 / canvas.width, 1 / canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(quadV.aPos);
    gl.vertexAttribPointer(quadV.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Render loop
  let lastTime = performance.now();
  let fpsSmooth = 60;

  function frame(now) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    fpsSmooth = 0.9 * fpsSmooth + 0.1 * (1 / Math.max(dt, 1e-3));
    resize();

    const steps = glMode.paused ? 0 : parseInt(ui.stepRange.value, 10);
    if (steps > 0) {
      engine.step(steps);
      posCache = null;
    }
    const n = engine.body_count();
    const state = engine.state();

    // Update trails
    if (glMode.trails) {
      for (let i = 0; i < n; i++) {
        const x = state[i*6+0], y = state[i*6+1], z = state[i*6+2];
        const trail = trails[i];
        if (!trail) continue;
        const last = trail.positions[trail.positions.length - 1];
        if (!last || (last.x-x)**2 + (last.y-y)**2 + (last.z-z)**2 > 0.09) {
          trail.positions.push({ x, y, z });
          if (trail.positions.length > MAX_TRAIL) trail.positions.shift();
        }
      }
    }

    // Camera
    let eye, target;
    if (ui.cameraMode.value === 'follow') {
      const fi = +ui.followBody.value;
      const fx = state[fi*6+0], fy = state[fi*6+1], fz = state[fi*6+2];
      target = [fx, fy, fz];
      eye = [
        fx + camera.orbitDist * Math.sin(camera.orbitPhi) * Math.sin(camera.orbitTheta),
        fy + camera.orbitDist * Math.cos(camera.orbitPhi),
        fz + camera.orbitDist * Math.sin(camera.orbitPhi) * Math.cos(camera.orbitTheta),
      ];
    } else {
      target = camera.target;
      eye = [
        camera.target[0] + camera.orbitDist * Math.sin(camera.orbitPhi) * Math.sin(camera.orbitTheta),
        camera.target[1] + camera.orbitDist * Math.cos(camera.orbitPhi),
        camera.target[2] + camera.orbitDist * Math.sin(camera.orbitPhi) * Math.cos(camera.orbitTheta),
      ];
    }

    const aspect = canvas.width / canvas.height;
    const proj = mat4Perspective(camera.fovY, aspect, camera.near, camera.far);
    const view = mat4LookAt(eye, target, camera.up);
    const vp = mat4Multiply(proj, view);

    // Pass 1: stars + spheres into bloom target (if enabled)
    if (glMode.bloom) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFbo);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.clearColor(0.0, 0.0, 0.0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawStars(vp);
      drawSpheres(state, vp, eye);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0.02, 0.02, 0.05, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      // bloom composite
      drawBloomComposite();
      // trails over bloom
      drawTrails(state, vp);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0.02, 0.02, 0.05, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      drawStars(vp);
      gl.enable(gl.DEPTH_TEST);
      drawSpheres(state, vp, eye);
      gl.disable(gl.DEPTH_TEST);
      drawTrails(state, vp);
    }

    // HUD
    $('hud-fps').textContent = Math.round(fpsSmooth).toString();
    $('hud-step').textContent = engine.step_count().toString();
    $('hud-time').textContent = Math.round(engine.time_days()).toLocaleString() + ' d';
    const e = engine.energy();
    $('hud-energy').textContent = isFinite(e) ? e.toFixed(3) : 'n/a';

    requestAnimationFrame(frame);
  }

  // Boot
  loadEngine(ui.preset.value);
  refreshEditFields();
  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error(err);
  document.body.innerHTML = '<pre style="color:#f88;padding:2em">Error: ' + (err && err.message ? err.message : err) + '</pre>';
});
