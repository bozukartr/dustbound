'use strict';
/* Fragman kamerası ve film geçişleri (sayfa içinde, oyundan önce yüklenir). patch.js'in yamaladığı çizici TR.on iken
   buradan okur: perspektif kamera, eleme, gökyüzü ve sis değerleri, parçacıklar (3B levhalar), alan derinliği, hareket
   bulanıklığı, ışık taşması, renk. Koordinat: X doğu, Y yukarı, Z güney (dünya y'si); birim dünya pikseli, insan ~24. */
(() => {
  const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  };
  const VSF = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1,-1), vec2(3,-1), vec2(-1,3));
void main(){ gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`;
  const HEAD = `#version 300 es
precision highp float;
uniform highp sampler2D uDep;
uniform vec2 uRes;
uniform vec2 uNF;
out vec4 o;
float LIN(float z){ return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - (z * 2.0 - 1.0) * (uNF.y - uNF.x)); }
float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
  const VSP = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec2 aUV; layout(location=2) in vec4 aC; layout(location=3) in vec3 aK;
uniform mat4 uVP;
out vec2 vUV; out vec4 vC; out vec3 vK; out float vZ;
void main(){ gl_Position = uVP * vec4(aP, 1.0); vUV = aUV; vC = aC; vK = aK; vZ = gl_Position.w; }`;
  // aK: tür (0 yumuşak duman, 1 kare, 2 parıltı, 3 çizgi, 4 halka), yumuşaklık (birim), tohum
  const FSP = HEAD + `
in vec2 vUV; in vec4 vC; in vec3 vK; in float vZ;
uniform vec3 uLightDir2;   // güneşin ekrandaki yönü (x, y) ve gücü
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
void main(){
  float d = LIN(texelFetch(uDep, ivec2(gl_FragCoord.xy), 0).r);
  float s = clamp((d - vZ) / max(vK.y, 0.01), 0.0, 1.0) * (vK.x > 5.5 ? smoothstep(34.0, 80.0, vZ) : smoothstep(5.0, 16.0, vZ));
  if (s <= 0.0) discard;
  float a = 1.0, r = length(vUV), add = 0.0; vec3 c = vC.rgb;
  if (vK.x < 0.5) {
    float n = vn(vUV * 2.1 + vK.z) * 0.65 + vn(vUV * 5.3 + vK.z * 1.7) * 0.35;
    a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.75); a *= a;
    c *= 0.86 + 0.28 * clamp(dot(vUV, uLightDir2.xy) * 0.7 + (n - 0.5) * 1.1 + 0.4, 0.0, 1.0) * uLightDir2.z + 0.0;
  } else if (vK.x < 1.5) a = 1.0;
  else if (vK.x < 2.5) { a = exp(-r * r * 4.5) * smoothstep(1.0, 0.7, r); add = 1.0; }
  else if (vK.x < 3.5) { a = smoothstep(1.0, 0.3, abs(vUV.y)) * smoothstep(1.0, 0.8, abs(vUV.x)); add = vK.z; }
  else if (vK.x < 4.5) a = smoothstep(0.16, 0.05, abs(r - 0.82));
  else a = smoothstep(1.0, 0.55, r);
  a *= vC.a * s;
  if (a < 0.003) discard;
  c = pow(max(c, 0.0), vec3(2.2)); if (vK.x < 0.5) c *= 1.0 + uLightDir2.z * 0.0; o = vec4(c * a, a * (1.0 - add));
}`;
  const FS = {
    // yarı çözünürlük: renk ve odak dışılık (işaretli: ön −, arka +)
    half: HEAD + `uniform sampler2D uTex; uniform vec4 uDof; // odak, güç (piksel), en büyük, uyku payı
void main(){ vec2 uv = gl_FragCoord.xy / uRes; ivec2 q = ivec2(uv * vec2(textureSize(uDep, 0)));
  float d = LIN(texelFetch(uDep, q, 0).r);
  float c = uDof.y * (d - uDof.x) / max(d, 1.0); c = sign(c) * max(0.0, abs(c) - uDof.w);
  o = vec4(texture(uTex, uv).rgb, clamp(c, -uDof.z, uDof.z)); }`,
    dof: HEAD + `uniform sampler2D uTex; uniform float uMax;
void main(){ vec2 px = 1.0 / uRes, uv = gl_FragCoord.xy * px; vec4 m = texture(uTex, uv);
  float R = uMax; vec3 acc = m.rgb; float w = 1.0; float ac = abs(m.a); float mx = ac;
  float rot = hh(gl_FragCoord.xy) * 6.2831;
  for (int i = 1; i < 46; i++) { float fi = float(i), r = sqrt(fi / 46.0), a = fi * 2.39996 + rot; vec2 of = vec2(cos(a), sin(a)) * r * R;
    vec4 s = texture(uTex, uv + of * px); float sc = s.a > 0.0 && m.a > 0.0 ? min(abs(s.a), max(ac, abs(s.a) * 0.4)) : abs(s.a); if (s.a > m.a) sc = min(sc, ac * 1.5 + 0.2);
    float k = smoothstep(r * R - 1.0, r * R + 1.0, sc); vec3 col = s.rgb; float lum = max(col.r, max(col.g, col.b)); k *= 1.0 + 2.5 * smoothstep(0.8, 2.0, lum);
    acc += col * k; w += k; mx = max(mx, k > 0.0 && s.a < m.a ? abs(s.a) : 0.0); }
  o = vec4(acc / w, mx); }`,
    // alan derinliğini tam çözünürlükle birleştir
    dofc: HEAD + `uniform sampler2D uTex, uBlur;
void main(){ vec2 uv = gl_FragCoord.xy / uRes; vec2 h = 1.0 / vec2(textureSize(uBlur, 0)); vec4 b = texture(uBlur, uv) * 0.28; for (int i = 0; i < 4; i++) { vec2 s = vec2(i < 2 ? -1.0 : 1.0, (i & 1) == 0 ? -1.0 : 1.0); b += texture(uBlur, uv + s * h * 0.8) * 0.12 + texture(uBlur, uv + (i < 2 ? vec2(s.y, 0.0) : vec2(0.0, s.y)) * h * 1.6) * 0.06; } vec3 c = texture(uTex, uv).rgb;
  o = vec4(mix(c, b.rgb, smoothstep(0.35, 1.6, b.a)), 1.0); }`,
    // hareket bulanıklığı: derinlikten önceki kareye izdüşüm; hareketli varlıkların kendi yer değiştirmesi küreyle eklenir
    mb: HEAD + `uniform sampler2D uTex; uniform mat4 uInv, uPrev; uniform vec3 uDE; uniform float uShut; uniform vec4 uMv[8]; uniform vec4 uMd[8]; uniform int uNM;
