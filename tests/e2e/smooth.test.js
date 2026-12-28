// Oyun içi akıcılık: bir kareye binen işler bölünür ama sonuç aynıdır (modeller, gün dönümü kaydı, mevsim zemini, ray dizini)
module.exports = { name: 'smooth', timeout: 90000, async run(t) {
  const p = await t.newGame({ cine: false, viewport: { width: 400, height: 225 }, init: `window.__d3Soft = true; try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ lang: 'tr', gfx: 2 })); } catch (e) {}` });
  await p.evaluate(() => { G.settings.gfx = 2; G.applySettings(); G.godMode = true; UI.closeAll(); }); await t.sleep(1500);

  await t.step('adım adım kurulan insan ve at modeli tek seferde kurulanla aynıdır', async () => {
    const r = await p.evaluate(() => {
      const run = (g) => { let n = 0, q; do { q = g.next(); n++; } while (!q.done); return [q.value, n]; }, same = (a, b) => { if (a.count !== b.count) return false; const x = a.bytes(), y = b.bytes(); if (x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
      const e = G.ents.find(q => q.kind === 'npc' && !q.child), L = Object.assign({ portrait: true }, e.look), [h, n] = run(D3.humanSteps(L, true)), H = { col: '#7a5434', mane: '#1a1410', saddle: true, blanket: '#8a2a20', don: 1, pts: 1 }, [a, k] = run(D3.horseSteps(H));
      return { insan: same(h, D3.buildHuman(L, true)), at: same(a, D3.buildHorse(H)), n, k };
    });
    t.ok(r.insan, 'insan modeli farklı'); t.ok(r.at, 'at modeli farklı'); t.ok(r.n > 5 && r.k > 5, `adım sayısı ${r.n}, ${r.k}`);
  });

  await t.step('oyun akarken gece yarısı: gün döner, kayıt sonraki karede alınır', async () => {
    const r = await p.evaluate(async () => {
      let n = 0, day = 0, sync = false, inDay = false; const s = G.saveGame, d = G.onNewDay; G.saveGame = function (...a) { n++; if (inDay) sync = true; return s.apply(this, a); }; G.onNewDay = function (...a) { day++; inDay = true; try { return d.apply(this, a); } finally { inDay = false; } };
      G.clock = Math.floor(G.clock / 1440) * 1440 + 1439.6; const D = G.day, a = performance.now(); while ((!n || !day) && performance.now() - a < 15000) await new Promise(q => setTimeout(q, 30)); G.saveGame = s; G.onNewDay = d;
      const m = G.slotMetaAll()[G.slot]; return { n, day, sync, d: G.day - D, saved: !!(m && m.auto && m.auto.day === G.day) };
    });
    t.eq([r.day, r.d], [1, 1], 'gün dönmedi'); t.ok(r.n >= 1 && r.saved, 'gece yarısı kaydı alınmadı'); t.ok(!r.sync, 'kayıt gün dönümüyle aynı kareye bindi');
  });

  await t.step('mevsim değişince zemin birkaç karede yenilenir, eski görüntü o arada durur', async () => {
    const r = await p.evaluate(async () => {
      const st = D3.streamStore(), t0 = st.terr; let gap = false; G.world.setSeason((G.world.season + 2) % 4); const a = performance.now(); while ((st.terr === t0 || st.terrStale) && performance.now() - a < 20000) { if (!st.terr) gap = true; await new Promise(q => setTimeout(q, 15)); }
      return { yeni: st.terr !== t0, stale: st.terrStale, gap };
    });
    t.ok(r.yeni && !r.stale, 'zemin yenilenmedi'); t.ok(!r.gap, 'yenilenirken zemin kayboldu');
  });

  await t.step('ray dizini: karelerin toplamı bütün hatları eksiksiz ve bir kez kurar', async () => {
    const r = await p.evaluate(() => {
      const W = G.world, L = Math.max(...W.rails.map(q => q.length)), R = W.rails.find(q => q.length === L), xs = R.map(q => q[0]), ys = R.map(q => q[1]), C = 512, gl = D3.renderer.gl; let n = 0, big = 0;
      const x0 = Math.floor(Math.min(...xs) / C) - 1, x1 = Math.floor(Math.max(...xs) / C) + 1, y0 = Math.floor(Math.min(...ys) / C) - 1, y1 = Math.floor(Math.max(...ys) / C) + 1; const V = { rails: [R], _brg: W._brg, groundZ: W.groundZ && W.groundZ.bind(W) };
      let len = 0; for (let i = 1; i < R.length; i++) len += Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const m = D3.railsPart(gl, { rails: [R] }, x * C, y * C, (x + 1) * C, (y + 1) * C); if (m) { n += m.count; big++; m.dispose(); } }
      return { n, big, len };
    });
    // her travers beş yüzlü kutu (30 köşe), her çizgi parçası yatakta 12, iki rayda 60 köşe
    t.ok(r.big > 4 && r.n > r.len / 40 * 30, `ray köşesi ${r.n}, boy ${Math.round(r.len)}`);
  });
} };
