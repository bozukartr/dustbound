'use strict';
/* Steam görüntülerinin ışığı: oynanış karesi, oyunun film ışığıyla (yarı gölge, ortam ve temas gölgesi, havadaki ışık, suda ve ıslak
   zeminde yansıma, ışık taşması) çizilir. OYUNUN DOSYALARI DEĞİŞMEZ: tools/steam-shots.js'nin sunucusu js/film3d.js ve js/view3d.js'i
   bellekte yamalar. Kamera ve arayüz oyunun kendisidir; SHOT.ray doğruyken yalnız ışık hesabı değişir. */
const rep = (file, src, list) => { for (const [a, b] of list) { const n = src.split(a).length - 1; if (n !== 1) throw new Error(`yama tutmadı (${file}, ${n} eşleşme): ${a.slice(0, 90)}`); src = src.replace(a, () => b); } return src; };

const PLAY = `    /* oynanış karesi film ışığıyla: sahneyi, canlıları ve arayüzü oyun kurar, burada yalnız çizim değişir. Kamera oyunun dik kamerasıdır: izdüşüm bire bir aynı, nişangâh ve tanecikler yerinden oynamaz.
       Göz bakılan yerin çok uzağındadır (bakış yönü her yerde aynı); derinlik ölçekleri D0 birimlik bir uzaklığa göre işler */
    playTier: 2,
    play(g, sc, view, act, lights, env, dt, camZ) {
      const old = { tier: this.tier, look: this.look, nature: this.nature }; this.tier = this.playTier; this.nature = null;
      try {
        programs(true); if (!R.DR) R.DR = 1400; const K = view.cam, L = this.look = playLook(g, env), D0 = 420, B = V.norm([K.s * K.ct, K.st, K.c * K.ct]), at = [K.cx, camZ, K.cz], M = D3.M4, O = R.viewProj(view);
        this.OW = view.lw; this.OH = view.lh; this.at = at; this.eye = V.add(at, V.mul(B, 12000)); this.back = B; this.fwd = V.mul(B, -1); this.right = [K.c, 0, -K.s]; this.upv = V.cross(this.right, this.fwd);
        this.VP = M.mul(O, M.translate(this.eye[0], this.eye[1], this.eye[2])); const z0 = M.xform(O, at)[2] * 0.5 + 0.5; this.far = 2 * R.DR; this.near = D0 - z0 * this.far; this.px = 1 / view.ds;
        const m = this.VP, row = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]], w = row(3); this.planes = []; for (let i = 0; i < 3; i++) { const q = row(i); this.planes.push(w.map((v, j) => v + q[j]), w.map((v, j) => v - q[j])); }
        this.shR = Math.hypot(view.lw / view.ds, view.lh / view.ds / K.st) * 0.5 + 130; this.shC = [Math.round((K.cx + K.s * 20) / 32) * 32, Math.round((K.cz + K.c * 20) / 32) * 32]; this.SH = this.q.SH;
        this.t = g.t; this.skyT = g.t; this.dt = dt; this.pVP = null; this.live2 = true; Object.assign(env, L.env); this.env = env; this.sunD = V.norm(env.sunDir); env.soft = 1; const lk = L.lightK; for (const q of lights) { q.k *= lk; q.c = q.c.map(v => v ** 0.62); }   // alev ve lamba: pembeye kaçmayan sıcak ışık
        const hole = view.hole ? { p: V.sub(view.hole.p, this.eye), r: view.hole.r } : null;
        R.render(sc, Object.assign({}, view, { film: this, shadows: 2, grade: null, match: null, hole, bits: null }), act, lights, env, g.t); R.drawBits(view, O, env);
      } finally { this.tier = old.tier; this.look = old.look; this.nature = old.nature; this.live2 = false; this.pVP = null; }
    },
`;
const LOOK = `  /* günün saatine göre ışık: filmin dört kalıbı arasında yumuşak geçiş; bulut, yağmur, kar ve toz güneşi keser, ortamı açar */
  const PK = [[4.9, 'night'], [6.5, 'dawn'], [9.2, 'day'], [15.6, 'day'], [18.4, 'dusk'], [20.7, 'night']], mixV = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
  function playLook(g, ge) {
    const H = FILM_LIGHT, h = g.hour, W = g.envCache || {}; let a = 'night', b = 'night', k = 0; for (let i = 0; i + 1 < PK.length; i++) if (h >= PK[i][0] && h < PK[i + 1][0]) { a = PK[i][1]; b = PK[i + 1][1]; k = (h - PK[i][0]) / (PK[i + 1][0] - PK[i][0]); }
    k = k * k * (3 - 2 * k); const A = H[a], C = H[b], q = (n, d) => mixV(A[n] === undefined ? d : A[n], C[n] === undefined ? d : C[n], k), e = (n) => mixV(A.env[n], C.env[n], k), rain = W.rain || 0, snow = W.snow || 0, dst = W.dust || 0, fog = W.fog || 0;
    const cover = Math.min(1, (W.cloud || 0) * 0.7 + rain * 0.4 + snow * 0.3 + fog * 0.5 + dst * 0.25), nt = mixV(a === 'night' ? 1 : 0, b === 'night' ? 1 : 0, k), edge = Math.min(1, Math.abs(Math.min(h - 5.2, 20.3 - h)) / 0.95), fade = edge * edge * (3 - 2 * edge), grey = (c, t) => mixV(c, [0.86, 0.92, 1.0], t * (1 - nt)), room = g.insideB ? 1 : 0;
    const env = { sunCol: grey(e('sunCol'), cover * 0.8), sunK: e('sunK') * fade * (1 - cover * 0.80) * (1 - 0.45 * nt), ambK: e('ambK') * (1 - 0.50 * nt) + cover * 0.17 * (1 - nt * 0.7), sky: grey(e('sky'), cover * 0.7), ground: grey(e('ground'), cover * 0.5), nightMul: ge.nightMul, night: ge.night };
    return Object.assign({}, LOOK, { env, skyTop: q('skyTop'), skyHor: grey(q('skyHor'), cover * 0.6), glow: q('glow').map(v => v * (1 - cover * 0.8)), cloud: 0.4, stars: 0, disc: 0, moon: 0, fogD: 1e7, mtn: [0, 0, 0], motes: 0, dof: 0, shutter: 0, rays: 0, grain: 0, ca: 0,
      emis: 1.15 + 0.75 * nt, lightK: 1 - 0.30 * nt + 0.25 * room, air: [Math.min(1, rain * 1.1), 0.16 * (1 - cover * 0.7) * (1 - room) * (1 - 0.85 * nt), 1, 1], ao: [8, 1.0, 7, 12], thr: 1.0 - 0.15 * nt, bloom: g.settings.bloom ? 0.17 + 0.08 * nt : 0, vig: g.settings.vignette ? 0.24 : 0, contrast: 0.13 + 0.10 * nt, sat: 1.05,
      exposure: (0.92 + 0.24 * nt + room * 0.22) * [0.8, 0.9, 1, 1.12, 1.25][g.settings.bright ?? 2], sh: q('sh', LOOK.sh), hi: q('hi', LOOK.hi) });
  }
`;

