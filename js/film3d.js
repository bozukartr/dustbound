'use strict';
/* ==========================================================
   FRONTIER'S END — film çizimi (sinematikler)
   Fragmanın çizimi oyunun içinde, canlı: oyunun gerçek 3B dünyası (js/view3d.js sahnesi, aynı canlılar) bu kez film
   kamerasından çizilir. Perspektif kamera, gökyüzü ve hava, doğal ışık (güneş, gök kubbesi, yerden seken ışık), ortam ve
   temas gölgesi, alan derinliği, hareket bulanıklığı, ışık taşması, güneş huzmeleri ve film rengi.
     D3.film.on     açıkken view3d.draw bu kameradan çizer (js/film.js açar ve kapatır); kapalıyken oyunun çizimi hiç değişmez
     D3.film.warm() gölgelendiricileri önceden derler (dünya kurulurken); ready() hepsi hazır olunca doğru döner
     D3.film.tier   kalite: 2 yüksek, 1 orta, 0 hafif (telefon, zayıf ekran kartı)
   Gölgelendiriciler gl3d.js'inkilerin film sürümüdür: SRC_* listeleri kaynaktaki bir parçayı film karşılığıyla değiştirir.
   Bir parça bulunamazsa film kapanır (sinematik yazıyla geçilir) ve tests/e2e/film.test.js bunu yakalar.
   Koordinat: X doğu, Y yukarı, Z güney (dünya y'si); birim dünya pikseli, insan ~24.
   ========================================================== */
