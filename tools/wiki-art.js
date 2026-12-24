#!/usr/bin/env node
'use strict';
/* ==========================================================
   Çevrimiçi rehberin (wiki, bozukartr/frontiersend) çizimleri.

   1) Eşya ve silahlar: arayüzün çizimleri (img/icons/b) olduğu gibi kopyalanır, küçük boyları üretilir.
   2) Hayvanlar ve atlar: oyunun 3B modelleri (js/fauna3d.js, js/models3d.js) pozlarıyla dışa aktarılır, tools/wiki_art.py
      onları eşya çizimleriyle aynı elden çıkmış gibi boyar: mat boya, sert gölge, gravür taraması, mürekkep kontur.
   3) Hikâyenin kişileri: STORY_CAST görünüşleriyle göğüs portresi (p-<ad>).
   Gerekenler: playwright; Python'da numpy, scipy, Pillow (PYTHON ortam değişkeniyle yorumlayıcı seçilir).

   Kullanım: node tools/wiki-art.js [--root <wiki klasörü>] [--only wolf,arabian] [--no-items]
   ========================================================== */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const arg = (k) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
const WIKI = path.resolve(arg('root') || path.join(ROOT, '..', 'frontiersend'));
const ONLY = arg('only') ? new Set(arg('only').split(',')) : null;
const PY = process.env.PYTHON || 'python3';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };

/* Sayfada: modelin pozlanmış üçgenleri (köşe başına konum 3, normal 3, renk 3), bakış açısına döndürülmüş, taban y = 0 */
/* global D3, ANIMALS, HORSE_BREEDS, STORY_CAST */
function pagePose({ kind, id, col, view }) {
  const { M4 } = D3;
  let mesh, sk, pose;
  if (kind === 'horse') {
    sk = D3.HORSE_SK; const m = parseInt(col.slice(1), 16), k = (v) => Math.round(v * 0.45).toString(16).padStart(2, '0');
    mesh = D3.buildHorse({ col, mane: '#' + k(m >> 16) + k((m >> 8) & 255) + k(m & 255) });
    pose = D3.HPOSE.stand(view.t || 3, 0.4, 0, 0, 0);
  } else if (kind === 'person') {
    // yüz kemikli (sinematik) insan: iris gerçek üçgendir, gölgelendirici istemez
    const c = Object.assign({}, STORY_CAST[id], view.look), hs = c.hairStyle | 0, fem = c.sex === 'f', H = D3.HUMAN_SK;
    const L = Object.assign({ outfit: 'jacket', beardLen: 1, age: view.age || 45 }, c, { portrait: true, fem, mask: null,
      faceRig: { mouth: 12, eye: 13, brow: 14, iris: 15, upperLip: 16, lowerLip: 17, upperLid: 18, lowerLid: 19 },
      hatDrop: c.hat === 'none' || c.hat === 'bonnet' ? 0 : 0.57, longHair: fem ? [0, 1, 4, 5, 7].includes(hs) : [1, 4, 7].includes(hs), bun: fem && (hs === 2 || hs === 6) });
    const mouth = [2.3, 20.36, 0], eye = [2.15, 22, 0];
    sk = { n: 20, par: H.par.concat([3, 3, 3, 13, 3, 3, 3, 3]), piv: H.piv.concat([mouth, eye, [2.2, 22.5, 0], eye, mouth, mouth, [2, 22.47, 0], [2, 21.48, 0]]) };
    mesh = D3.buildHuman(L); pose = D3.POSE.stand(1.2, 0); pose[2] = [0, 0, -0.03]; pose[3] = [0, view.turn || 0, view.nod || 0];
  } else {
    const d = ANIMALS[id]; sk = D3.animalSkel(d, id); mesh = D3.buildAnimal(d, id, true, '', sk);
    const a = { type: id, def: d, id: 1, mv: view.mv || 0, phase: view.ph || 0, state: view.state || 'idle', ang: 0 };
    pose = D3.animalPose(a, view.t || 1, 0, Object.assign({ gait: view.ph || 0, mv: view.mv || 0, turn: 0, pivot: 0, ang: 0 }, view.m), sk);
  }
  const bones = new Float32Array(24 * 16);
  const yaw = view.yaw * Math.PI / 180, pit = view.pitch * Math.PI / 180;
  const R = M4.mul(M4.rotX(pit), M4.rotY(yaw));
  D3.skelPose(sk, pose, R, bones);
  const n = mesh.count, F = mesh.f32, U = mesh.u8, out = new Float32Array(n * 9);
  // resimde öne çıkması gerekenler: atın yelesi boyundan taşar; ayının ve bizonun sırtındaki küçük dikenler çizilmez
  if (kind === 'horse') for (let i = 0; i < n; i++) if (U[i * 32 + 27] === D3.MAT.HAIR && U[i * 32 + 28] === 2) { const f = i * 8; for (let j = 0; j < 3; j++) F[f + j] += F[f + 3 + j] * 0.55; F[f + 2] += 1.9 * Math.min(1, Math.abs(F[f + 2])); }
  if (id === 'bear' || id === 'bison') for (let i = 0; i < n; i += 3) if (U[i * 32 + 28] === 1 && [0, 1, 2].every(q => Math.abs(F[(i + q) * 8 + 2]) < 0.4 * sk.s && F[(i + q) * 8 + 1] > 4.4 * sk.s)) for (let q = 1; q < 3; q++) for (let j = 0; j < 3; j++) F[(i + q) * 8 + j] = F[i * 8 + j];
  for (let i = 0; i < n; i++) {
    const f = i * 8, b = i * 32, B = bones.subarray(U[b + 28] * 16, U[b + 28] * 16 + 16);
    for (let j = 0; j < 3; j++) {
      out[i * 9 + j] = B[j] * F[f] + B[4 + j] * F[f + 1] + B[8 + j] * F[f + 2] + B[12 + j];
      out[i * 9 + 3 + j] = B[j] * F[f + 3] + B[4 + j] * F[f + 4] + B[8 + j] * F[f + 5];
      out[i * 9 + 6 + j] = U[b + 24 + j] / 255;
    }
  }
  const u = new Uint8Array(out.buffer); let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return btoa(s);
}