vec2 vel(vec2 uv, out float who){ float z = texture(uDep, uv).r; vec4 w = uInv * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); vec3 p = w.xyz / w.w; who = 0.0;
  if (z >= 1.0) p = normalize(p) * 60000.0;
  else for (int i = 0; i < uNM; i++) { vec3 e = p - uMv[i].xyz; if (length(e * vec3(1.0, 0.8, 1.0)) < uMv[i].w && p.y > uMd[i].w) { p -= uMd[i].xyz; who = float(i + 1); break; } }
  vec4 q = uPrev * vec4(p + uDE, 1.0); if (q.w <= 0.01) return vec2(0.0); vec2 pu = q.xy / q.w * 0.5 + 0.5; return (uv - pu) * uShut; }
void main(){ vec2 uv = gl_FragCoord.xy / uRes; float me; vec2 v = vel(uv, me); float L = length(v * uRes); float mxL = uRes.x * 0.05; if (L > mxL) { v *= mxL / L; L = mxL; }
  vec4 c0 = texture(uTex, uv); if (L < 0.75) { o = c0; return; }
  int N = int(clamp(L / 1.6, 4.0, 18.0)); vec3 a = c0.rgb; float w = 1.0; float j = hh(gl_FragCoord.xy + uDE.xy) - 0.5;
  for (int i = 0; i < N; i++) { vec2 q = uv + v * ((float(i) + 0.5 + j) / float(N) - 0.5); if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) continue; float k = 1.0; if (uNM > 0) { float ot; vec2 v2 = vel(q, ot); if (ot != me && length(v2 * uRes) < L * 0.4) k = 0.0; } a += texture(uTex, q).rgb * k; w += k; }
  o = vec4(a / w, 1.0); }`,
    aux: HEAD + `uniform sampler2D uNor; uniform highp sampler2D uShD; uniform highp sampler2DShadow uShC; uniform mat4 uInv, uVPc, uLVP; uniform vec3 uE, uL; uniform vec4 uAo; uniform float uBias; // uAo: yarıçap, güç, temas uzunluğu, hava adımı
vec3 wat(vec2 uv, float z){ vec4 w = uInv * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return w.xyz / w.w; }
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy) * 2; vec2 fs = vec2(textureSize(uDep, 0)), uv = (vec2(q) + 0.5) / fs; float z = texelFetch(uDep, q, 0).r, d0 = LIN(z); vec3 p = wat(uv, min(z, 0.99995)), n = normalize(texelFetch(uNor, q, 0).rgb * 2.0 - 1.0);
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), occ = 0.0, wt = 0.0, con = 1.0;
  if (z < 1.0) {
    if (dot(n, p) > 0.0) n = -n; vec3 t = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), b = cross(n, t); float R0 = uAo.x * (1.0 + d0 * 0.0028);
    for (int i = 0; i < 14; i++) { float fi = float(i) + 0.5, u = fi / 14.0, a = fi * 2.39996 + ign * 6.2832, ct = sqrt(1.0 - u * 0.92), st = sqrt(u * 0.92), rr = R0 * (0.06 + 0.94 * fract(u * 5.0 + ign)) * (i % 3 == 0 ? 3.2 : 1.0); vec3 s = p + n * (0.12 + d0 * 0.0012) + (t * cos(a) * st + b * sin(a) * st + n * ct) * rr; vec4 c = uVPc * vec4(s, 1.0); if (c.w < 1.0) continue; vec2 su = c.xy / c.w * 0.5 + 0.5; if (su.x < 0.0 || su.y < 0.0 || su.x > 1.0 || su.y > 1.0) continue; float sd = LIN(texture(uDep, su).r), df = c.w - sd; wt += 1.0; occ += step(0.05 + d0 * 0.0010, df) * smoothstep(rr * 3.4, rr * 1.2, df); }
    // temas gölgesi: gölge haritasının kaçırdığı ince dipler
    if (dot(n, uL) > 0.0 && d0 < 900.0) { float len = uAo.z * (1.0 + d0 * 0.004); for (int i = 0; i < 9; i++) { vec3 s = p + n * (0.10 + d0 * 0.001) + uL * len * (float(i) + ign) / 9.0; vec4 c = uVPc * vec4(s, 1.0); vec2 su = c.xy / c.w * 0.5 + 0.5; if (c.w < 1.0 || su.x < 0.0 || su.y < 0.0 || su.x > 1.0 || su.y > 1.0) break; float df = c.w - LIN(texture(uDep, su).r); if (df > 0.10 + d0 * 0.0016 && df < 2.2 + d0 * 0.006) { con = min(con, 0.25 + 0.75 * float(i) / 9.0); break; } } }
  }
  float vol = 1.0; if (uAo.w > 0.5) { vol = 0.0; float mx = min(length(p), 820.0); vec3 rd = normalize(p); int NS = int(uAo.w); for (int i = 0; i < NS; i++) { vec4 l = uLVP * vec4(uE + rd * mx * (float(i) + ign) / float(NS), 1.0); vec3 c = l.xyz / l.w * 0.5 + 0.5; vol += c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0 ? 1.0 : texture(uShC, vec3(c.xy, c.z - uBias)); } vol /= float(NS); }
  float ao = wt > 0.0 ? 1.0 - occ / wt : 1.0; o = vec4(mix(1.0, ao, uAo.y), con, vol, d0); }`,
    auxb: HEAD + `uniform sampler2D uTex; uniform vec2 uDir;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy), mx = textureSize(uTex, 0) - 1; vec4 c = texelFetch(uTex, p, 0); vec3 a = c.rgb; float w = 1.0; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec4 s = texelFetch(uTex, clamp(p + ivec2(uDir) * i, ivec2(0), mx), 0); float k = exp(-float(i * i) * 0.12) * exp(-abs(s.a - c.a) / (0.02 * c.a + 0.4)); a += s.rgb * k; w += k; } o = vec4(a / w, c.a); }`,
    bright: HEAD + `uniform sampler2D uTex; uniform float uThr;
void main(){ vec2 uv = gl_FragCoord.xy / uRes, h = 1.0 / vec2(textureSize(uTex, 0)); vec3 c = 0.25 * (texture(uTex, uv + h * vec2(-1,-1)).rgb + texture(uTex, uv + h * vec2(1,-1)).rgb + texture(uTex, uv + h * vec2(-1,1)).rgb + texture(uTex, uv + h * vec2(1,1)).rgb);
  float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uThr, uThr + 0.5, l); o = vec4(min(c, vec3(4.0)), 1.0); }`,
    down: HEAD + `uniform sampler2D uTex;