(() => {
  if (typeof D3 === 'undefined' || !D3.GLSL) return;
  const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  };
const SKY = `
const float uPersp = 1.0;
uniform float uEmis;
uniform vec3 uEye, uTSun, uSkyTop, uSkyHor, uSunGlow, uFogP, uMtn, uMtnCol;   // uFogP: uzaklık, üs, yükseklik sönümü
uniform vec4 uSkyP;   // bulut örtüsü, yıldız, güneş diski, ay
uniform float uSkyT;
float LIN(float z){ return uPersp > 0.5 ? 2.0 * uNear * uFar / (uFar + uNear - (z * 2.0 - 1.0) * (uFar - uNear)) : uNear + z * (uFar - uNear); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float a = 0.0, k = 0.5; for (int i = 0; i < 5; i++) { a += k * vn2(p); p = p * 2.03 + 17.1; k *= 0.5; } return a; }
vec3 hazeCol(vec3 d){
  float sd = max(dot(normalize(vec3(d.x, max(d.y, 0.0) * 0.5, d.z)), normalize(vec3(uTSun.x, uTSun.y * 0.5, uTSun.z))), 0.0);
  return uSkyHor + uSunGlow * (0.55 * pow(sd, 5.0) + 0.35 * pow(sd, 24.0));
}
vec3 skyCol(vec3 d){
  float y = max(d.y, 0.0);
  vec3 c = mix(uSkyHor, uSkyTop, 1.0 - exp(-y * 4.2));
  float sd = max(dot(d, uTSun), 0.0);
  c += uSunGlow * (0.42 * pow(sd, 6.0) + 0.5 * pow(sd, 48.0) + 0.6 * pow(sd, 400.0)) * exp(-y * 0.8);
  if (uSkyP.y > 0.0) {   // yıldızlar
    vec3 a = abs(d); vec2 q = a.y > a.x && a.y > a.z ? d.xz / d.y : a.x > a.z ? d.yz / d.x + 7.0 : d.xy / d.z + 19.0;
    vec2 g = q * 190.0, i = floor(g), f = fract(g) - 0.5; float r = h21(i);
    float s = smoothstep(0.985, 1.0, r) * smoothstep(0.42, 0.05, length(f + (vec2(h21(i + 3.1), h21(i + 9.7)) - 0.5) * 0.5));
    c += vec3(0.85, 0.9, 1.0) * s * uSkyP.y * (0.6 + 0.4 * sin(uSkyT * 2.0 + r * 900.0)) * smoothstep(0.02, 0.2, y);
    float mw = fb(q * 1.6 + 3.0); c += vec3(0.16, 0.17, 0.26) * uSkyP.y * smoothstep(0.5, 0.85, mw) * 0.5;
  }
  if (uSkyP.x > 0.0 && d.y > 0.005) {   // bulutlar: yatay bir düzlemde, güneşe bakan kenarı ışıklı
    vec2 q = d.xz / (d.y + 0.085) * 0.95 + vec2(uSkyT * 0.006, uSkyT * 0.002);
    float n = fb(q * vec2(1.0, 1.25)), th = 0.72 - uSkyP.x * 0.42;
    float m = smoothstep(th, th + 0.17, n);
    float lit = clamp((n - fb((q + uTSun.xz * 0.16) * vec2(1.0, 1.25))) * 4.5 + 0.5, 0.0, 1.0);
    vec3 cc = mix(mix(uSkyHor, uSkyTop, 0.55) * 0.74, uSkyHor * 0.8 + uSunGlow * 0.55 + 0.07, lit);
    cc += uSunGlow * pow(sd, 10.0) * 0.5 * (1.0 - m * 0.55);
    c = mix(c, cc, m * smoothstep(0.005, 0.13, d.y) * 0.92);
  }
  if (uSkyP.z > 0.0) { float dk = smoothstep(0.99925, 0.99965, sd); c = mix(c, vec3(1.0, 0.93, 0.76) * max(uSkyP.z, 1.0), dk * min(uSkyP.z, 1.0)); }
  if (uSkyP.w > 0.0) { float m = smoothstep(0.99955, 0.9997, sd); c = mix(c, vec3(0.93, 0.95, 1.0), m * uSkyP.w); c += vec3(0.30, 0.36, 0.5) * pow(sd, 90.0) * uSkyP.w * 0.6; }
  if (uMtn.x > 0.0) {   // ufukta dağ sırtları (iki kat)
    float az = atan(d.x, d.z);
    for (int k = 0; k < 2; k++) {
      float K = float(k), a = az * (3.1 + K * 2.6) + uMtn.y * 7.0 + K * 13.0;
      float r1 = 1.0 - abs(vn2(vec2(a, 1.0 + K)) * 2.0 - 1.0), r2 = 1.0 - abs(vn2(vec2(a * 2.7, 5.0 + K)) * 2.0 - 1.0), r3 = vn2(vec2(a * 9.0, 9.0 + K)), r4 = vn2(vec2(a * 31.0, 3.0 + K));
      float hh = uMtn.x * (0.25 + 0.75 * (r1 * 0.62 + r2 * 0.26 + r3 * 0.09 + r4 * 0.03)) * (1.0 - K * 0.42);
      float e = d.y - hh;
      if (e < 0.0) {
        vec3 mc = mix(uMtnCol, hazeCol(d), 0.62 - K * 0.2 + 0.30 * smoothstep(-0.10, 0.0, -d.y));
        float face = vn2(vec2(a * 14.0 + d.y * 60.0, d.y * 90.0));
        mc *= 0.94 + 0.12 * face;
        if (uMtn.z > 0.0) mc = mix(mc, mix(vec3(0.9, 0.93, 1.0), hazeCol(d), 0.35), smoothstep(-uMtn.x * 0.34, -uMtn.x * 0.05, e - uMtn.x * 0.12 * face) * uMtn.z * step(hh, 2.0) * smoothstep(uMtn.x * 0.4, uMtn.x * 0.62, d.y));
        c = mc;
      }
    }
  }
  if (d.y < 0.0) c = mix(c, hazeCol(d), smoothstep(0.0, -0.01, d.y));
  return c;
}
`;
/* doğal ışık (birleştirme): renkler doğrusal uzayda; ton eşleme film geçişinde (inpage.js grade) */
const NATURE = `
uniform sampler2D uAux;       // yarı çözünürlük: ortam gölgelemesi, temas gölgesi, havadaki ışık, derinlik
uniform vec3 uLdir;           // ışık yönü (gölgeyle aynı)
uniform vec4 uNat;            // güneş, gökyüzü, yerden seken, lamba çarpanı
uniform vec4 uAir;            // ıslaklık, havadaki ışığın gücü, su dalgası, güneş diskinin parlaklığı
uniform mat4 uVPc;
vec3 toLin(vec3 c){ c = max(c, 0.0); return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
vec3 skyL(vec3 d){ vec3 c = toLin(skyCol(d)); float sd = max(dot(d, uTSun), 0.0); if (uSkyP.z > 0.0) c += uAir.w * vec3(1.0, 0.86, 0.62) * (6.0 * smoothstep(0.99925, 0.9997, sd) + 0.55 * pow(sd, 900.0)) * uSkyP.z * smoothstep(-0.004, 0.004, d.y); return c; }
vec4 auxAt(ivec2 p, float d0){
  vec2 q = (vec2(p) + 0.5) * 0.5 - 0.5; ivec2 b = ivec2(floor(q)), mx = textureSize(uAux, 0) - 1; vec2 f = q - vec2(b); vec4 a = vec4(0.0); float w = 0.0;
  for (int i = 0; i < 4; i++) { ivec2 o = ivec2(i & 1, i >> 1); vec4 s = texelFetch(uAux, clamp(b + o, ivec2(0), mx), 0); float k = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) + 0.02; k *= 1.0 / (0.004 + abs(s.a - d0) / d0); a += s * k; w += k; }
  return a / w;
}
vec3 lampE(vec3 wp, vec3 n){
  vec3 E = vec3(0.0); ivec2 list = cellLights(wp.xz);
  for (int i = 0; i < list.y; i++) { int at = list.x + 3*i; vec4 lp = lightData(at); vec3 d = lp.xyz - wp; float D = length(d), a = clamp(1.0 - D / lp.w, 0.0, 1.0); if (a <= 0.0) continue; vec4 lc = lightData(at + 1); if (lc.a < 0.0) { vec4 ld = lightData(at + 2); lc.a *= -smoothstep(ld.w, ld.w + (1.0 - ld.w) * 0.62, dot(-d / max(D, 0.001), ld.xyz)) * smoothstep(6.0, 78.0, D); if (lc.a <= 0.0) continue; } E += toLin(lc.rgb) * a * a * (0.35 + 0.65 * a) * lc.a * (max(dot(n, d / max(D, 0.001)), 0.0) * 0.82 + 0.18); }
  return E * uNat.w;
}
vec3 lit(ivec2 p, int mat, vec3 alb, vec3 wp, vec3 V, vec4 ax){
  bool face = mat >= 23 && mat <= 27; if (face) ax = vec4(mix(1.0, ax.r, 0.55), 1.0, ax.ba);   // yüzde ekran uzayı lekeleri yok: temas gölgesi sayılmaz, çukur gölgesi hafif
  vec4 N = texelFetch(uNor, p, 0); vec3 n = normalize(N.rgb * 2.0 - 1.0); bool indoor = N.a < 0.5; float vis = clamp(indoor ? N.a / 0.49 : (N.a - 0.51) / 0.49, 0.0, 1.0) * ax.g;
  vec3 A = toLin(alb);
  if (mat == 3 || mat == 15) return A * uEmis * (mat == 15 ? 3.4 : 2.2);
  bool leaf = mat == 1 || mat == GRASS_M, live = mat >= 23 && mat < 32, ground = mat == 4 || mat == 12;
  if (!leaf && dot(n, V) < 0.0) n = normalize(n - V * dot(n, V) * 1.02);
  float nl = dot(n, uLdir), nv = max(dot(n, V), 0.0), back = max(dot(-V, uLdir), 0.0), hemi = n.y * 0.5 + 0.5, up = max(uLdir.y, 0.0);
  vec3 S = toLin(uSunCol) * uSunK * uNat.x, K = toLin(uSky) * uAmbK * uNat.y, G = toLin(uGround) * uAmbK * uNat.z;
  float wet = uAir.x * (indoor ? 0.0 : 1.0); if (!live) A *= 1.0 - 0.42 * wet;
  // gökyüzü kubbesi: tepeden soğuk, ufkun güneş tarafından sıcak; alttan güneşli toprağın sekmesi
  vec2 sh = normalize(uTSun.xz + 1e-4); vec3 amb = mix(G + S * up * 0.085 * vec3(1.0, 0.82, 0.6), K, smoothstep(0.0, 1.0, hemi)) + toLin(uSkyHor) * uAmbK * 0.9 * clamp(dot(n.xz, sh) * 0.6 + 0.25, 0.0, 1.0) * (1.0 - 0.5 * abs(n.y));
  float ao = ax.r; amb *= (indoor ? 0.5 : 1.0) * mix(vec3(ao), vec3(1.0), 0.35 * A * ao);   // açık renkli çukurda ışık birkaç kez seker
  vec3 dif, ex = vec3(0.0);
  if (leaf) { float w = 0.42; dif = vec3(clamp((nl + w) / (1.0 + w), 0.0, 1.0)); dif *= 0.45 + 0.55 * dif; ex = S * vis * A * vec3(1.35, 1.25, 0.42) * (0.30 * clamp(0.35 - nl, 0.0, 1.0) + 1.5 * back * back * back * (0.4 + 0.6 * clamp(-nl + 0.4, 0.0, 1.0))); }
  else if (live) { vec3 w = mat == 23 || mat == 25 ? vec3(0.34, 0.18, 0.12) : vec3(0.16); dif = clamp((nl + w) / (1.0 + w), 0.0, 1.0); }
  else dif = vec3(max(nl, 0.0)) * (ground ? 0.86 + 0.14 * (1.0 - nv) : 1.0);
  vec3 h = normalize(uLdir + V); float nh = max(dot(n, h), 0.0), F = 0.04 + 0.96 * pow(1.0 - max(dot(h, V), 0.0), 5.0);
  float e = mat == 24 ? 180.0 : mat == 29 ? 26.0 : mat == 23 ? 22.0 : mat == 14 || mat == 26 || mat == 27 || mat == 30 ? 20.0 : live ? 9.0 : mat == 11 ? 220.0 : mat == 33 ? 60.0 : leaf ? 18.0 : ground ? 7.0 : 14.0;
  float ks = mat == 24 ? 3.0 : mat == 29 ? 1.35 : live ? 0.6 : mat == 11 ? 6.0 : mat == 33 ? 4.0 : leaf ? 0.75 : ground ? 0.25 : 0.55;
  if (wet > 0.0 && n.y > 0.2) { e = mix(e, 90.0, wet); ks = mix(ks, 3.5, wet); }
  vec3 sp = S * vis * step(0.0, nl) * F * ks * pow(nh, e) * (e + 8.0) * 0.09;
  float fr = pow(1.0 - nv, live ? 3.2 : 5.0);                                   // sıyıran bakışta gökyüzü ve güneş kenarı (kumaş tüyü, deri)
  vec3 rim = (K * (live ? 0.42 : 0.10) * ao + S * vis * clamp(nl + 0.35, 0.0, 1.0) * (live ? 0.34 : 0.05) * (0.3 + back)) * fr;
  if (leaf) rim *= 0.3;
  if (mat == 11) { vec3 r = reflect(-V, n); sp += skyL(normalize(vec3(r.x, abs(r.y), r.z))) * (0.08 + 0.9 * pow(1.0 - nv, 4.0)); }
  if (wet > 0.0 && ground && n.y > 0.9) { vec3 r = reflect(-V, normalize(n + vec3(vn2(wp.xz * 1.7) - 0.5, 0.0, vn2(wp.zx * 1.9 + 7.0) - 0.5) * 0.12)); sp += toLin(skyCol(normalize(vec3(r.x, abs(r.y) + 0.01, r.z)))) * wet * (0.05 + 0.75 * pow(1.0 - nv, 4.0)) * smoothstep(0.38, 0.62, vn2(wp.xz * 0.05) * 0.7 + vn2(wp.xz * 0.21) * 0.3); }
  return A * (S * vis * dif + amb + lampE(wp, n)) + ex + sp + rim * (live ? 0.5 + A : vec3(1.0));
}
vec3 airL(vec3 c, vec3 d, float L, float y, float vol){
  vec3 f = 1.0 - exp(-pow(vec3(L) / (uFogP.x * vec3(1.16, 1.0, 0.86)), vec3(uFogP.y)));      // uzak hava mavi saçar, kırmızı geçer
  f *= mix(1.0, exp(-max(y, 0.0) / max(uFogP.z, 1.0)), 0.6);
  float sd = max(dot(d, uTSun), 0.0); vec3 hz = toLin(hazeCol(d)) * mix(1.0, vol, 0.45);
  c = mix(c, hz, clamp(f, 0.0, 1.0));
  c += toLin(uSunGlow + 0.12) * toLin(uSunCol) * uSunK * uAir.y * vol * (0.12 + pow(sd, 6.0)) * (1.0 - exp(-min(L, 900.0) / 700.0));   // havadaki tozdan geçen güneş
  return c;
}
void wave(vec2 q, vec2 d, float l, float a, float sp, float ft, inout vec2 g){ float k = 6.2832 / l, x = dot(q, d) * k + uSkyT * sp * sqrt(k) * 3.4; float s = sin(x); g += d * k * a * cos(x) * (0.55 + 0.45 * s) * (1.0 - smoothstep(0.15, 0.5, ft / l)); }
vec3 waterL(ivec2 p, vec3 alb, vec3 wp, vec3 V, float L, vec4 ax){
  vec2 q = wp.xz, g = vec2(0.0); float ft = L * uPx * 0.0055, am = uAir.z;
  wave(q, vec2(0.86, 0.51), 61.0, 0.42, 1.0, ft, g); wave(q, vec2(-0.42, 0.91), 37.0, 0.24, 1.1, ft, g); wave(q, vec2(0.98, -0.2), 19.0, 0.13, 1.0, ft, g); wave(q, vec2(0.3, 0.95), 11.0, 0.075, 1.2, ft, g); wave(q, vec2(-0.77, -0.64), 6.3, 0.040, 1.1, ft, g); wave(q, vec2(0.6, -0.8), 3.6, 0.021, 1.3, ft, g);
  vec2 e = vec2(0.35, 0.0), qn = q * 0.55 + vec2(uSkyT * 1.3, -uSkyT * 0.9); float n0 = vn2(qn); g += vec2(vn2(qn + e) - n0, vn2(qn + e.yx) - n0) * 0.32 * (1.0 - smoothstep(0.3, 1.6, ft)); g *= am;
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y)); float nv = max(dot(n, V), 0.02), F = 0.02 + 0.98 * pow(1.0 - nv, 5.0); F = mix(F, 0.55, smoothstep(0.0, 6.0, ft) * 0.35);
  vec3 r = reflect(-V, n); r.y = abs(r.y) + 0.004; r = normalize(r); vec3 R = skyL(r); float vis = clamp((texelFetch(uNor, p, 0).a - 0.51) / 0.49, 0.0, 1.0);
  // kıyı, kayık ve ağaçlar suya yansır (ekrandaki derinlikte ışın izleme)
  float s = 3.0, j = h21(gl_FragCoord.xy); s *= 0.75 + 0.5 * j; vec3 o0 = wp - uEye;
  for (int i = 0; i < 26; i++) { vec3 h = o0 + r * s; vec4 c = uVPc * vec4(h, 1.0); if (c.w < 1.0) break; vec2 u = c.xy / c.w * 0.5 + 0.5; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) break; ivec2 hp = ivec2(u * uRes); float zr = texelFetch(uDep, hp, 0).r, df = c.w - LIN(zr);
    if (zr < 1.0 && df > 0.0 && df < s * 0.4 + 4.0) { vec4 Ah = texelFetch(uAlb, hp, 0); int mh = int(Ah.a * 255.0 + 0.5); if (mh == 2 || mh == 21) break; vec3 hw = worldAt(hp, zr); vec2 b = abs(u * 2.0 - 1.0); R = mix(R, lit(hp, mh, Ah.rgb, hw, -r, vec4(0.85, 1.0, 1.0, 0.0)), smoothstep(1.0, 0.86, max(b.x, b.y))); break; } s *= 1.27; }
  vec3 S = toLin(uSunCol) * uSunK * uNat.x, K = toLin(uSky) * uAmbK * uNat.y, A = toLin(alb);
  vec3 body = A * (S * vis * max(uLdir.y, 0.0) * 0.65 + K * 1.1 + lampE(wp, vec3(0.0, 1.0, 0.0)) * 0.6); float crest = clamp(g.x * uLdir.x + g.y * uLdir.z, 0.0, 1.0); body += A * S * vis * crest * 0.5;
  vec3 h = normalize(uLdir + V); float gl = pow(max(dot(n, h), 0.0), 420.0) * 26.0 + pow(max(dot(n, h), 0.0), 60.0) * 0.7;
  return mix(body, R, F) + S * vis * gl * (0.05 + F);
}
void natMain(){
  ivec2 p = ivec2(gl_FragCoord.xy); float dz = texelFetch(uDep, p, 0).r, d0 = LIN(dz); vec3 wp = worldAt(p, dz >= 1.0 ? 0.999 : dz), d = normalize(wp - uEye); vec4 ax = auxAt(p, d0);
  if (uCelOn > 0.5) { vec3 wq = worldAt(p, dz); if (dz >= 1.0 || wq.x < uCel.x || wq.x > uCel.z || wq.z < uCel.y || wq.z > uCel.w) { o = vec4(0.0); return; } }
  if (dz >= 1.0) { vec3 c = skyL(d); c += toLin(uSunGlow + 0.12) * toLin(uSunCol) * uSunK * uAir.y * ax.b * (0.05 + pow(max(dot(d, uTSun), 0.0), 6.0)) * 0.5; o = vec4(c, 1.0); return; }
  vec4 A = texelFetch(uAlb, p, 0); int mat = int(A.a * 255.0 + 0.5); float L = length(wp - uEye), dm = 0.0; if (mat == 22) mat = 0;
  for (int i = 0; i < 4; i++) dm = max(dm, abs(LIN(texelFetch(uDep, clamp(p + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0), ivec2(0), ivec2(uRes) - 1), 0).r) - d0));
  vec3 c = mat == 2 || mat == 21 ? waterL(p, A.rgb, wp, -d, L, ax) : lit(p, mat, A.rgb, wp, -d, ax);
  o = vec4(max(airL(c, d, L, wp.y, ax.b), 0.0), dm > 0.5 + d0 * 0.004 ? 1.0 : 0.0);
}
`;
/* köşe: çimen (malzeme 34) kökünden eğilir, rüzgâr dalga dalga geçer, yanından geçen canlı iter; yapraklar titrer */
const GRASS_VS = `
  if (material == GRASS_M) {
    vec3 rt = aPos - aNor; float R = aAux.w * uGrass3.x, kk = 1.0 - smoothstep(R * 0.72, R, distance(rt.xz, uEye.xz)), hf = aAux.y; vec3 of = aNor * kk; of.y *= uGrass3.y;
    vec2 wd = uWindD.xy; float gu = 0.5 + 0.5 * sin(dot(rt.xz, wd) * 0.032 - uTime * 1.9 + 1.4 * sin(dot(rt.xz, vec2(-wd.y, wd.x)) * 0.021 + uTime * 0.6)); gu *= gu;
    float be = (0.12 + 0.85 * gu + 0.13 * sin(uTime * 7.0 + rt.x * 1.3 + rt.z * 1.7)) * uWindD.z; vec2 bv = wd * be;
    for (int i = 0; i < 8; i++) { vec2 e = rt.xz - uPush[i].xy; float l = length(e), r = uPush[i].z; if (l < r) bv += e / max(l, 0.2) * (1.0 - l / r) * 1.9; }
    float bl = length(bv), an = min(bl, 1.45) * hf, H = of.y; if (bl > 0.001) { of.xz += bv / bl * H * sin(an); of.y = H * cos(an); }
    wp.xyz = rt + of; float r1 = fract(sin(dot(rt.xz, vec2(12.99, 78.23))) * 43758.5), r2 = fract(r1 * 57.3); n = normalize(vec3(r1 - 0.5 - bv.x * 0.25, 0.95, r2 - 0.5 - bv.y * 0.25)); w = 0.0;
    if (kk <= 0.002) wp = vec4(0.0, -500.0, 0.0, 1.0);
  }
  if (material == 1 && w > 0.0 && uGrass3.y > 0.0) wp.xyz += vec3(sin(uTime * 6.1 + wp.x * 1.7 + wp.y), cos(uTime * 5.3 + wp.y * 1.9 + wp.z), sin(uTime * 7.3 + wp.z * 2.1)) * w * (0.10 + 0.14 * uWindD.z);
`;
/* zemin: karo türleri arasında yumuşak ve düzensiz geçiş, sürekli ton, ince kabartı */
const GROUND = `
const float uTR = 1.0;
uniform bool uAnimated;
float lumF(vec3 c){ return dot(c, vec3(0.3, 0.59, 0.11)); }
vec3 bumpN(vec3 n, float h, float lim){ vec3 px = dFdx(vPos), py = dFdy(vPos); float hx = clamp(dFdx(h), -lim, lim), hy = clamp(dFdy(h), -lim, lim); vec3 r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); return normalize(abs(det) * n - g + n * 1e-7); }
vec3 grad6(vec3 a[6], float g){ g = clamp(g, 0.0, 4.999); int i = int(g); return mix(a[i], a[i + 1], g - float(i)); }
bool rockT(int t){ return t == 9 || t == 10 || t == 16 || t == 17 || t == 18; }
bool softT(int t){ return rockT(t) || t == 5 || t == 6 || t == 7 || t == 2 || t == 3 || t == 4 || t == 13 || t == 12 || t == 23 || t == 8 || t == 11; }
vec3 soilOf(int t, float n1, float n2, float n3, float n4){
  vec3 base = uTB[t];
  if (t == 5 || t == 6 || t == 7) { float g = 0.5 + (n1 - 0.5) * 0.9 + (n2 - 0.5) * 0.7 + (n3 - 0.5) * 0.35 + (n4 - 0.5) * 0.45; vec3 c = grad6(uGrass, g * 4.4 + 0.1) * (base / uTB[5]); c = mix(c, vec3(lumF(c)) * vec3(1.08, 1.0, 0.72), 0.30); return mix(c, uTB[13] * 0.62, clamp(smoothstep(0.52, 0.95, n2 * 0.6 + n3 * 0.4) * 0.55 + (t == 6 ? 0.38 : 0.12), 0.0, 1.0)); }
  if (t == 4 || t == 3 || t == 2) { float g = n3 * 0.35 + n2 * 0.35 + n4 * 0.3; vec3 c = ramp(base, (g - 0.5) * 0.55); if (t == 4) c = mix(c, mix(uGrass[2], vec3(0.62, 0.54, 0.32), 0.6), smoothstep(0.48, 0.8, n1 * 0.6 + n3 * 0.4) * 0.5); return c * (0.94 + 0.12 * n1); }
  if (t == 18) return mix(vec3(0.70, 0.76, 0.84), vec3(0.95, 0.96, 1.0), 0.3 + 0.7 * (n1 * 0.5 + n2 * 0.5));
  if (rockT(t)) { float g = n2 * 0.35 + n3 * 0.35 + n4 * 0.3; return ramp(base, (g - 0.5) * 0.7) * (0.90 + 0.20 * n1); }
  if (t == 11) return mix(vec3(0.80, 0.85, 0.92), vec3(0.96, 0.97, 1.0), 0.35 + 0.65 * (n2 * 0.6 + n3 * 0.4));
  float g = n2 * 0.4 + n3 * 0.3 + n4 * 0.3; return ramp(base, (g - 0.52) * 0.62) * (0.92 + 0.16 * n1);
}
vec3 groundTR(vec3 p, vec3 n, int tt, out float m, out float hgt){
  vec2 q = p.xz; float n1 = vnoise(q * 0.031), n2 = vnoise(q * 0.12 + 7.3), n3 = vnoise(q * 0.45 + 3.1), n4 = vnoise(q * 1.9 + 21.7), n5 = vnoise(q * 4.7 + 9.1);
  hgt = n2 * 1.1 + n3 * 0.55 + n4 * 0.20 + n5 * 0.07; m = 4.0;
  if (!softT(tt)) { hgt = 0.0; vec3 c = terrain(p, n, tt, m); hgt = lumF(c) * 1.6; return c; }
  vec2 j = (vec2(vnoise(q * 0.09 + 3.0), vnoise(q * 0.09 + 51.0)) - 0.5) * 17.0 + (vec2(n4, vnoise(q * 1.7 + 77.0)) - 0.5) * 11.0; vec3 c = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 5; i++) { vec2 of = i == 0 ? vec2(0.0) : 5.5 * vec2(i == 1 ? 1.0 : i == 2 ? -1.0 : 0.0, i == 3 ? 1.0 : i == 4 ? -1.0 : 0.0); int t = tileAt(q + j + of); if (!softT(t)) t = tt; c += soilOf(t, n1, n2, n3, n4); w += 1.0; }
  c /= w; c *= 0.93 + 0.14 * n5;
  // dik yamaçta ana kaya: yatay katmanlar, aşınmış kenarlar, düşey akıntı izi
  float slope = smoothstep(0.09, 0.34, 1.0 - n.y); if (tt == 18 || tt == 11) slope = smoothstep(0.3, 0.55, 1.0 - n.y); if (slope > 0.0 && p.y > 0.0) { float bed = (p.y + 5.0 * n1 + 2.0 * n2 + 0.8 * n3) / 10.0, bd = fract(bed), sm = smoothstep(0.70, 0.95, bd), bt = hash12(vec2(floor(bed), 7.0)) - 0.5; vec3 rk = rockT(tt) && tt != 18 ? c : mix(c, vec3(0.47, 0.42, 0.37), 0.7); vec3 st = rk * (0.86 + 0.20 * bd - 0.30 * sm + 0.26 * bt + 0.24 * (n4 - 0.5)) * (0.92 + 0.16 * vnoise(vec2((p.x + p.z) * 0.6, p.y * 0.05))); c = mix(c, st, slope); hgt = mix(hgt, bd * 1.4 - sm * 1.8 + n4 * 0.5 + n5 * 0.15, slope); if (slope > 0.5) m = 12.0; }
  return c;
}
vec3 waterTR(vec3 p){ vec2 q = p.xz; float tone = waterTone(q), d = clamp(tone + (vnoise(q * 0.03) - 0.5) * 0.10, 0.0, 1.0); vec3 c = grad6(uWaterR, d * 4.6); c = mix(c, vec3(0.20, 0.27, 0.26), 0.45);
  float t = uTime, lap = 0.030 + 0.016 * sin(t * 0.9 + vnoise(q * 0.05) * 6.0), fo = (1.0 - smoothstep(lap * 0.4, lap + 0.05, tone)) * smoothstep(0.36, 0.7, vnoise(q * 0.42 + vec2(t * 0.35, 0.0)) * 0.6 + vnoise(q * 1.3 - vec2(0.0, t * 0.5)) * 0.4); return mix(c, vec3(0.86, 0.89, 0.86), fo * 0.8); }
`;
const SHADOW = `
float shadowTR(bool leaf){
  vec3 p = vLS.xyz / vLS.w * 0.5 + 0.5; if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  if (leaf) { float z = p.z - uShBias; vec2 o = vec2(uSoftUV * 0.9, 0.0); return 0.5 * (texture(uShadowCmp, vec3(p.xy + o, z)) + texture(uShadowCmp, vec3(p.xy - o.yx, z))); }
  float z = p.z - uShBias, a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832; vec2 r = vec2(cos(a), sin(a)); float zb = 0.0, nb = 0.0;
  for (int i = 0; i < 4; i++) { vec2 o = (i == 0 ? r : i == 1 ? -r : i == 2 ? vec2(-r.y, r.x) * 0.55 : vec2(r.y, -r.x) * 0.55) * uSoftUV * 7.0; float d = texture(uShadow, p.xy + o).r; if (d < z) { zb += d; nb += 1.0; } }
  float c0 = texture(uShadowCmp, vec3(p.xy, z)); if (nb < 0.5) return c0;                   // engel yok: tek okuma
  float pen = clamp((z - zb / nb) * uPen, uSoftUV * 0.55, uSoftUV * 8.0), s = c0;               // gölge, düşürenden uzaklaştıkça yumuşar
  for (int i = 1; i < 8; i++) { float fi = float(i), b = a + fi * 2.39996; s += texture(uShadowCmp, vec3(p.xy + vec2(cos(b), sin(b)) * pen * sqrt(fi / 8.0), z)); }
  return s / 8.0;
}
/* yüz (deri, göz, kapak, saç, sakal): burnun, dudağın, kâkülün kendi üstüne düşürdüğü kaba lekeler sayılmaz (ışığa doğru ilk
   uShW * 2.2 birim atlanır); siperin gölgesi geniş ve yumuşak iner, çevreden seken ışık onu yarı yarıya açar. Uzaktaki engel
   (duvar, ağaç) yüzü olduğu gibi gölgede bırakır */
float shadowFace(){
  vec3 p = vLS.xyz / vLS.w * 0.5 + 0.5; if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float z = p.z - uShW * 1.1, a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, s = 0.0, zb = 0.0, nb = 0.0;
  for (int i = 0; i < 16; i++) { float fi = float(i) + 0.5, b = a + fi * 2.39996; vec2 q = p.xy + vec2(cos(b), sin(b)) * uShW * 1.9 * sqrt(fi / 16.0); s += texture(uShadowCmp, vec3(q, z)); if ((i & 3) == 0) { float d = texture(uShadow, q).r; if (d < z) { zb += d; nb += 1.0; } } }
  s = smoothstep(0.0, 1.0, s / 16.0); if (nb < 0.5) return s;
  float far = (z - zb / nb) / uShW * 2.0;   // engelin uzaklığı, dünya birimi
  return mix(s, 1.0, 0.5 * (1.0 - smoothstep(7.0, 16.0, far)));
}
`;
  /* kaynak → film sürümü */
  const SRC_VS = [
    ['uniform mat4 uVP, uLVP;', 'uniform mat4 uVP, uLVP;\nuniform vec3 uEye, uWindD;\nuniform vec2 uGrass3;\nuniform vec3 uPush[8];'],
    ['  bool hide = false;\n', GRASS_VS + '  bool hide = false;\n'],
    ['gl_Position = hide ? vec4(2.0, 2.0, 2.0, 1.0) : (uShadowPass > 0.5 ? uLVP : uVP) * wp;', 'gl_Position = hide ? vec4(2.0, 2.0, 2.0, 1.0) : uShadowPass > 0.5 ? uLVP * wp : uVP * vec4(wp.xyz - uEye, 1.0);'],
  ];
  const SRC_COMP = [
    ['uniform highp sampler2D uLightData;\nuniform ivec4 uGrid;       // ilk hücre (x,z), sütun ve satır sayısı', 'uniform highp sampler2D uLightData;\nuniform ivec4 uGrid;\n' + SKY],
    ['  return w.xyz / w.w;\n}\nvoid lightAt', '  return w.xyz / w.w + uEye;\n}\n' + NATURE + 'void lightAt'],
    ['void main(){\n  ivec2 p = ivec2(gl_FragCoord.xy);\n  ivec2 hi = ivec2(uRes) - 1;', 'void shadeMain(){\n  ivec2 p = ivec2(gl_FragCoord.xy);\n  ivec2 hi = ivec2(uRes) - 1;'],
    ['  o = vec4(shade(p, mat, A.rgb, -1, 0.0), ea);\n}', '  o = vec4(shade(p, mat, A.rgb, -1, 0.0), ea);\n}\nvoid main(){ natMain(); }'],
  ];
  const SRC_GBUF = [
    ['    if (t2 > 0.93) alb = shade3(alb, -0.2);\n', '    if (t2 > 0.93 && uTR < 0.5) alb = shade3(alb, -0.2);\n'],
    ['    if (dd < 1.0 && gl_FragCoord.z < uHole.z) discard;\n', ''],
    ['vec3 terrain(vec3 p, vec3 n, int t, out float matOut){', 'uniform float uPen;\nvec3 terrain(vec3 p, vec3 n, int t, out float matOut){'],
    ['void main(){\n  int fl = int(vAux.z * 255.0 + 0.5);', GROUND + SHADOW + 'void main(){\n  float hgt = 0.0;\n  int fl = int(vAux.z * 255.0 + 0.5);'],
    ['  if (!gl_FrontFacing) n = -n;\n  float mat = floor(vCol.a * 255.0 + 0.5);', '  float mat = floor(vCol.a * 255.0 + 0.5);\n  if (!gl_FrontFacing && !(uTR > 0.5 && (mat == 1.0 || mat == GRASS_F))) n = -n;'],
    ['if (isWater(tt)) { alb = waterCol(vPos, glint); mat = 2.0;', 'if (isWater(tt)) { if (uTR > 0.5) alb = waterTR(vPos); else alb = waterCol(vPos, glint); mat = 2.0;'],
    ['      alb = terrain(vPos, n, tt, mat);\n', '      if (uTR > 0.5) { int te = tileAt(vPos.xz); if (!isWater(te) && (!softT(te) || !softT(tt))) tt = te; alb = groundTR(vPos, n, tt, mat, hgt); } else alb = terrain(vPos, n, tt, mat);\n'],
    ['    alb += vec3(1.0, 0.94, 0.82) * spec * visibility;', '    if (uTR < 0.5) alb += vec3(1.0, 0.94, 0.82) * spec * visibility;'],
    ['  float visibility = shadowVis();', `  float visibility = uTR < 0.5 ? shadowVis() : mat > 22.5 && mat < 27.5 ? shadowFace() : shadowTR(mat == 1.0 || mat == GRASS_F);
  if (uTR > 0.5) {   // yıpranma, leke ve ince kabartı
    float ft = foot(vPos.xz + vPos.y), near = 1.0 - smoothstep(0.10, 0.55, ft); vec3 w3 = vPos;
    if (mat == 4.0 || mat == 12.0 || (vCol.a * 255.0 > 3.5 && vCol.a * 255.0 < 4.5 && mat != 2.0)) n = bumpN(n, hgt * near, ft * 0.8);
    else if (mat == 26.0 || mat == 27.0 || (uAnimated && mat == 14.0)) {   // saç ve sakal: tel tel, hafif dalgalı
      vec3 l = vAux.xyw; float s = atan(l.z, l.x + 0.4) * 2.2 + 0.22 * vnoise(vec2(l.y * 0.8, l.z * 0.6)), h = vnoise(vec2(s * 9.0, l.y * 0.7)) * 0.6 + vnoise(vec2(s * 21.0, l.y * 1.3 + 9.0)) * 0.4;
      n = bumpN(n, h * 0.26 * near, ft * 0.8); alb *= mix(0.92, 0.70 + 0.48 * h, near);
    }
    else if (mat >= 23.0 && mat < 32.0) { if (mat != 24.0 && mat != 23.0 && mat != 25.0) { vec3 l = vAux.xyw; if (mat >= 28.0 && mat != 29.0) { float f = vnoise(vec2(l.x * 1.1 + l.z * 1.3, l.y * 0.75)) * 0.55 + vnoise(vec2(l.x * 2.7 - l.z * 2.2, l.y * 1.9 + 5.0)) * 0.22; n = bumpN(n, f * 0.30 * near, ft * 0.6); } alb *= 0.93 + 0.14 * vnoise(vec2(l.x * 0.45 + l.z * 0.5, l.y * 0.5 + 3.0)); } }
    else if (mat == 13.0) alb *= 0.94 + 0.12 * vnoise(vec2(vPos.x + vPos.z, vPos.y) * 1.3);
    else if (uAnimated && (mat == 0.0 || mat == 14.0)) alb *= 0.95 + 0.10 * vnoise(vec2(vPos.x + vPos.z, vPos.y) * 0.6);
    else if (mat == 16.0 || mat == 18.0 || mat == 17.0 || mat == 10.0) {   // taş, sıva, karo, duvar kâğıdı: yönsüz leke ve pürüz
      vec2 q = abs(n.y) > 0.6 ? w3.xz : vec2(w3.x + w3.z, w3.y); float a = vnoise(q * 0.13 + 3.0), b = vnoise(q * 1.5), c = vnoise(q * 4.9 + 11.0);
      alb *= 0.90 + 0.13 * a + 0.05 * b; n = bumpN(n, ((mat == 16.0 ? 0.055 : 0.035) * b + (mat == 16.0 ? 0.03 : 0.018) * c) * near, ft * 0.75);
    }
    else if (mat != 2.0 && mat != 1.0 && mat != GRASS_F && mat != 3.0 && mat != 15.0 && mat != 11.0) {
      float u = abs(n.x) > abs(n.z) ? w3.z : w3.x, gr = abs(n.y) > 0.6 ? vnoise(w3.xz * vec2(0.5, 3.1)) : vnoise(vec2(u * (mat == 5.0 || mat == 8.0 ? 0.35 : 3.3), w3.y * (mat == 5.0 || mat == 8.0 ? 3.3 : 0.35)));
      float st = vnoise(vec2(u * 0.13, w3.y * 0.05 + w3.x * 0.02)) * 0.6 + vnoise(vec2(u * 0.6, w3.y * 0.22) + w3.xz * 0.05) * 0.4;
      alb *= (0.80 + 0.26 * st) * (0.90 + 0.18 * gr); n = bumpN(n, (lumF(alb) * 2.0 + gr * 0.16) * near, ft * 0.75);
    }
  }`],
    ['  sun *= visibility;\n', '  if (uTR > 0.5) sun = visibility; else sun *= visibility;\n'],
    ['float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }\nfloat vnoise(vec2 p){', 'float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }\nfloat foot(vec2 p){ vec2 w = fwidth(p); return max(w.x, w.y); }\nfloat vnoise(vec2 p){ float ft = smoothstep(0.5, 1.6, foot(p));'],
    ['  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }\nconst float BAY[16]', '  return mix(mix(mix(a,b,u.x), mix(c,d,u.x), u.y), 0.5, ft); }\nconst float BAY[16]'],
    ['float bayer(vec2 q){ ivec2 i = ivec2(mod(floor(q), 4.0)); return (BAY[i.y*4+i.x] + 0.5) / 16.0; }', 'float bayer(vec2 q){ ivec2 i = ivec2(mod(floor(q), 4.0)); return mix((BAY[i.y*4+i.x] + 0.5) / 16.0, 0.5, smoothstep(0.25, 0.8, foot(q))); }'],
    ['  float z = p.z - 0.0006;', '  float z = p.z - uShBias;'],
    ['uniform highp sampler2DShadow uShadowCmp;', 'uniform float uShBias, uShW;\nuniform highp sampler2DShadow uShadowCmp;'],
  ];
  const swapSrc = (src, list) => {
    for (const [a, b] of list) { if (src.split(a).length !== 2) throw new Error('film gölgelendiricisi tutmadı: ' + a.slice(0, 80)); src = src.replace(a, () => b); }
    return src.replace('#version 300 es\n', '#version 300 es\n#define GRASS_M 60\n#define GRASS_F 60.0\n');
  };
  const VSF = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1,-1), vec2(3,-1), vec2(-1,3));
