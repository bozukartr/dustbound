'use strict';
/* ==========================================================
   FRONTIER'S END — canlı mürekkep çizimi (ana menüdeki kişi ve at)
   js/inkmodel.js'nin aynı görünüşü (kalem konturu, el taraması, suluboya), ama her karede ekran kartında. Dört geçiş:
     gölge    güneşin düşürdüğü gölge (derinlik)
     ham      her noktada renk ve malzeme, yön, uzaklık, ışık; taramanın yeri modelin kendi yüzeyinde: hareket edince
              çizgiler kaymaz, gövdeyle gider
     kenar    malzeme, renk, derinlik ve yön sınırları
     seyrek   kenarların ve dolu yerlerin 4x4 noktalık özeti: resim geçişi boş yeri hemen atlar, kalem çizgisini yalnız kenar
              yakınında arar (işin yarısından çoğu oydu)
     resim    iki kat boya, tarama, kalınlığı oynayan kalem çizgisi; günün saatine göre ışık ve gölge rengi, fener ve kor
   Bütün geçişler kişinin, atın ve gölgelerinin ekrandaki kutusuyla sınırlıdır (rect).
   ========================================================== */
class InkLive {
  static get SH() { return 1024; }
  /* cv: saydam tuval. null: ekran kartı yok */
  static make(cv) { try { const L = new InkLive(cv); return L.gl ? L : null; } catch (e) { console.warn('canlı çizim', e); return null; } }
  constructor(cv) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) return;
    const ri = gl.getExtension('WEBGL_debug_renderer_info'); this.soft = !!ri && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(ri.UNMASKED_RENDERER_WEBGL));
    this.geo = new Map(); this.w = 0; this.lost = false; cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    const QUAD = '#version 300 es\nvoid main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }';
    this.par = gl.getExtension('KHR_parallel_shader_compile'); this.progs = []; this.pS = this.prog(InkModel.VS, '#version 300 es\nprecision mediump float; void main(){}'); this.pG = this.prog(InkModel.VS, InkLive.FSG); this.pE = this.prog(QUAD, InkLive.FSE); this.pM = this.prog(QUAD, InkLive.FSM); this.pC = this.prog(QUAD, InkLive.FSC); this.vq = gl.createVertexArray();
    const T = (f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); f(); return t; }, par = (o) => { for (const [k, v] of o) gl.texParameteri(gl.TEXTURE_2D, k, v); }, S = InkLive.SH;
    this.sh = T(() => { gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S, S); par([[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]); });
    this.fS = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fS); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sh, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    // kâğıdın iki dokusu (js/inkart.js): r ince, g iri
    const A = InkArt.tile(), Q = InkArt.tile(1), D = new Uint8Array(256 * 256 * 4); for (let i = 0; i < 65536; i++) { D[i * 4] = clamp(A[i], 0, 1) * 255; D[i * 4 + 1] = clamp(Q[i], 0, 1) * 255; D[i * 4 + 3] = 255; }
    this.tN = T(() => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, D); par([[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]); });
  }
  /* gölgelendiriciler birlikte derlenmeye verilir; sonuç ready() ile sorulur (sorulunca beklenir) */
  prog(v, f) {
    const gl = this.gl, p = gl.createProgram(), S = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; });
    gl.linkProgram(p); const q = { p, S, u: {} }; this.progs.push(q); return q;
  }
  /* derleme bitti mi? Tarayıcı arka planda derleyebiliyorsa (Safari, Chrome) beklemeden sorar; now: bitene dek bekle */
  ready(now) {
    if (!this.progs) return true; const gl = this.gl; if (!now && this.par && !gl.isContextLost() && this.progs.some(q => !gl.getProgramParameter(q.p, this.par.COMPLETION_STATUS_KHR))) return false;
    for (const { p, S, u } of this.progs) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('InkLive: ' + [gl.getProgramInfoLog(p), ...S.map(o => gl.getShaderInfoLog(o))].filter(Boolean).join(' | '));
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''); u[k] = gl.getUniformLocation(p, k); }
    }
    this.progs = null; return true;
  }
  size(w) {
    if (w === this.w) return; const gl = this.gl; this.w = w; this.cv.width = this.cv.height = w;
    if (this.tx) { this.tx.forEach(t => gl.deleteTexture(t)); gl.deleteRenderbuffer(this.rb); gl.deleteFramebuffer(this.fG); gl.deleteFramebuffer(this.fE); gl.deleteFramebuffer(this.fM); }
    const T = (n, at, w = this.w, F = gl.NEAREST) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, w); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, F], [gl.TEXTURE_MAG_FILTER, F], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + at, gl.TEXTURE_2D, t, 0); return t; };
    this.fG = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fG); this.tx = [0, 1, 2, 3].map(i => T(i, i)); this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, w); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rb); gl.drawBuffers([0, 1, 2, 3].map(i => gl.COLOR_ATTACHMENT0 + i));
    this.fE = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fE); this.tx.push(T(4, 0)); this.fM = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fM); this.tx.push(T(5, 0, Math.ceil(w / 4), gl.LINEAR));
  }
  up(m) {
    let g = this.geo.get(m); if (g) return g; const gl = this.gl; g = { v: gl.createVertexArray(), n: m.count, b: gl.createBuffer(), s: InkLive.balls(m) }; gl.bindVertexArray(g.v); gl.bindBuffer(gl.ARRAY_BUFFER, g.b); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(m.buf, 0, m.count * 32), gl.STATIC_DRAW);
    for (const [i, n, t, o, z] of [[0, 3, gl.FLOAT, 0, false], [1, 3, gl.FLOAT, 12, false], [2, 4, gl.UNSIGNED_BYTE, 24, true], [3, 4, gl.UNSIGNED_BYTE, 28, true]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, z, 32, o); } gl.bindVertexArray(null); this.geo.set(m, g); return g;
  }
  /* ağın kemik kemik kutucukları: [kemik, x, y, z, yarıçap] */
  static balls(m) {
    const B = new Map(), F = m.f32, U = m.u8; for (let i = 0; i < m.count; i++) { const b = U[i * 32 + 28], x = F[i * 8], y = F[i * 8 + 1], z = F[i * 8 + 2]; let q = B.get(b); if (!q) B.set(b, q = [x, y, z, x, y, z]); else { if (x < q[0]) q[0] = x; if (y < q[1]) q[1] = y; if (z < q[2]) q[2] = z; if (x > q[3]) q[3] = x; if (y > q[4]) q[4] = y; if (z > q[5]) q[5] = z; } }
    return [...B].map(([b, q]) => [b, (q[0] + q[3]) / 2, (q[1] + q[4]) / 2, (q[2] + q[5]) / 2, Math.hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2]) / 2]);
  }
  /* bu karede çizimin değebileceği ekran kutusu [x, y, en, boy] (alttan): her parçanın topları ve güneşin yere düşürdüğü gölgeleri;
     gölge yerin dairesinden (merkezden 27 birim) öteye geçmez */
  rect(parts, sun, w, px) {
    const v = this.vp; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const put = (x, y, z, r, k = 1) => { const q = v[3] * x + v[7] * y + v[11] * z + v[15], X = ((v[0] * x + v[4] * y + v[8] * z + v[12]) / q * 0.5 + 0.5) * w, Y = ((v[1] * x + v[5] * y + v[9] * z + v[13]) / q * 0.5 + 0.5) * w, R = r * px * 1.12, V = R * k + 2; if (X - R < x0) x0 = X - R; if (X + R > x1) x1 = X + R; if (Y - V < y0) y0 = Y - V; if (Y + V > y1) y1 = Y + V; };
    const lift = Math.max(0.12, sun[1]), g = parts.find(p => p.ground), gx = g ? g.bones[12] : 0, gz = g ? g.bones[14] : 0;
    for (const p of parts) { if (p.ground) continue; const G = this.up(p.mesh), B = p.bones; for (const [b, x, y, z, r0] of G.s) { const o = b * 16, X = B[o] * x + B[o + 4] * y + B[o + 8] * z + B[o + 12], Y = B[o + 1] * x + B[o + 5] * y + B[o + 9] * z + B[o + 13], Z = B[o + 2] * x + B[o + 6] * y + B[o + 10] * z + B[o + 14], r = r0 * Math.max(Math.hypot(B[o], B[o + 1], B[o + 2]), Math.hypot(B[o + 4], B[o + 5], B[o + 6])); if (!r) continue; put(X, Y, Z, r);
      if (g) { let a = X - sun[0] / lift * Y - gx, c = Z - sun[2] / lift * Y - gz; const d = Math.hypot(a, c), R = Math.min(r / lift, 27); if (d - R > 27) continue; if (d > 27) { a *= 27 / d; c *= 27 / d; } put(a + gx, 0, c + gz, Math.min(R, 27), 0.2); } } }   // yere yatay bakılır: gölge ekranda basıktır
    const m = 6; x0 = Math.max(0, Math.floor((x0 - m) / 4) * 4); y0 = Math.max(0, Math.floor((y0 - m) / 4) * 4); x1 = Math.min(w, Math.ceil((x1 + m) / 4) * 4); y1 = Math.min(w, Math.ceil((y1 + m) / 4) * 4); return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : [0, 0, w, w];
  }
  /* parts: [{ mesh, bones, yaw?, ground? }]; cam: { eye, at, fov, near, far, mid, box }; L: { sun, light, shade, ink, dark, lamps: [[x, y, z, güç]], lamp: renk, feet: [[x, y, z]] } */
  draw(parts, cam, L, w) {
    const gl = this.gl, M = D3.M4; if (this.lost || gl.isContextLost()) return false; this.ready(true); w = Math.ceil(w / 4) * 4; this.size(w); const n = cam.near || 60, f = cam.far || 200, S = InkLive.SH, V3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }, sun = V3(L.sun), c = cam.mid, bx = cam.box;
    const VP = this.vp = M.mul(InkModel.persp(cam.fov * Math.PI / 180, 1, n, f), M.lookAt(cam.eye, cam.at, [0, 1, 0])), LP = M.mul(M.ortho(-bx, bx, -bx, bx, 1, 160), M.lookAt([c[0] + sun[0] * 80, c[1] + sun[1] * 80, c[2] + sun[2] * 80], c, [0, 1, 0])), px = w / (2 * Math.tan(cam.fov * Math.PI / 360) * Math.hypot(cam.eye[0] - cam.at[0], cam.eye[1] - cam.at[1], cam.eye[2] - cam.at[2]));
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    const each = (P, sh) => { for (const p of parts) { if (sh && p.ground) continue; const g = this.up(p.mesh); gl.uniformMatrix4fv(P.u.uBones, false, p.bones); if (!sh) { const a = p.yaw || 0; gl.uniform3f(P.u.uHx, Math.cos(a), 0, Math.sin(a)); gl.uniform1f(P.u.uGround, p.ground ? 1 : 0); } gl.bindVertexArray(g.v); gl.drawArrays(gl.TRIANGLES, 0, g.n); } };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fS); gl.viewport(0, 0, S, S); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.pS.p); gl.uniformMatrix4fv(this.pS.u.uVP, false, LP); each(this.pS, true);
    const G = this.pG, l0 = L.lamps[0] || [0, 0, 0, 0], l1 = L.lamps[1] || [0, 0, 0, 0];
    const Q = this.box = this.rect(parts, sun, w, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fG); gl.viewport(0, 0, w, w); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); gl.scissor(...Q); gl.useProgram(G.p); gl.bindTexture(gl.TEXTURE_2D, this.sh);
    gl.uniform1i(G.u.uSh, 0); gl.uniformMatrix4fv(G.u.uVP, false, VP); gl.uniformMatrix4fv(G.u.uLVP, false, LP); gl.uniform3fv(G.u.uSun, sun); gl.uniform3fv(G.u.uEye, cam.eye); gl.uniform4fv(G.u.uL0, l0); gl.uniform4fv(G.u.uL1, l1); gl.uniform1f(G.u.uPx, px * 980 / w); each(G, false); gl.bindVertexArray(this.vq);
    gl.disable(gl.DEPTH_TEST); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); const old = [gl.COLOR_ATTACHMENT0], bind = (P, A) => { gl.useProgram(P.p); A.forEach(([u, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[u], i); }); };
    // önceki karenin içeriği okunmaz: telefonun ekran kartı onu bellekten geri yüklemesin
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fE); gl.invalidateFramebuffer(gl.FRAMEBUFFER, old); bind(this.pE, [['t0', this.tx[0]], ['t1', this.tx[1]], ['t2', this.tx[2]]]); gl.uniform2f(this.pE.u.uNF, n, f); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fM); gl.invalidateFramebuffer(gl.FRAMEBUFFER, old); gl.viewport(0, 0, w / 4, w / 4); gl.scissor(Q[0] / 4, Q[1] / 4, Q[2] / 4, Q[3] / 4); bind(this.pM, [['t0', this.tx[0]], ['tE', this.tx[4]]]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const C = this.pC; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, w); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); gl.scissor(...Q); bind(C, [['t0', this.tx[0]], ['t1', this.tx[1]], ['t2', this.tx[2]], ['t3', this.tx[3]], ['tE', this.tx[4]], ['tN', this.tN], ['tM', this.tx[5]]]);
    gl.uniform1f(C.u.uK, w / 980); gl.uniform3fv(C.u.uLight, L.light); gl.uniform3fv(C.u.uShade, L.shade); gl.uniform3fv(C.u.uLamp, L.lamp); gl.uniform3fv(C.u.uInk, L.ink); gl.uniform1f(C.u.uDark, L.dark); gl.uniform4f(C.u.uBox, Q[0] / 4 + 0.5, Q[1] / 4 + 0.5, (Q[0] + Q[2]) / 4 - 0.5, (Q[1] + Q[3]) / 4 - 0.5); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); return true;
  }
  /* dünya noktası → tuvalde 0-1 */
  at(p) { const v = this.vp, w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15]; return [(v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12]) / w * 0.5 + 0.5, 0.5 - (v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13]) / w * 0.5]; }
  free() { const x = this.gl && this.gl.getExtension('WEBGL_lose_context'); this.lost = true; if (x) x.loseContext(); this.geo.clear(); this.gl = null; }
}
InkLive.FSG = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vL; in vec3 vN; in vec4 vC; in vec4 vX; in vec4 vS; in vec3 vW; uniform sampler2DShadow uSh; uniform vec3 uSun, uEye, uHx; uniform vec4 uL0, uL1; uniform float uGround, uPx;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
vec2 oct(vec3 n){ n /= abs(n.x) + abs(n.y) + abs(n.z); vec2 e = n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); return e * 0.5 + 0.5; }
float lamp(vec4 l, vec3 n){ vec3 d = l.xyz - vW; float q = dot(d, d); return l.w * max(0.0, dot(n, d) / sqrt(q + 0.01) * 0.78 + 0.22) / (1.0 + q / 210.0); }
void main(){
  vec3 n = normalize(vN); if (dot(n, uEye - vW) < 0.0) n = -n; int m = int(vC.a * 255.0 + 0.5);
  float d = dot(n, uSun), s = 0.0; vec3 p = vS.xyz / vS.w * 0.5 + 0.5; p.z -= 0.004; vec2 e = abs(p.xy - 0.5);
  if (max(e.x, e.y) > 0.495) s = 1.0; else { for (int i = 0; i < 4; i++) s += texture(uSh, p + vec3(float(i & 1) - 0.5, float(i >> 1) - 0.5, 0.0) * 0.0022); s *= 0.25; }
  float lit = min(smoothstep(-0.12, 0.42, d), s), ink = 0.0, a = atan(vL.z, vL.x); int f = m >= 100 ? (m - 100) % 10 : m >= 40 && m < 50 ? m - 40 : -1;
  if (m == 14 || m == 26 || m == 27) { float q = a * 9.0 + vL.y * 1.3 + sin(vL.y * 3.0) * 0.4 + vL.z * 2.4, w = abs(fract(q) - 0.5); ink = 1.0 - smoothstep(0.05, 0.13, w); }
  else if (m == 20) { float q = length(vL.xz) * 3.2, r = vL.y * 3.6; ink = max(1.0 - smoothstep(0.05, 0.14, abs(fract(q) - 0.5)), 1.0 - smoothstep(0.05, 0.14, abs(fract(r) - 0.5))) * 0.8; }
  else if (f == 1 || f == 6) { float q = a * 10.0; ink = 1.0 - smoothstep(0.04, 0.11, abs(fract(q) - 0.5)); }
  else if (f == 2 || f == 5) { float q = a * 5.0, r = vL.y * 1.1; ink = max(1.0 - smoothstep(0.05, 0.12, abs(fract(q) - 0.5)), 1.0 - smoothstep(0.05, 0.12, abs(fract(r) - 0.5))); }
  // taramanın üç yönü, modelin kendi ölçüsünde (nokta): çizginin yeri kesir olarak saklanır
  vec2 h = (uGround > 0.5 ? vec2(vW.x, vW.z * 0.35) : vec2(dot(vL, uHx), vL.y)) * uPx; h += sin(h.yx * 0.021) * 2.6;
  float z = gl_FragCoord.z, L = clamp(lamp(uL0, n) + lamp(uL1, n), 0.0, 1.0);
  // yer yalnız gölge düşen yerde işlenir, gerisi boş sayılır
  o0 = uGround > 0.5 ? vec4(0.0, 0.0, 0.0, s < 0.998 ? 254.0 / 255.0 : 0.0) : vec4(vC.rgb, (float(min(m, 250)) + 1.0) / 255.0); o1 = vec4(oct(n), L, uGround > 0.5 ? s : lit); o2 = vec4(floor(z * 255.0) / 255.0, fract(z * 255.0), ink, uGround > 0.5 ? clamp(1.0 - length(vL.xz * vec2(1.0, 1.0)) / 27.0, 0.0, 1.0) : 1.0);
  o3 = vec4(fract((h.x * 0.813 + h.y * 0.582) / 6.4), fract((h.x * 0.659 + h.y * 0.752) / 5.6 + 0.3), fract((h.x * -0.408 + h.y * 0.913) / 6.6 + 0.6), 1.0);
}`;
InkLive.FSE = `#version 300 es
precision highp float; uniform highp sampler2D t0, t1, t2; uniform vec2 uNF; out vec4 o;
int mt(vec4 a){ int m = int(a.a * 255.0 + 0.5); return m == 254 ? 0 : m; }
float dep(ivec2 p){ vec2 q = texelFetch(t2, p, 0).xy; float z = q.x + q.y / 255.0; return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - (2.0 * z - 1.0) * (uNF.y - uNF.x)); }
vec3 nor(ivec2 p){ vec2 e = texelFetch(t1, p, 0).xy * 2.0 - 1.0; vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); return normalize(n); }
float kind(vec4 A, int a, float za, vec3 na, ivec2 q){
  vec4 B = texelFetch(t0, q, 0); int b = mt(B); if (a == 0 && b == 0) return 0.0; if (a == 0 || b == 0) return 3.0; float d = abs(za - dep(q)); if (d > 0.75) return 3.0;
  vec3 c = abs(A.rgb - B.rgb); float s = (c.r + c.g + c.b) * 255.0; if (d > 0.34) return 2.0; if (s > 46.0 && (a != b || s > 90.0)) return 2.0;
  return dot(na, nor(q)) < 0.52 && !(a == b && (a == 15 || a == 27 || a == 28)) ? 1.0 : 0.0;
}
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec4 A = texelFetch(t0, p, 0); int a = mt(A); float z = a == 0 ? 0.0 : dep(p); vec3 n = nor(p); ivec2 E = textureSize(t0, 0) - 1; float r = p.x < E.x ? kind(A, a, z, n, p + ivec2(1, 0)) : 0.0, u = p.y < E.y ? kind(A, a, z, n, p + ivec2(0, 1)) : 0.0; o = vec4(r / 3.0, u / 3.0, a == 25 || a == 26 ? 1.0 : 0.0, 1.0); }`;
/* 4x4 noktalık özet: r kenar var, g dolu nokta var */
InkLive.FSM = `#version 300 es
precision highp float; uniform highp sampler2D t0, tE; out vec4 o;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy) * 4; float e = 0.0, f = 0.0; for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { ivec2 q = p + ivec2(i, j); vec4 E = texelFetch(tE, q, 0); e = max(e, E.r + E.g); f = max(f, texelFetch(t0, q, 0).a); } o = vec4(e > 0.0 ? 1.0 : 0.0, f > 0.0 ? 1.0 : 0.0, 0.0, 1.0); }`;
InkLive.FSC = `#version 300 es
precision highp float; uniform highp sampler2D t0, t1, t2, t3, tE; uniform sampler2D tN, tM; uniform vec4 uBox; uniform float uK, uDark; uniform vec3 uLight, uShade, uLamp, uInk; out vec4 o;
float line(float f, float px, float w){ return clamp(w * 0.5 + 0.55 - abs(f - 0.5) * px, 0.0, 1.0); }
void main(){
  // özet iki nokta öteyi de kapsar (doğrusal örnek); kutunun dışı eski kareden kalmadır, okunmaz
  vec2 mk = textureLod(tM, clamp(gl_FragCoord.xy * 0.25, uBox.xy, uBox.zw) / vec2(textureSize(tM, 0)), 0.0).rg; if (mk.r + mk.g == 0.0) { o = vec4(0.0); return; }
  ivec2 p = ivec2(gl_FragCoord.xy); vec2 g = gl_FragCoord.xy / uK * 1.6; vec4 A = texelFetch(t0, p, 0), N = texelFetch(t1, p, 0), X = texelFetch(t2, p, 0), H = texelFetch(t3, p, 0); vec2 nz = textureLod(tN, g / 256.0, 0.0).rg; float n1 = nz.r, n0 = nz.g, low = textureLod(tN, g / 1024.0 + 0.37, 0.0).r;
  int m = int(A.a * 255.0 + 0.5), M = m - 1; vec3 col = vec3(0.0); float a = 0.0;
  if (m == 254) {   // yer: yalnız gölge
    float s = (1.0 - N.a) * smoothstep(0.0, 0.42, X.a), k = smoothstep(0.30, 0.52, s + (n1 - 0.5) * 0.26), h = max(line(H.x, 6.4 * uK, 1.1 * uK), line(H.z, 6.6 * uK, 1.0 * uK) * step(0.5, n0)) * k;
    a = uDark * (k * 0.46 + h * 0.34) * (1.0 - N.b * 0.75); col = uInk * 0.9;
  } else if (m > 0) {
    bool eye = M == 24, face = eye || M == 23 || M == 25, fire = M == 15 || M == 3; vec3 C = A.rgb * 255.0; float lit = N.a, l = dot(C, vec3(0.3, 0.59, 0.11)), jag = (n1 - 0.5) * 0.10 + (n0 - 0.5) * 0.06, f = face ? 0.36 : 1.0;
    float g1 = 1.0 - smoothstep(0.46, 0.56, lit + jag), g2 = 1.0 - smoothstep(0.10, 0.20, lit + jag), hi = smoothstep(0.90, 0.97, lit + jag * 0.6), k = (1.0 + 0.07 * hi) * (1.0 - 0.23 * f * g1) * (1.0 - 0.24 * f * g2) * (0.975 + ((n1 - 0.5) * 0.17 + (n0 - 0.5) * 0.09) * (1.15 - l / 300.0));
    vec3 v = l + (C - l) * 1.16; vec3 base = v * 0.96 + (eye ? 0.0 : 15.0) * vec3(1.0, 0.86, 0.72); col = clamp(base * k + vec3(5.0 * hi, 0.0, 9.0 * g1), 0.0, 255.0) / 255.0;
    col *= mix(uLight, uShade, max(g1 * 0.55, g2)); float lp = N.b, lb = smoothstep(0.10, 0.20, lp + jag * 0.7) * 0.34 + smoothstep(0.30, 0.42, lp + jag) * 0.36 + smoothstep(0.62, 0.74, lp + jag) * 0.34; col += base / 255.0 * uLamp * lb;
    if (fire) col = min(A.rgb * 1.25 + 0.06, 1.0);
    float b = fire ? 0.0 : clamp((1.0 - lit) * (eye ? 0.0 : face ? 0.22 : 0.70) * (0.62 + l / 520.0), 0.0, 0.84) * (1.0 - lb * 0.8), tj = (n1 - 0.5) * 0.22;
    float brk = step(0.16, fract(low * 3.0 + n0 * 0.4)), h = max(max(step(0.24, b - tj) * line(H.x, 6.4 * uK, 1.15 * uK), step(0.52, b - tj) * line(H.y, 5.6 * uK, 1.15 * uK)), step(0.70, b - tj) * line(H.z, 6.6 * uK, 1.05 * uK)) * 0.74 * brk;
    float t = X.b > 0.16 ? X.b * (l < 60.0 ? 0.35 : 0.5) : 0.0; col = mix(col, uInk, max(h, t)); a = 1.0;
  }
  // kalem: çevredeki sınırlara uzaklık; bastırma kâğıdın iri dokusuyla değişir
  float L = 0.0, pr = 0.72 + 0.62 * low, pw = 1.6 * uK * pr; ivec2 E = textureSize(tE, 0) - 1;
  if (mk.r > 0.0) for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { ivec2 q = clamp(p + ivec2(i, j), ivec2(0), E); vec4 e = texelFetch(tE, q, 0); if (e.r + e.g < 0.1) continue; float ey = e.b > 0.5 ? 0.6 : 1.0;
    for (int d = 0; d < 2; d++) { float kd = d == 0 ? e.r : e.g; if (kd < 0.1) continue; vec2 u = d == 0 ? vec2(float(i) + 0.5, max(0.0, abs(float(j)) - 0.5)) : vec2(max(0.0, abs(float(i)) - 0.5), float(j) + 0.5); float r = (kd > 0.9 ? 2.3 : kd > 0.5 ? 1.25 : 0.7) * pw * 0.5 * ey; L = max(L, clamp(r + 0.5 - length(u), 0.0, 1.0) * (kd < 0.5 ? 0.62 : 1.0)); } }
  L *= 0.95; col = mix(col, uInk, L); float al = m == 254 ? max(a, L) : max(a, L); if (m == 254 || m == 0) col = L > 0.0 ? mix(uInk * 0.9, uInk, L / max(al, 0.001)) : col; o = vec4(col * al, al);
}`;
