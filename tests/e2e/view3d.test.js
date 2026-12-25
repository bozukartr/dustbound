'use strict';
/* 3B çizim tam oyunda (js/gl3d.js, models3d.js, scene3d.js, view3d.js): Ayarlar → Grafik → Çizim Yöntemi'nde Melez ve
   Klasik'in yanında 3B seçeneği; seçilince dünya 3B çizilir (tuval yoğunluğu Çözünürlük ayarıyla: Tam 2, Yarım 1; melez kapalı), Kontroller'deki 3B fare
   hassasiyeti satırı etkinleşir, radar kamerayla döner. Ekran kartı yoksa (tarayıcı yazılımla çiziyor) 3B açılmaz:
   ayar geri döner ve bildirilir. Sahne akışlıdır: kameranın çevresindeki parçalar kurulur, uzaklaşanlar atılır; dünya
   değişince ilgili parça yeniden kurulur. Her dış nesne türünün, uçurumun, köprünün ve otomobilin 3B modeli var; toplanan
   ot kaybolur, kışın zemin karlanır, elektrik telleri direklere bağlanır. Bina içi ve otelin üst katı (iç duvarlar, oda
   kapıları, merdiven boşluğu, kilitli odaların örtüsü; üst kat yukarıda çizilir, merdivende ve üst katta oyuncu, kamera
   ve kesit döşemenin yüksekliğinde), dürbün, harita ve ölüm ekranı hatasız; taşınan yük karakterin
   elinde ya da omzunda (yerde sürüklenmez), eyerdeki yük atın sırtında, bırakılan sandık yerde, yük arabasının kasasındaki
   post, leş ve ceset kasada; kamp 3B modeldir ve ateşi kurulduğu anda ışık verir; menüde Esc yalnız menüyü kapatır (fare
   kilidi Esc bırakılınca gelir, duraklat menüsü açılmaz); kapı kanadı yapı açıkken açık, kapanınca kasada kapalı; ıslıkla
   çağrılan at otlamadan yürür; kayıt yüklenince sahne
   yeni dünyayla kurulur; Melez'e dönünce 3B çizim durur.
   Test tarayıcısı ekran kartsız (yazılımla) çizer: 3B kare orada yaklaşık bir saniye sürer, test bu yüzden az kare bekler. */
