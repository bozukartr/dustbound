'use strict';
/* 3B çizimde yeraltı (js/underground.js, js/view3d.js belowSync): galeri yüzeydeki tepenin karoları üstüne kurulur.
   Aşağıdayken yalnız o katın parçası çizilir (tepe, ağaçlar ve zemin çizilmez, karakterin üstüne binmez); alt kata inince
   ve çıkınca eski kat bir kare bile görünmez, yamaç olduğu gibi yerindedir. Madende alınmış kayıt açılıp çıkılınca da
   tepe yüksekliğiyle ve kendi zeminiyle görünür. Kameraya bakan duvar alçalır, önündeki direk gizlenir. */
module.exports = {
  name: 'Yeraltı 3B · galeri, alt kat, çıkışta temiz yamaç, kayıt',
  timeout: 400000,
  async run(t) {
    const p = await t.newGame({ gfx: 2, init: () => { window.__d3Soft = true; } });
    const warns = [];
    p.on('console', (m) => { if (m.type() === 'warning' && /3B/.test(m.text())) warns.push(m.text()); });
    const frames = (n) => p.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const HILL = [-7, -9];   // girişin ardındaki tepeden bir nokta (karo, girişe göre)
    await p.evaluate(() => {
      G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings();
      UI.fade = (fn) => fn(); UI.info = () => {};
      G.player.addItem('lantern', 1, true);
      G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0, fogI: 0 };
      window.UG3 = {};
      UG3.b = G.world.buildings.find(b => b.type === 'mineentrance' && !b.cave);
      UG3.out = () => { G.clock = Math.floor(G.clock / 1440) * 1440 + 720; TH.goto(UG3.b.door.x, UG3.b.door.y + 14); TH.clearNpcs(); D3.state.yaw = 0; };
      UG3.see = () => { const S = D3.state.scene; return { n: S.parts.length, ground: S.parts.filter(q => q.ground).length, others: S.parts.filter(q => q.b !== UG3.b).length, depth: S.bparts.get(UG3.b.id)?.depth === (UG3.b.depth || null), level: UG3.b.depth ? UG3.b.depth.level : -1 }; };
      UG3.use = (ch) => {
        const s = UG3.b.depth.spots.find(v => v.ch === ch);
        for (const [dx, dy] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) if (UG3.b.depth.rows[s.y + dy]?.[s.x + dx] === '.') { TH.goto((UG3.b.x + s.x + dx) * 16 + 8, (UG3.b.y + s.y + dy) * 16 + 8); break; }
        G.findInteraction().actions[0].fn();
      };
      // görüntünün üst yarısı (yamaç) 32×18 hücrelik ortalamalarla
      UG3.eye = () => {
        const W = G.canvas.width, H = G.canvas.height >> 1, c = G.ctx.getImageData(0, 0, W, H).data, o = [];
        for (let y = 0; y < 18; y++) for (let x = 0; x < 32; x++) {
          const q = [0, 0, 0]; let n = 0;
          for (let j = Math.floor(y * H / 18); j < Math.floor((y + 1) * H / 18); j += 2) for (let i = Math.floor(x * W / 32); i < Math.floor((x + 1) * W / 32); i += 2) { const k = (j * W + i) * 4; q[0] += c[k]; q[1] += c[k + 1]; q[2] += c[k + 2]; n++; }
          o.push(...q.map(v => v / n));
        }
        return o;
      };
      // haritanın bu yöresi (radar ve harita resmi oyun sürerken pişer): piksellerin toplamı
      UG3.map = () => { const j = G.world.mapRegion(UG3.at[0] - 16, UG3.at[1] - 20, 40, 32, 1); let r, h = 0; do r = j.next(); while (!r.done); for (const v of r.value.data) h = (Math.imul(h, 31) + v) | 0; return h; };
      UG3.at = [UG3.b.x, UG3.b.y];
      UG3.out();
    });
    const settle = async () => { for (let i = 0; i < 60; i++) { await frames(3); if (await p.evaluate(() => { const S = D3.state.scene; return S && S.bparts.has(UG3.b.id) && S.parts.length > 20; })) break; } await frames(12); };
    const see = () => p.evaluate(() => UG3.see()), eye = () => p.evaluate(() => UG3.eye());
    const hill = () => p.evaluate(([x, y]) => [G.world.groundZ((UG3.b.x + x) * 16, (UG3.b.y + y) * 16), G.world.surfaceCorner(UG3.b.x + x, UG3.b.y + y)], HILL);
    const diff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
    let before, H0;
    await settle();

    await t.step('madene inince yalnız galeri çizilir: tepe, zemin ve ağaçlar yok; taban düz', async () => {
      before = await eye(); H0 = await hill();
      await p.evaluate(() => { UG3.land = D3.state.scene.parts.find(q => q.ground); UG3.m0 = UG3.map(); });
      t.ok(H0[0] > 15, 'girişin ardında tepe var: ' + H0);
      await p.evaluate(([x, y]) => { UG3.hz = [(UG3.b.x + x) * 16, (UG3.b.y + y) * 16]; Underground.enter(G, UG3.b); }, HILL);
      await frames(2);
      const s = await see(), z = await p.evaluate(() => [G.world.groundZ(...UG3.hz), G.world.surfaceCorner(UG3.hz[0] / 16, UG3.hz[1] / 16)]);
      t.ok(s.n === 1 && s.ground === 0 && s.others === 0 && s.depth && s.level === 0, 'ilk karede yalnız galeri: ' + JSON.stringify(s));
      t.ok(await p.evaluate(() => UG3.map() === UG3.m0), 'harita yüzeyi gösterir, galeri haritaya pişmez');
      t.eq(z[0], 0, 'galerinin tabanı düz'); t.near(z[1], H0[1], 0.01, 'üstteki tepenin yüksekliği saklı');
    });

    await t.step('alt kata inince ilk karede o katın parçası; yeraltında bölge adı çıkmaz', async () => {
      const ttl = await p.evaluate(() => { let n = 0; const o = UI.locationTitle; UI.locationTitle = () => { n++; }; const r = G.curRegion; G.curRegion = 'x'; G.discoverUpdate(); G.curRegion = r; UI.locationTitle = o; return n; });
      t.eq(ttl, 0, 'yeraltında yer adı bildirilmez');
      await p.evaluate(() => { UG3.use('D'); });
      await frames(2);
      let s = await see();
      t.ok(s.n === 1 && s.depth && s.level === 1, 'alt kat: ' + JSON.stringify(s));
      await p.evaluate(() => { UG3.use('L'); });
      await frames(2);
      s = await see();
      t.ok(s.n === 1 && s.depth && s.level === 0, 'üst kat: ' + JSON.stringify(s));
    });

    await t.step('çıkınca ilk karede yamaç yerinde: madenin içi dışarıdan görünmez', async () => {
      await p.evaluate(() => { UG3.use('L'); UG3.out(); });
      await frames(2);
      const s = await see(), H = await hill(), same = await p.evaluate(() => D3.state.scene.parts.find(q => q.ground)?.tex === UG3.land.tex);
      t.ok(!!s.ground && s.depth && s.level === -1 && s.n > 20, 'yüzey hemen çizilir: ' + JSON.stringify(s));
      t.near(H[0], H0[0], 0.01, 'tepe aynı yükseklikte');
      t.ok(same, 'zemin girişten önceki zemin: maden karoları yamaca hiç işlenmez');
      await frames(16);   // kamera yerine oturur
      const d = diff(before, await eye());
      t.ok(d < 9, 'görüntü girişten önceki gibi (ortalama fark ' + d.toFixed(1) + ')');
    });

    await t.step('madende alınan kayıt açılıp çıkılınca tepe ve zemini yerinde', async () => {
      await p.evaluate(async () => { Underground.enter(G, UG3.b); G.saveGame(true); if (!await G.loadGame(G.slot, 'auto')) throw Error('kayıt açılmadı'); UG3.b = G.world.buildings[UG3.b.id]; G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0, fogI: 0 }; });
      for (let i = 0; i < 40; i++) { await frames(3); if (await p.evaluate(() => { const S = D3.state.scene; return S && S.bparts.has(UG3.b.id) && UG3.see().depth; })) break; }
      const s = await see();
      t.ok(s.level === 0 && s.n === 1 && s.depth, 'kayıt galeride açılır: ' + JSON.stringify(s));
      await p.evaluate(() => { UG3.use('L'); UG3.out(); });
      await settle();
      const H = await hill(), d = diff(before, await eye());
      t.near(H[0], H0[0], 0.01, 'tepenin yüksekliği aynı');
      t.ok(d < 9, 'yamaç girişten önceki gibi (' + d.toFixed(1) + ')');
    });
    t.ok(!warns.length, '3B uyarısı yok: ' + warns.join(' | '));
  },
};
