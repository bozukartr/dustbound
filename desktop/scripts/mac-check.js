#!/usr/bin/env node
'use strict';
/* Paketlenmiş Mac uygulamasını açıp dener (.github/workflows/mac-electron.yml): ana menü, menü çubuğu, yeni oyun, 3B çizim,
   kaydet ve yükle, çıkış. Kullanım: node mac-check.js <uygulama.app> <çıktı klasörü>; playwright-core gerekir. Başka sistemde denemek için EXE (Electron) ve ELECTRON_ARGS (uygulama klasörü) verilir */
const path = require('path'), fs = require('fs'), { _electron } = require(process.env.PW || 'playwright-core');
const [, , APP, OUT] = process.argv, EXE = process.env.EXE || path.join(APP, 'Contents', 'MacOS', path.basename(APP, '.app'));
const ok = (v, m, d) => { console.log((v ? 'GEÇTİ  ' : 'KALDI  ') + m + (d === undefined ? '' : ' ' + JSON.stringify(d))); if (!v) process.exitCode = 1; };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const a = await _electron.launch({ executablePath: EXE, args: (process.env.ELECTRON_ARGS || '').split(' ').filter(Boolean), timeout: 90000 }), w = await a.firstWindow(), err = [];
  w.on('pageerror', e => err.push(String(e.stack || e.message).slice(0, 300)));
  await w.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 90000 }); await w.waitForTimeout(6000);
  await w.screenshot({ path: path.join(OUT, 'menu.png') });
  const m = await a.evaluate(({ app, Menu }) => ({ arch: process.arch, platform: process.platform, packaged: app.isPackaged, veri: app.getPath('userData'), menu: ((Menu.getApplicationMenu() || {}).items || []).map(i => [i.label, i.submenu.items.filter(q => q.role).map(q => q.role).join(',')]) }));
  ok(m.packaged, 'paketlenmiş uygulama açıldı', m); if (m.platform === 'darwin') ok(m.menu.some(q => /quit/.test(q[1])) && m.menu.some(q => /paste/.test(q[1])), 'menü çubuğunda çıkış ve yapıştır');
  const gl = await w.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) : null; }); const bye = async () => { const p = a.process(), end = new Promise(r => p.once('exit', (c) => r(c))); await a.evaluate(({ app }) => { setTimeout(() => app.quit(), 50); }); const code = await Promise.race([end, new Promise(r => setTimeout(() => r('kapanmadı'), 15000))]); ok(code === 0, 'çıkış', code); if (code === 'kapanmadı') p.kill('SIGKILL'); };
  // GitHub'ın Intel Mac'inde ekran kartı yok (yalın Electron da WebGL açamaz): orada menü ve çıkış denenir, oyun Rosetta ile Apple makinesinde
  if (!gl && process.env.GL_YOK) { console.log('ATLANDI  3B oyun: bu makinede WebGL yok'); ok(!err.length, 'sayfa hatası yok', err); return bye(); }
  ok(!!gl, 'WebGL2', gl);
  const r = await w.evaluate(async () => {
    window.__testNoStory = true; const o = {}, t0 = performance.now();
    await G.newGame({ name: 'Deneme', look: randomLook('m'), pace: 'normal', difficulty: 'normal', bg: 'farm', slot: 3, story: false }); if (G.state !== 'play') G.startPlay(); UI.closeAll(); o.giris = Math.round(performance.now() - t0);
    const T = G.world.towns[0]; G.godMode = true; G.clock = 11 * 60; G.player.x = T.cx; G.player.y = T.cy + 40; await new Promise(r => setTimeout(r, 6000)); UI.closeAll(); await new Promise(r => setTimeout(r, 7000));
    const B = []; let l = 0; const t1 = performance.now(); await new Promise(done => { const f = (n) => { if (l) B.push(n - l); l = n; if (B.length < 5 || (B.length < 240 && performance.now() - t1 < 12000)) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }); B.sort((p, q) => p - q);
    o.durum = G.state; o.b3 = !!(D3.renderer && !D3.state.lost); o.cizim = D3.renderer.stats.draws; o.kare = +B[B.length >> 1].toFixed(1); return o;
  });
  await w.screenshot({ path: path.join(OUT, 'oyun.png') }); ok(r.durum === 'play' && r.b3 && r.cizim > 5, 'yeni oyun, 3B kasaba', r);
  const s = await w.evaluate(async () => { G.player.money = 4321; G.saveGame(true); G.player.money = 1; await new Promise(r => setTimeout(r, 1500)); const y = await G.loadGame(3, 'auto'); return { y, para: G.player.money, ad: G.player.name }; });
  ok(s.y && s.para === 4321, 'kaydet ve yükle', s); ok(fs.readdirSync(path.join(m.veri, 'saves')).length > 0, 'kayıt dosyaları', fs.readdirSync(path.join(m.veri, 'saves')).slice(0, 4));
  ok(!err.length, 'sayfa hatası yok', err);
  await bye();
})().catch(e => { console.log('HATA', String(e.stack || e).slice(0, 1500)); process.exit(1); });
