'use strict';
/* Trenle yolculuk (js/trainride.js): bilet alınınca oyuncu yolcu trenine biner; tren rayda gerçekten yol alır
   (istasyonda bekler, kalkar, hızlanır), zaman normal akar, hattın kendi treni kenara alınır. E basılı tutulunca kısa
   sinematik (testte karartma) ve kalan yolun süresi kadar zaman geçip varılır; tren kendiliğinden de varır. Yolculuk
   kayda yazılır, yüklenince sürer. Rayı bağlı olmayan istasyona hattın sonuna kadar trenle, sonra aktarmayla gidilir. Posta
   arabası da yolu gerçekten alır (telefonda dokunuşla); kamera ışınlanmada haritanın üstünden uçmaz. Sinematikler hatasız çizilir */
module.exports = {
  name: 'Trenle ve posta arabasıyla yolculuk',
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

    await t.step('rayı bağlı olmayan istasyona: tren hattın varışa en yakın istasyonuna kadar gider, gerisi aktarmayla geçilir', async () => {
      const o = await p.evaluate(() => {
        const T = G.world.towns.filter(x => x.station), P = G.player; let v = null, none = null;
        for (const a of T) for (const b of T) if (a !== b && !G.railRoute(a, b)) { const V = G.railVia(a, b); if (V && !v) v = { a, b, V }; if (!V && !none) none = { a, b }; }
        window.VI = v; window.NO = none; if (!v) return null;
        const st = v.a.station; TH.goto(st.door.x, st.door.y + 20); TR.c1 = G.clock; G.trainStart(v.a, v.b);
        const R = G.trainRide, X = R.via, near = dist(X.cx, X.cy, v.b.cx, v.b.cy) < dist(v.a.cx, v.a.cy, v.b.cx, v.b.cy);
        R.tr.s = R.line.len - 200; R.tr.wait = 0; R.tr.spd = 60; R.tr.update(0); G.trainSeat();
        return { near, on: P.passenger === R.tr, to: R.to === v.b, mins: G.trainMins(v.a, v.b), len: R.line.len, rest: R.rest };
      });
      t.ok(o && o.near && o.on && o.to && o.rest > 100 && o.mins > (o.len + o.rest) / 95, 'hattın sonuna trenle gidilir, süre aktarmayı da sayar', o);
      await p.waitForFunction(() => UI.state !== 'fade' && !G.trainRide && dist(G.player.x, G.player.y, VI.b.station.door.x, VI.b.station.door.y) < 160, null, { timeout: 25000 }).catch(() => {});
      const r = await p.evaluate(() => ({ ride: !!G.trainRide, d: Math.round(dist(G.player.x, G.player.y, VI.b.station.door.x, VI.b.station.door.y)), mins: Math.round(G.clock - TR.c1), feed: TH.feeds.some(f => /aktarmayla/.test(f)) }));
      t.ok(!r.ride && r.d < 160 && r.mins > 30 && r.feed, 'varıldı, zaman geçti', r);
    });

    await t.step('posta arabası (telefon): bilet alınınca araba yolda gerçekten gider, kamera arabada kalır; kısa dokunuş indirmez, basılı tutmak yolu atlar', async () => {
      const q = await t.page({ touch: true, viewport: { width: 844, height: 390 } }); await t.newGame({ page: q });
      const go = await q.evaluate(() => {
        UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; G.hunterTick = () => {}; TH.clearNpcs();
        const P = G.player, A = G.world.towns.find(x => x.buildings.some(b => b.type === 'post')), po = A.buildings.find(b => b.type === 'post'); TH.inside(po); P.money = 100; P.carry = null; window.ST = { A, po };
        return A.n;
      });
      await t.sleep(1200);   // iç mekân yakınlaşması otursun: kamera eski binaya bağlıyken yola çıkılır
      const box = await q.evaluate(() => { UI.openStage(ST.po); const L = [...UI.top().el.querySelectorAll('.p-item')], n = L[L.length - 1]; n.scrollIntoView({ block: 'center' }); ST.lbl = n.textContent; const r = n.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await t.sleep(300); await q.touchscreen.tap(box[0], box[1]);
      await q.waitForFunction(() => !!G.ride && UI.state !== 'fade', null, { timeout: 15000 });
      const a = await q.evaluate(() => { const R = G.ride; window.S0 = [G.player.x, G.player.y, G.clock]; return { stage: R.stage, pass: G.player.passenger === R.w, town: ST.lbl.includes(R.d.n), len: Math.round(R.len), cam: Math.round(Math.hypot(G.cam.x - G.player.x, G.cam.y - G.player.y)) }; });
      t.ok(a.stage && a.pass && a.town && a.len > 2000, 'yolcu posta arabasında', a); t.ok(a.cam < 40, 'karartma açılınca kamera arabanın üstünde (eski binadan kayarak gelmez)', { ...a, go });
      let far = 0; for (let i = 0; i < 14; i++) { await t.sleep(200); far = Math.max(far, await q.evaluate(() => Math.hypot(G.cam.x - G.player.x, G.cam.y - G.player.y))); }
      const b = await q.evaluate(() => ({ d: Math.round(Math.hypot(G.player.x - S0[0], G.player.y - S0[1])), mins: G.clock - S0[2], ride: !!G.ride })); t.ok(b.ride && b.d > 60 && b.mins < 30 && far < 60, 'araba yol alıyor, kamera izliyor, zaman normal akıyor', { ...b, far });
      // kayıt: yolculuk kaldığı yerden sürer
      const k = await q.evaluate(async () => { const x = G.player.x, y = G.player.y, n = G.ride.d.n; G.saveGame(true, 'manual'); const ok = await G.loadGame(G.slot, 'manual'); return { ok, ride: !!G.ride && G.ride.stage && G.ride.d.n === n, d: Math.round(Math.hypot(G.player.x - x, G.player.y - y)), n: G.ents.filter(e => e.kind === 'wagon' && e.hired).length }; });
      t.ok(k.ok && k.ride && k.d < 60 && k.n === 1, 'yüklenince yolculuk sürer, araba tek', k);
      const cdp = await q.context().newCDPSession(q), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), bt = async () => q.evaluate(() => { const r = Touch.btns.interact.el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, Touch.btns.interact.lb.textContent]; });
      await t.sleep(500); const c = await bt(); t.ok(/Yolu Atla/.test(c[2]), 'Etkileşim düğmesinde Yolu Atla yazar', c);
      await q.touchscreen.tap(c[0], c[1]); await t.sleep(300); t.ok(await q.evaluate(() => !!G.ride && !!G.player.passenger), 'kısa dokunuşta inilmez');
      await q.evaluate(() => { G.ride.late = 0; }); await T('touchStart', [{ x: c[0], y: c[1], id: 1 }]); await q.waitForFunction(() => !G.ride || G.ride.skip, null, { timeout: 15000 }).catch(() => {}); await T('touchEnd', []);
      await q.waitForFunction(() => !G.ride && UI.state !== 'fade' && !G.player.passenger, null, { timeout: 20000 }).catch(() => {});
      const e = await q.evaluate(() => ({ ride: !!G.ride, mins: Math.round(G.clock - S0[2]), town: (G.world.townAt(G.player.x, G.player.y, 6) || {}).n, lbl: ST.lbl, cam: Math.round(Math.hypot(G.cam.x - G.player.x, G.cam.y - G.player.y)), st: G.stats.stageRides }));
      t.ok(!e.ride && e.town && e.lbl.includes(e.town) && e.mins > 30 && e.st === 1, 'yol atlandı, varıldı', e); t.ok(e.cam < 40, 'varışta kamera oyuncunun üstünde', e.cam);
    }, { page: p });

    await t.step('atlanan yolun sahnesi: tren hattın, posta arabası yolun üstünde canlı çizilir (gündüz, akşam, gece), bitince oyun sürer', async () => {
      const q = await t.newGame({ gfx: 2, init: () => { window.__d3Soft = true; window.__filmTier = 0; } });
      const r = await q.evaluate(async () => {
        const out = [], wait = (f, n = 600) => new Promise(r => { let k = 0; const q = () => (f() || ++k > n ? r() : setTimeout(q, 50)); q(); }), line = G.world.lines.find(l => l.stops && l.stops.length > 1) || G.world.lines[0], P = [G.player.x, G.player.y];
        window.__testNoCine = false; UI.closeAll();
        const TW = G.world.towns, pa = G.stageStop(TW[0]), pb = G.stageStop(TW[1]), pts = [[pa.x, pa.y], ...G.haulRoute(pa.x, pa.y, pb.x, pb.y, { r: 6 })];
        for (const [id, hour] of [['tren', 12], ['tren', 19.4], ['tren', 1], ['araba', 12], ['araba', 19.4]]) {
          let err = null; const pr = Film.play(id, { line, pts, stage: hour === 12, hour, name: 'Harlow', sub: 'Yolculuk' }).catch(e => { err = e.message; }); await wait(() => Film.cur && Film.cur.phase === 'play'); const S = Film.cur; if (!S) { out.push({ id, hour, err: err || 'başlamadı' }); continue; }
          Film.seek(3, 0.2); const c = document.querySelector('.fm-a'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let a = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 164) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; a += l; b += l * l; n++; }
          out.push({ id, hour, err, std: Math.round(Math.sqrt(b / n - (a / n) ** 2)), gl: D3.renderer.gl.getError() }); Film.seek(S.total - 0.02, 0.3); await wait(() => !Film.cur); await pr;
        }
        window.__testNoCine = true; return { out, st: G.state, cine: !!G.cine, moved: Math.round(Math.hypot(G.player.x - P[0], G.player.y - P[1])) };
      });
      t.ok(r.out.length === 5 && r.out.every(x => !x.err && x.gl === 0 && x.std > 5), 'hatasız, kare boş değil', r); t.ok(r.st === 'play' && !r.cine && r.moved < 40, 'oyun kaldığı yerden sürer', r);
    });
  },
};
