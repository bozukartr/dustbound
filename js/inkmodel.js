'use strict';
/* ==========================================================
   FRONTIER'S END — oyunun 3B modeli, elle çizilmiş gibi
   Karakterin kendisi (js/models3d.js, sinemadaki ayrıntılı yüzüyle) küçük bir çizicide ham olarak alınır: her noktada hangi
   parça, hangi renk, hangi yöne bakıyor, ne kadar uzakta. Resim bunlardan çizilir:
     kontur   parçaların ve derinliğin sınırları çizgilere ayrılır, üstlerinden kalemle geçilir (js/inkart.js InkPen.ribbon)
     gölge    güneş ve şapkanın düşürdüğü gölge el taraması olur
     boya     parçanın kendi rengi, suluboya
   ========================================================== */
const InkModel = (() => {
  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aAux;
uniform mat4 uVP, uLVP; uniform mat4 uBones[24]; out vec3 vL; out vec3 vN; out vec4 vC; out vec4 vX; out vec4 vS; out vec3 vW;
mat4 pose(inout vec3 local, int material){
  if (material >= 40 && material < 58) material = material < 50 ? 28 : 0; else if (material >= 100) material = material < 110 ? 30 : 31;
  int bi = int(aAux.x * 255.0 + 0.5); mat4 B = uBones[bi];
  if (material == 28) {
    float y = local.y;
    if (bi == 2) { float r = smoothstep(10.56, 13.24, y); B = uBones[1] * (1.0-r) + B * r; }
    else if (bi >= 4 && bi <= 11) { int upper = bi - (bi & 1); bool leg = upper >= 8; float h = leg ? 5.25 : 13.2, lower = 1.0 - smoothstep(h-.72, h+.72, y); B = uBones[upper] * (1.0-lower) + uBones[upper+1] * lower; float join = leg ? smoothstep(8.28, 10.14, y) : smoothstep(16.17, 18.05, y); B = B * (1.0-join) + uBones[leg ? 1 : 2] * join; }
  } else if (material == 31) { float side = smoothstep(2.15, 4.95, abs(local.z)), w = side * (1.0 - smoothstep(16.2, 18.05, local.y)); B = B * (1.0-w) + uBones[local.z < 0.0 ? 4 : 6] * w; }
  else if (material == 30) { mat4 thigh = uBones[local.z < 0.0 ? 8 : 10]; float bend = clamp(1.0 - dot(B[1].xyz, thigh[1].xyz), 0.0, 1.0), free = 1.0 - smoothstep(7.25, 10.7, local.y), front = smoothstep(-2.35, 1.34, local.x), follow = free * mix(0.11, 0.84, front); local.y += max(0.0, 8.1-local.y) * bend * (1.0 - front); local.z *= 1.0 + 0.13 * free * bend; B = B * (1.0-follow) + thigh * follow; }
  return B;
}
void main(){ vec3 l = aPos; int m = int(aCol.a * 255.0 + 0.5); mat4 B = pose(l, m); vec4 w = B * vec4(l, 1.0); vL = aPos; vN = mat3(B) * aNor; vC = aCol; vX = aAux; vW = w.xyz; vS = uLVP * w; gl_Position = uVP * w; }`;
  const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vL; in vec3 vN; in vec4 vC; in vec4 vX; in vec4 vS; in vec3 vW; uniform sampler2DShadow uSh; uniform vec3 uSun, uEye; uniform float uPass;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  if (uPass < 0.5) { o0 = o1 = o2 = vec4(0.0); return; }
  vec3 n = normalize(vN); if (dot(n, uEye - vW) < 0.0) n = -n; int m = int(vC.a * 255.0 + 0.5);
  float d = dot(n, uSun), s = 0.0; vec3 p = vS.xyz / vS.w * 0.5 + 0.5; p.z -= 0.004;
  for (int i = 0; i < 4; i++) s += texture(uSh, p + vec3(float(i & 1) - 0.5, float(i >> 1) - 0.5, 0.0) * 0.0022); s *= 0.25;
  float lit = min(smoothstep(-0.12, 0.42, d), s);
  // saç, sakal ve hasır için tel ve örgü çizgileri; desenli kumaşta desen
  float a = atan(vL.z, vL.x), ink = 0.0; int f = m >= 100 ? (m - 100) % 10 : m >= 40 && m < 50 ? m - 40 : -1;
  if (m == 14 || m == 26 || m == 27) { float q = a * 9.0 + vL.y * 1.3 + sin(vL.y * 3.0) * 0.4 + vL.z * 2.4, w = abs(fract(q) - 0.5); ink = 1.0 - smoothstep(0.05, 0.13, w); }
  else if (m == 20) { float q = length(vL.xz) * 3.2, r = vL.y * 3.6; ink = max(1.0 - smoothstep(0.05, 0.14, abs(fract(q) - 0.5)), 1.0 - smoothstep(0.05, 0.14, abs(fract(r) - 0.5))) * 0.8; }
  else if (f == 1 || f == 6) { float q = a * 10.0; ink = 1.0 - smoothstep(0.04, 0.11, abs(fract(q) - 0.5)); }
  else if (f == 2 || f == 5) { float q = a * 5.0, r = vL.y * 1.1; ink = max(1.0 - smoothstep(0.05, 0.12, abs(fract(q) - 0.5)), 1.0 - smoothstep(0.05, 0.12, abs(fract(r) - 0.5))); }
  o0 = vec4(vC.rgb, (float(m) + 1.0) / 255.0); o1 = vec4(n * 0.5 + 0.5, lit); float z = gl_FragCoord.z; float hi = floor(z * 255.0) / 255.0; o2 = vec4(hi, fract(z * 255.0), ink, vX.x);
}`;
  let gl = null, P = null, fb = null, tx = null, W0 = 0, H0 = 0, shT = null, shF = null, U = {};
  const SH = 1024, meshes = new Map(), GEO = new Map();
  function init() {
    if (gl && !gl.isContextLost()) return true; const cv = document.createElement('canvas'); cv.width = cv.height = 4; gl = cv.getContext('webgl2', { antialias: false, alpha: true }); if (!gl) return false; GEO.clear(); W0 = 0;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('InkModel: ' + gl.getShaderInfoLog(o)); return o; };
    P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error('InkModel: ' + gl.getProgramInfoLog(P)); for (const n of ['uVP', 'uLVP', 'uBones', 'uSh', 'uSun', 'uEye', 'uPass']) U[n] = gl.getUniformLocation(P, n);
    shT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH); for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return true;
  }
  function size(w, h) { if (w === W0 && h === H0) return; if (tx) { tx.forEach(t => gl.deleteTexture(t)); gl.deleteRenderbuffer(fb.d); gl.deleteFramebuffer(fb.f); } W0 = w; H0 = h; fb = { f: gl.createFramebuffer(), d: gl.createRenderbuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, fb.f); tx = [0, 1, 2].map(i => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; }); gl.bindRenderbuffer(gl.RENDERBUFFER, fb.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fb.d); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]); }
  const upload = (m) => { let g = GEO.get(m); if (g) return g; if (GEO.size > 40) { for (const q of GEO.values()) { gl.deleteBuffer(q.b); gl.deleteVertexArray(q.v); } GEO.clear(); } g = { v: gl.createVertexArray(), b: gl.createBuffer(), n: m.count }; gl.bindVertexArray(g.v); gl.bindBuffer(gl.ARRAY_BUFFER, g.b); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(m.buf, 0, m.count * 32), gl.STATIC_DRAW); for (const [i, n, t, o, z] of [[0, 3, gl.FLOAT, 0, false], [1, 3, gl.FLOAT, 12, false], [2, 4, gl.UNSIGNED_BYTE, 24, true], [3, 4, gl.UNSIGNED_BYTE, 28, true]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, z, 32, o); } GEO.set(m, g); return g; };
  /* parts: [{ mesh, bones }], cam: { eye, at, fov } → ham görüntü (yukarıdan aşağı) */
  function shoot(parts, cam, w, h, sun) {
    if (!init()) return null; const M = D3.M4; size(w, h); const VP = M.mul(persp(cam.fov * Math.PI / 180, w / h, cam.near || 10, cam.far || 400), M.lookAt(cam.eye, cam.at, [0, 1, 0])), c = cam.mid || [0, 14, 0], S = V(sun), LP = M.mul(M.ortho(-(cam.box || 20), cam.box || 20, -(cam.box || 20), cam.box || 20, 1, 160), M.lookAt([c[0] + S[0] * 80, c[1] + S[1] * 80, c[2] + S[2] * 80], c, [0, 1, 0]));
    gl.useProgram(P); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.uniformMatrix4fv(U.uLVP, false, LP); gl.uniform3fv(U.uSun, S); gl.uniform3fv(U.uEye, cam.eye); gl.uniform1i(U.uSh, 0); gl.activeTexture(gl.TEXTURE0);
    const all = () => { for (const p of parts) { const g = upload(p.mesh); gl.uniformMatrix4fv(U.uBones, false, p.bones); gl.bindVertexArray(g.v); gl.drawArrays(gl.TRIANGLES, 0, g.n); } };
    gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(U.uPass, 0); gl.uniformMatrix4fv(U.uVP, false, LP); all();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.f); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, shT); gl.uniform1f(U.uPass, 1); gl.uniformMatrix4fv(U.uVP, false, VP); all();
    // oku; yalnız modelin kapladığı kutu işlenir (kenarda birkaç nokta pay), satırlar yukarıdan aşağı çevrilir
    const raw = [0, 1, 2].map(i => { const a = new Uint8Array(w * h * 4); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }), A = new Uint32Array(raw[0].buffer); let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0, o = (h - 1 - y) * w; x < w; x++) if (A[o + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } if (x1 < 0) return null;
    const m = 12; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w, x1 + m + 1); y1 = Math.min(h, y1 + m + 1); const W = x1 - x0, H = y1 - y0, R = raw.map(a => { const b = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) { const o = ((h - 1 - y - y0) * w + x0) * 4; b.set(a.subarray(o, o + W * 4), y * W * 4); } return b; });
    const n = cam.near || 10, f = cam.far || 400, Z = new Float32Array(W * H); for (let i = 0; i < Z.length; i++) { const z = R[2][i * 4] / 255 + R[2][i * 4 + 1] / 65025; Z[i] = R[0][i * 4 + 3] ? 2 * n * f / (f + n - (2 * z - 1) * (f - n)) : 1e4; }
    return { w: W, h: H, x: x0, y: y0, C: R[0], N: R[1], X: R[2], Z };
  }
  const persp = (f, asp, n, r) => { const m = new Float32Array(16), t = 1 / Math.tan(f / 2); m[0] = t / asp; m[5] = t; m[10] = (r + n) / (n - r); m[11] = -1; m[14] = 2 * r * n / (n - r); return m; };
  const V = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };

  /* ---------------- görüntüden çizgiye ---------------- */
  /* sınırlar: 1 ince (aynı parçada kırışık), 2 parça sınırı, 3 dış kontur */
  function edges(R) {
    const { w, h, C, N, Z } = R, E = new Uint8Array(w * h), dz = 0.34;
    const kind = (i, j) => { const a = C[i * 4 + 3], b = C[j * 4 + 3]; if (!a && !b) return 0; if (!a || !b) return 3; const d = Math.abs(Z[i] - Z[j]); if (d > dz * 2.2) return 3; const c = Math.abs(C[i * 4] - C[j * 4]) + Math.abs(C[i * 4 + 1] - C[j * 4 + 1]) + Math.abs(C[i * 4 + 2] - C[j * 4 + 2]); if (d > dz) return 2; if (c > 46 && (a !== b || c > 90)) return 2; const n = (N[i * 4] - 127.5) * (N[j * 4] - 127.5) + (N[i * 4 + 1] - 127.5) * (N[j * 4 + 1] - 127.5) + (N[i * 4 + 2] - 127.5) * (N[j * 4 + 2] - 127.5); return n < 127.5 * 127.5 * 0.55 && !(a === b && (a === 15 || a === 27 || a === 28)) ? 1 : 0; };
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const i = y * w + x, k = Math.max(kind(i, i + 1), kind(i, i + w)); if (k) E[i] = k; } return E;
  }
  /* Zhang-Suen inceltme: yalnız çizgi noktalarında dolaşır */
  function thin(E, w, h) {
    let L = []; for (let i = 0; i < E.length; i++) if (E[i]) { const x = i % w; if (x < 1 || x > w - 2 || i < w || i > w * (h - 1)) E[i] = 0; else L.push(i); }
    for (let it = 0; it < 12; it++) { let ch = 0; for (const st of [0, 1]) { const del = []; for (const i of L) { if (!E[i]) continue; const p = [E[i - w], E[i - w + 1], E[i + 1], E[i + w + 1], E[i + w], E[i + w - 1], E[i - 1], E[i - w - 1]]; let b = 0, a = 0; for (let k = 0; k < 8; k++) { if (p[k]) b++; if (!p[k] && p[(k + 1) & 7]) a++; } if (b < 2 || b > 6 || a !== 1) continue; if (st ? (p[0] && p[2] && p[6]) || (p[0] && p[4] && p[6]) : (p[0] && p[2] && p[4]) || (p[2] && p[4] && p[6])) continue; del.push(i); } for (const i of del) E[i] = 0; ch += del.length; } if (!ch) break; L = L.filter(i => E[i]); }
    return L;
  }
  /* çizgileri izle: [{ p: noktalar, k: tür }] */
  function trace(E, L, w) {
    const D = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1], C8 = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1], deg = (i) => { let n = 0; for (let k = 0; k < 8; k++) if (!E[i + C8[k]] && E[i + C8[(k + 1) & 7]]) n++; return n; }, used = new Uint8Array(E.length), out = [];
    const go = (i, first) => { const p = [i], K = [0, 0, 0, 0]; used[i] = 1; K[E[i]]++; let c = first, prev = i; while (c !== undefined) { p.push(c); K[E[c]]++; if (used[c]) break; used[c] = 1; const n = deg(c); if (n > 2 && p.length > 2) break; let nx; for (const d of D) { const q = c + d; if (E[q] && !used[q] && q !== prev) { nx = q; break; } } prev = c; c = nx; } return { p: p.map(q => [q % w, (q / w) | 0]), k: K[3] > p.length * 0.4 ? 3 : K[2] + K[3] > p.length * 0.4 ? 2 : 1 }; };
    const starts = L.filter(i => deg(i) !== 2 && E[i] === 3).concat(L.filter(i => deg(i) !== 2 && E[i] < 3)); for (const i of [...starts, ...L]) for (const d of D) { const q = i + d; if (E[q] && !used[q]) { const l = go(i, q); if (l.p.length > 1) out.push(l); } else if (!used[i] && deg(i) === 0) used[i] = 1; } return out;
  }
  /* uçları birbirine değen parçaları tek çizgide birleştir (en düz gidenler önce): kontur bütün çizilir */
  function join(S, tol) {
    const cell = new Map(), key = (x, y) => ((x / tol) | 0) * 8192 + ((y / tol) | 0), dir = (p, e) => { const n = p.length, a = e ? p[n - 1] : p[0], b = e ? p[Math.max(0, n - 7)] : p[Math.min(n - 1, 6)], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(a[0] - b[0]) / d, (a[1] - b[1]) / d]; };
    const ends = []; S.forEach((q) => { q.on = [null, null]; for (const e of [0, 1]) { const p = e ? q.p[q.p.length - 1] : q.p[0], o = { q, e, p, d: dir(q.p, e) }; ends.push(o); const k = key(p[0], p[1]); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(o); } });
    const C = []; for (const a of ends) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const b of cell.get(key(a.p[0] + i * tol, a.p[1] + j * tol)) || []) { if (b === a || (b.q === a.q && a.q.p.length < 12)) continue; const l = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]); if (l > tol) continue; const c = -(a.d[0] * b.d[0] + a.d[1] * b.d[1]); if (c > 0.1) C.push([c - l / tol * 0.3 + (a.q.k === b.q.k ? 0.4 : 0), a, b]); }
    C.sort((x, y) => y[0] - x[0]); for (const [, a, b] of C) if (!a.q.on[a.e] && !b.q.on[b.e]) { a.q.on[a.e] = b; b.q.on[b.e] = a; }
    const out = [], done = new Set(); for (const pass of [0, 1]) for (const q of S) { if (done.has(q) || (!pass && q.on[0] && q.on[1])) continue; let e = q.on[0] && !q.on[1] ? 1 : 0, c = q; const P = [], K = [0, 0, 0, 0]; while (c && !done.has(c)) { done.add(c); K[c.k] += c.p.length; P.push(...(e ? c.p.slice().reverse() : c.p)); const nx = c.on[e ? 0 : 1]; if (!nx) break; e = nx.e; c = nx.q; } out.push({ p: P, k: K[3] > P.length * 0.4 ? 3 : K[2] + K[3] > P.length * 0.4 ? 2 : 1 }); }
    return out;
  }
  const smooth = (p, r) => { if (p.length < 4) return p; const n = p.length, cl = Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) < 2.5 && n > 12, o = []; for (let i = 0; i < n; i++) { let x = 0, y = 0, c = 0; for (let k = -r; k <= r; k++) { let j = i + k; if (cl) j = (j + n) % n; else if (j < 0 || j >= n) continue; const q = r + 1 - Math.abs(k); x += p[j][0] * q; y += p[j][1] * q; c += q; } o.push(!cl && (i === 0 || i === n - 1) ? p[i] : [x / c, y / c]); } if (cl) o.closed = true; return o; };

  /* ham görüntüyü çiz → saydam zeminli tuval. s: çizgi ölçeği (ham görüntünün noktası). Boya konturun altında kalır: ne kayar ne taşar */
  const sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  function draw(R, s, o = {}) {
    const { w, h, C, N, X, Z } = R, T = InkArt.tile(), Q = InkArt.tile(1), g = new InkPen(w, h, 1, 0, 0); g.pw = 1.45 * s; g.k = s; const c = document.createElement('canvas'); c.width = w; c.height = h; const G2 = c.getContext('2d'), D = G2.createImageData(w, h), d = D.data, I = g.I.createImageData(w, h), q = I.data, S = g.S.createImageData(w, h), b = S.data, sat = o.sat === undefined ? 1.16 : o.sat, warm = o.warm || [1, 1, 1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const j = (y * w + x) * 4, m = C[j + 3]; if (!m) continue; const M = m - 1, eye = M === 24, face = eye || M === 23 || M === 25, l = C[j] * 0.3 + C[j + 1] * 0.59 + C[j + 2] * 0.11, lit = N[j + 3] / 255, n0 = Q[(y & 255) * 256 + (x & 255)], n1 = T[(y & 255) * 256 + (x & 255)], jag = (n1 - 0.5) * 0.10 + (n0 - 0.5) * 0.06;
      // iki kat boya: aydınlık, yarı gölge, koyu gölge. Sınırları fırça izi gibi oynar
      const g1 = 1 - sm(0.46, 0.56, lit + jag), g2 = 1 - sm(0.10, 0.20, lit + jag), hi = sm(0.90, 0.97, lit + jag * 0.6), f = face ? 0.62 : 1, k = (1 + 0.07 * hi) * (1 - 0.23 * f * g1) * (1 - 0.24 * f * g2) * (0.975 + ((n1 - 0.5) * 0.17 + (n0 - 0.5) * 0.09) * (1.15 - l / 300)), lift = eye ? 0 : 15;
      const v0 = l + (C[j] - l) * sat, v1 = l + (C[j + 1] - l) * sat, v2 = l + (C[j + 2] - l) * sat; d[j] = clamp((v0 * 0.96 + lift) * k * warm[0] + 5 * hi, 0, 255); d[j + 1] = clamp((v1 * 0.96 + lift * 0.86) * k * warm[1], 0, 255); d[j + 2] = clamp((v2 * 0.96 + lift * 0.72) * k * warm[2] + 9 * g1, 0, 255); d[j + 3] = 255;
      b[j + 3] = 255 * clamp((1 - lit) * (eye ? 0 : face ? 0.30 : 0.70) * (0.62 + l / 520), 0, 0.84);
      const t = X[j + 2]; if (t > 40) { q[j] = 42; q[j + 1] = 26; q[j + 2] = 18; q[j + 3] = t * (l < 60 ? 0.35 : 0.5) * sm(0, 60, d[j] + d[j + 1]); }
    }
    G2.putImageData(D, 0, 0); g.S.putImageData(S, 0, 0); g.I.putImageData(I, 0, 0); InkArt.hatch(g, o); G2.drawImage(g.H.canvas, 0, 0);
    const E = edges(R), L = join(trace(E, thin(E, w, h), w), 5 * s), W = o.lines || [0, 0.75, 1.25, 2.3], at = (x, y) => C[((y | 0) * w + (x | 0)) * 4 + 3] - 1;
    for (const p0 of L) { const n = p0.p.length; if (n < (p0.k === 1 ? 10 : p0.k === 2 ? 4 : 2) * s) continue; const m0 = p0.p[n >> 1], eye = [24, 25].includes(at(m0[0], m0[1])), p = smooth(p0.p, Math.max(2, Math.round((eye ? 1.2 : 2.4) * s)));
      g.ribbon(p, W[p0.k] * g.pw * (eye ? 0.55 : 1), { jit: eye ? 0.05 : p0.k === 3 ? 0.16 : 0.24, flat: p0.k > 1, whole: true }); }
    G2.drawImage(g.I.canvas, 0, 0); return c;
  }
  /* resim: istenen boyda, kenarları yumuşak (iki kat büyük çizilip küçültülür) */
  function picture(parts, cam, w, h, o = {}) {
    const ss = o.ss || 2, R = shoot(parts, cam, Math.round(w * ss), Math.round(h * ss), o.sun || [-0.42, 0.62, 0.78]); if (!R) return null; const F = draw(R, (o.pen || 1) * ss, o), c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(F, R.x / ss, R.y / ss, F.width / ss, F.height / ss); return c;
  }

  /* ---------------- karakter ---------------- */
  const RIG = { mouth: 14, eye: 15, brow: 16, iris: 17, upperLip: 18, lowerLip: 19, upperLid: 20, lowerLid: 21 }, look = (l, wear) => { const L = Object.assign({}, l, { faceRig: RIG, gun: false, backGun: false }); if (wear) Object.assign(L, wearLook(wear, L)); return L; };
  /* üstlük eşyası giyilince görünüş: oyuncununkiyle aynı kural (js/entities.js lookNow) */
  function wearLook(c) { return { coat: c.col, coatLen: c.len || 0, outfit: c.style || 'jacket', cp: c.cp || 0, vestC: c.vestC || 0, vestP: c.vestP || 0 }; }
  function human(l, wear, yaw = 0, age = 18) {
    const L = look(l, wear), HL = D3.humanLook(L, {}, age), key = JSON.stringify(HL); let m = meshes.get(key); if (!m) { if (meshes.size > 60) meshes.clear(); m = D3.buildHuman(HL); meshes.set(key, m); }
    const B = new Float32Array(24 * 16), p = Cinema.kit.P.stand(2.2, 1), root = D3.M4.rotY(yaw); p.t = null; p[3] = [0, -0.10, 0.02]; p[1] = [0, 0, 0]; p[2] = [0, 0.10, 0]; p[4] = [0.13, 0, -0.04]; p[5] = [0, 0, 0.26]; p[6] = [-0.30, 0, -0.42]; p[7] = [0.62, 0, 1.12]; p[8] = [0.07, 0, 0.10]; p[9] = [0, 0, -0.05]; p[10] = [-0.09, 0, -0.06]; p[11] = [0, 0, -0.03]; D3.skelPose(D3.HUMAN_SK, p, root, B); for (let i = 12; i < 24; i++) B.copyWithin(i * 16, 48, 64); return { mesh: m, bones: B };
  }
  const lines = (E, w, h, s) => join(trace(E, thin(E, w, h), w), 3.2 * s);
  /* at: oyunun atı, bekleme duruşunda. x, z: karaktere göre yeri */
  function horse(l, yaw, x = 0, z = 0, t = 3.1, fn) {
    const HL = D3.horseHL(l || {}, !(l && l.bare), !!(l && l.bags)), key = 'at' + JSON.stringify(HL); let m = meshes.get(key); if (!m) { m = D3.buildHorse(HL); meshes.set(key, m); }
    const M = D3.M4, B = new Float32Array(24 * 16), r = M.mul(M.translate(x, 0, z), M.mul(M.rotY(yaw), M.scale(0.823, 0.823, 0.823))); const p = D3.HPOSE.stand(t, 0); if (fn) fn(p); D3.skelPose(D3.HORSE_SK, p, r, B); return { mesh: m, bones: B };
  }
  /* boydan ya da baş figürü: v = { k: bir birim kaç nokta, x, y: kadrajın ortası (model birimi) } */
  function figure(l, wear, W, H, v) {
    const D = 112, yaw = v.yaw === undefined ? -Math.PI / 2 + 0.36 : v.yaw; return picture([human(l, wear, yaw, v.age)], { eye: [v.x, v.y + 1.2, D], at: [v.x, v.y, 0], fov: 2 * Math.atan(H / v.k / 2 / D) * 180 / Math.PI, mid: [0, 14, 0] }, W, H, { pen: clamp(v.k / 20.6 * 1.05, 0.42, 1.7), ss: clamp(Math.sqrt(2.3e6 / (W * H)), 1.1, 2) });
  }
  /* oyun başlayınca çizici ve ağlar bellekten iner; menüye dönünce yeniden kurulur */
  function free() { if (!gl) return; meshes.clear(); GEO.clear(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); gl = null; W0 = H0 = 0; tx = null; }
  return { shoot, draw, picture, figure, free, human, horse, lines, smooth, VS, RIG, look, persp, get gl() { return gl; } };
})();
