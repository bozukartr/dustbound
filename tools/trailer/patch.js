'use strict';
/* Fragman çekimi için oyunun 3B çizicisine bellekte uygulanan yamalar. Oyunun dosyaları değişmez: tools/trailer/film.js
   js/gl3d.js ve js/view3d.js'i sunarken bu değişiklikleri uygular. TR kapalıyken (TR.on = false) oyun olağan çizer.
     - dik kamera yerine perspektif kamera (köşeler kameraya göre: uzak dünya koordinatında titreme olmaz)
     - gökyüzü, hava perspektifi, doğrusal derinlikle dış hat
     - daha geniş sahne, kameraya göre eleme, büyük gölge haritası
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
function gl3d(src) {
  return rep(src, [
    // köşe: kameraya göre
    ['uniform mat4 uVP, uLVP;', 'uniform mat4 uVP, uLVP;\nuniform vec3 uEye;'],
    ['gl_Position = hide ? vec4(2.0, 2.0, 2.0, 1.0) : (uShadowPass > 0.5 ? uLVP : uVP) * wp;', 'gl_Position = hide ? vec4(2.0, 2.0, 2.0, 1.0) : uShadowPass > 0.5 ? uLVP * wp : uVP * vec4(wp.xyz - uEye, 1.0);'],
    // birleştirme: gökyüzü, sis, doğrusal derinlik
    ['uniform highp sampler2D uLightData;\nuniform ivec4 uGrid;       // ilk hücre (x,z), sütun ve satır sayısı', 'uniform highp sampler2D uLightData;\nuniform ivec4 uGrid;\n' + SKY],
    ['  return w.xyz / w.w;\n}\nvoid lightAt', '  return w.xyz / w.w + uEye;\n}\nvoid lightAt'],
    ['void main(){\n  ivec2 p = ivec2(gl_FragCoord.xy);\n  ivec2 hi = ivec2(uRes) - 1;', 'void shadeMain(){\n  ivec2 p = ivec2(gl_FragCoord.xy);\n  ivec2 hi = ivec2(uRes) - 1;'],
    ['  float d0 = uNear + dz * (uFar - uNear);', '  float d0 = LIN(dz);\n  float uPxD = uPersp > 0.5 ? max(uPx, d0 * uPx * 0.02) : uPx;\n  bool noLine = uPersp > 0.5 && d0 > 1500.0;'],
    ['      dm = max(dm, abs(dqr - dz));\n      if (dqr >= 1.0) continue;\n      float dq = uNear + dqr * (uFar - uNear);', '      dm = max(dm, abs(LIN(dqr) - d0));\n      if (dqr >= 1.0 || noLine) continue;\n      float dq = LIN(dqr);'],
    ['      float dr = uNear + texelFetch(uDep, r, 0).r * (uFar - uNear);', '      float dr = LIN(texelFetch(uDep, r, 0).r);'],
    ['float thr = ((tq && tp) ? 9.0 : 3.2) * uPx;', 'float thr = ((tq && tp) ? 9.0 : 3.2) * uPxD;'],
    ['dq > d0 + 1.6 * uPx && second > 1.6 * uPx && dq < d0 + thr', 'dq > d0 + 1.6 * uPxD && second > 1.6 * uPxD && dq < d0 + thr'],
    ['dm = max(dm, abs(texelFetch(uDep, clamp(p + off[i], ivec2(0), hi), 0).r - dz));', 'dm = max(dm, abs(LIN(texelFetch(uDep, clamp(p + off[i], ivec2(0), hi), 0).r) - d0));'],
    ['(dm * (uFar - uNear) >= 2.5 ? 1.0 : 0.0)', '(dm >= 2.5 ? 1.0 : 0.0)'],
    ['  o = vec4(shade(p, mat, A.rgb, -1, 0.0), ea);\n}`;', `  o = vec4(shade(p, mat, A.rgb, -1, 0.0), ea);
}
void main(){
  shadeMain();
  if (uPersp < 0.5) return;
  ivec2 p = ivec2(gl_FragCoord.xy);
  float dz = texelFetch(uDep, p, 0).r;
  vec3 wp = worldAt(p, dz >= 1.0 ? 0.999 : dz), d = normalize(wp - uEye);
  if (dz >= 1.0) { o.rgb = skyCol(d); }
  else {
    float L = length(wp - uEye), f = 1.0 - exp(-pow(L / uFogP.x, uFogP.y));
    f *= mix(1.0, exp(-max(wp.y, 0.0) / max(uFogP.z, 1.0)), 0.6);
    o.rgb = mix(o.rgb, hazeCol(d), clamp(f, 0.0, 1.0));
  }
  o.rgb += (h21(gl_FragCoord.xy + uSkyT * 61.0) - 0.5) / 255.0;
}\`;`],
    // kamera, eleme, gölge
    ['    viewProj(v) {\n', '    viewProj(v) {\n      if (window.TR && TR.on) return TR.viewProj();\n'],
    ['this.shadowSize(shq <= 0 ? 16 : shq === 1 ? 1024 : 2048);', 'this.shadowSize(window.TR && TR.on ? TR.SH : shq <= 0 ? 16 : shq === 1 ? 1024 : 2048);'],
    ['const cx = Math.round((K.cx + K.s * 20) / 32) * 32, cz = Math.round((K.cz + K.c * 20) / 32) * 32;\n      const R = Math.hypot(vwU, vgU) * 0.5 + 130;', 'const TRon = !!(window.TR && TR.on);\n      const cx = TRon ? TR.shC[0] : Math.round((K.cx + K.s * 20) / 32) * 32, cz = TRon ? TR.shC[1] : Math.round((K.cz + K.c * 20) / 32) * 32;\n      const R = TRon ? TR.shR : Math.hypot(vwU, vgU) * 0.5 + 130;'],
    ['      const passes = (b, actor) => {\n', '      const passes = (b, actor) => {\n        if (TRon) return TR.cull(b, shadow);\n'],
    ["        gl.uniform2f(U.uCamH, K.s, K.c);\n", "        gl.uniform2f(U.uCamH, K.s, K.c);\n        if (TRon) gl.uniform3fv(U.uEye, TR.eye); else gl.uniform3f(U.uEye, 0, 0, 0);\n"],
    ['gl.uniform1f(U.uCell, 1 / view.ds);', 'gl.uniform1f(U.uCell, TRon ? TR.cell : 1 / view.ds);'],
    ['gl.uniform3f(U.uViewDir, K.s * K.ct, K.st, K.c * K.ct);', 'if (TRon) gl.uniform3fv(U.uViewDir, TR.back); else gl.uniform3f(U.uViewDir, K.s * K.ct, K.st, K.c * K.ct);'],
    ['gl.uniform1f(U.uSoftUV, soft * 1.6 / (2 * R));', 'gl.uniform1f(U.uSoftUV, soft * (TRon ? TR.shSoft : 1.6) / (2 * R));'],
    ['gl.bindFramebuffer(gl.FRAMEBUFFER, soft > 0 ? this.cFB : null);', 'gl.bindFramebuffer(gl.FRAMEBUFFER, soft > 0 || TRon ? this.cFB : null);'],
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
    ['if (mat == 3 || mat == 15) return kf >= 0 ? toneTo(alb, 1, 0.2) : alb;', 'if (mat == 3 || mat == 15) return kf >= 0 ? toneTo(alb, 1, 0.2) : alb * (uPersp > 0.5 ? uEmis : 1.0);'],
    // film işlemleri için geniş ışık aralığı
    ['this.tComp = tex(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);', "if (window.TR) gl.getExtension('EXT_color_buffer_float');\n      this.tComp = window.TR ? tex(gl, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR) : tex(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);"],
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
    ['smallFace: S.D > 0 && S.D < 5,', 'smallFace: window.TR && TR.on ? TR.smallFace : S.D > 0 && S.D < 5,'],
  ], 'view3d.js');
}
module.exports = { gl3d, view3d };