void main(){ gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`;
  const HEAD = `#version 300 es
//DEF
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
  for (int i = 1; i < DOFN; i++) { float fi = float(i), r = sqrt(fi / float(DOFN)), a = fi * 2.39996 + rot; vec2 of = vec2(cos(a), sin(a)) * r * R;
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
  int N = int(clamp(L / 1.6, 4.0, float(MBN))); vec3 a = c0.rgb; float w = 1.0; float j = hh(gl_FragCoord.xy + uDE.xy) - 0.5;
  for (int i = 0; i < N; i++) { vec2 q = uv + v * ((float(i) + 0.5 + j) / float(N) - 0.5); if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) continue; float k = 1.0; if (uNM > 0) { float ot; vec2 v2 = vel(q, ot); if (ot != me && length(v2 * uRes) < L * 0.4) k = 0.0; } a += texture(uTex, q).rgb * k; w += k; }
  o = vec4(a / w, 1.0); }`,
    aux: HEAD + `uniform sampler2D uNor; uniform highp sampler2D uShD; uniform highp sampler2DShadow uShC; uniform mat4 uInv, uVPc, uLVP; uniform vec3 uE, uL; uniform vec4 uAo; uniform float uBias; // uAo: yarıçap, güç, temas uzunluğu, hava adımı
