/* Yanan binanın görünüşü (js/burning.js): yanık yayılır, camlar sırayla patlar, kapı yanar, çatı çöker; kurtulan evin isi silinir */
module.exports = {
  name: 'Yanan bina (3B): yanığın yayılması, patlayan cam, çöken çatı, kurtulan evin isi', timeout: 240000,
  async run(t) {
    const p = await t.newGame({ gfx: 2, init: () => { window.__d3Soft = true; } }); const err = []; p.on('pageerror', e => err.push(e.message));
    await p.evaluate(() => {
      G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings(); UI.closeAll();
      G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0.1, fogI: 0 }; TH.town('dustcreek');
      window.YB = {
        T: G.world.towns.find(q => q.id === 'dustcreek'),
        go(i) { const L = this.T.buildings.filter(b => b.type === 'house' && !b.shut && !b.burnt && !b.soot && !G.devProtected(b) && G.fireLayout(this.T, b)); this.b = L[i % L.length]; this.q = G.frontAt(this.b, 30, 44); this.run(20); G.fireStart(this.T, this.b); this.run(3); return !!G._fireS; },
        run(n, d, h) { const S = G._fireS; G.clock = Math.floor(G.clock / 1440) * 1440 + 12 * 60; for (let k = 0; k < n; k++) { if (S && d !== undefined && !S.end) { S.f.d = d; S.f.h = h; } G.player.x = this.q[0]; G.player.y = this.q[1]; G.player.hp = G.player.maxHp; G.update(1 / 20); } },
        part() { return D3.state.scene && [...D3.state.scene.bparts.values()].find(q => q.b === this.b); },
      };
    });
    await p.waitForTimeout(1500);

    await t.step('Yanık hasarla büyür, geri küçülmez; ocaklar tutuştuğu pencereden yayılır, camlar patlar, kapı yanar', async () => {
      const r = await p.evaluate(() => {
        const o = { on: YB.go(0) }, S = G._fireS, v = S.v, n = () => v.L.filter(s => s.on).length; o.R = []; o.n = []; for (const d of [0.05, 0.2, 0.45, 0.7, 0.92]) { YB.run(30, d, 0.9); o.R.push(v.r); o.n.push(n()); } o.all = v.L.length; o.win = v.L.filter(s => s.t === 'win').length; o.pops = S.pops; o.leaf = Burn.leaf(G, YB.b); o.sag = v.sag;
        const near = v.L.filter(s => s.t === 'win').sort((a, b) => a.r - b.r)[0]; o.first = near.r < 10; let li = 0; G.lampsIn(e => { if (e.c) li++; }); o.li = li; o.bits = Burn.bits(G, new D3.BitBuffer(2200), 0, 0, 0); return o;
      });
      t.ok(r.on && r.R.every((x, i) => !i || x > r.R[i - 1]) && r.n.every((x, i) => !i || x >= r.n[i - 1]), JSON.stringify(r)); t.ok(r.n[0] < r.all * 0.35 && r.n[4] === r.all, JSON.stringify(r));
      t.ok(r.first && r.pops >= 1 && r.pops <= r.win && r.leaf === 2 && r.sag > 0.05, JSON.stringify(r)); t.ok(r.li === 2 && r.bits > 60 && r.bits < 400, JSON.stringify(r));
    });

    await t.step('Çizim: parçanın yanığı ekran kartına gider, gölgelendirici hatasız', async () => {
      await p.waitForTimeout(1200);
      const r = await p.evaluate(() => { const q = YB.part(); return { ok: !!q, burn: q && q.burn && [...q.burn].slice(3), fall: q && q.fall, err: D3.state.err, st: D3.state.ok }; });
      t.ok(r.ok && r.burn && r.burn[0] > 60 && r.burn[1] > 0.5 && r.fall > 0 && r.st && !r.err, JSON.stringify(r));
    });

    await t.step('Çatı gözün önünde çöker; yanmış hâli çöküş bitince kurulur, kapı boşluktur', async () => {
      const r = await p.evaluate(() => { const S = G._fireS, o = {}, W = G.world, real = W.buildingDirty; let n = 0; W.buildingDirty = function (b) { if (b === YB.b) n++; return real.call(this, b); }; S.f.d = 1; YB.run(4); o.end = S.end; o.burnt = YB.b.burnt; o.n0 = n; o.roof0 = S.v.roof; YB.run(30); o.n1 = n; o.roof1 = S.v.roof; o.hit = S.v.hit; o.leaf = Burn.leaf(G, YB.b); W.buildingDirty = real; YB.run(60); G.fireClean(); o.gone = G._fireS === null; o.still = Burn.part(G, { b: YB.b }) && Burn.part(G, { b: YB.b })[3]; return o; });
      t.ok(r.end === 'lost' && r.burnt && r.n0 === 0 && r.roof0 === 1 && r.n1 === 1 && r.roof1 === 0 && r.hit === 1 && r.leaf === 2, JSON.stringify(r)); t.ok(r.gone && r.still === 900, JSON.stringify(r));
    });

    await t.step('Kurtulan evde is kalır, kayda girer, iki gün sonra oyuncu yokken silinir; telefonda parça sayısı azalır', async () => {
      const r = await p.evaluate(() => {
        const o = { on: YB.go(1) }, S = G._fireS; YB.run(40, 0.5, 0.9); o.full = Burn.bits(G, new D3.BitBuffer(2200), 0, 0, 0); const L = Pace.lite; Pace.lite = () => true; o.lite = Burn.bits(G, new D3.BitBuffer(2200), 0, 0, 0); Pace.lite = L;
        S.f.h = -0.1; YB.run(3); o.end = S.end; o.soot = G.tfire.soot && G.tfire.soot.b === G.bKey(YB.b); o.shut = !!YB.b.shut; G.saveGame(true); const raw = JSON.parse(Platform.get(slotKey(G.slot, 'auto'))); o.sv = raw.tfire.soot && raw.tfire.soot.d; o.keep = !!G.fireLoad(raw.tfire).soot; o.bad = G.fireLoad({ next: 3, soot: { b: 1, d: 'x' } }).soot === undefined;
        YB.run(400); G.clock += 1440 * 2; G.fireTick(); o.see = !!G.tfire.soot; YB.q = [YB.q[0], YB.q[1] + 1500]; YB.run(60); o.gone = !G.tfire.soot && !YB.b.soot; return o;
      });
      t.ok(r.on && r.lite < r.full * 0.6, JSON.stringify(r)); t.ok(r.end === 'out' && r.soot && !r.shut && r.sv === 0.5 && r.keep && r.bad, JSON.stringify(r)); t.ok(r.gone, JSON.stringify(r)); t.eq(err.length, 0, err.join(' | '));
    });
  },
};
