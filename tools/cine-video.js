#!/usr/bin/env node
'use strict';
/* ==========================================================
   FRONTIER'S END — sinematik videosu (geliştirici aracı)
   Bir açılış sinematiğini oyunun kendi çizicisiyle kare kare çizer (js/cinema.js opts.clock: zaman dışarıdan, ses
   kapalı), sahnenin ses çizelgesini (seslendirme satırları, ortam döngüleri, tekil sesler, ana tema) aynı zamanlarla
   ffmpeg'de karıştırır ve MP4 yazar. Oyun çalışırken duyulanın yaklaşığıdır (yankı ve kısma yok).
     node tools/cine-video.js farm cikti.mp4 [--lang tr|en] [--sex m|f] [--fps 24] [--name Jesse] [--seed 77]
     node tools/cine-video.js farm kareler/ --stills 4,9.5,17     (yalnızca verilen anların kareleri, PNG)
   Gerekenler: playwright (chromium) ve ffmpeg.
   ========================================================== */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2), opt = { lang: 'tr', sex: 'm', fps: 24, name: 'Jesse', seed: 77, stills: null };
const pos = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith('--')) { const k = a.slice(2), v = args[++i]; opt[k] = k === 'fps' || k === 'seed' ? +v : k === 'stills' ? v.split(',').map(Number) : v; }
  else pos.push(a);
}
const [scene = 'farm', out = 'cine.mp4'] = pos;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.normalize(path.join(ROOT, p));
      if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(f, (err, data) => { if (err) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); res.end(data); });
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

