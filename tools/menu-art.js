'use strict';
/* ==========================================================
   FRONTIER'S END — ana menünün resmi (img/menu/*.webp)
   Oyunun kendi dünyasından (Harlow, güneybatıdaki tepeden) alınan ham görüntü kalem ve suluboyayla çizilir: js/inkart.js ve
   js/inkmodel.js'nin aynı çizgisi. Dört katman çıkar: gök, bulut, ova (uzak tepeler, kasaba), sırt (öndeki tepe).
   Karakter ve at oyunun içinde, oyuncunun kendi görünüşüyle çizilir (js/menu-scene.js).
     node tools/menu-art.js [hâl …]    → img/menu/{gok,bulut,ova,sirt}-{safak,gunduz,aksam,gece}.webp
     node tools/menu-art.js --prova    → yalnız birleşik önizlemeler: tests/output/menu-<hâl>.jpg
   ========================================================== */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PROVA = process.argv.includes('--prova'), OUT = path.join(ROOT, 'img', 'menu');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
/* kamera: göz, bakılan yer (dünya noktası; y yükseklik), görüş açısı, güneş [yön, yükseklik] */
const VIEW = { at: [25552, 19664], eye: [23900, 190, 20900], to: [25800, 20, 19500], fov: 30 };
/* günün dört hâli: güneşin (gece ayın) [yönü, yüksekliği]. Boya renkleri menu-art-paint.js MENU_DAY'dedir */
const DAYS = { safak: [264, 15], gunduz: [222, 46], aksam: [205, 20], gece: [252, 38] }, ONLY = process.argv.slice(2).filter(a => a[0] !== '-');
const W = 1920, H = 1080;

/* ---------------- sayfada: ham görüntü ---------------- */
function grab() {
  const R = D3.renderer, gl = R.gl, w = R.lowW, h = R.lowH, n = w * h, A = new Uint8Array(n * 4), N = new Float32Array(n * 4), D = new Uint8Array(n * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.gFB); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, A); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, N); gl.readBuffer(gl.COLOR_ATTACHMENT0);
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, P = gl.createProgram();
  gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}'));
  gl.attachShader(P, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform highp sampler2D t;out vec4 o;void main(){float d=texelFetch(t,ivec2(gl_FragCoord.xy),0).r;vec3 e=fract(d*vec3(1.0,255.0,65025.0));e-=e.yzz*vec3(1.0/255.0,1.0/255.0,0.0);o=vec4(e,1.0);}')); gl.linkProgram(P);
  const T = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); const F = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T, 0);
  gl.bindTexture(gl.TEXTURE_2D, R.tDep); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.viewport(0, 0, w, h); gl.useProgram(P); gl.bindVertexArray(R.emptyVao); gl.bindSampler(0, null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, D); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const nr = D3.film.near, fr = D3.film.far, C = new Uint8Array(n * 4), M = new Uint8Array(n * 4), Z = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = ((h - 1 - y) * w + x) * 4, j = (y * w + x) * 4, d = D[s] / 255 + D[s + 1] / 65025 + D[s + 2] / 16581375, z = 2 * nr * fr / (fr + nr - (2 * d - 1) * (fr - nr)), a = N[s + 3];
    if (z > Math.min(15000, fr * 0.93) || (!A[s] && !A[s + 1] && !A[s + 2] && !A[s + 3])) { Z[j >> 2] = 1e6; continue; }   // gök
    Z[j >> 2] = z; C[j] = A[s]; C[j + 1] = A[s + 1]; C[j + 2] = A[s + 2]; C[j + 3] = Math.min(254, A[s + 3]) + 1; M[j] = N[s] * 255; M[j + 1] = N[s + 1] * 255; M[j + 2] = N[s + 2] * 255; M[j + 3] = 255 * Math.max(0, Math.min(1, a >= 0.505 ? (a - 0.51) / 0.49 : a / 0.49));
  }
  return { w, h, C, N: M, Z };
}

/* ---------------- sayfada: resim ---------------- */
const paintSrc = fs.readFileSync(path.join(__dirname, 'menu-art-paint.js'), 'utf8');

(async () => {
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: W, height: Math.round(W / 2.2) + 4 } });
  p.on('pageerror', e => console.log('sayfa hatası:', String(e.stack || e).slice(0, 300)));
  await p.addInitScript(() => { window.__d3Soft = true; window.__filmTier = 2; window.__testNoCine = true; window.__testNoIntro = true; window.__testNoGuide = true; try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ lang: 'tr', gfx: 2 })); } catch (e) { /* depolama yok */ } });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 60000 });
  await p.evaluate(() => { UI.closeAll(); document.querySelector('#mainmenu').classList.add('hidden'); UI.showCreate(1); for (let k = 0; k < 8 && document.querySelector('#cr-go'); k++) document.querySelector('#cr-go').click(); });
  await p.waitForFunction(() => G.state === 'play', null, { timeout: 200000 });
  await p.evaluate((V) => {
    UI.closeAll(); G.godMode = true; Object.assign(G.settings, { gfx: 2, gfxAuto: false, shadows: 3 }); G.applySettings(); window.__testNoCine = false;
    Film.add('menuresmi', (S) => { S.enter = S.exit = 'black'; S.at = V.at; S.lod = [V.at]; S.radius = 1700; S.hour = 17.6; S.noCam = true; for (const s of V.suns) S.shot(9, () => ({ eye: V.eye, at: V.to, fov: V.fov, look: { dof: 0, focus: 900 } }), { look: Object.assign({}, FILM_LIGHT.dusk, { sun: s, fogD: 20000, cloud: 0, mtn: [0, 1, 0] }) }); S.amb = {}; });
    Film.play('menuresmi', {}).catch(e => { window.__err = String(e && e.stack || e); });
  }, Object.assign({ suns: Object.values(DAYS) }, VIEW));
  await p.waitForFunction(() => window.__err || (Film.cur && Film.cur.phase === 'play'), null, { timeout: 120000 }); const er = await p.evaluate(() => window.__err); if (er) throw new Error(er);
  console.log('sahne kuruldu'); await p.evaluate(`window.__grab = ${grab.toString()}`); await p.evaluate(paintSrc);
  const save = (f, u) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(path.relative(ROOT, f), Math.round(fs.statSync(f).size / 1024) + ' KB'); };
  for (const [i, k] of Object.keys(DAYS).entries()) { if (ONLY.length && !ONLY.includes(k)) continue;
    const r = await p.evaluate(({ W, H, i, k }) => { Film.seek(i * 9 + 1, 0.2); Film.seek(i * 9 + 1.02, 0.02); return MenuPaint(__grab(), W, H, k); }, { W, H, i, k }); console.log(k, JSON.stringify(r.info));
    if (!PROVA) for (const n in r.layers) save(path.join(OUT, `${n}-${k}.webp`), r.layers[n]); save(path.join(ROOT, 'tests', 'output', `menu-${k}.jpg`), r.all); }
  await b.close(); srv.close();
})().catch(e => { console.error(String(e.stack || e).slice(0, 800)); process.exit(1); });
