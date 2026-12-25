#!/usr/bin/env node
'use strict';
/* ==========================================================
   HİKÂYE FİLMİ ("Geriye Kalan İsim") — oyunun bütün sinematikleri tek uzun videoda
   Çevrimiçi rehberin (wiki) Hikâye sayfasındaki film bu araçla üretilir. Oyunun kendisi tarayıcıda açılır; sahneler
   kare kare çizilir, sesleri oyunun kendi ses motorundan kaydedilir, sonra kurgu listesine göre birleştirilir.

     node tools/story-film/run.js kare  [--out k] [sahne...]     her çekimin ortasından bir deneme karesi
     node tools/story-film/run.js ses   [--out k] [sahne...]     ses ve zaman çizelgesi (gerçek zamanlı)
     node tools/story-film/run.js cek   [--out k] [sahne...]     görüntü (kare başına ~1 sn; birkaç kez açılırsa süreçler işi paylaşır)
     node tools/story-film/run.js kur   [--out k]                kurgu: video, altyazılar (TR, EN), bölümler, kapak

   Sahneler ve kurgu: edit.js; köprü sahneleri: scenes.js; sayfanın içi: inpage.js. Çıktı klasörü depoya girmez.
   ========================================================== */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { spawn, execFileSync } = require('child_process');
const { loadPlaywright } = require('../../tests/lib');
/* ekran kartı olmayan makinede yazılımla çizim: Mesa (llvmpipe) varsa o, yoksa tarayıcının kendi çizicisi */
const MESA = process.platform === 'linux' && process.env.STORYFILM_GL !== 'swiftshader' && fs.existsSync('/usr/lib/x86_64-linux-gnu/libEGL_mesa.so.0');
const GL = MESA ? { args: ['--use-gl=angle', '--use-angle=gl-egl'], env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1', GALLIUM_DRIVER: 'llvmpipe', EGL_PLATFORM: 'surfaceless', LP_NUM_THREADS: process.env.LP_NUM_THREADS || '1' } } : { args: ['--enable-unsafe-swiftshader'] };
const ROOT = path.join(__dirname, '..', '..'), EDIT = require('./edit'), argv = process.argv.slice(2), mode = argv.shift();
const oi = argv.indexOf('--out'), OUT = path.resolve(oi >= 0 ? argv.splice(oi, 2)[1] : path.join(os.tmpdir(), 'hikaye-filmi')), W = 1280, H = 582, FPS = 24;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const items = argv.length ? argv.map(id => { const q = EDIT.find(e => e.id === id); if (!q) throw new Error('sahne yok: ' + id); return q; }) : EDIT;
const F = (id, ext) => path.join(OUT, id + ext);

async function open(sound) {
  const srv = http.createServer((q, s) => { const f = path.normalize(path.join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (!f.startsWith(ROOT)) { s.writeHead(403); s.end(); return; } fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await loadPlaywright().chromium.launch({ ...GL, args: [...GL.args, '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const p = await (await b.newContext({ locale: 'tr-TR', viewport: { width: sound ? 320 : W, height: sound ? 146 : H } })).newPage();
  p.setDefaultTimeout(180000); p.on('pageerror', e => console.log('  sayfa hatası:', e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) console.log('  konsol:', m.text().slice(0, 300)); });
  await p.addInitScript((sound) => {
    window.addEventListener('blur', (e) => { if (e.target === window) e.stopImmediatePropagation(); }, true);
    Object.assign(window, { __testNoGuide: true, __testNoIntro: true, __d3Soft: true, __hySoft: true, __filmTier: sound ? 0 : 1 }); if (!sound) window.__testNoSfx = true;
    try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ lang: 'tr', gfx: 2 })); } catch (e) {}
    const raf = window.requestAnimationFrame.bind(window), gate = window.__sfGate = { on: false, q: [] }; window.requestAnimationFrame = (f) => (gate.on ? (gate.q.push(f), 0) : raf(f));
    const c0 = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode && !this.context.__out) this.context.__out = this; return c0.call(this, d, ...a); };
  }, sound);
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 60000 });
  await p.waitForFunction(() => { const m = UI.top(); return !m || UI.frame - m.born >= 2; }, null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(300);
  await p.evaluate(fs.readFileSync(path.join(__dirname, 'inpage.js'), 'utf8').replace(/^'use strict';/, '').replace('const SF = ', 'window.SF = ') + '\n;0');
  await p.evaluate(() => { SF.hush(); const f = Film.play; Film.play = (id, o = {}) => { SF.hero(SF.old); if (SF.skip) return Promise.resolve(true); return f(id, Object.assign(o, { test: SF.tick || (() => {}) })); }; });
  await p.keyboard.press('Enter'); await p.waitForFunction(() => !!document.querySelector('#cr-go'), null, { timeout: 30000 }); await p.waitForTimeout(200);
  return { p, start: () => p.evaluate(() => { for (let k = 0; k < 8 && document.querySelector('#cr-go'); k++) document.querySelector('#cr-go').click(); }), close: async () => { await b.close(); srv.close(); } };
}
/* ölçüm: adımların süresi (STORYFILM_TIME=1) */
const TM = process.env.STORYFILM_TIME ? {} : null, timed = async (k, q) => { if (!TM) return q(); const t = Date.now(), r = await q(); console.log('   ', k, Date.now() - t); return r; };
const json = (it) => JSON.stringify(it, (k, v) => (v instanceof RegExp ? { re: v.source } : v));
const sc = fs.readFileSync(path.join(__dirname, 'scenes.js'), 'utf8');
const revive = 'const rv = (s) => JSON.parse(s, (k, v) => (v && v.re ? new RegExp(v.re) : v));';

