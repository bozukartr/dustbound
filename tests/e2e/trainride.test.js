'use strict';
/* Trenle yolculuk (js/trainride.js): bilet alınınca oyuncu yolcu trenine biner; tren rayda gerçekten yol alır
   (istasyonda bekler, kalkar, hızlanır), zaman normal akar, hattın kendi treni kenara alınır. E basılı tutulunca kısa
   sinematik (testte karartma) ve kalan yolun süresi kadar zaman geçip varılır; tren kendiliğinden de varır. Yolculuk
   kayda yazılır, yüklenince sürer. Rayı bağlı olmayan istasyona doğrudan sinematikle gidilir. Sinematik hatasız çizilir */
module.exports = {
  name: 'Trenle yolculuk',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = 1e9; G.travelT = 1e9; G.hunterTick = () => {};
      const T = G.world.towns.filter(x => x.station);
      // en kısa bağlı rota (yolculuk testte kısa sürsün) ve rayı bağlı olmayan bir çift
      let best = null, cut = null;
      for (const a of T) for (const b of T) if (a !== b) { const R = G.railRoute(a, b); if (R && (!best || R.len < best.len)) best = { a, b, len: R.len }; if (!R && !cut) cut = { a, b }; }
      window.TR = { a: best.a, b: best.b, cut };
    });

    await t.step('bilette yolculuğun süresi; bilet alınınca yolcu trenine binilir, tren bekleyip kalkar', async () => {
      const r0 = await p.evaluate(() => {
        const st = TR.a.station; TH.inside(st); G.player.money = 100; G.player.weapon = 'fists';
        UI.openTrain(st);
        const row = [...UI.top().el.querySelectorAll('.p-item')].find(n => n.textContent.includes(TR.b.n));
        const right = row && row.querySelector('.pi-r').textContent;
        TH.clickItem(new RegExp(TR.b.n));
        return { right, mins: Math.round(G.trainMins(TR.a, TR.b)) };
      });
      t.ok(/ • ~\d/.test(r0.right || '') && r0.mins > 30, 'bilette süre yazar', r0);
      await p.waitForFunction(() => !!G.trainRide && !UI.isModal() && UI.state !== 'fade', null, { timeout: 15000 });
      await t.sleep(400);
      const r = await p.evaluate(() => {
        const R = G.trainRide, P = G.player, lines = [...document.querySelectorAll('#prompts .prompt-title, #prompts .prompt')].map(e => e.textContent.trim());
        return { pass: P.passenger === R.tr, to: R.to === TR.b, wait: R.tr.wait > 0 || R.tr.spd > 0, parked: R.tr.parked.length, inTrains: G.trains.includes(R.tr), others: G.trains.filter(x => !x.ride && R.line.lines.has(x.line)).length, lines };
      });
      t.ok(r.pass && r.to && r.wait && r.inTrains, 'yolcu trende, tren istasyonda', r);
      t.ok(r.parked >= 1 && r.others === 0, 'hattın kendi treni yolculuk boyunca kenarda', r);
      t.ok(r.lines.some(l => /Tren · /.test(l)) && r.lines.some(l => /^E\s*Yolu Atla \(basılı tut\)$/.test(l)) && r.lines.some(l => /Kalan yol: ~/.test(l)), 'istem: E ile yolu atla, kalan yol', r.lines);
    });

    await t.step('tren rayda yol alır, yolcu vagonla gider, zaman normal akar', async () => {
      const a = await p.evaluate(() => ({ s: G.trainRide.tr.s, x: G.player.x, y: G.player.y, c: G.clock, t: performance.now() }));
      await p.waitForFunction((s0) => G.trainRide && G.trainRide.tr.s > s0 + 120, a.s, { timeout: 30000 }).catch(() => {});
      const b = await p.evaluate(() => { const R = G.trainRide, q = R.tr.pos[TRAIN_RIDE.CAR]; return { s: R.tr.s, spd: R.tr.spd, x: G.player.x, y: G.player.y, c: G.clock, t: performance.now(), mps: MIN_PER_SEC, onCar: Math.hypot(G.player.x - q[0], G.player.y - q[1]) < 1 }; });
      const secs = (b.t - a.t) / 1000, mins = b.c - a.c;
      t.ok(b.s > a.s + 100 && b.spd > 20, 'tren gidiyor', { s0: Math.round(a.s), s1: Math.round(b.s), spd: Math.round(b.spd) });
      t.ok(b.onCar && Math.hypot(b.x - a.x, b.y - a.y) > 80, 'oyuncu vagonla gidiyor', b);
      t.ok(mins > 0.5 && mins < secs * b.mps + 2, 'zaman normal akıyor (atlama yok)', { mins, secs });
    }, { page: p });

    await t.step('hatların kesiştiği yerde başka bir tren yolcuya çarpmaz', async () => {
      const r = await p.evaluate(() => {
        const R = G.trainRide, P = G.player, h = P.hurt; let n = 0; P.hurt = () => { n++; };
        const X = new Train(R.line, 99); X.s = R.tr.s; X.dir = R.tr.dir; X.wait = 0; X.spd = 90; X.pos = R.tr.pos.map(q => [...q]);
        const pass = P.passenger; for (let i = 0; i < 5; i++) X.update(1 / 60); const inside = n; P.passenger = null; X.update(1 / 60); const onFoot = n; P.passenger = pass; P.hurt = h; G.trainSeat(); return { inside, onFoot };
      });
      t.eq(r.inside, 0, 'yolcu zarar görmez'); t.ok(r.onFoot > 0, 'rayda yayaya çarpar', r);
    });
    await t.step('kayıt ve yükleme: yolculuk kaldığı yerden sürer', async () => {
      const r = await p.evaluate(async () => {
        const s0 = Math.round(G.trainRide.tr.s); G.saveGame(true, 'manual');
        const ok = await G.loadGame(G.slot, 'manual');
        const R = G.trainRide;
        return { ok, s0, s1: R && Math.round(R.tr.s), pass: !!(R && G.player.passenger === R.tr), to: R && R.to.id === TR.b.id };
      });
      t.ok(r.ok && r.pass && r.to && Math.abs(r.s1 - r.s0) < 2, 'yolculuk sürüyor', r);
    });

    await t.step('E basılı tutulunca yol atlanır: kalan yolun süresi geçer, istasyonda inilir, at yanında', async () => {
      await p.evaluate(() => { TR.c0 = G.clock; const R = G.trainRide; TR.left = (R.line.len - R.tr.s) / TRAIN_RIDE.SPD * MIN_PER_SEC; TR.n0 = G.stats.trainRides || 0; });
      await t.sleep(300);
      await p.keyboard.down('KeyE');
      try { await p.waitForFunction(() => !G.trainRide, null, { timeout: 15000 }); } finally { await p.keyboard.up('KeyE'); }
      await p.waitForFunction(() => UI.state !== 'fade' && !G.player.passenger, null, { timeout: 10000 }).catch(() => {});
      const r = await p.evaluate(() => {
        const P = G.player, st = TR.b.station, h = G.horse;
        return { pass: !!P.passenger, d: Math.round(dist(P.x, P.y, st.door.x, st.door.y)), mins: Math.round(G.clock - TR.c0), left: Math.round(TR.left), rides: (G.stats.trainRides || 0) - TR.n0, horse: h && !h.dead ? Math.round(dist(h.x, h.y, P.x, P.y)) : -1, ride: G.trains.filter(x => x.ride).length };
      });
      t.ok(!r.pass && r.d < 140, 'varış istasyonunda indi', r);
      t.ok(r.mins >= r.left * 0.9 && r.mins <= r.left + 30, 'kalan yolun süresi geçti', r);
      t.eq(r.rides, 1, 'yolculuk sayıldı');
      t.ok(r.horse === -1 || r.horse < 120, 'at yanında', r.horse);
      t.ok(r.ride === 1, 'yolculuk treni istasyonda duruyor (gözden çıkınca kalkar)', r);
    });

    await t.step('tren kendiliğinden varır: durur, yolcu perona iner; hattın treni geri gelir', async () => {
      await p.evaluate(() => {
        G.trainStart(TR.b, TR.a);
        const R = G.trainRide; R.tr.s = R.line.len - 220; R.tr.wait = 0; R.tr.spd = 60; R.tr.update(0); G.trainSeat();
      });
      await p.waitForFunction(() => !G.trainRide, null, { timeout: 30000 }).catch(() => {});
      const r = await p.evaluate(() => { const P = G.player, st = TR.a.station; return { ride: !!G.trainRide, pass: !!P.passenger, d: Math.round(dist(P.x, P.y, st.door.x, st.door.y)) }; });
      t.ok(!r.ride && !r.pass && r.d < 160, 'vardı, indi', r);
      // yolculuk trenleri gözden çıkınca kaldırılır, hattın kendi treni döner
      await p.evaluate(() => { const P = G.player; TH.goto(P.x + 3000, P.y); for (const x of G.trains) if (x.ride) x.idleT = 999; });
      await p.waitForFunction(() => !G.trains.some(x => x.ride), null, { timeout: 8000 }).catch(() => {});
      const back = await p.evaluate(() => ({ ride: G.trains.filter(x => x.ride).length, n: G.trains.length, lines: G.world.lines.length }));
      t.ok(back.ride === 0 && back.n === back.lines, 'yolculuk trenleri kalktı, her hattın treni yerinde', back);
    });

    await t.step('rayı bağlı olmayan istasyona doğrudan (sinematikle) gidilir', async () => {
      const cut = await p.evaluate(() => !!TR.cut);
      if (!cut) { t.ok(true, 'bütün istasyonlar bağlı'); return; }
      await p.evaluate(() => { const P = G.player, st = TR.cut.a.station; TH.goto(st.door.x, st.door.y + 20); TR.c1 = G.clock; G.trainStart(TR.cut.a, TR.cut.b); });
      await p.waitForFunction(() => UI.state !== 'fade' && dist(G.player.x, G.player.y, TR.cut.b.station.door.x, TR.cut.b.station.door.y) < 160, null, { timeout: 15000 }).catch(() => {});
      const r = await p.evaluate(() => ({ ride: !!G.trainRide, d: Math.round(dist(G.player.x, G.player.y, TR.cut.b.station.door.x, TR.cut.b.station.door.y)), mins: Math.round(G.clock - TR.c1) }));
      t.ok(!r.ride && r.d < 160 && r.mins > 30, 'varıldı, zaman geçti', r);
    });

    await t.step('atlanan yolun sahnesi: hattın üstünde canlı çizilir (gündüz, akşam, gece), bitince oyun sürer', async () => {
      const q = await t.newGame({ gfx: 2, init: () => { window.__d3Soft = true; window.__filmTier = 0; } });
      const r = await q.evaluate(async () => {
        const out = [], wait = (f, n = 600) => new Promise(r => { let k = 0; const q = () => (f() || ++k > n ? r() : setTimeout(q, 50)); q(); }), line = G.world.lines.find(l => l.stops && l.stops.length > 1) || G.world.lines[0], P = [G.player.x, G.player.y];
        window.__testNoCine = false; UI.closeAll();
        for (const hour of [12, 19.4, 1]) {
          let err = null; const pr = Film.play('tren', { line, hour, name: 'Harlow', sub: 'Trenle Yolculuk' }).catch(e => { err = e.message; }); await wait(() => Film.cur && Film.cur.phase === 'play'); const S = Film.cur; if (!S) { out.push({ hour, err: err || 'başlamadı' }); continue; }
          Film.seek(3, 0.2); const c = document.querySelector('.fm-a'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let a = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 164) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; a += l; b += l * l; n++; }
          out.push({ hour, err, std: Math.round(Math.sqrt(b / n - (a / n) ** 2)), gl: D3.renderer.gl.getError() }); Film.seek(S.total - 0.02, 0.3); await wait(() => !Film.cur); await pr;
        }
        window.__testNoCine = true; return { out, st: G.state, cine: !!G.cine, moved: Math.round(Math.hypot(G.player.x - P[0], G.player.y - P[1])) };
      });
      t.ok(r.out.length === 3 && r.out.every(x => !x.err && x.gl === 0 && x.std > 5), 'hatasız, kare boş değil', r); t.ok(r.st === 'play' && !r.cine && r.moved < 40, 'oyun kaldığı yerden sürer', r);
    });
  },
};