vec3 wat(vec2 uv, float z){ vec4 w = uInv * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return w.xyz / w.w; }
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy) * 2; vec2 fs = vec2(textureSize(uDep, 0)), uv = (vec2(q) + 0.5) / fs; float z = texelFetch(uDep, q, 0).r, d0 = LIN(z); vec3 p = wat(uv, min(z, 0.99995)), n = normalize(texelFetch(uNor, q, 0).rgb * 2.0 - 1.0);
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), occ = 0.0, wt = 0.0, con = 1.0;
  if (z < 1.0) {
    if (dot(n, p) > 0.0) n = -n; vec3 t = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), b = cross(n, t); float R0 = uAo.x * (1.0 + d0 * 0.0028);
    for (int i = 0; i < AON; i++) { float fi = float(i) + 0.5, u = fi / float(AON), a = fi * 2.39996 + ign * 6.2832, ct = sqrt(1.0 - u * 0.92), st = sqrt(u * 0.92), rr = R0 * (0.06 + 0.94 * fract(u * 5.0 + ign)) * (i % 3 == 0 ? 3.2 : 1.0); vec3 s = p + n * (0.12 + d0 * 0.0012) + (t * cos(a) * st + b * sin(a) * st + n * ct) * rr; vec4 c = uVPc * vec4(s, 1.0); if (c.w < 1.0) continue; vec2 su = c.xy / c.w * 0.5 + 0.5; if (su.x < 0.0 || su.y < 0.0 || su.x > 1.0 || su.y > 1.0) continue; float sd = LIN(texture(uDep, su).r), df = c.w - sd; wt += 1.0; occ += step(0.05 + d0 * 0.0010, df) * smoothstep(rr * 3.4, rr * 1.2, df); }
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
  /* kalite: ekran genişliği, gölge haritası, örnek sayıları, çimen yarıçapı */
  const TIERS = [
    { w: 960, SH: 1024, ao: 5, vol: 0, dof: 0, mb: 0, rays: 0, grass: 360, trees: 0, radius: 900 },
    { w: 1440, SH: 2048, ao: 9, vol: 6, dof: 26, mb: 10, rays: 1, grass: 620, trees: 1, radius: 1300 },
    { w: 1920, SH: 4096, ao: 14, vol: 12, dof: 46, mb: 18, rays: 1, grass: 820, trees: 1, radius: 1600 },
  ];
  let gl = null, R = null, PR = null, FB = null, FA = null, quads = null, glOf = null;
  /* programlar: derleme ekran kartı sürücüsünde sürer (beklenmez); ilk kullanımda sonucu denetlenir */
  const start = (vs, fs) => {
    const p = gl.createProgram(), sh = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; };
    const a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); gl.linkProgram(p);
    return { p, a, b, U: null };
  };
  const finish = (P) => {
    if (P.U) return P;
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error('film gölgelendiricisi: ' + (gl.getShaderInfoLog(P.a) || gl.getShaderInfoLog(P.b) || gl.getProgramInfoLog(P.p)));
    P.U = {}; for (let i = 0; i < gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); i++) { const f = gl.getActiveUniform(P.p, i); P.U[f.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(P.p, f.name); }
    gl.deleteShader(P.a); gl.deleteShader(P.b);
    return P;
  };
  const target = (w, h, near) => {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const dropTargets = () => { if (!FB) return; for (const q of [FB.a, FB.b, FB.h1, FB.h2, FB.m1, FB.m2, ...FB.bl, ...FB.bu]) { gl.deleteFramebuffer(q.f); gl.deleteTexture(q.t); } FB = null; };
  const dropAux = () => { if (!FA) return; for (const q of [FA.a, FA.b]) { gl.deleteFramebuffer(q.f); gl.deleteTexture(q.t); } FA = null; };
  /* bağlam: çizici yeniden kurulduysa (bağlam koptu) programlar ve hedefler de baştan */
  function bind() {
    D3.openRenderer(); R = D3.renderer; gl = R.gl;
    if (glOf !== gl) { glOf = gl; PR = null; FB = FA = null; quads = null; TR.pMain = null; if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('geniş ışık aralığı yok'); TR.par = gl.getExtension('KHR_parallel_shader_compile'); }
    if (!PR || PR.tier !== TR.tier) {
      const q = TR.q, def = `#define DOFN ${q.dof || 8}\n#define AON ${q.ao}\n#define MBN ${q.mb || 4}`, H = (s) => s.replace('//DEF', def), S = D3.GLSL, vs = swapSrc(S.VS_MAIN, SRC_VS);
      PR = { tier: TR.tier, all: [] };
      const add = (k, v, f) => { PR[k] = start(v, f); PR.all.push(PR[k]); };
      add('main', vs, swapSrc(S.FS_GBUF, SRC_GBUF)); add('shadow', vs, S.FS_SHADOW); add('comp', S.VS_FULL, swapSrc(S.FS_COMP, SRC_COMP));
      add('part', VSP, H(FSP)); for (const k in FS) add(k, VSF, H(FS[k]));
    }
  }
  const programs = () => { bind(); if (!PR.ok) { for (const P of PR.all) finish(P); PR.ok = true; TR.pMain = PR.main; TR.pShadow = PR.shadow; TR.pComp = PR.comp; } };

  const TR = D3.film = {
    on: false, tier: 2, OW: 1920, OH: 872, SS: 1, SH: 4096, eye: [0, 60, 0], at: [0, 20, -100], fov: 34, roll: 0, near: 5, far: 9000,
    center: [0, 0], radius: 1500, budget: 1e9, shC: [0, 0], shR: 520, shSoft: 0.6, pen: 0.09, cell: 0.35, nocut: false, back: [0, 0, 1], px: 0.3,
    look: { ...LOOK }, LOOK, extra: [], xl: [], seed: 0, V, TIERS, inB: null,
    get q() { return TIERS[this.tier]; },
    warm() { bind(); },
    ready() { if (!PR) return false; if (PR.ok || !this.par) return true; return PR.all.every(P => gl.getProgramParameter(P.p, this.par.COMPLETION_STATUS_KHR)); },
    compile() { programs(); },
    /* derlemenin son adımı (bağlama ve ad çözümü) program program: oyun sürerken arka planda. Hepsi bitince doğru döner */
    step() { bind(); if (PR.ok) return true; if (!this.ready()) return false; const P = PR.all.find(p => !p.U); if (P) { finish(P); return false; } programs(); return true; },
    free() { if (gl && glOf === gl) { dropTargets(); dropAux(); } if (this.nature) this.nature.reset(); this.resetHistory(); },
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
      this.px = 2 / (k * this.OH);          // birim uzaklıkta piksel boyu
      // gölge kutusu: verilmediyse kameranın önü
      if (!this.shFix) { const h = V.norm([f[0], 0, f[2]]), d = this.shR * 0.78; this.shC = [Math.round((this.eye[0] + h[0] * d) / 16) * 16, Math.round((this.eye[2] + h[2] * d) / 16) * 16]; }
    },
    viewProj() { return this.VP; },
    cull(b, shadow) {
      const e = this.eye; let main = 1;
      const cx = (b[0] + b[3]) / 2 - e[0], cy = (b[1] + b[4]) / 2 - e[1], cz = (b[2] + b[5]) / 2 - e[2], dx = (b[3] - b[0]) / 2 + 4, dy = (b[4] - b[1]) / 2 + 4, dz = (b[5] - b[2]) / 2 + 4;
      for (const p of this.planes) if (p[0] * cx + p[1] * cy + p[2] * cz + p[3] + Math.abs(p[0]) * dx + Math.abs(p[1]) * dy + Math.abs(p[2]) * dz < 0) { main = 0; break; }
      if (!shadow || b.noSh) return main;
      const Q = this.shR + 220; return main | (b[0] < this.shC[0] + Q && b[3] > this.shC[0] - Q && b[2] < this.shC[1] + Q && b[5] > this.shC[1] - Q ? 2 : 0);
    },
    vsUniforms(gl, U) {
      const L = this.look, w = L.wind || [30, 6], l = Math.hypot(w[0], w[1]) || 1; gl.uniform3fv(U.uEye, this.eye); gl.uniform3f(U.uWindD, w[0] / l, w[1] / l, L.windK); gl.uniform2f(U.uGrass3, this.nature ? this.nature.R * (this.nature.zoom || 1) : 1, L.grassH || 1);
      if (U.uPush) gl.uniform3fv(U.uPush, this.push || (this.push = new Float32Array(24)));
    },
    /* yarı çözünürlüklü yardımcı geçiş (birleştirmeden önce): ortam ve temas gölgesi, havadaki ışık */
    auxPass(ren, env, LVP) {
      const w = Math.ceil(R.lowW / 2), h = Math.ceil(R.lowH / 2), L = this.look;
      if (!FA || FA.w !== w || FA.h !== h) { dropAux(); FA = { w, h, a: target(w, h, true), b: target(w, h, true) }; }
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(R.emptyVao); gl.viewport(0, 0, w, h); let P = PR.aux, U = P.U; gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, FA.a.f);
      const bt = (i, t, u) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, i); }; bt(0, R.tDep, U.uDep); bt(1, R.tNor, U.uNor); bt(3, R.shadowTex, U.uShC); gl.bindSampler(3, R.shSamp);
      gl.uniformMatrix4fv(U.uInv, false, D3.M4.invert(this.VP)); gl.uniformMatrix4fv(U.uVPc, false, this.VP); gl.uniformMatrix4fv(U.uLVP, false, LVP); gl.uniform3fv(U.uE, this.eye); gl.uniform3fv(U.uL, V.norm(env.sunDir)); gl.uniform4f(U.uAo, L.ao[0], L.ao[1], L.ao[2], Math.min(L.ao[3], this.q.vol)); gl.uniform1f(U.uBias, 0.9 / (4 * this.shR)); gl.uniform2f(U.uNF, this.near, this.far); gl.uniform2f(U.uRes, w, h);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindSampler(3, null); for (const i of [3, 1, 0]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
      P = PR.auxb; U = P.U; gl.useProgram(P.p); gl.uniform2f(U.uRes, w, h); for (const [s, d, x, y] of [[FA.a, FA.b, 1, 0], [FA.b, FA.a, 0, 1]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); bt(0, s.t, U.uTex); gl.uniform2f(U.uDir, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.bindTexture(gl.TEXTURE_2D, null);
    },
    compUniforms(gl, U, env) {
      const L = this.look, s = this.sunD, h = L.skyHor;
      gl.uniform1f(U.uEmis, L.emis); gl.uniform1f(U.uNear, this.near); gl.uniform1f(U.uFar, this.far); gl.uniform1f(U.uPx, 0.16);
      gl.uniform3fv(U.uEye, this.eye); gl.uniform3fv(U.uTSun, s); gl.uniform3fv(U.uSkyTop, L.skyTop); gl.uniform3fv(U.uSkyHor, h); gl.uniform3fv(U.uSunGlow, L.glow);
      gl.uniform3f(U.uFogP, L.fogD, L.fogP, L.fogH); gl.uniform3f(U.uMtn, L.mtn[0], L.mtn[1], L.mtn[2] >= 1 ? 1 : 0); gl.uniform3fv(U.uMtnCol, L.mtnCol);
      gl.uniform4f(U.uSkyP, L.cloud, L.stars, L.disc, L.moon); gl.uniform1f(U.uSkyT, this.skyT || 0);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, FA.a.t); gl.uniform1i(U.uAux, 4); gl.uniform3fv(U.uLdir, V.norm(env.sunDir)); gl.uniform4fv(U.uNat, L.nat); gl.uniform4fv(U.uAir, L.air); gl.uniformMatrix4fv(U.uVPc, false, this.VP);
    },
    dirOf(az, el) { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; },   // az: kuzeyden saat yönünde
    /* view3d.draw buraya bırakır: sahne, canlılar ve ışıklar hazır */
    render(g, sc, act, lights, env, dt) {
      programs();
      const L = this.look, t = g.t;
      this.skyT = t; this.SH = this.q.SH;
      if (L.sun) env.sunDir = this.dirOf(L.sun[0], Math.max(L.sun[1], 4));
      this.sunD = L.sky2 ? this.dirOf(L.sky2[0], L.sky2[1]) : L.sun ? this.dirOf(L.sun[0], L.sun[1]) : V.norm(env.sunDir);
      if (L.env) Object.assign(env, L.env);
      env.soft = 1;
      const lk = L.lightK === undefined ? 1 : L.lightK; if (lk !== 1) for (const q of lights) q.k *= lk; for (const q of this.xl) lights.push(q);
      if (this.nature) { this.nature.pal = sc.pal; pushers(); sc.parts = [...sc.parts, ...this.nature.parts()]; }
      // önden arkaya sıra: örtülen yüzey gölgelendirilmez (zemin en son)
      { const e = this.eye, T0 = sc.parts[0], D = (b) => Math.max(b[0] - e[0], 0, e[0] - b[3]) ** 2 + Math.max(b[2] - e[2], 0, e[2] - b[5]) ** 2 + 0.02 * (((b[0] + b[3]) / 2 - e[0]) ** 2 + ((b[2] + b[5]) / 2 - e[2]) ** 2); sc.parts = sc.parts.slice(1).map(P => [D(P.mesh.bb), P]).sort((a, b) => a[0] - b[0]).map(q => q[1]); sc.parts.push(T0); }
      this.t = t; this.dt = dt; this.env = env;
      const B = this.inB, ip = B && sc.bparts.get(B.id);
      const view = { lw: this.OW, lh: this.OH, ds: 1, film: this, wheel: false, hole: null, cellar: null, decal: null, cloud: null, shadows: 2, lightTarget: 32, pit: null, bits: null,
        indoor: ip ? [B.x * 16 + 3, B.y * 16 + 12, (B.x + B.w) * 16 - 3, (B.y + B.h) * 16 - 2, ip.Hw - 1] : null,
        cam: { c: 1, s: 0, st: 0.7, ct: 0.7, u: 0, w: 0, cx: this.at[0], cz: this.at[2], zc: 0, px: 0, py: 0 } };
      R.render(sc, view, act, lights, env, t);
    },
    resetHistory() { this.pVP = null; this._mv = null; },
  };

  /* çimeni iten canlılar: kameraya en yakın sekiz */
  function pushers() { const e = TR.eye, L = (TR.mow || []).map(m => [m[0], m[1], m[2], -1]), P = G.player, put = (x, y, r) => L.push([x, y, r, (x - e[0]) ** 2 + (y - e[2]) ** 2]); for (const q of G.ents) { if (q.x === undefined || q.kind === 'loot' || q === (P && P.riding)) continue; put(q.x, q.y, q.dead || q.state === 'downed' ? 16 : q.kind === 'wagon' ? 24 : q.kind === 'horse' || q.mounted || (q.L && q.L > 20) ? 15 : 8); } L.sort((a, b) => a[3] - b[3]); const u = TR.push || (TR.push = new Float32Array(24)); u.fill(0); L.slice(0, 8).forEach((q, i) => { u[i * 3] = q[0]; u[i * 3 + 1] = q[1]; u[i * 3 + 2] = q[2]; }); }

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
      try { Rope.all3D(cx, g, w2, gz); if (g.fishing && g.fishing.tip) Juice.fishDraw(cx, g.player, g.fishing, w2); } catch (e) { if (!TR._re) { TR._re = 1; console.warn('film: halat', e); } }
    }
    for (const f of TR.extra) f(g);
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
  let QB = null;
  function drawParts(env) {
    collect(G);
    const e = TR.eye, f = TR.fwd, r = TR.right, u = TR.upv;
    for (const q of Q) { q.r = V.sub(q.p, e); q.z = V.dot(q.r, f); }
    const A = Q.filter(q => q.z > 3 || q.b); if (!A.length) return 0;
    A.sort((a, b) => b.z - a.z);
    const N = A.length, need = N * 72; if (!QB || QB.length < need) QB = new Float32Array(Math.ceil(need * 1.5)); const buf = QB; let o = 0; const C6 = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const q of A) {
      let ax, ay, c0 = q.r;
      if (q.b) { const b2 = V.sub(q.b, e); let a2 = q.r; const zb = V.dot(b2, f); if (q.z < 4 && zb < 4) { for (let i = 0; i < 72; i++) buf[o++] = 0; continue; }
        const d = V.sub(b2, a2); c0 = V.mul(V.add(a2, b2), 0.5); ax = V.mul(d, 0.5); const wd = Math.max(q.s, V.dot(c0, f) * TR.px * 0.9); ay = V.mul(V.norm(V.cross(d, c0)), wd); }
      else if (q.flat) { ax = [q.s, 0, 0]; ay = [0, 0, q.s]; }
      else { const s = q.k === 0 ? q.s : Math.max(q.s, q.z * TR.px * 0.75); ax = V.mul(r, s); ay = V.mul(u, s); }
      for (const [a, b] of C6) { buf[o++] = c0[0] + ax[0] * a + ay[0] * b; buf[o++] = c0[1] + ax[1] * a + ay[1] * b; buf[o++] = c0[2] + ax[2] * a + ay[2] * b; buf[o++] = a; buf[o++] = b; buf[o++] = q.c[0]; buf[o++] = q.c[1]; buf[o++] = q.c[2]; buf[o++] = q.a; buf[o++] = q.k; buf[o++] = q.soft; buf[o++] = q.seed; }
    }
    if (!quads) { quads = { vao: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(quads.vao); gl.bindBuffer(gl.ARRAY_BUFFER, quads.b); for (const [i, n, of] of [[0, 3, 0], [1, 2, 12], [2, 4, 20], [3, 3, 36]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, of); } }
    gl.bindVertexArray(quads.vao); gl.bindBuffer(gl.ARRAY_BUFFER, quads.b); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, need), gl.STREAM_DRAW);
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
    const P = null;
    for (const q of G.ents) { if (q.dead || q.kind === 'loot' || q.x === undefined || (q.x - e[0]) ** 2 + (q.y - e[2]) ** 2 > 700 ** 2) continue; if (P && q === P.riding) continue; const g0 = gz(q.x, q.y); put(q, q.x, g0 + 16, q.y, q.kind === 'wagon' ? 46 : q.kind === 'horse' || q.riding || q.mounted || (q.L && q.L > 20) ? 34 : 19, g0 + 0.8); }
    for (const T of G.trains || []) for (let i = 0; i < (T.pos || []).length; i++) { const c = T.pos[i]; if (c && (c[0] - e[0]) ** 2 + (c[1] - e[2]) ** 2 < 900 ** 2) put('t' + G.trains.indexOf(T) + '_' + i, c[0], gz(c[0], c[1]) + 26, c[1], 62, gz(c[0], c[1]) + 3); }
    TR._mv = now; out.sort((a, b) => b.k - a.k); return out.slice(0, 8);
  }

  /* ---------- film geçişleri ---------- */
  TR.post = function (ren, env, t) {
    R = ren; gl = R.gl; const L = this.look, w = R.lowW, h = R.lowH;
    programs();
    if (!FB || FB.w !== w || FB.h !== h) { dropTargets(); FB = { w, h, a: target(w, h), b: target(w, h), h1: target(w / 2, h / 2), h2: target(w / 2, h / 2), m1: target(w / 4, h / 4), m2: target(w / 4, h / 4), bl: [2, 4, 8, 16, 32, 64].map(k => target(w / k, h / k)), bu: [2, 4, 8, 16, 32].map(k => target(w / k, h / k)) }; }
    this.nPart = drawParts(env);
    const pass = (pr, dst, W, H, tx, set) => {
      gl.useProgram(pr.p); gl.bindVertexArray(R.emptyVao); gl.bindFramebuffer(gl.FRAMEBUFFER, dst); gl.viewport(0, 0, W, H);
      gl.uniform2f(pr.U.uRes, W, H); if (pr.U.uNF) gl.uniform2f(pr.U.uNF, this.near, this.far); if (pr.U.uDep) tx = { ...tx, uDep: R.tDep };
      let i = 0; for (const k in tx) { if (!pr.U[k]) continue; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx[k]); gl.uniform1i(pr.U[k], i); i++; }
      if (set) set(pr.U); gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (let j = 0; j < i; j++) { gl.activeTexture(gl.TEXTURE0 + j); gl.bindTexture(gl.TEXTURE_2D, null); }
    };
    let cur = FB.a, oth = FB.b; const swap = () => { const x = cur; cur = oth; oth = x; };
    pass(R.pFxaa, cur.f, w, h, { uTex: R.tComp }, (U) => { gl.uniform1f(U.uAmt, 1); gl.uniform4f(U.uTone, 1, 1, 1, 0); gl.uniform3f(U.uMatA, 1, 1, 1); gl.uniform3f(U.uMatB, 0, 0, 0); });   // oyunun telefon tonu burada uygulanmaz
    if (L.dof > 0 && this.q.dof) {
      const mx = L.dofMax * h / 816;
      pass(PR.half, FB.h1.f, FB.h1.w, FB.h1.h, { uTex: cur.t }, (U) => gl.uniform4f(U.uDof, L.focus, L.dof * h * 0.012, mx, L.dofPad));
      pass(PR.dof, FB.h2.f, FB.h2.w, FB.h2.h, { uTex: FB.h1.t }, (U) => gl.uniform1f(U.uMax, mx));
      pass(PR.dofc, oth.f, w, h, { uTex: cur.t, uBlur: FB.h2.t }); swap();
    }
    const mv = this.q.mb ? movers() : [];
    if (L.shutter > 0 && this.pVP && this.q.mb) {
      const inv = D3.M4.invert(this.VP), P0 = new Float32Array(32), D0 = new Float32Array(32);
      mv.forEach((m, i) => { P0.set([...m.p, m.r], i * 4); D0.set([...m.d, m.base], i * 4); });
      pass(PR.mb, oth.f, w, h, { uTex: cur.t }, (U) => { gl.uniformMatrix4fv(U.uInv, false, inv); gl.uniformMatrix4fv(U.uPrev, false, this.pVP); gl.uniform3fv(U.uDE, V.sub(this.eye, this.pEye)); gl.uniform1f(U.uShut, L.shutter); gl.uniform4fv(U.uMv, P0); gl.uniform4fv(U.uMd, D0); gl.uniform1i(U.uNM, mv.length); }); swap();
    }
    this.pVP = this.VP; this.pEye = this.eye.slice();
    // ışık taşması
    const bl = FB.bl, bu = FB.bu;
    pass(PR.bright, bl[0].f, bl[0].w, bl[0].h, { uTex: cur.t }, (U) => gl.uniform1f(U.uThr, L.thr));
    for (let i = 1; i < bl.length; i++) pass(PR.down, bl[i].f, bl[i].w, bl[i].h, { uTex: bl[i - 1].t });
    let top = bl[bl.length - 1]; for (let i = bu.length - 1; i >= 0; i--) { pass(PR.up, bu[i].f, bu[i].w, bu[i].h, { uTex: bl[i].t, uB: top.t }, (U) => gl.uniform1f(U.uK, 0.85)); top = bu[i]; }
    // güneş ışınları
    let rk = 0; const s = this.sunD, sz = V.dot(s, this.fwd);
    if (L.rays > 0 && sz > 0.15 && this.q.rays) {
      const m = this.VP, q = [m[0] * s[0] + m[4] * s[1] + m[8] * s[2], m[1] * s[0] + m[5] * s[1] + m[9] * s[2], m[3] * s[0] + m[7] * s[1] + m[11] * s[2]], su = [q[0] / q[2] * 0.5 + 0.5, q[1] / q[2] * 0.5 + 0.5];
      rk = L.rays * Math.max(0, 1 - Math.max(0, Math.abs(su[0] - 0.5) - 0.5) * 2.5) * Math.max(0, 1 - Math.max(0, Math.abs(su[1] - 0.5) - 0.5) * 1.6);
      if (rk > 0) { pass(PR.mask, FB.m1.f, FB.m1.w, FB.m1.h, { uTex: cur.t }, (U) => { gl.uniform2fv(U.uSun, su); gl.uniform1f(U.uAsp, w / h); }); pass(PR.rays, FB.m2.f, FB.m2.w, FB.m2.h, { uTex: FB.m1.t }, (U) => gl.uniform2fv(U.uSun, su)); }
    }
    this.seed = (this.seed + 1) % 997;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    pass(PR.grade, null, this.OW, this.OH, { uTex: cur.t, uBloom: top.t, uRays: FB.m2.t }, (U) => {
      gl.uniform4f(U.uG1, L.exposure, L.contrast, L.sat, L.bloom); gl.uniform4f(U.uG2, L.vig, L.grain, L.ca, rk); gl.uniform4f(U.uG3, L.fade, L.white, L.gamma, L.ev);
      gl.uniform3fv(U.uSh, L.sh); gl.uniform3fv(U.uHi, L.hi); gl.uniform3f(U.uRayC, 1, 0.86, 0.66); gl.uniform1f(U.uSeed, this.seed);
    });
  };
})();