const WAGON_HL_T = 9.5 * 1.8 + 4;   // yük arabası gövdesinin yarı boyu (js/townlife.js WAGON_HL) ve pay
module.exports = {
  name: '3B çizim (tam oyun)',
  timeout: 600000,
  async run(t) {
    const p = await t.newGame();
    // 3B çizim hatası (ekran kartı) ya da parça kurulamazsa view3d uyarı yazar: test bunları da hata sayar
    const warns = [];
    p.on('console', (m) => { if (m.type() === 'warning' && /3B/.test(m.text())) warns.push(m.text()); });
    const frames = (n) => p.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const look = () => p.evaluate(() => {
      const c = G.ctx.getImageData(0, 0, G.canvas.width, G.canvas.height).data; let s = 0, s2 = 0, n = 0;
      for (let i = 0; i < c.length; i += 16) { const v = (c[i] + c[i + 1] + c[i + 2]) / 3; s += v; s2 += v * v; n++; }
      const mean = s / n; return { mean, sd: Math.sqrt(s2 / n - mean * mean) };
    });
    await p.evaluate(() => {
      UI.closeAll();
      G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
      G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0, fogI: 0 };
      window.HOME = [G.player.x, G.player.y];
    });

    await t.step('ekran kartı yoksa (yazılım çizimi) 3B açılmaz: ayar geri döner ve bildirilir', async () => {
      // çiziciyle aynı yoklama: büyük başarım kaybı uyarısı ya da çizicinin adı (SwiftShader, llvmpipe...)
      const soft = await p.evaluate(() => {
        const c = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
        if (!c) return true;
        const ri = c.getExtension('WEBGL_debug_renderer_info');
        return !!ri && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(c.getParameter(ri.UNMASKED_RENDERER_WEBGL));
      });
      if (!soft) return;   // ekran kartlı makinede bu yol sınanamaz
      // oyuncu 3B'yi kendisi seçti (gfxAuto false): açılamazsa bildirilir. Varsayılan 3B sessizce döner (bodies testi)
      await p.evaluate(() => { G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings(); });
      await frames(3);
      const r = await p.evaluate(() => ({ gfx: G.settings.gfx, ok: D3.state.ok, toast: [...[...document.querySelectorAll('.toast')].map(e => e._key), ...(UI.toastQ || []).map(q => q.key)].join(' | ') }));
      t.eq(r.gfx, 0, 'ayar Melez\'e döndü');
      t.ok(!r.ok && /3B çizim kapatıldı/.test(r.toast) && /Klasik çizimle/.test(r.toast), 'bildirildi (melez de yazılımda açılmaz: Klasik)', r);
      t.ok(warns.length > 0, 'konsola uyarı yazıldı');
      warns.length = 0;
      await p.evaluate(() => { UI.closeAll(); if (UI.toastQ) UI.toastQ.length = 0; for (const e of document.querySelectorAll('.toast')) e.remove(); });
    });

    await t.step('eski çizimler açıkken (GFX.OLD) Çizim Yöntemi Melez, Klasik, 3B; 3B seçilince dünya 3B çizilir ve ayar kaydedilir', async () => {
      await p.evaluate(() => { window.__d3Soft = true; });   // testte yazılım çiziminde de aç
      const opts = await p.evaluate(() => { GFX.OLD = true; UI.openSettings(3); return [...document.querySelectorAll('.st-row[data-k="gfx"] .st-seg span')].map(s => s.textContent); });
      t.eq(opts, ['Melez', 'Klasik', '3B'], 'üç seçenek');
      await p.click('.st-row[data-k="gfx"] [data-v="2"]');
      await t.sleep(150);
      t.eq(await p.evaluate(() => G.settings.gfx), 2, '3B seçildi');
      // ayarlar geri çıkınca kaydedilir
      await p.keyboard.press('Escape');
      await t.sleep(300);
      await p.evaluate(() => { UI.closeAll(); GFX.OLD = false; });
      await frames(6);
      const f0 = await p.evaluate(() => D3.state.frames);
      await frames(3);
      const r = await p.evaluate(() => ({
        f: D3.state.frames, ok: D3.state.ok, hy: G.hy, on: G.hybridOn(), ds: G.ds, cw: G.canvas.width, ch: G.canvas.height, vw: G.vw, vh: G.vh,
        parts: D3.state.scene.parts.length, bld: D3.state.scene.bparts.size, saved: JSON.parse(Platform.get(SET_KEY) || '{}').gfx,
      }));
      t.ok(r.f >= f0 + 2, '3B kareler çiziliyor', { f0, f: r.f });
      t.ok(r.ok && !r.hy && !r.on, 'melez kapalı, 3B açık', r);
      t.eq([r.ds, r.cw, r.ch], [2, r.vw * 2, r.vh * 2], 'tuval yoğunluğu 2 (Çözünürlük: Tam)');
      t.ok(r.parts > 10 && r.bld > 3, 'kasabanın parçaları ve binaları kuruldu', r);
      t.eq(r.saved, 2, 'ayar kaydedildi');
      const l = await look();
      t.ok(l.mean > 40 && l.sd > 8, 'gündüz sahnesi aydınlık ve ayrıntılı', l);
      // Çözünürlük: Yarım → dünya pikseli başına 1 piksel; Tam'a dönülür (tuval yeniden boyutlanınca temizlenir: görüntü
      // ölçümünden sonra, ardından birkaç kare)
      const half = await p.evaluate(() => { G.settings.hyRes = 1; G.applySettings(); const o = { ds: G.ds, cw: G.canvas.width, vw: G.vw }; G.settings.hyRes = 0; G.applySettings(); return Object.assign(o, { back: G.ds }); });
      t.eq([half.ds, half.cw, half.back], [1, half.vw, 2], 'yarım çözünürlükte yoğunluk 1, tama dönülür');
      await frames(2);
    });

    await t.step('Kontroller: 3B fare hassasiyeti satırı 3B\'de etkin; radar kamerayla döner', async () => {
      const r = await p.evaluate(() => {
        UI.openSettings(4);
        const row = document.querySelector('.st-row[data-k="d3Sens"]');
        const out = { has: !!row, dim: row && row.classList.contains('st-dim'), tag: row && row.querySelector('.st-tag') && row.querySelector('.st-tag').textContent };
        UI.closeAll();
        D3.state.yaw = 0.9;
        return out;
      });
      t.ok(r.has && !r.dim, 'satır var ve etkin', r);
      t.eq(r.tag, null, 'dünya hep 3B: çizim etiketi yok');
      await frames(2);
      const rot = await p.evaluate(() => { const v = D3.radarRot(); D3.state.yaw = 0; return v; });
      t.near(rot, 0.9, 1e-6, 'radar kameranın yönüyle döner');
    });

    await t.step('hikâye sinematiği oynarken fare kamerayı döndürmez; bitince yine döndürür', async () => {
      const r = await p.evaluate(() => {
        let el = document.getElementById('cinema'); const made = !el;
        if (made) { el = document.createElement('div'); el.id = 'cinema'; document.body.appendChild(el); }
        const move = () => G.canvas.dispatchEvent(new MouseEvent('mousemove', { movementX: 60, movementY: 0, bubbles: true }));
        el.classList.add('on');
        const y0 = D3.state.yaw; move(); const y1 = D3.state.yaw;
        el.classList.remove('on');
        move(); const y2 = D3.state.yaw;
        if (made) el.remove();
        D3.state.yaw = 0;
        return { y0, y1, y2 };
      });
      t.eq(r.y1, r.y0, 'sinematikte kamera dönmedi');
      t.ok(r.y2 !== r.y1, 'sinematik bitince fare kamerayı döndürür', r);
    });

    await t.step('akışlı sahne: yakındaki parçalar kurulur; uzak kasabaya gidince eskiler atılır, yenileri kurulur', async () => {
      const r0 = await p.evaluate(() => {
        const W = G.world, P = G.player, SC = D3.stream;
        // en uzak kasaba: eski parçaların hepsi atılmalı
        const far = W.towns.slice().sort((a, b) => Math.hypot(b.cx - P.x, b.cy - P.y) - Math.hypot(a.cx - P.x, a.cy - P.y))[0];
        window.FAR = far; window.OLD = [...D3.state.scene.bparts.keys()];
        return { planned: SC.planned.size, jobs: SC.jobs.size, far: far.id, d: Math.round(Math.hypot(far.cx - P.x, far.cy - P.y)) };
      });
      t.ok(r0.planned > 0 && r0.jobs > r0.planned, 'kameranın çevresi planlandı', r0);
      t.ok(r0.d > 3000, 'uzak kasaba yeterince uzak', r0);
      await p.evaluate(() => { TH.goto(FAR.spawn.x, FAR.spawn.y); });
      await frames(8);
      const r = await p.evaluate(() => {
        const SC = D3.stream, K = D3.state.cam, P = G.player;
        let maxD = 0, nearHome = 0;
        for (const ck of SC.planned.keys()) {
          const x = (ck % 4096 + 0.5) * 512, y = (Math.floor(ck / 4096) + 0.5) * 512;
          maxD = Math.max(maxD, Math.hypot(x - K.cx, y - K.cy));
          if (Math.hypot(x - HOME[0], y - HOME[1]) < 1500) nearHome++;
        }
        const bp = D3.state.scene.bparts, W = G.world;
        const mine = W.buildings.filter(b => b.town === FAR.id && Math.hypot((b.x + b.w / 2) * 16 - P.x, (b.y + b.h / 2) * 16 - P.y) < 300);
        return { maxD: Math.round(maxD), nearHome, oldLeft: OLD.filter(id => bp.has(id)).length, mine: mine.length, built: mine.filter(b => bp.has(b.id)).length, pend: SC.stats.pend, jobs: SC.jobs.size };
      });
      t.eq(r.nearHome, 0, 'eski kasabanın parçaları atıldı');
      t.eq(r.oldLeft, 0, 'eski binalar sahnede değil');
      t.ok(r.maxD < 2600, 'planlanan parçalar yalnızca kameranın çevresinde', r);
      t.ok(r.mine > 0 && r.built === r.mine, 'yeni kasabanın yakındaki binaları kuruldu', r);
      const l = await look();
      t.ok(l.mean > 40 && l.sd > 8, 'yeni yerde de sahne dolu', l);
    });

    await t.step('dünya değişince ilgili parça yeniden kurulur: bina, nesne bloğu ve zemin', async () => {
      const r0 = await p.evaluate(() => {
        const P = G.player, bp = D3.state.scene.bparts, dist = (b) => Math.hypot((b.x + b.w / 2) * 16 - P.x, (b.y + b.h / 2) * 16 - P.y);
        const b = G.world.buildings.filter(q => bp.has(q.id)).sort((a, c) => dist(a) - dist(c))[0];
        window.DB = b; window.DP = bp.get(b.id); window.DT = D3.stream.terr;
        window.DO = D3.stream.jobs.get('o' + Math.floor(P.x / 256) * 16 + ',' + Math.floor(P.y / 256) * 16);
        window.DOM_ = DO && DO.mesh;
        const n0 = D3.stream.stats.built;
        G.world.buildingDirty(b);
        G.world.invalidateChunkAt(P.x, P.y);
        return { n0, has: !!DO };
      });
      t.ok(r0.has, 'oyuncunun nesne bloğu planlı', r0);
      await frames(2); await t.sleep(700); await frames(2);
      const r = await p.evaluate(() => ({ n: D3.stream.stats.built, newPart: D3.state.scene.bparts.get(DB.id) !== DP, stale: D3.stream.jobs.get('b' + DB.id).stale, objStale: DO.stale, newObj: !DO.mesh || DO.mesh !== DOM_, terr: D3.stream.terr !== DT }));
      t.ok(r.n >= r0.n0 + 2, 'iki iş yeniden kuruldu', { n0: r0.n0, n: r.n });
      t.ok(r.newPart && !r.stale, 'binanın yeni parçası çiziliyor', r);
      t.ok(!r.objStale && r.newObj, 'nesne bloğu yeniden kuruldu', r);
      t.ok(r.terr, 'zemin dokusu yenilendi', r);
    });

    await t.step('3B modeli olmayan dış nesne kalmadı; uçurumda fazladan blok yok, köprü korkuluklu; mayşe kazanı, büst ve otomobil', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, gl = D3.renderer.gl, P = G.player;
        const tx = Math.floor(P.x / 16) + 3, ty = Math.floor(P.y / 16) + 3, i = ty * WW + tx, o0 = W.obj[i], f0 = W.flags[i];
        // iç mekân eşyaları binanın parçasında (js/scene3d.js interior) çizilir; kasa, fıçı, saman ve yalak dışarıda da durur
        const outdoor = new Set([O.CRATE, O.BARREL, O.HAY, O.TROUGH]);
        const inner = new Set([...Object.values(INT_KEY).filter(v => !outdoor.has(v)), O.STAIRS, O.STAIRSD, O.RDOOR]);
        const skip = new Set([O.NONE, O.ARTIFACT, O.STEAM]);   // kazı yeri ve kaplıca: parıltı ve buhar her karede
        const miss = [];
        W.flags[i] = f0 & ~10;   // açık alan, demiryolu köprüsü değil
        for (const [k, v] of Object.entries(O)) {
          if (skip.has(v) || inner.has(v)) continue;
          W.obj[i] = v;
          const part = D3.objectsPart(gl, W, tx, ty, tx + 1, ty + 1);
          if (!part.mesh || part.mesh.count < 3) miss.push(k);
          if (part.mesh) part.mesh.dispose();
        }
        W.obj[i] = 0;
        // uçurum artık ağın parçası (ikinci bir kaya kutusu yok), suya bakan köprü karosu korkuluklu
        const t0 = W.tile[i], tE = W.tile[i + 1], cnt = () => { const q = D3.objectsPart(gl, W, tx, ty, tx + 1, ty + 1), n = q.mesh ? q.mesh.count : 0; if (q.mesh) q.mesh.dispose(); return n; };
        W.tile[i] = T.GRASS; const flat = cnt();
        W.tile[i] = T.CLIFF;
        const top = D3.objectsPart(gl, W, tx, ty, tx + 1, ty + 1);
        const cliff = top.mesh ? top.mesh.bb[4] - W.groundZ(tx * TS + 8, ty * TS + 8) : 0;
        top.mesh?.dispose();
        W.tile[i] = T.BRIDGE; W.tile[i + 1] = T.WATER; const bridge = cnt();
        W.tile[i] = t0; W.tile[i + 1] = tE;
        W.obj[i] = o0; W.flags[i] = f0;
        // Tek karo için GPU'ya giden yükseklikler ve köşegen. Eski düz dörtgen bu testi geçemez.
        const hill = Object.create(W);
        hill.surfaceCorner = hill.groundCorner = (x, y) => 70 + (x - tx) * 6 + (y - ty) * 4;
        const geo = D3.terrainPart(gl, hill, tx, ty, 1, 1), verts = new Float32Array(32), idx = new Uint32Array(6);
        gl.bindBuffer(gl.ARRAY_BUFFER, geo.mesh.buf);
        gl.getBufferSubData(gl.ARRAY_BUFFER, 0, verts);
        gl.bindVertexArray(geo.mesh.vao);
        gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, idx);
        gl.bindVertexArray(null);
        const heights = [verts[1], verts[9], verts[17], verts[25]];
        geo.mesh.dispose(); gl.deleteTexture(geo.tex);
        const m1 = new D3.Mesh(256); D3.FURN.vat(m1, 0, 0);
        const m2 = new D3.Mesh(256); D3.FURN.bust(m2, 0, 0);
        const m3 = new D3.Mesh(256); D3.P3.car(m3, '#16161a');
        return { miss, heights, indices: [...idx], vat: m1.count, bust: m2.count, car: m3.count, flat, cliff, bridge };
      });
      t.eq(r.miss, [], 'her dış nesne türü 3B çizilir');
      t.eq(r.heights, [70, 76, 74, 80], 'zemin köşelerinin yüksekliği');
      t.eq(r.indices, [0, 3, 1, 0, 2, 3], 'yürüyüşle aynı köşegen');
      t.ok(r.vat > 0 && r.bust > 0 && r.car > 300, 'mayşe kazanı, büst ve otomobil modelleri', r);
      t.ok(r.flat === 0 && r.cliff < 10 && r.bridge > 0, 'uçurumda fazladan blok yok, köprü korkuluklu', r);
    });

    await t.step('otomobil 3B gövdesiyle çizilir, sürücüsü ön koltukta oturur', async () => {
      await p.evaluate(() => {
        const P = G.player, road = G.world.roads.filter(r => !r.spur && r.pts.length > 10).sort((a, b) => Math.hypot(a.pts[0][0] - P.x, a.pts[0][1] - P.y) - Math.hypot(b.pts[0][0] - P.x, b.pts[0][1] - P.y))[0];
        const w = G.motorize(new Wagon(road, 5, 1, false)); G.addEnt(w); window.CAR = w;
        w.max = 0; w.spd = 0;
        TH.goto(w.x + 30, w.y + 30);
      });
      await frames(4);
      const r = await p.evaluate(() => {
        const cap = D3.state.cap, car = cap.find(c => c.k === 'car'), drv = cap.find(c => c.k === 'h' && c.e === CAR && c.st && c.st.car);
        const out = { car: !!car, driver: !!drv, hasDriver: !!CAR.driver };
        CAR.remove = true; G.ents = G.ents.filter(e => e !== CAR);
        return out;
      });
      t.ok(r.car, 'otomobil sahnede', r);
      if (r.hasDriver) t.ok(r.driver, 'sürücü koltukta', r);
    });

    await t.step('toplanan ot 3B\'de hemen kaybolur, yeniden yeşerince görünür; kazı yeri parıldar', async () => {
      const r0 = await p.evaluate(() => {
        const W = G.world, P = G.player, open = (dx, dy) => { const tx = Math.floor(P.x / 16) + dx, ty = Math.floor(P.y / 16) + dy; return ty * WW + tx; };
        window.HI = open(2, 2); window.AI = open(-2, 2);
        window.H0 = [W.obj[HI], W.obj[AI]];
        W.obj[HI] = O.SAGE; W.obj[AI] = O.ARTIFACT; W.harvested.delete(HI); W.harvested.delete(AI);
        W.invalidateChunkAt((HI % WW) * 16, Math.floor(HI / WW) * 16); W.invalidateChunkAt((AI % WW) * 16, Math.floor(AI / WW) * 16);
        return true;
      });
      t.ok(r0, 'hazır');
      const has = () => p.evaluate(() => ({ herb: D3.state.scene.herbs.some(h => h[2] === HI), art: D3.state.scene.arts.some(a => a[2] === AI) }));
      await frames(3);
      const a = await has();
      t.ok(a.herb && a.art, 'ot ve kazı yeri sahnede', a);
      await p.evaluate(() => { G.world.harvested.set(HI, G.day + 3); });
      await frames(3);
      t.ok(!(await has()).herb, 'toplanan ot kayboldu');
      await p.evaluate(() => { G.clock += 1440 * 3; });
      await frames(3);
      t.ok((await has()).herb, 'günler geçince ot yeniden yeşerdi');
      await p.evaluate(() => { const W = G.world; W.obj[HI] = H0[0]; W.obj[AI] = H0[1]; W.invalidateChunkAt((HI % WW) * 16, Math.floor(HI / WW) * 16); W.invalidateChunkAt((AI % WW) * 16, Math.floor(AI / WW) * 16); });
    });

    await t.step('kışın karlı yerde zemin ve çamlar karla örtülür; mevsim dönünce sahne yenilenir', async () => {
      // karlı bir yer: kışın snowyTile olan, açık bir nokta
      const at = await p.evaluate(() => {
        const W = G.world, s0 = W.season;
        W.season = 3;
        let best = null;
        // yalnızca kışın karlanan yer (kalıcı kar karosu değil): çevresinin çoğu kışın karlı, yazın değil
        const sn = (x, y) => W.snowyTile(x, y) && W.tile[y * WW + x] !== T.SNOW && W.tile[y * WW + x] !== T.SNOWCLIFF && !isWaterT(W.tile[y * WW + x]);
        for (let k = 0; k < 6000 && !best; k++) { const tx = 40 + Math.floor(Math.random() * (WW - 80)), ty = 40 + Math.floor(Math.random() * (WH - 80)); if (sn(tx, ty) && !W.blocked(tx * 16 + 8, ty * 16 + 8, 4)) { let n = 0; for (let dy = -6; dy <= 6; dy++) for (let dx = -8; dx <= 8; dx++) if (sn(tx + dx, ty + dy)) n++; if (n > 190) best = [tx * 16 + 8, ty * 16 + 8]; } }
        W.season = s0;
        if (best) TH.goto(best[0], best[1]);
        return best;
      });
      t.ok(!!at, 'kışın karlı bir yer bulundu');
      await frames(4);
      const spring = await look();
      await p.evaluate(() => { window.TR0 = D3.stream.terr; G.world.setSeason(3); });
      await frames(2); await t.sleep(700); await frames(3);
      const winter = await look(), rb = await p.evaluate(() => D3.stream.terr !== TR0);
      t.ok(rb, 'zemin dokusu mevsimle yeniden kuruldu');
      t.ok(winter.mean > spring.mean + 25, 'kar zemini aydınlattı', { spring: spring.mean, winter: winter.mean });
      await p.evaluate(() => { G.world.setSeason(0); });
      await frames(2); await t.sleep(700); await frames(2);
    });

    await t.step('elektrik telleri: direğin traversi tellere dik, teller sahnede tek çizgi ağı', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, P = G.player, tx = Math.floor(P.x / 16), ty = Math.floor(P.y / 16) - 3;
        window.W0 = W.wires; window.PO = [W.obj[ty * WW + tx - 4], W.obj[ty * WW + tx + 4]];
        W.obj[ty * WW + tx - 4] = O.UPOLE; W.obj[ty * WW + tx + 4] = O.UPOLE;
        W.wires = Object.assign({}, W.wires || {}, { __t: [[(tx - 4) * 16 + 8, ty * 16 + 8, (tx + 4) * 16 + 8, ty * 16 + 8]] });
        W.invalidateChunkAt((tx - 4) * 16, ty * 16); W.invalidateChunkAt((tx + 4) * 16, ty * 16);
        window.PT = [tx, ty];
        return D3.poleDir(W, tx - 4, ty);
      });
      t.ok(Math.abs(r[0]) < 0.01 && Math.abs(Math.abs(r[1]) - 1) < 0.01, 'doğu-batı telinde travers kuzey-güney', r);
      await frames(3);
      const l = await p.evaluate(() => { const L = D3.state.scene.lines; return L ? L.count : 0; });
      t.ok(l >= 40, 'teller çizgi ağında', l);
      await p.evaluate(() => { const W = G.world, [tx, ty] = PT; W.obj[ty * WW + tx - 4] = PO[0]; W.obj[ty * WW + tx + 4] = PO[1]; W.wires = W0; W.invalidateChunkAt((tx - 4) * 16, ty * 16); W.invalidateChunkAt((tx + 4) * 16, ty * 16); });
      await frames(2);
    });

    await t.step('bina içi ve otelin üst katı: kesit, iç duvarlar, oda kapıları, kilitli odaların örtüsü; alt kattakiler gizli', async () => {
      await p.evaluate(() => {
        window.HB = G.world.buildings.find(x => x.type === 'hotel' && x.town === 'harlow' && isHotel2(x));
        TH.inside(HB);
      });
      await frames(6);
      const r0 = await p.evaluate(() => { const q = D3.state.scene.bparts.get(HB.id); return { cut: q && q.cut, iw: q && (q.iw || 0), inside: G.insideB === HB }; });
      t.ok(r0.inside && r0.cut, 'içerideyken bina kesitlenir', r0);
      t.eq(r0.iw, 0, 'otelin zemin katında iç duvar yok');
      await p.evaluate(() => { const P = G.player; G.setFloor(HB, 1); TH.goto((HB.x + 4.5) * 16, (HB.y + 4) * 16); P.ang = -Math.PI / 2; });
      // Kamera yüksekliği geçen süreye göre yumuşar. Dört karede üst kata ulaşmayabilir.
      await p.waitForFunction(() => Math.abs(D3.state.camZ - STAIR.H) < 0.5, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const q = D3.state.scene.bparts.get(HB.id), s = HB.staffNpc;
        return { cut: q.cut, iw: q.iw || 0, shut: q.shut || 0, floor: HB.floor, staff: !!s, staffCap: !!s && D3.state.cap.some(c => c.e === s), staffHid: !!s && G.floorHid(s) };
      });
      t.eq(r.floor, 1, 'üst kattayız');
      t.ok(r.cut, 'üst katta da kesit', r);
      // üst kat yukarıda (döşeme STAIR.H yüksekliğinde): kamera, kesit ve oyuncunun çevresindeki delik onunla
      const z = await p.evaluate(() => { const q = D3.state.scene.bparts.get(HB.id), S = D3.state; return { H: STAIR.H, upper: q.upper || 0, cutH: q.cutH, camZ: S.camZ, hole: S.view.hole.p[1] }; });
      t.ok(z.upper === 1 && Math.abs(z.camZ - z.H) < 0.5 && Math.abs(z.cutH - (6 + z.H)) < 0.5 && Math.abs(z.hole - (13 + z.H)) < 0.5, 'üst kat yukarıda çizilir, kamera ve kesit üst katın hizasında', z);
      t.ok(r.iw >= 20, 'oda duvarları kuruldu', r);
      t.eq(r.shut, 6, 'kiralanmamış dört odanın üstü örtülü (arka odalarda arka duvar şeridiyle)');
      if (r.staffHid) t.ok(!r.staffCap, 'alt kattaki görevli çizilmez', r);
      const l = await look();
      t.ok(l.sd > 8, 'üst kat ayrıntılı çizilir', l);
      await p.evaluate(() => { G.setFloor(HB, 0); });
      await frames(3);
      t.eq(await p.evaluate(() => D3.state.scene.bparts.get(HB.id).iw || 0), 0, 'aşağı inince zemin katın parçası');
      // merdiven kolunun alt yarısında (zemin kat): oyuncu ve kamera rampanın yüksekliğinde
      await p.evaluate(() => { const P = G.player; TH.goto(HB.x * 16 + 25.5, HB.y * 16 + 56); P.ang = -Math.PI / 2; });
      await p.waitForFunction(() => Math.abs(D3.state.camZ - G.floorZ(G.player.x, G.player.y)) < 0.5, null, { timeout: 30000 });
      const m = await p.evaluate(() => { const P = G.player, S = D3.state, q = S.scene.bparts.get(HB.id); return { floor: HB.floor || 0, fz: G.floorZ(P.x, P.y), camZ: S.camZ, upper: q.upper || 0 }; });
      t.ok(m.floor === 0 && m.fz > 3 && m.fz < 10 && Math.abs(m.camZ - m.fz) < 0.5 && !m.upper, 'merdivende oyuncuyla kamera yükselir (zemin kat çizimi)', m);
      await p.evaluate(() => { TH.inside(HB); });
    });

    await t.step('taşınan yük elde ya da omuzda: sandık önde göğüs hizasında, ceset omuzda, eyerdeki yük atın sırtında, bırakılan sandık yerde', async () => {
      await p.evaluate(() => { TH.goto(HOME[0], HOME[1]); G.player.ang = 0; });
      const r = await p.evaluate(async () => {
        const P = G.player, S = D3.state;
        const fr = async (n) => { const f0 = S.frames; while (S.frames < f0 + n) await new Promise(r => requestAnimationFrame(r)); };
        const at = (it) => S.loads.find(l => l.it === it);
        const fwd = (l) => (l.x - P.x) * Math.cos(P.ang) + (l.y - P.y) * Math.sin(P.ang);
        // sandık: kaldırırken yerden yükselir (kalkış yarı yolda tutulur), taşırken önde göğüs hizasında
        const c = new Crate(P.x + 12, P.y, 'dry'); G.addEnt(c); G.pickUp(c);
        const lt = Juice.liftTick; Juice.liftTick = () => {};
        P.lift.t = Juice.LIFT_T * 0.6; await fr(2);
        const mid = at(c) && at(c).h;
        P.lift = null; Juice.liftTick = lt; await fr(2);
        const L = at(c), held = L && { h: L.h, fwd: fwd(L), by: L.by === P };
        // ceset omuzda (çizimin kökü: omuzdan sarkan bedenin ayak çerçevesi)
        G.dropCarry(true); P.lower = null;
        const n = new NPC(P.x + 12, P.y, 'bandit', {}); G.addEnt(n); n.dead = true; n.hp = 0; G.pickUp(n); P.lift = null; await fr(2);
        const Bd = at(n), body = Bd && { h: Bd.h, by: Bd.by === P };
        // eyerdeki yük atın sırtında
        G.dropCarry(true); P.lower = null;
        const h = G.horse; h.dead = false; h.x = P.x + 40; h.y = P.y + 30; const c2 = new Crate(0, 0, 'drink'); h.load = [c2]; await fr(2);
        const H = at(c2), horse = H && { h: H.h, by: H.by === h };
        h.load = [];
        // bırakılan sandık yerde, 3B
        const G1 = at(c), ground = G1 && { h: G1.h, by: G1.by };
        return { mid, held, body, horse, ground };
      });
      t.ok(r.held && r.held.by && r.held.h > 10 && r.held.h < 18 && r.held.fwd > 3, 'sandık önde, göğüs hizasında (yerde sürüklenmez)', r);
      t.ok(r.mid > 1 && r.mid < r.held.h, 'kaldırırken yerden yükselir', r);
      t.ok(r.body && r.body.by && r.body.h > 9, 'ceset omuzda', r);
      t.ok(r.horse && r.horse.by && r.horse.h > 24, 'eyerdeki yük atın sırtında', r);
      t.ok(r.ground && !r.ground.by && r.ground.h < 6, 'bırakılan sandık yerde, 3B', r);
      await p.evaluate(() => { G.ents = G.ents.filter(e => e.kind !== 'crate' && !(e.kind === 'npc' && e.dead)); });
    });

    await t.step('yük arabasının kasasındaki post, leş ve ceset kasada; kamp 3B model, ateşi kurulduğu anda ışık verir (gece)', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player, S = D3.state;
        const fr = async (n) => { const f0 = S.frames; while (S.frames < f0 + n) await new Promise(r => requestAnimationFrame(r)); };
        const o = TH.openSpot(HOME[0], HOME[1], 70); TH.goto(o[0], o[1]);
        // kasada: sandık, post, leş, ceset
        if (G.myWagon) { G.myWagon.remove = true; G.myWagon = null; }
        const w = G.spawnMyWagon(o[0] + 40, o[1] + 30, 0, ['dry']);
        const pelt = new Pelt(0, 0, 'wolf_pelt', 1), deer = new Animal(0, 0, 'deer'); deer.dead = true; deer.state = 'dead'; deer.hp = 0;
        const body = new NPC(0, 0, 'bandit', {}); body.dead = true; body.hp = 0; body.state = 'dead';
        w.load = [pelt, deer, body];
        await fr(2);
        const at = (it) => S.loads.find(l => l.it === it), bed = (it) => { const l = at(it); return l && { h: l.h, by: l.by === w, d: Math.hypot(l.x - w.bx, l.y - w.by) }; };
        const wag = { pelt: bed(pelt), deer: bed(deer), body: bed(body) };
        w.remove = true; G.myWagon = null;
        // gece kamp kurulur
        G.clock = Math.floor(G.clock / 1440) * 1440 + 23 * 60;
        if (!P.has('bedroll')) P.addItem('bedroll', 1, true);
        for (const e of G.ents) if (e.hostile) e.remove = true;
        G.law.level = 0; if (G.camp) G.packCamp();
        G.setupCamp(); UI.closeAll();
        // çiziciye giden ışıklar
        const R = D3.renderer, rd = R.render; let Ls = [], ox = 0, oz = 0;
        R.render = function (sc, view, act, lights, ...q) { Ls = lights.slice(); ox = sc.OX; oz = sc.OZ; return rd.call(this, sc, view, act, lights, ...q); };
        await fr(2);
        R.render = rd;
        const C = G.camp, L = C && Ls.find(l => Math.abs(l.p[0] + ox - C.x) < 1 && Math.abs(l.p[2] + oz - C.y) < 1);
        const out = { wag, camp: !!C, light: L && { r: L.r, k: L.k }, mesh: S.meshes.has('campsite') };
        G.packCamp(); G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
        return out;
      });
      for (const k of ['pelt', 'deer', 'body']) t.ok(r.wag[k] && r.wag[k].by && r.wag[k].h > 12 && r.wag[k].d < WAGON_HL_T, k + ' kasada (yerde değil)', r.wag);
      t.ok(r.camp && r.mesh, 'kamp 3B model', r);
      t.ok(r.light && r.light.k > 1 && r.light.r > 80, 'kamp ateşi gece ışık verir', r);
    });

    await t.step('menüde Esc menüyü kapatır, duraklat menüsü açılmaz; fare kilidi Esc bırakılınca geri gelir; oynarken kilit düşerse duraklatılır', async () => {
      // başsız tarayıcı fareyi kilitlemez: kilit isteği ve bırakma taklit edilir (pointerlockchange olayıyla)
      await p.evaluate(() => {
        const c = G.canvas, F = window.FAKELOCK = { el: null, req: 0, rq: c.requestPointerLock, ex: document.exitPointerLock };
        const fire = () => document.dispatchEvent(new Event('pointerlockchange'));
        Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => F.el });
        c.requestPointerLock = () => { F.req++; F.el = c; setTimeout(fire, 0); };
        document.exitPointerLock = () => { F.el = null; setTimeout(fire, 0); };
        F.fire = fire;
        UI.closeAll(); TH.goto(HOME[0], HOME[1]);
        F.el = c; fire();
      });
      await frames(2);
      const r0 = await p.evaluate(() => { UI.openShop('general', 'Mağaza'); return { look: D3.state.look }; });
      await frames(3);
      const inMenu = await p.evaluate(() => ({ look: D3.state.look, pl: !!FAKELOCK.el, stack: UI.stack.length, req: FAKELOCK.req }));
      await p.keyboard.down('Escape');
      await frames(3);
      const down = await p.evaluate(() => ({ stack: UI.stack.length, req: FAKELOCK.req, paused: document.body.classList.contains('paused') }));
      await p.keyboard.up('Escape');
      await t.sleep(300);
      await frames(3);
      const up = await p.evaluate(() => ({ stack: UI.stack.length, req: FAKELOCK.req, look: D3.state.look, paused: document.body.classList.contains('paused') }));
      // oynarken kilit düşerse (tarayıcıda Esc) birkaç kare sonra duraklat menüsü açılır
      await t.sleep(600);
      await p.evaluate(() => { FAKELOCK.el = null; FAKELOCK.fire(); });
      await frames(7);
      const lost = await p.evaluate(() => ({ paused: document.body.classList.contains('paused'), stack: UI.stack.length }));
      await p.evaluate(() => {
        const F = FAKELOCK; UI.closeAll();
        delete document.pointerLockElement; G.canvas.requestPointerLock = F.rq; document.exitPointerLock = F.ex;
      });
      t.ok(r0.look && !inMenu.look && !inMenu.pl && inMenu.stack === 1, 'menü açılınca kilit bırakıldı', { r0, inMenu });
      t.ok(down.stack === 0 && !down.paused, 'Esc menüyü kapattı, duraklat menüsü açılmadı', down);
      t.eq(down.req, inMenu.req, 'Esc basılıyken kilit istenmedi');
      t.ok(up.req === inMenu.req + 1 && up.look && up.stack === 0 && !up.paused, 'Esc bırakılınca kilit geri geldi, duraklatılmadı', up);
      t.ok(lost.paused && lost.stack === 1, 'oynarken kilit düşünce duraklat menüsü açıldı', lost);
    });

    await t.step('kapı kanadı: açık dükkânda içe açık, kapanınca kasada kapalı (döner); kilitli ev ve içine girilmeyen yapı kapalı', async () => {
      const r = await p.evaluate(async () => {
        const S = D3.state, W = G.world;
        const fr = async (n) => { const f0 = S.frames; while (S.frames < f0 + n) await new Promise(r => requestAnimationFrame(r)); };
        const day = (h) => { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; };
        const T = W.towns.slice().sort((a, b) => Math.hypot(a.cx - HOME[0], a.cy - HOME[1]) - Math.hypot(b.cx - HOME[0], b.cy - HOME[1]))[0];
        const shop = T.buildings.find(b => b.type === 'general' && b.enter && !b.shut) || T.buildings.find(b => ['butcher', 'tailor', 'barber', 'bank'].includes(b.type) && b.enter && !b.shut);
        const house = T.buildings.find(b => b !== shop && !b.shut && b.def && b.def.lock && b.type !== 'saloon');
        UI.closeAll(); day(13);
        TH.goto(shop.door.x, shop.door.y + 46); G.player.ang = -Math.PI / 2;
        await fr(4);
        const part = S.scene.bparts.get(shop.id), hp = house && S.scene.bparts.get(house.id);
        const open = { leaf: !!(part && part.leaf), want: G.doorOpen(shop), k: S.leafK.get(shop) };
        // dükkânı sahibi kapatır ve açar (js/systems.js isOpen): akşam çıkarken kilitler, sabah gelince açar; burada yalnızca
        // kanadın dönüşü sınanır, sahibinin yürüyüşü beklenmez
        day(23.5); shop.kOpen = false; await fr(1);
        const want = G.doorOpen(shop), mid = S.leafK.get(shop);
        await fr(5);
        const closed = { want, mid, k: S.leafK.get(shop) };
        day(13); shop.kOpen = true; await fr(5);
        const again = S.leafK.get(shop);
        let hk = null;
        if (house) { TH.goto(house.door.x, house.door.y + 46); await fr(4); const q = S.scene.bparts.get(house.id); hk = { leaf: !!(q && q.leaf), k: S.leafK.get(house), known: !!q, want: G.doorOpen(house) }; }
        return { type: shop.type, open, closed, again, house: hk };
      });
      t.ok(r.open.leaf && r.open.want && r.open.k === 1, 'açık dükkânın kapısı açık', r);
      t.ok(!r.closed.want && r.closed.mid < 1 && r.closed.k === 0, 'kapanınca kanat döner ve kasada kapalı kalır', r);
      t.eq(r.again, 1, 'açılınca yeniden açık');
      if (r.house && r.house.known) t.ok(r.house.leaf && !r.house.want && r.house.k === 0, 'kilitli ev kapalı', r.house);
    });

    await t.step('ıslıkla çağrılan at otlamaz: gelirken yürür (bacaklar oynar), varınca yeniden otlayabilir', async () => {
      const r = await p.evaluate(async () => {
        const S = D3.state, P = G.player, h = G.horse;
        const fr = async (n) => { const f0 = S.frames; while (S.frames < f0 + n) await new Promise(r => requestAnimationFrame(r)); };
        const o = TH.openSpot(HOME[0], HOME[1], 90); TH.goto(o[0], o[1]);
        h.dead = false; if (P.riding) P.dismount(); h.rider = null;
        h.x = o[0] + 160; h.y = o[1]; h.spd = 0; h.state = 'idle'; h.graze = true; h.t = 5;
        G._whistleT = -99; G.whistle();
        await fr(2);
        const cap = S.cap.find(c => c.k === 'horse' && c.e === h);
        return { state: h.state, graze: h.graze, st: cap && { graze: !!cap.st.graze, mv: cap.st.mv } };
      });
      t.eq(r.state, 'come', 'at çağrıldı');
      t.ok(!r.graze && r.st && !r.st.graze && r.st.mv > 0.05, 'gelirken otlama duruşunda değil, yürüyor', r);
    });

    await t.step('çömelme: ayaklar yerde (ters kinematik), çömelerek yürürken ayak kalkıp basar, ayağa kalkış yumuşak', async () => {
      const r = await p.evaluate(async () => {
        const S = D3.state, P = G.player, { POSE, legIK } = D3;
        const fr = async (n) => { const f0 = S.frames; while (S.frames < f0 + n) await new Promise(r => requestAnimationFrame(r)); };
        // ileri kinematik: kalçadan ayağa (uyluk 4,2, baldır 5,2)
        const foot = (p, th, kn) => { const hy = 9.4 + p.t[1][1], hx = p.t[1][0]; const kx = hx + 4.2 * Math.sin(th), ky = hy - 4.2 * Math.cos(th); return [kx + 5.2 * Math.sin(th + kn), ky - 5.2 * Math.cos(th + kn)]; };
        const ik = legIK(1.5, 5.3), fk = [4.2 * Math.sin(ik[0]) + 5.2 * Math.sin(ik[0] + ik[1]), 4.2 * Math.cos(ik[0]) + 5.2 * Math.cos(ik[0] + ik[1])];
        const still = POSE.crouch(0, 0, 0, 0), fs = foot(still, still[8][2], still[9][2]);
        let minY = 9, maxY = -9, stanceMax = 0, lowHip = 9;
        for (let k = 0; k < 16; k++) {
          const w = k / 16 * Math.PI * 2, q = POSE.crouch(0, 0, w, 0.7), f = foot(q, q[8][2], q[9][2]);
          minY = Math.min(minY, f[1]); maxY = Math.max(maxY, f[1]); if (Math.cos(w) < -0.2) stanceMax = Math.max(stanceMax, f[1]);
          lowHip = Math.min(lowHip, 9.4 + q.t[1][1]);
        }
        // geçiş: çömelince oyuncunun katsayısı (ActorMotion, oyun zamanında ~0,22 sn) 1'e, kalkınca 0'a gider.
        // Işınlanma hareket izini sıfırlar: çömelme ondan sonraki karede başlar
        const ck = () => { const m = ActorMotion.tracks.get(P); return m && m.human ? m.human.crouch : -1; };
        const span = async (s) => { const t0 = G.t; while (G.t < t0 + s) await new Promise(r => requestAnimationFrame(r)); await fr(1); };
        const o = TH.openSpot(HOME[0], HOME[1], 60); TH.goto(o[0], o[1]); UI.closeAll(); await fr(2);
        P.crouch = true; await fr(1); const k1 = ck(); await span(0.35); const k2 = ck();
        P.crouch = false; await span(0.35); const k3 = ck();
        return { fk, still: fs, minY, maxY, stanceMax, lowHip, k1, k2, k3 };
      });
      t.ok(Math.abs(r.fk[0] - 1.5) < 0.02 && Math.abs(r.fk[1] - 5.3) < 0.02, 'ters kinematik ayağı hedefe koyar', r.fk);
      t.ok(Math.abs(r.still[1]) < 0.05, 'çömelmiş dururken ayak yerde', r.still);
      t.ok(r.minY > -0.05 && r.maxY > 0.6 && r.stanceMax < 0.05, 'çömelerek yürürken ayak yere girmez, adımda kalkar, basan ayak yerde', r);
      t.ok(r.lowHip < 6, 'kalça alçak', r);
      t.ok(r.k1 > 0 && r.k1 < 1 && r.k2 === 1 && r.k3 === 0, 'çömelip kalkarken yumuşak geçiş', r);
    });

    await t.step('dürbün, harita ve ölüm ekranı 3B\'de hatasız', async () => {
      await p.evaluate(() => { TH.goto(HOME[0], HOME[1]); });
      await frames(3);
      // dürbün: dünya 3B çizilmeye devam eder, dürbün katmanı üstüne çizilir
      await p.evaluate(() => { G.toggleBinoc(); });
      const f0 = await p.evaluate(() => D3.state.frames);
      await frames(3);
      const b = await p.evaluate(() => ({ on: !!G.binoc, f: D3.state.frames }));
      t.ok(b.on && b.f >= f0 + 2, 'dürbünle bakarken 3B çizilir', { f0, b });
      await p.evaluate(() => { G.binocOff(); });
      // harita: bütün ekranı kapatır, altındaki dünya çizilmez; kapanınca 3B sürer
      await p.evaluate(() => { UI.openMap(); });
      await frames(2);
      const m0 = await p.evaluate(() => ({ shown: UI.mapShown(), f: D3.state.frames }));
      await frames(4);
      const m1 = await p.evaluate(() => D3.state.frames);
      t.ok(m0.shown && m1 === m0.f, 'harita açıkken dünya çizilmez', { m0, m1 });
      await p.evaluate(() => { UI.closeAll(); });
      await frames(3);
      t.ok(await p.evaluate((f) => D3.state.frames > f, m1), 'harita kapanınca 3B sürer');
      // ölüm: ölüm ekranı açılırken dünya 3B çizilmeye devam eder
      await p.evaluate(() => { G.godMode = false; const P = G.player; P.hurt(P.hp + 999, 'test'); });
      const d0 = await p.evaluate(() => ({ st: G.state, f: D3.state.frames }));
      await p.waitForFunction(() => !!document.querySelector('.deathscreen'), null, { timeout: 30000 });
      await frames(2);
      const d1 = await p.evaluate(() => D3.state.frames);
      t.eq(d0.st, 'dead', 'oyuncu öldü');
      t.ok(d1 >= d0.f + 2, 'ölüm ekranında 3B çizilir', { d0, d1 });
      t.ok(await p.evaluate(() => D3.state.ok), '3B çizim açık kaldı');
    });

    await t.step('kayıt yüklenince sahne yeni dünyayla baştan kurulur', async () => {
      await p.evaluate(async () => {
        UI.closeAll();
        const P = G.player; G.state = 'play'; P.hp = P.maxHp;
        TH.goto(HOME[0], HOME[1]);
        G.saveGame(true);
        window.OW = G.world;
        await G.loadGame(G.slot, 'auto');
        UI.closeAll();
      });
      await frames(6);
      const r = await p.evaluate(() => ({ newWorld: G.world !== OW, sw: D3.stream.world === G.world, bld: D3.state.scene.bparts.size, ok: D3.state.ok, st: G.state }));
      t.ok(r.newWorld && r.sw, 'sahne yeni dünyaya bağlı', r);
      t.ok(r.bld > 3, 'yeni dünyanın binaları kuruldu', r);
      t.eq(r.st, 'play', 'oyun sürüyor');
    });

    await t.step('Melez\'e dönünce 3B çizim durur', async () => {
      await p.evaluate(() => { window.__hySoft = true; G.settings.gfx = 0; G.applySettings(); });
      await frames(3);
      const f0 = await p.evaluate(() => D3.state.frames);
      await frames(4);
      const r = await p.evaluate(() => ({ f: D3.state.frames, hy: G.hy, ds: G.ds, hf: HY.stat.frames }));
      t.eq(r.f, f0, '3B kare çizilmiyor');
      t.ok(r.hy && r.ds === 2 && r.hf > 0, 'melez çiziyor', r);
      t.eq(warns, [], '3B uyarısı yok');
    });
  },
};