async function session(sound, list, fn) {
  const o = await open(sound), p = o.p; let begun = false;
  const first = list.find(i => i.film === 'acilis'), L = first ? [first, ...list.filter(i => i !== first)] : list;
  try {
    for (const it of L) {
      const t0 = Date.now(); try {
        if (!begun) { begun = true; if (!first) { await p.evaluate(() => { SF.skip = true; }); await o.start(); await p.waitForFunction(() => G.state === 'play', null, { timeout: 120000 }); await p.evaluate(() => { SF.skip = false; }); await p.evaluate(sc + '\n;0'); } }
        await fn(p, it, it === first ? o.start : null); if (it === first) { await p.evaluate(sc + '\n;0'); } console.log(it.id, ((Date.now() - t0) / 1000).toFixed(0) + ' sn');
      } catch (e) { console.log('HATA', it.id, e.message.split('\n')[0]); process.exitCode = 1; await p.evaluate(() => { SF.tick = null; try { SF.close(); } catch (e) {} }).catch(() => {}); }
    }
  } finally { await o.close(); }
}
const openIt = (p, it, start) => { const q = p.evaluate(`(async () => { ${revive} return SF.open(rv(${JSON.stringify(json(it))})); })()`); return start ? Promise.all([q, start()]) : q; };
/* kurguda üstüne bindirilen cümleler ve kâğıtlar: [Türkçe, İngilizce] */
const says = (p) => p.evaluate(() => { const o = {}; for (const l of ['tr', 'en']) SF.as(l, () => { for (const k in TALE_SAY) (o[k] = o[k] || []).push(tSex(TALE_SAY[k]())); for (const k in TALE_PAPER) (o['@' + k] = o['@' + k] || []).push(TALE_PAPER[k]()[1]); }); return o; });
const sheetSame = (a, b) => { const k = (s) => JSON.stringify([s.n, s.lines.map(l => [l.t, l.x]), s.shots]); return k(a) === k(b); };

