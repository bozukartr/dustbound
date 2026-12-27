'use strict';
/* Oturup beklemek: ekran kararmaz, oyuncu bulunduğu yere göre oturur (evde koltuk, lobide kanepe, sokakta bank, ateşin başı),
   4-5 saniyelik film oynar, saat ilerler; film bitince oyuncu oturur hâldedir, Kalk deyince ya da yürüyünce kalkar */
module.exports = {
  name: 'Oturup beklemek: yere göre kısa film',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true;
      const W = G.world, near = (b, os) => { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (os.includes(W.obj[y * WW + x])) return [x * 16 + 8, y * 16 + 8]; return null; };
      const put = (s, dy = 14) => { for (const [ax, ay] of [[0, dy], [0, -dy], [dy, 0], [-dy, 0]]) if (!W.blocked(s[0] + ax, s[1] + ay, 4)) { G.player.x = s[0] + ax; G.player.y = s[1] + ay; break; } G.cam.x = G.player.x; G.cam.y = G.player.y; };
      window.RT = {
        hour(h) { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; },
        clear() { G.player.sitAt = null; G.camp = null; UI.closeAll(); G.wanted = 0; },
        lobi() { this.clear(); const b = W.buildings.find(q => q.type === 'hotel' && q.town === 'harlow'); TH.inside(b); put(near(b, [O.SOFA])); },
        salon() { this.clear(); const b = W.buildings.find(q => q.type === 'saloon' && q.town === 'harlow'); TH.inside(b); put(near(b, [O.TABLE, O.CARDTABLE]), 20); },
        sokak() { this.clear(); const T = W.towns.find(q => q.id === 'harlow'); G.insideB = null; for (let y = T.y; y < T.y + T.h; y++) for (let x = T.x; x < T.x + T.w; x++) if (W.obj[y * WW + x] === O.BENCH) { TH.goto(x * 16 + 8, y * 16 + 8); put([x * 16 + 8, y * 16 + 8]); return; } },
        ates() { this.clear(); const s = [G.player.x, G.player.y]; for (let i = 0; i < 400; i++) { const x = s[0] + 1500 + i * 40, y = s[1] - 900; if (!W.townAt(x, y, 20) && !W.blocked(x, y, 30) && !W.isWaterPx(x, y)) { TH.goto(x, y); break; } } G.camp = { x: G.player.x - 20, y: G.player.y + 4, t: 0, own: true }; },
      };
    });

    await t.step('oturulacak yer: lobide kanepe, salonda masa, kasabada bank, kampta ateşin başı; boş kırda yok', async () => {
      const r = await p.evaluate(async () => {
        const out = {};
        for (const k of ['lobi', 'salon', 'sokak', 'ates']) { RT[k](); await new Promise(f => setTimeout(f, 300)); const s = G.restSpot(); out[k] = s && [s.k, s.chair, Math.round(dist(s.x, s.y, G.player.x, G.player.y))]; }
        G.camp = null; out.kir = G.restSpot(); return out;
      });
      t.eq(['lobi', 'salon', 'sokak', 'ates'].map(k => r[k] && r[k][0]), ['lobi', 'salon', 'sokak', 'ates'], 'filmin türü yere göre', r);
      t.eq([r.lobi[1], r.sokak[1], r.ates[1]], [true, true, false], 'ateşin başında yerde oturur');
      t.ok(Object.values(r).every(q => !q || q[2] < 47), 'yakında', r);
      t.eq(r.kir, null, 'boş kırda oturacak yer yok');
    });

    await t.step('film oynatılamıyorsa da oyuncu oturur, saat ilerler; Kalk ile eski yerine kalkar', async () => {
      const a = await p.evaluate(async () => {
        window.__testNoCine = true; RT.lobi(); await new Promise(f => setTimeout(f, 300)); const P = G.player, c0 = G.clock, p0 = [P.x, P.y]; window.RP = p0;
        G.restWait(3); const sit = !!P.sitAt, film = Film.on; for (let i = 0; i < 40 && G.clock - c0 < 170; i++) await new Promise(f => setTimeout(f, 100)); return { sit, film, h: (G.clock - c0) / 60, moved: dist(P.x, P.y, ...p0) };
      });
      t.ok(a.sit && !a.film && a.h > 2.9 && a.h < 3.2, 'oturdu, üç saat geçti', a);
      await p.waitForTimeout(1600);
      const b = await p.evaluate(() => { const i = G.findInteraction(), r = { l: i && i.label, n: i && i.actions.map(q => q.n), still: !!G.player.sitAt }; i.actions[0].fn(); return Object.assign(r, { up: !G.player.sitAt, back: dist(G.player.x, G.player.y, ...RP), free: !G.world.blocked(G.player.x, G.player.y, G.player.r - 1) }); });
      t.eq([b.l, b.n, b.still], ['Oturuyorsun', ['Kalk', 'Bekle'], true], 'otururken seçenekler', b);
      t.ok(b.up && b.back < 2 && b.free, 'kalktı, eski yerinde', b);
    });

    await t.step('yürümeye kalkınca da kalkar', async () => {
      await p.evaluate(async () => { RT.sokak(); await new Promise(f => setTimeout(f, 300)); G.restWait(1); });
      await p.waitForTimeout(1500);
      t.ok(await p.evaluate(() => !!G.player.sitAt), 'bankta oturuyor');
      await p.keyboard.down('s'); await p.waitForFunction(() => !G.player.sitAt, null, { timeout: 6000 }).catch(() => {}); await p.keyboard.up('s');
      const r = await p.evaluate(() => ({ up: !G.player.sitAt, free: !G.world.blocked(G.player.x, G.player.y, G.player.r - 1) }));
      t.ok(r.up && r.free, 'yürüyünce kalktı', r);
    });

    await t.step('tehlikede bekleme erken biter, film oynamaz', async () => {
      const r = await p.evaluate(async () => {
        RT.sokak(); await new Promise(f => setTimeout(f, 300)); const s0 = G.passHours, c0 = G.clock; G.passHours = function (h) { G.clock += 6; return 'Silah sesi.'; }; window.__testNoCine = false;
        const f0 = Film.play; let n = 0; Film.play = () => { n++; return Promise.resolve(true); }; const can = Film.can; Film.can = () => true;
        try { G.restWait(6); } finally { G.passHours = s0; Film.play = f0; Film.can = can; window.__testNoCine = true; }
        return { n, dt: G.clock - c0, cine: G.cine };
      });
      t.ok(r.n === 0 && !r.cine && r.dt < 30, 'film yok, oyun sürüyor', r);
    });

    await t.step('otururken yeniden Bekle: yeri değişmez, film yine oynar', async () => {
      const r = await p.evaluate(async () => {
        RT.sokak(); await new Promise(f => setTimeout(f, 300)); const P = G.player, ph = G.passHours, f0 = Film.play, can = Film.can, L = []; G.passHours = function (h) { G.clock += h * 60; return ''; }; window.__testNoCine = false;
        Film.play = (id, o) => { L.push([id, o.sat, o.txt, G.cine]); return Promise.resolve(true); }; Film.can = () => true; let a, b;
        try { G.restWait(2); await new Promise(f => setTimeout(f, 50)); a = [P.x, P.y]; G.restWait(3); await new Promise(f => setTimeout(f, 50)); b = [P.x, P.y]; } finally { G.passHours = ph; Film.play = f0; Film.can = can; window.__testNoCine = true; }
        return { L, same: a[0] === b[0] && a[1] === b[1], sit: !!P.sitAt, cine: G.cine };
      });
      t.eq(r.L, [['otur', false, '2 saat sonra', true], ['otur', true, '3 saat sonra', true]], 'iki film', r);
      t.ok(r.same && r.sit && !r.cine, 'yerinde, oyun sürüyor', r);
    });

    await t.step('film: üç çekim, 4-5,5 saniye; bitince oyun geri gelir, oyuncu oturuyor', async () => {
      await p.setViewportSize({ width: 480, height: 270 });
      const a = await p.evaluate(async () => {
        window.__testNoCine = false; window.__d3Soft = true; window.__filmTier = 0; G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings(); G.player.addItem('mask_bandana', 1, true); G.player.lastMask = 'mask_bandana'; G.player.mask = null; const c0f = Phys.cloth; window.CLO = null; Phys.cloth = (e, k, up, ...q) => { if (e.asP) window.CLO = [k, up]; return c0f(e, k, up, ...q); }; RT.hour(16); RT.sokak(); for (let i = 0; i < 60 && !Film.can(); i++) await new Promise(f => setTimeout(f, 100)); await new Promise(f => setTimeout(f, 600));
        const c0 = G.clock; G.restWait(4); return { on: Film.on || !!Film.cur, cine: G.cine, h: (G.clock - c0) / 60, can: Film.can() };
      });
      t.ok(a.can && a.on && a.cine && a.h > 3.9, 'film hazırlanıyor', a);
      const b = await p.waitForFunction(() => Film.cur && Film.cur.phase === 'play' && { total: Film.cur.total, shots: Film.cur.shots.length, me: Film.cur.actors.some(q => q.key === 'P'), card: Film.cur.cards.map(c => c.html).join('') }, null, { timeout: 110000 }).then(h => h.jsonValue());
      t.ok(b.total > 4 && b.total < 5.5 && b.shots === 3 && b.me, 'süre ve çekimler', b);
      const cl = await p.waitForFunction(() => window.CLO, null, { timeout: 30000 }).then(h => h.jsonValue()).catch(() => null); t.eq(cl, ['bandana', 0], 'takılı olmayan mendil filmde boyunda');
      t.ok(/4 saat sonra/.test(b.card), 'geçen süre yazıyor', b.card);
      await p.evaluate(() => { try { Film.seek(Film.cur.total - 0.2, 0.2); } catch (e) {} });
      await p.waitForFunction(() => !Film.cur && !G.cine, null, { timeout: 60000 });
      const c = await p.evaluate(() => ({ sit: !!G.player.sitAt, state: G.state, h: G.hour, act: (G.findInteraction() || {}).label }));
      t.ok(c.sit && c.state === 'play' && c.h > 19.5 && c.h < 21, 'oyuncu oturuyor, saat ilerledi', c);
    });

    await t.step('film oynarken ekran kartı bağlantısı koparsa film biter, oyun 3B sürer; sonraki film yine oynar', async () => {
      const oyna = async () => { await p.evaluate(() => { G.player.sitAt = null; RT.sokak(); }); await p.waitForTimeout(500); await p.evaluate(() => { window.__testNoCine = false; G.restWait(1); }); await p.waitForFunction(() => Film.cur && Film.cur.phase === 'play' && Film.cur.t > 0.2, null, { timeout: 110000 }); };
      await oyna(); await p.evaluate(() => { window.ESKIR = D3.renderer; D3.renderer.gl.getExtension('WEBGL_lose_context').loseContext(); });
      await p.waitForFunction(() => !Film.cur && !G.cine && D3.renderer && D3.renderer !== ESKIR, null, { timeout: 40000 }); const f0 = await p.evaluate(() => D3.state.frames); await p.waitForFunction((f) => D3.state.frames > f + 2, f0, { timeout: 30000 });
      t.ok(await p.evaluate(() => G.settings.gfx === 2 && D3.on3D()), 'oyun 3B'); await oyna();
      const r = await p.evaluate(() => { const gl = D3.renderer.gl; while (gl.getError()); return new Promise(f => setTimeout(() => f({ err: gl.getError(), play: !!Film.cur && Film.cur.phase === 'play' && !Film.cur.failed }), 1500)); });
      t.ok(r.play && r.err === 0, 'yeni film temiz çiziliyor', r); await p.evaluate(() => { window.__testNoCine = true; try { Film.seek(Film.cur.total - 0.2, 0.2); } catch (e) {} });
    });
  },
};