void main(){ vec2 uv = gl_FragCoord.xy / uRes, h = 1.0 / vec2(textureSize(uTex, 0)); vec3 c = texture(uTex, uv).rgb * 0.2; for (int i = 0; i < 4; i++) { vec2 s = vec2(i < 2 ? -1.0 : 1.0, (i & 1) == 0 ? -1.0 : 1.0); c += texture(uTex, uv + s * h * 1.5).rgb * 0.2; } o = vec4(c, 1.0); }`,
    up: HEAD + `uniform sampler2D uTex, uB; uniform float uK;
void main(){ vec2 uv = gl_FragCoord.xy / uRes, h = 1.0 / vec2(textureSize(uB, 0)); vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(uB, uv + vec2(x, y) * h).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0) / 16.0; o = vec4(texture(uTex, uv).rgb + c * uK, 1.0); }`,
    // güneşin çevresinden ışın: gökyüzü maskesi güneşe doğru birikir
    mask: HEAD + `uniform sampler2D uTex; uniform vec2 uSun; uniform float uAsp;
void main(){ vec2 uv = gl_FragCoord.xy / uRes; float z = texture(uDep, uv).r; vec2 d = (uv - uSun) * vec2(uAsp, 1.0); float k = z >= 1.0 ? exp(-dot(d, d) * 5.0) : 0.0; vec3 c = min(texture(uTex, uv).rgb, vec3(2.0)); o = vec4(c * k, 1.0); }`,
    rays: HEAD + `uniform sampler2D uTex; uniform vec2 uSun;
void main(){ vec2 uv = gl_FragCoord.xy / uRes, d = (uSun - uv) * 0.92 / 40.0, q = uv + d * hh(gl_FragCoord.xy); vec3 a = vec3(0.0); float w = 1.0; for (int i = 0; i < 40; i++) { a += texture(uTex, q).rgb * w; q += d; w *= 0.965; } o = vec4(a / 40.0, 1.0); }`,
    grade: HEAD + `uniform sampler2D uTex, uBloom, uRays; uniform vec4 uG1, uG2, uG3; uniform vec3 uSh, uHi, uRayC; uniform vec2 uSrc; uniform float uSeed;