// yaw: 0 = yandan, burun sağa; artı değer burnu bakana çevirir. Türün huyuna göre duruş
const V = (o = {}) => Object.assign({ yaw: -28, pitch: 9, t: 3.5 }, o);
const VIEW = { rabbit: V({ yaw: -14 }), wolf: V({ yaw: -36, mv: 0.35, ph: 0.9 }), coyote: V({ yaw: -26, mv: 0.35, ph: 2.2 }), fox: V({ yaw: -30, mv: 0.3, ph: 0.8 }), bear: V({ yaw: -38, mv: 0.35, ph: 0.8 }), cougar: V({ yaw: -30, mv: 0.35, ph: 1.1 }), boar: V({ yaw: -30 }), gator: V({ yaw: -34, pitch: 17 }), snake: V({ yaw: -20, pitch: 30, state: 'attack' }), bison: V({ yaw: -32 }), deer: V({ yaw: -30 }), elk: V({ yaw: -26 }) };
// Edith'in bonesi bu açıdan yüzünü kapatır; portrede takmaz
const FACES = { silas: { age: 62, turn: 0.10, nod: -0.05 }, silas76: { age: 46, yaw: -48, nod: -0.04 }, garrick: { age: 63, yaw: -64 }, marsh: { age: 41, yaw: -52, turn: 0.12 }, reddick: { age: 60, yaw: -60, nod: -0.04 }, oakes: { age: 74, yaw: -50, nod: -0.06 }, reyes: { age: 50, yaw: -56, turn: -0.08 }, edith: { age: 55, yaw: -46, turn: 0.1, look: { hat: 'none' } } };

(async () => {
  const OUT = path.join(WIKI, 'assets', 'img');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wikiart-')), jobs = [];
  const { chromium } = require('playwright');
  const srv = http.createServer((q, s) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.normalize(path.join(ROOT, p));
    if (!f.startsWith(ROOT)) { s.writeHead(403); s.end(); return; }
    fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await page.addInitScript(() => Object.assign(window, { __testNoGuide: true, __testNoStory: true, __testNoCine: true, __testNoIntro: true, __testNoSfx: true, __testNoMenuVid: true }));
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu' && typeof D3 !== 'undefined' && D3.buildAnimal, null, { timeout: 60000 });
  const T = await page.evaluate(() => ({ a: Object.keys(ANIMALS).filter(k => k !== 'whorse'), h: Object.fromEntries(Object.entries(HORSE_BREEDS).map(([k, b]) => [k, b.cols])) }));
  const list = [];
  for (const id of T.a) list.push({ name: 'a-' + id, kind: 'animal', id, view: VIEW[id] || V() });
  list.push({ name: 'a-whorse', kind: 'horse', id: 'whorse', col: '#8a5a34', view: V({ t: 6 }) });
  for (const [id, cols] of Object.entries(T.h)) cols.forEach((col, k) => list.push({ name: `h-${id}-${k}`, kind: 'horse', id, col, view: V({ yaw: -30, t: 3 }) }));
  // kişiler: yüzün üç çeyreği; [ad, bakış]. Oyuncunun kendisi çizilmez (yüzünü oyuncu seçer)
  for (const [id, v] of Object.entries(FACES)) list.push({ name: 'p-' + id, kind: 'person', id, view: Object.assign({ yaw: -58, pitch: 2 }, v) });
  for (const J of list) {
    if (ONLY && !ONLY.has(J.id)) continue;
    fs.writeFileSync(path.join(tmp, J.name + '.bin'), Buffer.from(await page.evaluate(pagePose, J), 'base64')); jobs.push(J.name);
  }
  await browser.close(); srv.close();
  fs.mkdirSync(path.join(OUT, 'canli'), { recursive: true });
  const args = [path.join(__dirname, 'wiki_art.py'), '--in', tmp, '--out', OUT, '--icons', path.join(ROOT, 'img', 'icons')];
  if (process.argv.includes('--no-items') || ONLY) args.push('--no-items');
  const r = spawnSync(PY, args, { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  if (r.status) process.exit(r.status || 1);
  console.log(`Çizimler: ${OUT} (${jobs.length} canlı)`);
})().catch((e) => { console.error(e); process.exit(1); });
