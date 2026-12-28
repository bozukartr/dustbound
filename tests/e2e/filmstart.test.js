// Sinematikler beklemeden başlar (js/film.js): pencere açıkken arka planda hazırlık, oyunun kurulu parçalarını ödünç alma, filmden
// sonra dünyanın eski hâli; haritanın menüde arka planda hazırlanması (js/fixed-world.js prep)
module.exports = { name: 'filmstart', timeout: 110000, async run(t) {
  const init = `window.__d3Soft = true; window.__filmTier = 0; try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ lang: 'tr', gfx: 2 })); } catch (e) {}`;
  const p = await t.newGame({ cine: false, viewport: { width: 400, height: 225 }, init });
  await p.evaluate(() => { window.__testNoCine = false; G.settings.gfx = 2; G.applySettings(); G.godMode = true; UI.closeAll();
    const W = G.world, P = G.player, T = W.towns.find(q => q.id === 'harlow'); let b = null; for (let y = T.y; y < T.y + T.h; y++) for (let x = T.x; x < T.x + T.w; x++) if (W.obj[y * WW + x] === O.BENCH && !W.indoorPx(x * TS + 8, y * TS + 8)) b = [x, y];
    P.x = b[0] * TS + 8; P.y = b[1] * TS + 20; G.camSnap();
    window.sum = () => { let a = 0; const O_ = G.world.obj; for (let i = 0; i < O_.length; i += 1) a = (Math.imul(a, 31) + O_[i]) | 0; return a; };
    window.kept = () => { const o = []; for (const j of D3.streamStore().jobs.values()) if (j.ready && (j.mesh || j.part)) o.push(j.mesh || j.part.mesh); return o; }; });
  await t.sleep(3500);

  await t.step('bekleme penceresi açıkken film arka planda hazırlanır, dünya değişmez', async () => {
    const r = await p.evaluate(async () => {
      const s0 = sum(), P = [G.player.x, G.player.y, G.player.ang], a = performance.now(); UI.openWait(); let n = 0, ok = false; const f = G.restWarm; G.restWarm = function (m) { n++; return ok = f.call(this, m); };
      while (!ok && performance.now() - a < 40000) await new Promise(q => setTimeout(q, 40)); G.restWarm = f; UI.closeAll(); return { ok, n, same: sum() === s0, pos: P.join() === [G.player.x, G.player.y, G.player.ang].join(), on: Film.on, state: G.state };
    });
    t.ok(r.ok, 'hazırlık bitmedi'); t.ok(r.n > 1, 'hazırlık tek seferde yapıldı (kare takılır)'); t.ok(r.same, 'hazırlık dünyanın nesnelerini değişik bıraktı'); t.ok(r.pos, 'hazırlık oyuncuyu oynattı'); t.ok(!r.on && r.state === 'play', 'hazırlık filmi başlattı');
  });

  await t.step('hazırlanan film beklemeden başlar; parçalar oyundan ödünç alınır, film bitince oyunda kalır', async () => {
    const r = await p.evaluate(async () => {
      const g = D3.streamStore(), before = kept(), s0 = sum(); G.restWait(3); while (!(Film.cur && Film.cur.phase === 'play')) await new Promise(q => setTimeout(q, 5));
      const st = Object.assign({}, Film.stat), f = D3.streamStore(), L = new Set(before), shared = [...f.jobs.values()].filter(j => (j.mesh && L.has(j.mesh)) || (j.part && L.has(j.part.mesh))).length;
      await new Promise(q => setTimeout(q, 700)); Film._end(Film.cur); await new Promise(q => setTimeout(q, 600));
      const gl = D3.renderer.gl; return { n: st.n, shared, own: f !== g, back: D3.streamStore() === g, dead: before.filter(m => !gl.isBuffer(m.buf)).length, held: before.filter(m => (m._h || 1) > 1).length, same: sum() === s0 };
    });
    t.ok(r.n <= 4, `film ${r.n} kare hazırlık bekledi`); t.ok(r.own && r.shared > 8, `ödünç alınan parça: ${r.shared}`); t.ok(r.back, 'oyunun sahnesi geri gelmedi');
    t.eq(r.dead, 0, 'film oyunun ağını sildi'); t.eq(r.held, 0, 'ödünç sayacı geri verilmedi'); t.ok(r.same, 'film dünyanın nesnelerini değişik bıraktı');
  });

  await t.step('yolculuk filmi bilet penceresinde hazırlanır; her kesmede görünen her parça kuruludur', async () => {
    const r = await p.evaluate(async () => {
      const T = G.world.towns.find(q => q.id === 'harlow'), B = G.world.towns.find(q => q.station && q !== T && G.railRoute(T, q)), s0 = sum(), P0 = [G.player.x, G.player.y].join(); let ok = false; const a = performance.now();
      while (!ok && performance.now() - a < 40000) { ok = G.tripWarm('tren', T, B); await new Promise(q => setTimeout(q, 5)); }
      const same = sum() === s0, pos = [G.player.x, G.player.y].join() === P0; G.trainStart(T, B); while (!(Film.cur && Film.cur.phase === 'play')) await new Promise(q => setTimeout(q, 5)); const n = Film.stat.n, bad = [];
      Film.cur.test = () => {}; for (const t of [0.4, 1.9, 3.5, 6]) { Film.cur.test = null; Film.seek(t); Film.cur.test = () => {}; const F = D3.film; for (const j of D3.streamStore().jobs.values()) if (!j.ready && F.pri(j) < 5e5) bad.push(t + ' ' + j.key); }
      Film.cur.test = null; Film._end(Film.cur); await new Promise(q => setTimeout(q, 500)); return { ok, same, pos, n, bad: bad.slice(0, 5) };
    });
    t.ok(r.ok, 'hazırlık bitmedi'); t.ok(r.same && r.pos, 'hazırlık dünyayı ya da oyuncuyu değiştirdi'); t.ok(r.n <= 6, `film ${r.n} kare hazırlık bekledi`); t.eq(r.bad.join(), '', 'kesmede eksik parça');
  });

  await t.step('harita menüde dilimlenerek hazırlanır ve aynı dünyayı verir', async () => {
    const q = await t.page({ init: init + 'window.__testNoCine = true;' });
    const r = await q.evaluate(async () => {
      const h = (w) => ['tile', 'obj', 'flags', 'solid', 'bid'].map(k => { let a = 0; const L = w[k]; for (let i = 0; i < L.length; i++) a = (Math.imul(a, 31) + L[i]) | 0; return a; }).concat(w.buildings.length, w.roads.length, w.bridges.length, w.cost.reduce((a, v) => a + (v < 1e5 ? v : 7), 0).toFixed(1)).join();
      FixedWorld.prep(); const a = performance.now(); while (!FixedWorld.ready && performance.now() - a < 40000) await new Promise(r => setTimeout(r, 30)); const ok = FixedWorld.ready, W1 = await FixedWorld.load(), bare = document.querySelector('#loading').classList.contains('bare'); const A = h(W1), W2 = await FixedWorld.load(); return { ok, bare, same: A === h(W2), fresh: W1 !== W2 };
    });
    t.ok(r.ok, 'harita arka planda hazırlanmadı'); t.ok(r.bare, 'hazır haritada yükleme ekranı göründü'); t.ok(r.same, 'arka planda hazırlanan dünya farklı'); t.ok(r.fresh, 'dünya iki kez kullanıldı');
  });
} };