(async () => {
  const { chromium } = require('playwright');
  const srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ locale: opt.lang === 'en' ? 'en-US' : 'tr-TR', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('sayfa hatası:', e.message));
  await page.addInitScript(() => { window.__testNoGuide = true; window.__testNoIntro = true; window.__testNoMenuVid = true; window.addEventListener('blur', (e) => { if (e.target === window) e.stopImmediatePropagation(); }, true); });
  await page.goto(url + 'index.html');
  await page.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 60000 });
  // sahneyi başlat: satırlar oyundaki gibi (seslendirme yüklenince, sesin süresiyle)
  const info = await page.evaluate(async (o) => {
    if (I18N.lang !== o.lang) I18N.setLang(o.lang);
    if (Audio_.unlock) try { Audio_.unlock(); } catch (e) {}
    const SD = STORIES[STORY_FOR_BG[o.scene]];
    if (!G.player) G.player = { name: o.name, sex: o.sex };
    const lines = SD && SD.opening ? await G.openingLines(SD) : null;
    const look = randomLook(o.sex, new RNG(o.seed));
    window.__clk = { t: 0, dt: 1 / o.fps };
    Cinema.play(o.scene, { look, seed: o.seed, story: !!SD, sully: SD && SD.mentor.look, lines, clock: window.__clk });
    for (let k = 0; k < 2; k++) await new Promise(r => requestAnimationFrame(r));
    const C = Cinema.cur(), S = C.S, snd = S.sound || {}, fps = o.fps;
    // ses çizelgesi: tekil sesler (cues + tick), ortam, müzik, seslendirme
    const ev = [];
    for (const c of snd.cues || []) ev.push([c[0], c[1], (c[2] && c[2].vol) || 0.5]);
    if (snd.tick) { let t0 = 0; for (let i = 1; i <= Math.ceil(C.total * fps); i++) { const t = i / fps; try { snd.tick(t, t0, (n, q) => ev.push([t, n, (q && q.vol) || 0.5])); } catch (e) {} t0 = t; } }
    const vo = C.lines.map(l => ({ t: l.t, id: Audio_.voId(l.raw, I18N.lang, l.self ? o.sex : null) })).filter(v => v.id);
    return { total: C.total, ev, amb: snd.amb || {}, music: snd.music || null, vo, shots: C.shots.length,
      shotD: C.shots.map(s => +s.d.toFixed(2)), lines: C.lines.map(l => [+l.t.toFixed(2), +l.d.toFixed(2), l.w, l.x]) };
  }, { scene, lang: opt.lang, sex: opt.sex, name: opt.name, seed: opt.seed, fps: opt.fps });
  console.log(`sahne: ${scene}, ${info.total.toFixed(1)} sn, ${info.shots} çekim, ${info.vo.length} satır`);
  const step = (t) => page.evaluate((t) => { window.__clk.t = t; return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, t);
  if (opt.stills) {
    fs.mkdirSync(out, { recursive: true });
    let k = 0;
    for (const t of opt.stills) {
      // parçacıklar ve geçişler oturabilsin: anın 0.5 sn öncesinden kare kare gelinir
      for (let tt = Math.max(0, t - 0.5); tt < t; tt += 1 / opt.fps) await step(tt);
      await step(t);
      await page.screenshot({ path: path.join(out, `${String(++k).padStart(2, '0')}_${scene}_${t.toFixed(2).replace('.', '_')}.png`) });
    }
    // çekim listesi ve satırlar (kareler sırayla; videoyu karelerden kurarken süreler)
    let a = 0; const txt = ['# çekimler: başlangıç (sn), süre (sn)', ...info.shotD.map((d, i) => { const r = `${String(i + 1).padStart(2, ' ')}  ${a.toFixed(2).padStart(6)}  ${d.toFixed(2).padStart(6)}`; a += d; return r; }),
      '', '# satırlar: başlangıç, süre, konuşan, söz', ...info.lines.map(([t, d, w, x]) => `${t.toFixed(2).padStart(6)}  ${d.toFixed(2).padStart(5)}  ${w}: ${x}`)];
    fs.writeFileSync(path.join(out, 'cekimler.txt'), txt.join('\n') + '\n');
    await browser.close(); srv.close(); return;
  }
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cine-'));
  const N = Math.ceil(info.total * opt.fps);
  for (let i = 0; i < N; i++) {
    await step(i / opt.fps);
    await page.screenshot({ path: path.join(tmp, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 94 });
    if (i % (opt.fps * 5) === 0) process.stdout.write(`  ${(i / opt.fps).toFixed(0)} sn\n`);
  }
  await browser.close(); srv.close();
  // ses: her olay bir giriş, gecikme ve düzeyle; ortam döngüsü ve ana tema
  const inputs = [], filt = [], mix = [];
  const add = (file, delay, vol, extra = '') => { const i = inputs.length; inputs.push(['-i', file]); filt.push(`[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo${extra},volume=${vol.toFixed(3)},adelay=${Math.round(delay * 1000)}|${Math.round(delay * 1000)}[a${i}]`); mix.push(`[a${i}]`); };
  const sfx = (n, k) => { const L = fs.readdirSync(path.join(ROOT, 'audio', 'sfx')).filter(f => f.startsWith(n + '_') && f.endsWith('.ogg')).sort(); return L.length ? path.join(ROOT, 'audio', 'sfx', L[k % L.length]) : null; };
  info.ev.forEach(([t, n, v], k) => { const f = sfx(n, k); if (f) add(f, t, Math.min(1, v * 1.1)); });
  for (const [k, v] of Object.entries(info.amb)) { const f = sfx('amb_' + (k === 'water' ? 'river' : k), 0); if (f && v > 0) { const i = inputs.length; inputs.push(['-stream_loop', '-1', '-i', f]); filt.push(`[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${(v * 2.2).toFixed(3)},atrim=0:${info.total.toFixed(2)}[a${i}]`); mix.push(`[a${i}]`); } }
  for (const v of info.vo) add(path.join(ROOT, 'audio', 'vo', v.id + '.ogg'), v.t, 1.0);
  if (info.music && info.music.at !== undefined) { const M = info.music; add(path.join(ROOT, 'audio', 'main-theme.mp3'), M.at, 0.42 * (M.vol || 1), `,atrim=start=${M.from || 0},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${M.fade || 3}`); }
  const graph = filt.join(';') + ';' + mix.join('') + `amix=inputs=${mix.length}:normalize=0,atrim=0:${info.total.toFixed(2)},alimiter=limit=0.95[aout]`;
  const wav = path.join(tmp, 'mix.wav');
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...inputs.flat(), '-filter_complex', graph, '-map', '[aout]', wav]);
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(opt.fps), '-i', path.join(tmp, 'f%05d.jpg'), '-i', wav,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('yazıldı:', out);
})().catch((e) => { console.error(e); process.exit(1); });