/* ORT: oyunun dik kamerası. Derinlik doğrusaldır, bakış yönü her yerde aynıdır; uzaklığa göre işleyen terimler D0 birimden bakılıyormuş gibi */
const FILM = [
  ['float LIN(float z){ return uPersp > 0.5 ?', '#ifdef ORT\nfloat LIN(float z){ return max(uNear + z * uFar, 20.0); }\n#define VZ(c) (uNear + (c.z * 0.5 + 0.5) * uFar)\n#else\n#define VZ(c) c.w\nfloat LIN(float z){ return uPersp > 0.5 ?'],
  [' : uNear + z * (uFar - uNear); }\n', ' : uNear + z * (uFar - uNear); }\n#endif\n'],
  ['float LIN(float z){ return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - (z * 2.0 - 1.0) * (uNF.y - uNF.x)); }', '#ifdef ORT\nfloat LIN(float z){ return max(uNF.x + z * uNF.y, 20.0); }\n#define VZ(c) (uNF.x + (c.z * 0.5 + 0.5) * uNF.y)\n#else\n#define VZ(c) c.w\nfloat LIN(float z){ return 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - (z * 2.0 - 1.0) * (uNF.y - uNF.x)); }\n#endif'],
  ['float sd = LIN(texture(uDep, su).r), df = c.w - sd;', 'float sd = LIN(texture(uDep, su).r), df = VZ(c) - sd;'],
  ['float df = c.w - LIN(texture(uDep, su).r); if (df > 0.10', 'float df = VZ(c) - LIN(texture(uDep, su).r); if (df > 0.10'],
  ['float mx = min(length(p), 820.0); vec3 rd = normalize(p);', '\n#ifdef ORT\n    float mx = 620.0; vec3 rd = normalize(p), e0 = p - rd * mx;\n#else\n    float mx = min(length(p), 820.0); vec3 rd = normalize(p), e0 = vec3(0.0);\n#endif\n   '],
  ['vec4 l = uLVP * vec4(uE + rd * mx *', 'vec4 l = uLVP * vec4(uE + e0 + rd * mx *'],
  ['float L = length(wp - uEye), dm = 0.0;', 'float dm = 0.0,\n#ifdef ORT\n    L = d0;\n#else\n    L = length(wp - uEye);\n#endif\n '],
  ['df = c.w - LIN(zr);', 'df = VZ(c) - LIN(zr);'],
  ["    ['    if (dd < 1.0 && gl_FragCoord.z < uHole.z) discard;\\n', ''],\n", ''],
  ['const swapSrc = (src, list) => {', 'const swapSrc = (src, list, ort) => {'],
  ["'#version 300 es\\n#define GRASS_M 60\\n#define GRASS_F 60.0\\n');", "'#version 300 es\\n#define GRASS_M 60\\n#define GRASS_F 60.0\\n' + (ort ? '#define ORT\\n' : ''));"],
  ['let gl = null, R = null, PR = null, FB', 'let gl = null, R = null, PR = null, PRS = {}, FB'],
  ['function bind() {', 'function bind(ort) {'],
  ['glOf = gl; PR = null; FB', 'glOf = gl; PR = null; PRS = {}; FB'],
  ['if (!PR || PR.tier !== TR.tier) {', "const key = TR.tier + (ort ? 'o' : ''); PR = PRS[key];\n    if (!PR) {"],
  ['MBN ${q.mb || 4}`, H =', "MBN ${q.mb || 4}` + (ort ? '\\n#define ORT' : ''), H ="],
  ['vs = swapSrc(S.VS_MAIN, SRC_VS);', 'vs = swapSrc(S.VS_MAIN, SRC_VS, ort);'],
  ['PR = { tier: TR.tier, all: [] };', 'PR = PRS[key] = { tier: TR.tier, all: [] };'],
  ['swapSrc(S.FS_GBUF, SRC_GBUF)', 'swapSrc(S.FS_GBUF, SRC_GBUF, ort)'], ['swapSrc(S.FS_COMP, SRC_COMP)', 'swapSrc(S.FS_COMP, SRC_COMP, ort)'],
  ['const programs = () => { bind(); if (!PR.ok) { for (const P of PR.all) finish(P); PR.ok = true; TR.pMain', 'const programs = (ort) => { bind(ort); { if (!PR.ok) for (const P of PR.all) finish(P); PR.ok = true; TR.pMain'],
  ['    resetHistory() { this.pVP = null; this._mv = null; },', PLAY + '    resetHistory() { this.pVP = null; this._mv = null; },'],
  ['  /* çimeni iten canlılar:', LOOK + '  /* çimeni iten canlılar:'],
  ['    this.nPart = drawParts(env);\n', '    this.nPart = this.live2 ? 0 : drawParts(env);\n'],
  ['const mv = this.q.mb ? movers() : [];', 'const mv = this.q.mb && !this.live2 ? movers() : [];'],
  ['    this.pVP = this.VP; this.pEye = this.eye.slice();\n', '    if (!this.live2) { this.pVP = this.VP; this.pEye = this.eye.slice(); }\n'],
];
const VIEW = [['    D3.renderer.render(sc, view, act, lights, env, g.t);\n    ctx.save();', '    if (window.SHOT && SHOT.ray) D3.film.play(g, sc, view, act, lights, env, dt || 1 / 60, S.camZ); else D3.renderer.render(sc, view, act, lights, env, g.t);\n    ctx.save();']];
module.exports = { film3d: (s) => rep('film3d.js', s, FILM), view3d: (s) => rep('view3d.js', s, VIEW) };