/* bir kare: film tuvalinden, üstünde yazı varsa ekrandan */
const shot = async (p) => { const b = await p.evaluate(() => SF.grab()); return b ? Buffer.from(b, 'base64') : p.screenshot({ type: 'jpeg', quality: 96 }); };
const MODES = {
  /* deneme kareleri: çizmeden yürür, her çekimin ortasını çizer */
  async kare() {
    await session(false, items, async (p, it, start) => {
      await timed('aç', () => openIt(p, it, start)); let i = 0, last = -1, done = false; const hz = [];
      while (!done) {
        const r = await timed('yürüt', () => p.evaluate((last) => { const S = SF.S; for (let k = 0; k < 4000; k++) { if (SF.done) return { done: true }; SF.step(false); const c = S.shots[S.si]; if (S.si !== last && (S.t - c.t0 >= Math.min(c.d * 0.55, 2.2) || S.dg && S.dg.ask)) { SF.dom(); const f = S.dom ? 0 : 1; let ms = 0; if (f) { Film.seek(S.t + 1e-4, 1 / 24); const a = performance.now(); Film.seek(S.t + 1e-4, 1 / 24); ms = Math.round(performance.now() - a); } else { Film.el.black.style.opacity = 0; Film.el.a.style.opacity = 0; } SF.dom(); return { si: S.si, t: S.t, ms }; } } return { done: true }; }, last));
        if (r.done) { done = true; break; } last = r.si; hz.push(r.ms); await timed('görüntü', async () => fs.writeFileSync(F(`kare-${it.id}-${String(i++).padStart(2, '0')}`, '.jpg'), await shot(p))); if (i > 14) break;
      }
      console.log(' ', it.id, 'kare süresi (ms):', hz.join(' ')); fs.writeFileSync(F(it.id, '.kare.json'), JSON.stringify(await p.evaluate(() => { const s = SF.sheet(); SF.close(); return s; })));
    });
  },
  async ses() {
    await session(true, items, async (p, it, start) => {
      if (start) await p.evaluate(() => 0); const q = p.evaluate(`(async () => { ${revive} return SF.record(rv(${JSON.stringify(json(it))})); })()`); if (start) await start(); const r = await q, parts = [];
      for (let i = 0; i < r.bytes; i += 3 << 20) parts.push(Buffer.from(await p.evaluate(([i, n]) => SF.part(i, n), [i, 3 << 20]), 'base64'));
      const pcm = Buffer.concat(parts), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(r.rate, 24); h.writeUInt32LE(r.rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
      if (!fs.existsSync(F('say', '.json'))) fs.writeFileSync(F('say', '.json'), JSON.stringify(await says(p))); fs.writeFileSync(F(it.id, '.wav'), Buffer.concat([h, pcm])); fs.writeFileSync(F(it.id, '.ses.json'), JSON.stringify(r.sheet, null, 1)); if (r.sheet.late > 6) console.log('  uyarı: ses geçişinde', r.sheet.late, 'kare gecikme'); const miss = r.sheet.lines.filter(l => !l.en); if (miss.length) console.log('  İngilizcesi yok:', miss.map(l => l.x).join(' | '));
    });
  },
  /* görüntü 10 saniyelik parçalar hâlinde çekilir (parca-<sahne>-<sıra>.mp4). Aynı komut birkaç kez açılınca süreçler
     parçaları ortak kuyruktan alır; yarıda kesilen çekim kaldığı yerden sürer. Biten sahnenin parçaları birleştirilir */
  async cek() {
    const SEG = (+process.env.STORYFILM_SEG || 10) * FPS, part = (id, k) => F(`parca-${id}-${String(k).padStart(2, '0')}`, ''), sheets = {};
    const left = () => items.filter(i => !fs.existsSync(F(i.id, '.mp4'))).map(it => { const s = sheets[it.id] = sheets[it.id] || JSON.parse(fs.readFileSync(F(it.id, '.ses.json'), 'utf8')), n = Math.ceil(s.n / SEG), free = []; for (let k = 0; k < n; k++) if (!fs.existsSync(part(it.id, k) + '.mp4') && !busy(part(it.id, k) + '.kilit')) free.push(k); return { it, n, free }; });
    const busy = (f) => { let pid; try { pid = +fs.readFileSync(f, 'utf8'); } catch (e) { return false; } try { process.kill(pid, 0); return true; } catch (e) { fs.rmSync(f, { force: true }); return false; } };
    const claim = (it, k) => { const f = part(it.id, k) + '.kilit', t = f + process.pid; fs.writeFileSync(t, String(process.pid)); try { fs.linkSync(t, f); return true; } catch (e) { return false; } finally { fs.rmSync(t, { force: true }); } };
    /* sıradaki parça: elindeki sahnenin devamı, yoksa en uzun boş aralığın başı (aralık başkasının önündeyse ortası) */
    const next = (id, k) => { for (let tries = 0; tries < 20; tries++) { const L = left(), c = L.find(q => q.it.id === id); if (c && c.free.includes(k) && claim(c.it, k)) return { it: c.it, k, n: c.n }; let best = null; for (const q of L) for (let i = 0; i < q.free.length;) { let j = i; while (j + 1 < q.free.length && q.free[j + 1] === q.free[j] + 1) j++; const len = j - i + 1; if (!best || len > best.len) best = { q, len, k: q.free[i] === 0 || !busy(part(q.it.id, q.free[i] - 1) + '.kilit') ? q.free[i] : q.free[i] + (len >> 1) }; i = j + 1; } if (!best) return null; if (claim(best.q.it, best.k)) return { it: best.q.it, k: best.k, n: best.q.n }; } return null; };
    const join = (it, n) => { for (let k = 0; k < n; k++) if (!fs.existsSync(part(it.id, k) + '.mp4')) return; const l = F(it.id, '.liste' + process.pid), t = F(it.id, `.yarim${process.pid}.mp4`); fs.writeFileSync(l, Array.from({ length: n }, (_, k) => `file '${part(it.id, k)}.mp4'`).join('\n')); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', l, '-c', 'copy', t]); fs.renameSync(t, F(it.id, '.mp4')); fs.rmSync(l, { force: true }); console.log(it.id, 'tamam'); };
    let o = null, on = null, job = next(), fails = 0;
    try {
      while (job) {
        const { it, k, n } = job, t0 = Date.now(), A = k * SEG, N = sheets[it.id].n, B = Math.min(N, A + SEG), io = [it.in, it.out], first = it.film === 'acilis';
        try {
          if (!on || on.id !== it.id || on.k !== k) {
            if (on) { await o.p.evaluate(() => SF.close()).catch(() => {}); on = null; } if (first && o) { await o.close(); o = null; }
            if (!o) { o = await open(false); if (!first) { await o.p.evaluate(() => { SF.skip = true; }); await o.start(); await o.p.waitForFunction(() => G.state === 'play', null, { timeout: 120000 }); await o.p.evaluate(() => { SF.skip = false; }); await o.p.evaluate(sc + '\n;0'); } }
            await openIt(o.p, it, first ? o.start : null); if (first) await o.p.evaluate(sc + '\n;0');
          }
          await o.p.evaluate((to) => { while (SF.n < to && !SF.done) { SF.step(false); SF.dom(); } }, A - 2);
          const f = part(it.id, k), tmp = f + '.yarim.mp4', ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-bf', '0', '-threads', '1', '-crf', '14', '-pix_fmt', 'yuv420p', '-video_track_timescale', '12288', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
          const closed = new Promise((r, j) => ff.on('close', c => (c ? j(new Error('ffmpeg ' + c)) : r()))); let buf = null, done = false;   // kurguda kesilen kareler çizilmez, yerlerine önceki kare yazılır
          for (let i = await o.p.evaluate(() => SF.n); i < B; i++) { if (done) throw new Error('sahne erken bitti: ' + i + ' / ' + N); const r = await o.p.evaluate((io) => SF.frame(io), io); done = r.done; if (i < A) continue; if (r.on || !buf) buf = await shot(o.p); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
          ff.stdin.end(); await closed; on = { id: it.id, k: k + 1 };
          if (B === N) { if (!done) throw new Error('sahne bitmedi'); const s = await o.p.evaluate(() => { const s = SF.sheet(); SF.close(); return s; }); on = null; if (!sheetSame(s, sheets[it.id])) throw new Error('görüntü ve ses zaman çizelgesi farklı'); fs.writeFileSync(F(it.id, '.gor.json'), JSON.stringify(s, null, 1)); }
          fs.renameSync(tmp, f + '.mp4'); console.log(`${it.id} ${k + 1}/${n} ${((Date.now() - t0) / 1000).toFixed(0)} sn`); join(it, n);
        } catch (e) { console.log('HATA', it.id, k, e.message.split('\n')[0]); process.exitCode = 1; if (o) await o.close().catch(() => {}); o = null; on = null; if (++fails > 3) { fs.rmSync(part(it.id, k) + '.kilit', { force: true }); break; } }
        fs.rmSync(part(it.id, k) + '.kilit', { force: true }); job = next(it.id, k + 1);
      }
    } finally { if (o) await o.close(); }
  },
  kur: () => require('./assemble')({ OUT, EDIT, FPS, W, H, ROOT, F, execFileSync }),
};
if (!MODES[mode]) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].split('\n').slice(3).join('\n')); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true }); Promise.resolve(MODES[mode]()).catch(e => { console.error(e); process.exit(1); });