// uG1: pozlama, karşıtlık, doygunluk, ışık taşması; uG2: köşe karartma, gren, renk kayması, ışın; uG3: karartma, beyazlatma, orta ton üssü
vec3 smp(vec2 uv){ vec2 h = 0.25 / uRes; return 0.25 * (texture(uTex, uv + vec2(-h.x, -h.y)).rgb + texture(uTex, uv + vec2(h.x, -h.y)).rgb + texture(uTex, uv + vec2(-h.x, h.y)).rgb + texture(uTex, uv + vec2(h.x, h.y)).rgb); }
void main(){ vec2 uv = gl_FragCoord.xy / uRes, c0 = uv - 0.5; vec2 ca = c0 * dot(c0, c0) * uG2.z;
  vec3 c = smp(uv); if (uG2.z > 0.0) { c.r = smp(uv - ca).r; c.b = smp(uv + ca).b; }
  c += texture(uBloom, uv).rgb * uG1.w + texture(uRays, uv).rgb * uRayC * uG2.w;
  c *= uG1.x * uG3.w;
  vec2 vq = c0 * vec2(1.0, 0.78); c *= 1.0 - uG2.x * smoothstep(0.10, 0.62, dot(vq, vq) * 2.4);   // köşe karartma ışıkta: parlak gök grileşmez, koyulaşır
  // film eğrisi: parlaklar yavaşça kapanır ve ağarır, koyular yumuşar; renk tonu kısmen korunur
  c = max(c, 0.0); float pk = max(max(c.r, max(c.g, c.b)), 1e-5), np = (pk * (2.51 * pk + 0.03)) / (pk * (2.43 * pk + 0.59) + 0.14); vec3 pc = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), hc = c / pk * np; c = mix(mix(hc, vec3(np), 0.35 * smoothstep(1.0, 9.0, pk)), pc, 0.45);
  c = pow(clamp(c, 0.0, 1.0), vec3(uG3.z / 2.2));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uG1.z);
  c = c + (c * c * (3.0 - 2.0 * c) - c) * uG1.y;                                   // hafif S eğrisi
  l = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
  c += uSh * (1.0 - l) * (1.0 - l) * (0.25 + l) + uHi * l * l;
  float g = hh(gl_FragCoord.xy + vec2(uSeed * 37.0, uSeed * 91.0)) + hh(gl_FragCoord.xy * 0.5 + uSeed * 13.0) - 1.0; c += g * uG2.y * (0.35 + 0.65 * (1.0 - l));
  c = mix(c, vec3(1.0, 0.97, 0.9), uG3.y) * (1.0 - uG3.x);
  o = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
  };
  const LOOK = {
    skyTop: [0.24, 0.42, 0.68], skyHor: [0.78, 0.80, 0.80], glow: [0.42, 0.32, 0.18], cloud: 0.45, stars: 0, disc: 1, moon: 0, fogD: 2100, fogP: 1.5, fogH: 260,
    mtn: [0.075, 1.3, 0], mtnCol: [0.40, 0.42, 0.52], sun: null, env: null, emis: 1, part: [1, 1, 1],
    nat: [1.55, 1.7, 0.9, 1.5], air: [0, 0.10, 1, 1], ao: [7, 0.92, 6, 12], windK: 0.55, pre: 0.5, ev: 1, exposure: 0.86, contrast: 0.10, sat: 1.02, bloom: 0.10, thr: 1.1, vig: 0.30, grain: 0.022, ca: 0.0016, rays: 0.5, gamma: 1.0, sh: [0.0, 0.004, 0.018], hi: [0.02, 0.008, -0.016], fade: 0, white: 0,
    dof: 0, focus: 200, dofMax: 11, dofPad: 0.5, shutter: 0.5, rain: 0, snow: 0, dust: 0, motes: 0, precip: null,
  };
  let gl = null, R = null, PR = null, FB = null, quads = null;
  const mk = (vs, fs) => {
    const p = gl.createProgram(), sh = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) + s.split('\n').slice(0, 14).join('\n')); return h; };
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const U = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const f = gl.getActiveUniform(p, i); U[f.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, f.name); }
    return { p, U };
  };
  let PA = null, FA = null;
  const target = (w, h, near) => {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };

  const TR = window.TR = {
    on: false, OW: 1920, OH: 816, SS: 1, SH: 4096, eye: [0, 60, 0], at: [0, 20, -100], fov: 34, roll: 0, near: 5, far: 9000,
    center: [0, 0], radius: 1500, shC: [0, 0], shR: 520, shSoft: 0.6, pen: 0.09, cell: 0.35, hideP: false, nocut: false, smallFace: false, back: [0, 0, 1], px: 0.3,
    look: { ...LOOK }, LOOK, extra: [], movers: [], xl: [], seed: 0, V,
    // kare başı: taban, izdüşüm, eleme düzlemleri
    begin() {
      const f = V.norm(V.sub(this.at, this.eye)); let r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f);
      if (this.roll) { const c = Math.cos(this.roll), s = Math.sin(this.roll), r2 = V.add(V.mul(r, c), V.mul(u, s)); u = V.sub(V.mul(u, c), V.mul(r, s)); r = r2; }
      this.fwd = f; this.right = r; this.upv = u; this.back = V.mul(f, -1);
      const k = 1 / Math.tan(this.fov * Math.PI / 360), asp = this.OW / this.OH, n = this.near, F = this.far;
      this.view4 = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, 0, 0, 0, 1]);
      const P = new Float32Array(16); P[0] = k / asp; P[5] = k; P[10] = (F + n) / (n - F); P[11] = -1; P[14] = 2 * F * n / (n - F);
      this.VP = D3.M4.mul(P, this.view4);
      const m = this.VP, row = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]], w = row(3); this.planes = [];
      for (let i = 0; i < 3; i++) { const q = row(i); this.planes.push(w.map((v, j) => v + q[j]), w.map((v, j) => v - q[j])); }
      this.px = 2 / (k * this.OH * this.SS);          // birim uzaklıkta piksel boyu
      // gölge kutusu: verilmediyse kameranın önü
      if (!this.shFix) { const h = V.norm([f[0], 0, f[2]]), d = this.shR * 0.78; this.shC = [Math.round((this.eye[0] + h[0] * d) / 16) * 16, Math.round((this.eye[2] + h[2] * d) / 16) * 16]; }
    },
    viewProj() { return this.VP; },
    cull(b, shadow) {
      const e = this.eye; let main = 1;
      const cx = (b[0] + b[3]) / 2 - e[0], cy = (b[1] + b[4]) / 2 - e[1], cz = (b[2] + b[5]) / 2 - e[2], dx = (b[3] - b[0]) / 2 + 4, dy = (b[4] - b[1]) / 2 + 4, dz = (b[5] - b[2]) / 2 + 4;
      for (const p of this.planes) if (p[0] * cx + p[1] * cy + p[2] * cz + p[3] + Math.abs(p[0]) * dx + Math.abs(p[1]) * dy + Math.abs(p[2]) * dz < 0) { main = 0; break; }
      if (!shadow) return main;
      if (b.noSh) return main; const R = this.shR + 220; return main | (b[0] < this.shC[0] + R && b[3] > this.shC[0] - R && b[2] < this.shC[1] + R && b[5] > this.shC[1] - R ? 2 : 0);
    },
    vsUniforms(gl, U) {
      const L = this.look, w = L.wind || [30, 6], l = Math.hypot(w[0], w[1]) || 1; gl.uniform3fv(U.uEye, this.eye); gl.uniform3f(U.uWindD, w[0] / l, w[1] / l, L.windK); gl.uniform2f(U.uGrass3, this.nature ? this.nature.R * (this.nature.zoom || 1) : 1, L.grassH || 1);
      if (U.uPush) gl.uniform3fv(U.uPush, this.push || (this.push = new Float32Array(24)));
    },
    /* yarı çözünürlüklü yardımcı geçiş (birleştirmeden önce) */
    auxPass(ren, env, LVP) {
      R = ren; gl = R.gl; const w = Math.ceil(R.lowW / 2), h = Math.ceil(R.lowH / 2), L = this.look; if (!PA) { PA = { a: mk(VSF, FS.aux), b: mk(VSF, FS.auxb) }; }
      if (!FA || FA.w !== w || FA.h !== h) { if (FA) for (const q of [FA.a, FA.b]) { gl.deleteFramebuffer(q.f); gl.deleteTexture(q.t); } FA = { w, h, a: target(w, h, true), b: target(w, h, true) }; }
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(R.emptyVao); gl.viewport(0, 0, w, h); let P = PA.a, U = P.U; gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, FA.a.f);
      const bt = (i, t, u) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, i); }; bt(0, R.tDep, U.uDep); bt(1, R.tNor, U.uNor); bt(3, R.shadowTex, U.uShC); gl.bindSampler(3, R.shSamp);
      gl.uniformMatrix4fv(U.uInv, false, D3.M4.invert(this.VP)); gl.uniformMatrix4fv(U.uVPc, false, this.VP); gl.uniformMatrix4fv(U.uLVP, false, LVP); gl.uniform3fv(U.uE, this.eye); gl.uniform3fv(U.uL, env.sunDir); gl.uniform4fv(U.uAo, L.ao); gl.uniform1f(U.uBias, 0.9 / (4 * this.shR)); gl.uniform2f(U.uNF, this.near, this.far); gl.uniform2f(U.uRes, w, h);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindSampler(3, null); for (const i of [3, 1, 0]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
      P = PA.b; U = P.U; gl.useProgram(P.p); gl.uniform2f(U.uRes, w, h); for (const [s, d, x, y] of [[FA.a, FA.b, 1, 0], [FA.b, FA.a, 0, 1]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); bt(0, s.t, U.uTex); gl.uniform2f(U.uDir, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.bindTexture(gl.TEXTURE_2D, null); this.mark(gl, 'ortam');
    },
    compUniforms(gl, U, env) {
      const L = this.look, s = this.sunD, h = L.skyHor;
      gl.uniform1f(U.uPersp, 1); gl.uniform1f(U.uEmis, L.emis); gl.uniform1f(U.uNear, this.near); gl.uniform1f(U.uFar, this.far); gl.uniform1f(U.uPx, 0.16);
      gl.uniform3fv(U.uEye, this.eye); gl.uniform3fv(U.uTSun, s); gl.uniform3fv(U.uSkyTop, L.skyTop); gl.uniform3fv(U.uSkyHor, h); gl.uniform3fv(U.uSunGlow, L.glow);
      gl.uniform3f(U.uFogP, L.fogD, L.fogP, L.fogH); gl.uniform3f(U.uMtn, L.mtn[0], L.mtn[1], L.mtn[2] >= 1 ? 1 : 0); gl.uniform3fv(U.uMtnCol, L.mtnCol);
      gl.uniform4f(U.uSkyP, L.cloud, L.stars, L.disc, L.moon); gl.uniform1f(U.uSkyT, this.skyT || 0);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, FA.a.t); gl.uniform1i(U.uAux, 4); gl.uniform3fv(U.uLdir, env.sunDir); gl.uniform4fv(U.uNat, L.nat); gl.uniform4fv(U.uAir, L.air); gl.uniformMatrix4fv(U.uVPc, false, this.VP);
    },
    dirOf(az, el) { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; },   // az: kuzeyden saat yönünde
    render(sc, view, act, lights, env, t, dt) {
      const L = this.look;
      this.skyT = t;
      if (L.sun) env.sunDir = this.dirOf(L.sun[0], Math.max(L.sun[1], 4));
      this.sunD = L.sky2 ? this.dirOf(L.sky2[0], L.sky2[1]) : L.sun ? this.dirOf(L.sun[0], L.sun[1]) : V.norm(env.sunDir);
      if (L.env) Object.assign(env, L.env);
      env.soft = 1;
      view.lw = Math.round(this.OW * this.SS); view.lh = Math.round(this.OH * this.SS); view.hole = null; view.wheel = false; view.shadows = 2;
      if (L.noCloudShadow) view.cloud = null;
      const lk = L.lightK === undefined ? 1 : L.lightK; if (lk !== 1) for (const q of lights) q.k *= lk; for (const q of this.xl) lights.push(q);
      if (this.nature) { this.nature.pal = sc.pal; pushers(); if (this.SS > 0.2) sc.parts = [...sc.parts, ...this.nature.parts()]; }
      // önden arkaya sıra: örtülen yüzey gölgelendirilmez (zemin en son)
      if (this.SS > 0.2) { const e = this.eye, T0 = sc.parts[0], D = (b) => Math.max(b[0] - e[0], 0, e[0] - b[3]) ** 2 + Math.max(b[2] - e[2], 0, e[2] - b[5]) ** 2 + 0.02 * (((b[0] + b[3]) / 2 - e[0]) ** 2 + ((b[2] + b[5]) / 2 - e[2]) ** 2); sc.parts = sc.parts.slice(1).map(P => [D(P.mesh.bb), P]).sort((a, b) => a[0] - b[0]).map(q => q[1]); sc.parts.push(T0); }
      this.t = t; this.g = G; this.env = env; if (this.prof) { this.prof = []; const n0 = performance.now(); this.prof.push(['cpu', Math.round(n0 - this.pt0)]); this.pt = n0; }
      D3.renderer.render(sc, view, act, lights, env, t);
    },
    prof: null, mark(gl, n) { if (!this.prof) return; gl.finish(); { const f = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); } const t = performance.now(); this.prof.push([n, Math.round(t - this.pt)]); this.pt = t; },
    resetHistory() { this.pVP = null; this._mv = null; },
  };

  /* çimeni iten canlılar: kameraya en yakın sekiz */
  function pushers() { const e = TR.eye, L = [], P = G.player, put = (x, y, r) => L.push([x, y, r, (x - e[0]) ** 2 + (y - e[2]) ** 2]); if (P && !TR.hideP) put(P.x, P.y, P.riding ? 15 : 8); for (const q of G.ents) { if (q.x === undefined || q.kind === 'loot' || q === (P && P.riding)) continue; put(q.x, q.y, q.dead || q.state === 'downed' ? 16 : q.kind === 'wagon' ? 24 : q.kind === 'horse' || q.mounted || (q.L && q.L > 20) ? 15 : 8); } L.sort((a, b) => a[3] - b[3]); const u = TR.push || (TR.push = new Float32Array(24)); u.fill(0); L.slice(0, 8).forEach((q, i) => { u[i * 3] = q[0]; u[i * 3 + 1] = q[1]; u[i * 3 + 2] = q[2]; }); }

  /* ---------- parçacık levhaları ---------- */
  const col = (s) => { // 'r,g,b' ya da '#rrggbb'
    if (Array.isArray(s)) return s;
    if (s[0] === '#') { if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]; return [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255]; }
    const m = s.match(/[\d.]+/g).map(Number); return [m[0] / 255, m[1] / 255, m[2] / 255];
  };
  /* havadaki toz ve duman güneşin rengini alır */
  TR.tint = () => { const L = TR.look, s = (TR.env && TR.env.sunCol) || [1, 1, 1], n = L.env && L.env.night && L.moon; return L.part.map((v, i) => v * (n ? 1 : 1 + (s[i] - 1) * 0.6)); };
  const Q = [];   // {p, s, c, a, k, soft, seed, b(ikinci uç), w}
  const puff = TR.puff = (x, y, h, s, c, a, k = 0, soft = 6, seed = 0) => { if (a > 0.004) Q.push({ p: [x, h, y], s, c, a, k, soft, seed }); };
  const line = TR.line = (a, b, w, c, al, add = 0) => { Q.push({ p: a, b, s: w, c, a: al, k: 3, soft: 0.4, seed: add }); };
  TR.ring = (x, y, h, r, c, a) => { if (a > 0.004) Q.push({ p: [x, h, y], s: r, c, a, k: 4, soft: 3, seed: 0, flat: 1 }); };
  const gz = (x, y) => (typeof G.floorZ === 'function' ? G.floorZ(x, y) : 0);
  const mulc = (c, l) => [c[0] * l[0], c[1] * l[1], c[2] * l[2]];
  function collect(g) {
    Q.length = 0; const L = TR.look, pl = TR.tint(), near = (x, y) => (x - TR.eye[0]) ** 2 + (y - TR.eye[2]) ** 2 < 2200 ** 2;
    let id = 0;
    for (const p of g.parts.list) {
      id++; const ry = p.ry || 0, gx = p.x, gy = p.y - ry + (p.dy0 || 0); if (!near(gx, gy)) continue;
      const a = p.life / p.max, sd = (p._sd = p._sd || Math.random() * 50); let h = (p.h0 || 0) - ry;
      if (p.type === 'chip' || p.type === 'drop' || p.type === 'bile' || p.type === 'casing') h = p.z; else if (p.type === 'blood' || p.type === 'feather') h = (p.h0 || 6) * a;
      h += gz(gx, gy); const shot = p.muzzleShot; let x = gx, y = gy;
      if (shot && shot.tip) { x = shot.tip[0] + gx - shot.x; y = shot.tip[2] + gy - shot.y; h = shot.tip[1] - ry; }
      switch (p.type) {
        case 'smoke': puff(x, y, h, p.size * 1.5, mulc(col(p.col || '200,200,200'), pl), a * 0.42 * (L.smokeK || 1), 0, 8, sd); break;
        case 'steam': puff(x, y, h, p.size * 1.6, mulc([0.95, 0.95, 0.95], pl), a * 0.34 * (L.smokeK || 1), 0, 10, sd); break;
        case 'dust': puff(x, y, h + p.size * 0.5, p.size * 1.9, mulc(mulc(col(p.col || '186,146,98'), [1.08, 0.95, 0.80]), pl), a * 0.34 * (L.dustK || 1), 0, 7, sd); break;
        case 'breath': puff(x, y, h, p.size * 1.4, mulc([0.93, 0.95, 0.98], pl), a * 0.28, 0, 4, sd); break;
        case 'spark': puff(x, y, h, 1.6, [2.6, 1.7, 0.7], a, 2, 0.5); break;
        case 'ember': puff(x, y, h, 1.3, [2.6, 0.9 + a * 0.6, 0.25], a, 2, 0.5); break;
        case 'debris': puff(x, y, h, p.size * 0.6, mulc(col(p.col || '#6a5a4a'), pl), Math.min(1, a * 2), 1, 0.4); break;
        case 'chip': puff(x, y, h, p.size * 0.5, mulc(col(p.col), pl), Math.min(1, a * 3), 1, 0.4); break;
        case 'casing': puff(x, y, h, 0.5, mulc(col(p.col), pl), Math.min(1, a * 4), 1, 0.4); break;
        case 'feather': puff(x, y, h, 0.8, mulc(col(p.col || '#e8e0d0'), pl), a, 1, 0.4); break;
        case 'drop': puff(x, y, h, 0.55, mulc([0.82, 0.91, 0.96], pl), a * 0.8, 5, 0.4); break;
        case 'splash': Q.push({ p: [x, h + 0.4, y], s: p.size * (1.5 - a) * 1.2, c: mulc([0.85, 0.93, 0.97], pl), a: a * 0.6, k: 4, soft: 3, seed: 0, flat: 1 }); break;
        case 'flash': puff(x, y, h, p.size * (0.9 + a) * 1.35, [2.0, 1.3, 0.6], a * 0.8, 2, 2); puff(x, y, h, p.size * 0.7, [3, 2.6, 1.8], a, 2, 2); break;
        case 'ring': Q.push({ p: [x, h + 0.6, y], s: p.size * (1.2 - a) * 1.2, c: [1.5, 1.0, 0.5], a: a * 0.5, k: 4, soft: 3, seed: 0, flat: 1 }); break;
        case 'tracer': line([x, h, y], [p.x2, h - gz(gx, gy) + gz(p.x2, p.y2), p.y2], 0.35, [2.2, 1.7, 1.0], a * 0.75, 1); break;
      }
    }
    for (const p of FX.smoke) {
      const age = p.max - p.life, k = p.life / p.max, a = p.a * Math.min(1, (1 - k) * 5) * Math.sqrt(k); let gy = p.y, h = 0; if (!near(p.x, p.y)) continue;
      if (p.vy0 !== undefined) { const ry = p.vy0 * (1 - Math.exp(-0.25 * age)) / 0.25; gy = p.gy + (p.y - p.ys - ry); h = p.h0 - ry; }
      puff(p.x, gy, h + gz(p.x, gy), p.s * 1.5, mulc(col(p.col), pl), a * 0.8 * (L.smokeK || 1), 0, 8, (p._sd = p._sd || Math.random() * 50));
    }
    for (const q of FX.leaves) if (q.z > 0 && near(q.x, q.y)) puff(q.x, q.y, gz(q.x, q.y) + q.z, 0.5 + Math.abs(Math.sin(q.ph)) * 0.5, mulc(col(q.c), pl), 0.95, 1, 0.4);
    if (L.flies !== 0) { for (const q of (g.amb && g.amb.flies) || []) { const a = Math.max(0, Math.sin(q.t * 3 + q.life)) * Math.min(1, q.life - q.t); if (a > 0.05) puff(q.x, q.y, 7 + gz(q.x, q.y), 1.7, [1.3, 1.9, 0.5], a, 2, 1); }
      for (const f of Juice.flies || []) { const b = Math.max(0, Math.sin(f.ph)) ** 3; if (b > 0.05) puff(f.x, f.y, 8 + gz(f.x, f.y), 1.7, [1.3, 1.9, 0.5], b, 2, 1); } }
    for (const p of g.projs || []) {
      if (p.type === 'arrow') { const h = 10 + gz(p.x, p.y); line([p.x, h, p.y], [p.x - Math.cos(p.ang) * 9, h, p.y - Math.sin(p.ang) * 9], 0.3, mulc([0.5, 0.36, 0.2], pl), 1); }
      else if (p.type === 'dynamite') { const h = (p.z || 0) + 3 + gz(p.x, p.y); puff(p.x, p.y, h, 1.4, mulc([0.7, 0.16, 0.12], pl), 1, 1, 0.4); puff(p.x, p.y, h + 2, 3, [2.6, 1.8, 0.8], 0.9, 2, 1); }
    }
    // kement: oyunun kendi halat çizimi; noktalar dünyada tutulur, çizgiler 3B levha olur
    if (typeof Rope !== 'undefined') {
      const pts = [], w2 = (x, y, h) => [pts.push([x, h, y]) - 1, 0]; let last = null, path = [];
      const cx = { set strokeStyle(v) { this.c = v; }, beginPath() { path = []; }, moveTo(a) { last = a; }, lineTo(a) { path.push([last, a]); last = a; }, stroke() { if (this.c[0] === '#') for (const [a, b] of path) line(pts[a], pts[b], 0.24, mulc([0.80, 0.67, 0.44], pl), 1); }, fillRect() {}, save() {}, restore() {} };
      try { Rope.all3D(cx, g, w2, gz); if (g.fishing && g.fishing.tip) Juice.fishDraw(cx, g.player, g.fishing, w2); } catch (e) { if (!TR._re) { TR._re = 1; console.warn('TR: halat', e); } }
    }
    for (const f of TR.extra) f(g);
    if (TR.phys) { TR.phys.drawBits(); TR.phys.drawRings(1 / 30); }
    // yağış, toz: kameranın çevresinde sarılan kutu
    field(g);
  }
  const FN = 7000, FR = new Float32Array(FN * 4); { let s = 12345; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < FN * 4; i++) FR[i] = r(); }
  const wrap = (v, m) => ((v % m) + m) % m;
  function field() {
    const L = TR.look, e = TR.eye, t = TR.t, w = L.wind || [30, 6];
    const box = (n, B, H, vx, vy, vz, fn) => {
      const cx = e[0] + TR.fwd[0] * B * 0.42, cz = e[2] + TR.fwd[2] * B * 0.42, cy = e[1] + TR.fwd[1] * B * 0.3;
      for (let i = 0; i < n; i++) {
        const a = FR[i * 4], b = FR[i * 4 + 1], c = FR[i * 4 + 2], d = FR[i * 4 + 3], k = 0.75 + d * 0.5;
        const x = cx - B / 2 + wrap(a * B + vx * k * t - cx, B), y = cy - H / 2 + wrap(b * H + vy * k * t - cy, H), z = cz - B / 2 + wrap(c * B + vz * k * t - cz, B);
        fn(x, y, z, d, k);
      }
    };
    if (L.rain > 0) box(Math.floor(5200 * L.rain), 620, 300, w[0] * 2, -520, w[1] * 2, (x, y, z, d, k) => { const l = 0.022 * k; line([x, y, z], [x - w[0] * 2 * l, y + 520 * l, z - w[1] * 2 * l], 0.13, mulc([0.95, 1.02, 1.12], L.part), 0.34); });
    if (L.snow > 0) box(Math.floor(6400 * L.snow), 620, 260, w[0], -34, w[1], (x, y, z, d) => { const o = Math.sin(TR.t * 1.4 + d * 40) * 4; puff(x + o, z + Math.cos(TR.t * 1.1 + d * 30) * 4, y, 0.55 + d * 0.65, mulc([1.02, 1.04, 1.08], L.part), 0.85, 6, 0.5); });
    if (L.dust > 0) { box(Math.floor(130 * L.dust), 1100, 90, w[0] * 3, 1, w[1] * 3, (x, y, z, d) => puff(x, z, Math.max(y * 0.4, 6), 60 + d * 70, mulc(L.dustC || [0.86, 0.68, 0.46], L.part), 0.075, 0, 60, d * 50)); box(Math.floor(1500 * L.dust), 460, 120, w[0] * 5, -4, w[1] * 5, (x, y, z, d) => puff(x, z, y, 0.25 + d * 0.3, mulc([0.9, 0.74, 0.52], L.part), 0.5, 6, 0.5)); }
    if (L.motes > 0) box(Math.floor(900 * L.motes), 420, 130, w[0] * 0.25, 1.5, w[1] * 0.25, (x, y, z, d) => puff(x + Math.sin(TR.t * 0.7 + d * 60) * 5, z, y + Math.sin(TR.t * 0.5 + d * 90) * 4, 0.28 + d * 0.3, L.moteC || [1.1, 0.85, 0.5], 0.4 * (0.4 + 0.6 * Math.abs(Math.sin(TR.t * 0.9 + d * 77))), 2, 0.6));
  }
  function drawParts(env) {
    collect(G);
    const e = TR.eye, f = TR.fwd, r = TR.right, u = TR.upv;
    for (const q of Q) { q.r = V.sub(q.p, e); q.z = V.dot(q.r, f); }
    const A = Q.filter(q => q.z > 3 || q.b); if (!A.length) return 0;
    A.sort((a, b) => b.z - a.z);
    const N = A.length, buf = new Float32Array(N * 6 * 12); let o = 0; const C6 = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const q of A) {
      let ax, ay, c0 = q.r;
      if (q.b) { const b2 = V.sub(q.b, e); let a2 = q.r; const zb = V.dot(b2, f); if (q.z < 4 && zb < 4) { for (let i = 0; i < 72; i++) buf[o++] = 0; continue; }
        const d = V.sub(b2, a2); c0 = V.mul(V.add(a2, b2), 0.5); ax = V.mul(d, 0.5); const wd = Math.max(q.s, V.dot(c0, f) * TR.px * TR.SS * 0.9); ay = V.mul(V.norm(V.cross(d, c0)), wd); }
      else if (q.flat) { ax = [q.s, 0, 0]; ay = [0, 0, q.s]; }
      else { const s = q.k === 0 ? q.s : Math.max(q.s, q.z * TR.px * TR.SS * 0.75); ax = V.mul(r, s); ay = V.mul(u, s); }
      for (const [a, b] of C6) { buf[o++] = c0[0] + ax[0] * a + ay[0] * b; buf[o++] = c0[1] + ax[1] * a + ay[1] * b; buf[o++] = c0[2] + ax[2] * a + ay[2] * b; buf[o++] = a; buf[o++] = b; buf[o++] = q.c[0]; buf[o++] = q.c[1]; buf[o++] = q.c[2]; buf[o++] = q.a; buf[o++] = q.k; buf[o++] = q.soft; buf[o++] = q.seed; }
    }
    if (!quads) { quads = { vao: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(quads.vao); gl.bindBuffer(gl.ARRAY_BUFFER, quads.b); for (const [i, n, of] of [[0, 3, 0], [1, 2, 12], [2, 4, 20], [3, 3, 36]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, of); } }
    gl.bindVertexArray(quads.vao); gl.bindBuffer(gl.ARRAY_BUFFER, quads.b); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STREAM_DRAW);
    const P = PR.part; gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, R.cFB); gl.viewport(0, 0, R.lowW, R.lowH);
    gl.uniformMatrix4fv(P.U.uVP, false, TR.VP); gl.uniform2f(P.U.uNF, TR.near, TR.far);
    const s = env.sunDir; gl.uniform3f(P.U.uLightDir2, V.dot(s, r), V.dot(s, u), 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.tDep); gl.uniform1i(P.U.uDep, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true, true, true, false);
    gl.drawArrays(gl.TRIANGLES, 0, N * 6);
    gl.disable(gl.BLEND); gl.colorMask(true, true, true, true); gl.bindTexture(gl.TEXTURE_2D, null);
    return N;
  }
  /* hareketli varlıklar: kareden kareye yer değiştirme (hareket bulanıklığı için küre) */
  function movers() {
    const out = [], old = TR._mv || new Map(), now = new Map(), e = TR.eye;
    const put = (key, x, y, z, r, base) => { const q = old.get(key); now.set(key, [x, y, z]); if (q) { const d = [x - q[0], y - q[1], z - q[2]]; if (Math.hypot(...d) < 40) out.push({ p: [x - e[0], y - e[1], z - e[2]], r, d, base: base - e[1], k: r / Math.max(20, Math.hypot(x - e[0], y - e[1], z - e[2])) }); } };
    const P = G.player; if (P && !TR.hideP) { const g0 = gz(P.x, P.y); put(P, P.x, g0 + 18, P.y, P.riding ? 36 : 20, g0 + 0.8); }
    for (const q of G.ents) { if (q.dead || q.kind === 'loot' || q.x === undefined || (q.x - e[0]) ** 2 + (q.y - e[2]) ** 2 > 700 ** 2) continue; if (P && q === P.riding) continue; const g0 = gz(q.x, q.y); put(q, q.x, g0 + 16, q.y, q.kind === 'wagon' ? 46 : q.kind === 'horse' || q.riding || q.mounted || (q.L && q.L > 20) ? 34 : 19, g0 + 0.8); }
    for (const T of G.trains || []) for (let i = 0; i < (T.pos || []).length; i++) { const c = T.pos[i]; if (c && (c[0] - e[0]) ** 2 + (c[1] - e[2]) ** 2 < 900 ** 2) put('t' + G.trains.indexOf(T) + '_' + i, c[0], gz(c[0], c[1]) + 26, c[1], 62, gz(c[0], c[1]) + 3); }
    TR._mv = now; out.sort((a, b) => b.k - a.k); return out.slice(0, 8);
  }

  /* ---------- film geçişleri ---------- */
  TR.post = function (ren, env, t) {
    R = ren; gl = R.gl; const L = this.look, w = R.lowW, h = R.lowH;
    if (!PR) { PR = { part: mk(VSP, FSP) }; for (const k in FS) PR[k] = mk(VSF, FS[k]); }
    if (!FB || FB.w !== w || FB.h !== h) { if (FB) for (const q of [FB.a, FB.b, FB.h1, FB.h2, FB.m1, FB.m2, ...FB.bl, ...FB.bu]) { gl.deleteFramebuffer(q.f); gl.deleteTexture(q.t); } FB = { w, h, a: target(w, h), b: target(w, h), h1: target(w / 2, h / 2), h2: target(w / 2, h / 2), m1: target(w / 4, h / 4), m2: target(w / 4, h / 4), bl: [2, 4, 8, 16, 32, 64].map(k => target(w / k, h / k)), bu: [2, 4, 8, 16, 32].map(k => target(w / k, h / k)) }; }
    const mark = (n) => { if (this.prof) { gl.bindFramebuffer(gl.FRAMEBUFFER, R.cFB); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); const t = performance.now(); this.prof.push([n, Math.round(t - this.pt)]); this.pt = t; } };
    mark('birleştirme'); this.nPart = drawParts(env); mark('parçacık');
    const pass = (pr, dst, W, H, tx, set) => {
      gl.useProgram(pr.p); gl.bindVertexArray(R.emptyVao); gl.bindFramebuffer(gl.FRAMEBUFFER, dst); gl.viewport(0, 0, W, H);
      gl.uniform2f(pr.U.uRes, W, H); if (pr.U.uNF) gl.uniform2f(pr.U.uNF, this.near, this.far); if (pr.U.uDep) tx = { ...tx, uDep: R.tDep };
      let i = 0; for (const k in tx) { if (!pr.U[k]) continue; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx[k]); gl.uniform1i(pr.U[k], i); i++; }
      if (set) set(pr.U); gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (let j = 0; j < i; j++) { gl.activeTexture(gl.TEXTURE0 + j); gl.bindTexture(gl.TEXTURE_2D, null); }
    };
    let cur = FB.a, oth = FB.b; const swap = () => { const x = cur; cur = oth; oth = x; };
    pass(R.pFxaa, cur.f, w, h, { uTex: R.tComp }, (U) => gl.uniform1f(U.uAmt, 1));
    if (this.dbg) { gl.finish(); }
    if (L.dof > 0) {
      const mx = L.dofMax * this.SS;
      pass(PR.half, FB.h1.f, FB.h1.w, FB.h1.h, { uTex: cur.t }, (U) => gl.uniform4f(U.uDof, L.focus, L.dof * h * 0.012, mx, L.dofPad));
      pass(PR.dof, FB.h2.f, FB.h2.w, FB.h2.h, { uTex: FB.h1.t }, (U) => gl.uniform1f(U.uMax, mx));
      pass(PR.dofc, oth.f, w, h, { uTex: cur.t, uBlur: FB.h2.t }); swap();
    }
    mark('fxaa+dof'); const mv = movers();
    if (L.shutter > 0 && this.pVP) {
      const inv = D3.M4.invert(this.VP), P0 = new Float32Array(32), D0 = new Float32Array(32);
      mv.forEach((m, i) => { P0.set([...m.p, m.r], i * 4); D0.set([...m.d, m.base], i * 4); });
      pass(PR.mb, oth.f, w, h, { uTex: cur.t }, (U) => { gl.uniformMatrix4fv(U.uInv, false, inv); gl.uniformMatrix4fv(U.uPrev, false, this.pVP); gl.uniform3fv(U.uDE, V.sub(this.eye, this.pEye)); gl.uniform1f(U.uShut, L.shutter); gl.uniform4fv(U.uMv, P0); gl.uniform4fv(U.uMd, D0); gl.uniform1i(U.uNM, mv.length); }); swap();
    }
    this.pVP = this.VP; this.pEye = this.eye.slice();
    mark('mb'); // ışık taşması
    const bl = FB.bl, bu = FB.bu;
    pass(PR.bright, bl[0].f, bl[0].w, bl[0].h, { uTex: cur.t }, (U) => gl.uniform1f(U.uThr, L.thr));
    for (let i = 1; i < bl.length; i++) pass(PR.down, bl[i].f, bl[i].w, bl[i].h, { uTex: bl[i - 1].t });
    let top = bl[bl.length - 1]; for (let i = bu.length - 1; i >= 0; i--) { pass(PR.up, bu[i].f, bu[i].w, bu[i].h, { uTex: bl[i].t, uB: top.t }, (U) => gl.uniform1f(U.uK, 0.85)); top = bu[i]; }
    // güneş ışınları
    let rk = 0; const s = this.sunD, sz = V.dot(s, this.fwd);
    if (L.rays > 0 && sz > 0.15) {
      const m = this.VP, q = [m[0] * s[0] + m[4] * s[1] + m[8] * s[2], m[1] * s[0] + m[5] * s[1] + m[9] * s[2], m[3] * s[0] + m[7] * s[1] + m[11] * s[2]], su = [q[0] / q[2] * 0.5 + 0.5, q[1] / q[2] * 0.5 + 0.5];
      rk = L.rays * Math.max(0, 1 - Math.max(0, Math.abs(su[0] - 0.5) - 0.5) * 2.5) * Math.max(0, 1 - Math.max(0, Math.abs(su[1] - 0.5) - 0.5) * 1.6);
      if (rk > 0) { pass(PR.mask, FB.m1.f, FB.m1.w, FB.m1.h, { uTex: cur.t }, (U) => { gl.uniform2fv(U.uSun, su); gl.uniform1f(U.uAsp, w / h); }); pass(PR.rays, FB.m2.f, FB.m2.w, FB.m2.h, { uTex: FB.m1.t }, (U) => gl.uniform2fv(U.uSun, su)); }
    }
    mark('bloom'); this.seed = (this.seed + 1) % 997;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    pass(PR.grade, null, this.OW, this.OH, { uTex: cur.t, uBloom: top.t, uRays: FB.m2.t }, (U) => {
      gl.uniform4f(U.uG1, L.exposure, L.contrast, L.sat, L.bloom); gl.uniform4f(U.uG2, L.vig, L.grain, L.ca, rk); gl.uniform4f(U.uG3, L.fade, L.white, L.gamma, L.ev);
      gl.uniform3fv(U.uSh, L.sh); gl.uniform3fv(U.uHi, L.hi); gl.uniform3f(U.uRayC, 1, 0.86, 0.66); gl.uniform1f(U.uSeed, this.seed);
    });
  };
  TR.snap = function (q = 0.95) {
    const c = this.cv2 || (this.cv2 = document.createElement('canvas')); if (c.width !== this.OW || c.height !== this.OH) { c.width = this.OW; c.height = this.OH; }
    const src = D3.renderer.cv; c.getContext('2d').drawImage(src, 0, src.height - this.OH, this.OW, this.OH, 0, 0, this.OW, this.OH); return c.toDataURL('image/jpeg', q);
  };
})();
