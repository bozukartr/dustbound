'use strict';
/* Fragman çekimi için oyunun 3B çizicisine bellekte uygulanan yamalar. Oyunun dosyaları değişmez: tools/trailer/film.js
   js/gl3d.js ve js/view3d.js'i sunarken bu değişiklikleri uygular. TR kapalıyken (TR.on = false) oyun olağan çizer.
     - dik kamera yerine perspektif kamera (köşeler kameraya göre: uzak dünya koordinatında titreme olmaz)
     - gökyüzü, hava perspektifi, doğrusal derinlikle dış hat
     - daha geniş sahne, kameraya göre eleme, büyük gölge haritası
     - ton basamakları ve dış hat yerine doğal ışık: doğrusal ışık hesabı, güneş + gökyüzü + yerden seken ışık, ortam
       gölgelemesi, ince temas gölgesi, saydam yaprak, dalgalı ve yansıtan su, yumuşak geçişli zemin (yalnız fragmanda)
     - birleştirmeden sonra film işlemleri (tools/trailer/inpage.js TR.post) */
function rep(src, list, file) {
  for (const [a, b] of list) {
    const n = src.split(a).length - 1;
    if (n !== 1) throw new Error(`yama tutmadı (${file}, ${n} eşleşme): ${a.slice(0, 90)}`);
    src = src.replace(a, () => b);
  }
  return src;
}
const SKY = `
uniform float uPersp, uEmis;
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
  for (int i = 0; i < list.y; i++) { int at = list.x + 2*i; vec4 lp = lightData(at); vec3 d = lp.xyz - wp; float D = length(d), a = clamp(1.0 - D / lp.w, 0.0, 1.0); if (a <= 0.0) continue; vec4 lc = lightData(at + 1); E += toLin(lc.rgb) * a * a * (0.35 + 0.65 * a) * lc.a * (max(dot(n, d / max(D, 0.001)), 0.0) * 0.82 + 0.18); }
  return E * uNat.w;
}
vec3 lit(ivec2 p, int mat, vec3 alb, vec3 wp, vec3 V, vec4 ax){
  vec4 N = texelFetch(uNor, p, 0); vec3 n = normalize(N.rgb * 2.0 - 1.0); bool indoor = N.a < 0.5; float vis = clamp(indoor ? N.a / 0.49 : (N.a - 0.51) / 0.49, 0.0, 1.0) * ax.g;
  vec3 A = toLin(alb);
  if (mat == 3 || mat == 15) return A * uEmis * (mat == 15 ? 3.4 : 2.2);
  bool leaf = mat == 1 || mat == 34, live = mat >= 23 && mat < 32, ground = mat == 4 || mat == 12;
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
  if (material == 34) {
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
uniform float uTR;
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
`;
function gl3d(src) {
  return rep(src, [
    // köşe: kameraya göre
    ['uniform mat4 uVP, uLVP;', 'uniform mat4 uVP, uLVP;\nuniform vec3 uEye, uWindD;\nuniform vec2 uGrass3;\nuniform vec3 uPush[8];'],
    ['  bool hide = false;\n', GRASS_VS + '  bool hide = false;\n'],
    ['gl_Position = hide ? vec4(2.0, 2.0, 2.0, 1.0) : (uShadowPass > 0.5 ? uLVP : uVP) * wp;', 'gl_Position = hide ? vec4(2.0, 2.0, 2.0, 1.0) : uShadowPass > 0.5 ? uLVP * wp : uVP * vec4(wp.xyz - uEye, 1.0);'],
    // birleştirme: gökyüzü, sis, doğrusal derinlik, doğal ışık
    ['uniform highp sampler2D uLightData;\nuniform ivec4 uGrid;       // ilk hücre (x,z), sütun ve satır sayısı', 'uniform highp sampler2D uLightData;\nuniform ivec4 uGrid;\n' + SKY],
    ['  return w.xyz / w.w;\n}\nvoid lightAt', '  return w.xyz / w.w + uEye;\n}\n' + NATURE + 'void lightAt'],
    ['void main(){\n  ivec2 p = ivec2(gl_FragCoord.xy);\n  ivec2 hi = ivec2(uRes) - 1;', 'void shadeMain(){\n  ivec2 p = ivec2(gl_FragCoord.xy);\n  ivec2 hi = ivec2(uRes) - 1;'],
    ['  o = vec4(shade(p, mat, A.rgb, -1, 0.0), ea);\n}`;', '  o = vec4(shade(p, mat, A.rgb, -1, 0.0), ea);\n}\nvoid main(){ if (uPersp > 0.5) natMain(); else shadeMain(); }`;'],
    // görüş deliği fragmanda yok; 'discard' olmayınca derinlik elemesi parça gölgelendiriciden önce yapılır
    ['    if (dd < 1.0 && gl_FragCoord.z < uHole.z) discard;\n', ''],
    // zemin, su, yüzey kabartısı, gölge (yalnız TR)
    ['vec3 terrain(vec3 p, vec3 n, int t, out float matOut){', 'uniform float uPen;\nvec3 terrain(vec3 p, vec3 n, int t, out float matOut){'],
    ['void main(){\n  int fl = int(vAux.z * 255.0 + 0.5);', GROUND + SHADOW + 'void main(){\n  float hgt = 0.0;\n  int fl = int(vAux.z * 255.0 + 0.5);'],
    ['  if (!gl_FrontFacing) n = -n;\n  float mat = floor(vCol.a * 255.0 + 0.5);', '  float mat = floor(vCol.a * 255.0 + 0.5);\n  if (!gl_FrontFacing && !(uTR > 0.5 && (mat == 1.0 || mat == 34.0))) n = -n;'],
    ['if (isWater(tt)) { alb = waterCol(vPos, glint); mat = 2.0;', 'if (isWater(tt)) { if (uTR > 0.5) alb = waterTR(vPos); else alb = waterCol(vPos, glint); mat = 2.0;'],
    ['      alb = terrain(vPos, n, tt, mat);\n', '      if (uTR > 0.5) { int te = tileAt(vPos.xz); if (!isWater(te) && (!softT(te) || !softT(tt))) tt = te; alb = groundTR(vPos, n, tt, mat, hgt); } else alb = terrain(vPos, n, tt, mat);\n'],
    ['    alb += vec3(1.0, 0.94, 0.82) * spec * visibility;', '    if (uTR < 0.5) alb += vec3(1.0, 0.94, 0.82) * spec * visibility;'],
    ['  float visibility = shadowVis();', `  float visibility = uTR > 0.5 ? shadowTR(mat == 1.0 || mat == 34.0) : shadowVis();
  if (uTR > 0.5) {   // yıpranma, leke ve ince kabartı
    float ft = foot(vPos.xz + vPos.y), near = 1.0 - smoothstep(0.10, 0.55, ft); vec3 w3 = vPos;
    if (mat == 4.0 || mat == 12.0 || (vCol.a * 255.0 > 3.5 && vCol.a * 255.0 < 4.5 && mat != 2.0)) n = bumpN(n, hgt * near, ft * 0.8);
    else if (mat >= 23.0 && mat < 32.0) { if (mat != 24.0 && mat != 23.0 && mat != 25.0) { vec3 l = vAux.xyw; if (mat >= 28.0 && mat != 29.0) { float f = vnoise(vec2(l.x * 1.1 + l.z * 1.3, l.y * 0.75)) * 0.55 + vnoise(vec2(l.x * 2.7 - l.z * 2.2, l.y * 1.9 + 5.0)) * 0.22; n = bumpN(n, f * 0.30 * near, ft * 0.6); } alb *= 0.93 + 0.14 * vnoise(vec2(l.x * 0.45 + l.z * 0.5, l.y * 0.5 + 3.0)); } }
    else if (mat == 13.0) alb *= 0.94 + 0.12 * vnoise(vec2(vPos.x + vPos.z, vPos.y) * 1.3);
    else if (uAnimated && (mat == 0.0 || mat == 14.0)) alb *= 0.95 + 0.10 * vnoise(vec2(vPos.x + vPos.z, vPos.y) * 0.6);
    else if (mat != 2.0 && mat != 1.0 && mat != 34.0 && mat != 3.0 && mat != 15.0 && mat != 11.0) {
      float u = abs(n.x) > abs(n.z) ? w3.z : w3.x, gr = abs(n.y) > 0.6 ? vnoise(w3.xz * vec2(0.5, 3.1)) : vnoise(vec2(u * (mat == 5.0 || mat == 8.0 ? 0.35 : 3.3), w3.y * (mat == 5.0 || mat == 8.0 ? 3.3 : 0.35)));
      float st = vnoise(vec2(u * 0.13, w3.y * 0.05 + w3.x * 0.02)) * 0.6 + vnoise(vec2(u * 0.6, w3.y * 0.22) + w3.xz * 0.05) * 0.4;
      alb *= (0.80 + 0.26 * st) * (0.90 + 0.18 * gr); n = bumpN(n, (lumF(alb) * 2.0 + gr * 0.16) * near, ft * 0.75);
    }
  }`],
    ['  sun *= visibility;\n', '  if (uTR > 0.5) sun = visibility; else sun *= visibility;\n'],
    // kamera, eleme, gölge
    ['    viewProj(v) {\n', '    viewProj(v) {\n      if (window.TR && TR.on) return TR.viewProj();\n'],
    ['this.shadowSize(shq <= 0 ? 16 : shq === 1 ? 1024 : 2048);', 'this.shadowSize(window.TR && TR.on ? TR.SH : shq <= 0 ? 16 : shq === 1 ? 1024 : 2048);'],
    ['const cx = Math.round((K.cx + K.s * 20) / 32) * 32, cz = Math.round((K.cz + K.c * 20) / 32) * 32;\n      const R = Math.hypot(vwU, vgU) * 0.5 + 130;', 'const TRon = !!(window.TR && TR.on);\n      const cx = TRon ? TR.shC[0] : Math.round((K.cx + K.s * 20) / 32) * 32, cz = TRon ? TR.shC[1] : Math.round((K.cz + K.c * 20) / 32) * 32;\n      const R = TRon ? TR.shR : Math.hypot(vwU, vgU) * 0.5 + 130;'],
    ['      const passes = (b, actor) => {\n', '      const passes = (b, actor) => {\n        if (TRon) return TR.cull(b, shadow);\n'],
    ["        gl.uniform2f(U.uCamH, K.s, K.c);\n", "        gl.uniform2f(U.uCamH, K.s, K.c);\n        if (TRon) TR.vsUniforms(gl, U); else gl.uniform3f(U.uEye, 0, 0, 0);\n"],
    ['gl.uniform1f(U.uCell, 1 / view.ds);', 'gl.uniform1f(U.uCell, TRon ? TR.cell : 1 / view.ds);\n      gl.uniform1f(U.uTR, TRon ? 1 : 0); gl.uniform1f(U.uPen, TRon ? TR.pen : 0);'],
    ['gl.uniform3f(U.uViewDir, K.s * K.ct, K.st, K.c * K.ct);', 'if (TRon) gl.uniform3fv(U.uViewDir, TR.back); else gl.uniform3f(U.uViewDir, K.s * K.ct, K.st, K.c * K.ct);'],
    ['gl.uniform1f(U.uSoftUV, soft * 1.6 / (2 * R));', 'gl.uniform1f(U.uSoftUV, soft * (TRon ? TR.shSoft : 1.6) / (2 * R));'],
    ['      gl.bindFramebuffer(gl.FRAMEBUFFER, soft > 0 ? this.cFB : null);', '      if (TRon) TR.auxPass(this, env, LVP);\n      gl.bindFramebuffer(gl.FRAMEBUFFER, soft > 0 || TRon ? this.cFB : null);'],
    ['gl.uniform1f(UC.uNear, 0); gl.uniform1f(UC.uFar, 2 * this.DR);\n      gl.uniform1f(UC.uPx, 1 / view.ds);', 'gl.uniform1f(UC.uNear, 0); gl.uniform1f(UC.uFar, 2 * this.DR);\n      gl.uniform1f(UC.uPx, 1 / view.ds);\n      if (TRon) TR.compUniforms(gl, UC, env); else { gl.uniform1f(UC.uPersp, 0); gl.uniform3f(UC.uEye, 0, 0, 0); }'],
    ['      // 4) kenar yumuşatma (FXAA): birleştirilmiş görüntüden tuvale\n      if (soft > 0) {', '      if (TRon) { TR.post(this, env, t); return; }\n      if (soft > 0) {'],
    // zemin: ekrandan geçen satır elemesi dik kameraya göre; perspektifte bütün ağ
    ['if (P.ground && pass === MAIN) {', 'if (P.ground && pass === MAIN && !TRon) {'],
    // uzak zeminde desen titremesi: piksel bir desenden büyükse gürültü ortalamasına iner
    ['float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }\nfloat vnoise(vec2 p){', 'float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }\nfloat foot(vec2 p){ vec2 w = fwidth(p); return max(w.x, w.y); }\nfloat vnoise(vec2 p){ float ft = smoothstep(0.5, 1.6, foot(p));'],
    ['  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }\nconst float BAY[16]', '  return mix(mix(mix(a,b,u.x), mix(c,d,u.x), u.y), 0.5, ft); }\nconst float BAY[16]'],
    ['float bayer(vec2 q){ ivec2 i = ivec2(mod(floor(q), 4.0)); return (BAY[i.y*4+i.x] + 0.5) / 16.0; }', 'float bayer(vec2 q){ ivec2 i = ivec2(mod(floor(q), 4.0)); return mix((BAY[i.y*4+i.x] + 0.5) / 16.0, 0.5, smoothstep(0.25, 0.8, foot(q))); }'],
    ['  float z = p.z - 0.0006;', '  float z = p.z - uShBias;'],
    ['uniform highp sampler2DShadow uShadowCmp;', 'uniform float uShBias;\nuniform highp sampler2DShadow uShadowCmp;'],
    ['gl.uniform1f(U.uSoft, soft);\n', 'gl.uniform1f(U.uSoft, soft);\n      gl.uniform1f(U.uShBias, TRon ? 0.9 / (4 * R) : 0.0006);\n'],
    // geniş ışık aralığı: renk ve yüzey yönü
    ['this.tComp = tex(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);', "if (window.TR) gl.getExtension('EXT_color_buffer_float');\n      this.tComp = window.TR ? tex(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR) : tex(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);"],
    ['this.tNor = tex(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);', "if (window.TR) gl.getExtension('EXT_color_buffer_float');\n      this.tNor = window.TR ? tex(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT) : tex(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);"],
    // süre ölçümü (yalnız TR.prof açıkken)
    ["      // 2) G-tamponu\n", "      if (TRon) TR.mark(gl, 'gölge');\n      // 2) G-tamponu\n"],
    ["      // 3) birleştirme: yumuşatma kapalıysa", "      if (TRon) TR.mark(gl, 'g-tamponu');\n      // 3) birleştirme: yumuşatma kapalıysa"],
  ], 'gl3d.js');
}
function view3d(src) {
  return rep(src, [
    ['TWIN = 256, TSHIFT = 64, TSOFT = 40;', 'TWIN = window.TR_TWIN || 256, TSHIFT = 64, TSOFT = 40;'],
    ['const vis = [], mx = K.cx, my = K.cy, VR = Math.hypot(vw, vh / K.st) / 2 + 150;', 'const TRon = !!(window.TR && TR.on), vis = [], mx = TRon ? TR.center[0] : K.cx, my = TRon ? TR.center[1] : K.cy, VR = TRon ? TR.radius : Math.hypot(vw, vh / K.st) / 2 + 150;'],
    ["if (!(P.passenger && P.passenger.ride)) vis.push(P);", "if (TRon && TR.hideP) { if (P.riding) vis.pop(); } else if (!(P.passenger && P.passenger.ride)) vis.push(P);"],
    ['    D3.renderer.render(sc, view, act, lights, env, g.t);\n    ctx.save();', '    if (TRon) { TR.render(sc, view, act, lights, env, g.t, dt); S.frames++; return; }\n    D3.renderer.render(sc, view, act, lights, env, g.t);\n    ctx.save();'],
    [': clamp(fm * 0.2, 1.5, 4)) : 600;', ': clamp(fm * 0.2, 1.5, 4)) : 600, TRB = window.TR && TR.on;'],
    ['if (performance.now() - now > budget) break;', 'if (!TRB && performance.now() - now > budget) break;'],
    ['if (!buildJob(gl, W, j, now + budget)) break;', 'if (!buildJob(gl, W, j, TRB ? Infinity : now + budget)) break;'],
    ['if (S.mfF !== S.frames) { S.mfF = S.frames; S.mfT = 0; }', 'if (S.mfF !== S.frames || (window.TR && TR.on)) { S.mfF = S.frames; S.mfT = 0; }'],
    ['if (TJ && TJ.job.step(hard ? Infinity :', 'if (TJ && TJ.job.step(hard || (window.TR && TR.on) ? Infinity :'],
    ['part.cut = !!(IB && IB.id === b.id);', 'part.cut = !!(IB && IB.id === b.id) && !(window.TR && TR.on && TR.nocut);'],
    // fizik katmanı (physics.js): eklem yayları, bez bebek, süspansiyon, dağılan parçalar, gerçek devrilme
    ["        const ph = ((c.e && c.e.id) || 0) * 1.7;\n        const actor = c.e;", "        const ph = ((c.e && c.e.id) || 0) * 1.7;\n        const actor = c.e;\n        if (TRp && TRp.rag.has(actor)) { const B = bones(); next(); TRp.pose(actor, B); out.push({ mesh, bones: B, blink: actor.dead ? 1 : 0 }); continue; }"],
    ["    const out = [], P = g.player, W = g.world;\n    let pi = 0;", "    const out = [], P = g.player, W = g.world, TRp = window.TR && TR.on && TR.phys;\n    let pi = 0;"],
    ["        const B = bones(); skelPose(LIVE_SK, pose, root, B); next();\n        const search", "        if (TRp && !lie) TR.body(c.e || c.look, pose, root, LIVE_SK, { aim: st.aim || lift > 0.3 || fishing, grip, seat: st.riding || st.sit !== undefined, kneel: st.kneel || motion.crouch > 0.1, hold: chop || rowing || (c.e === P && (P.carry || P.lift || P.lower)) || st.hold || st.swing || st.reload || held });\n        const B = bones(); skelPose(LIVE_SK, pose, root, B); next();\n        const search"],
    ["        const blinkTime = (t + ph)", "        if (TRp && !lie) TRp.keep(c.e, B);\n        const blinkTime = (t + ph)"],
    ["        const B = bones(); skelPose(HORSE_SK, pose, root, B); next();\n        if (c.e && !st.dead", "        if (TRp && !st.dead) TR.horseBody(c.e && c.e.kind !== 'wagon' ? c.e : null, pose, root);\n        const B = bones(); skelPose(HORSE_SK, pose, root, B); next();\n        if (c.e && !st.dead"],
    ["        B.set(base, 0);\n        const steer", "        B.set(TRp ? M4.mul(base, TR.susp(c.e, 0.8)) : base, 0);\n        const steer"],
    ["        B.set(base, 0);\n        for (const [i, ax, r] of [[1, -8, 5], [2, 8, 4]]) {", "        B.set(TRp ? M4.mul(base, TR.susp(c.e, 0.7)) : base, 0);\n        for (const [i, ax, r] of [[1, -8, 5], [2, 8, 4]]) {"],
    ["    otherLoads(K, P);\n", "    otherLoads(K, P);\n    if (TRp) TRp.draw(out);\n"],
    ["const rot = M4.mul(M4.rotY(-f.angle),M4.mul(M4.rotZ(-1.54*q*q),M4.rotY(f.angle)));", "const rot = M4.mul(M4.rotY(-f.angle),M4.mul(M4.rotZ(window.TR && TR.on && TR.phys ? -TR.phys.tree(f, g.t) : -1.54*q*q),M4.rotY(f.angle)));"],
    ['smallFace: S.D > 0 && S.D < 5,', 'smallFace: window.TR && TR.on ? TR.smallFace : S.D > 0 && S.D < 5,'],
  ], 'view3d.js');
}
/* şapka: kaşa kadar oturan, tepesi çökertilmiş, kenarı kıvrık kovboy şapkası (nature.js TR.hat) */
function models3d(src) {
  return rep(src, [["        const wide = BRIM[L.hat] || 4.1;\n", "        const wide = BRIM[L.hat] || 4.1;\n        if (window.TR && TR.on && TR.hat) { TR.hat(m, L.hat, hc, band, wide); if (L.hatDrop) m.pop(); return m; }\n"]], 'models3d.js');
}
module.exports = { gl3d, view3d, models3d };
