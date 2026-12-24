'use strict';
/* Otelin bodrumu: banyolar. Resepsiyonda yıkanılmaz, banyo tutulur; sağdaki merdivenden yürüyerek bodruma inilir; dört
   banyo odası vardır, yalnızca tutulanın kapısı açılır; küvette oturup yıkanılır, yürüyünce yarıda kalır; ilk oda ve ilk
   banyo için yön gösteren merdiven bir kez parlar; bodrumda kaydedilen oyun bodrumda açılır; aranırken inilmez */
module.exports = {
  name: 'Otelin bodrumu: banyolar',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    const walk = async (key, fn, arg, ms = 6000) => {
      await p.keyboard.down(key);
      try { return await p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false); } finally { await p.keyboard.up(key); }
    };
    const setup = (id) => p.evaluate((id) => {
      UI.closeAll(); G.godMode = true;
      G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
      window.HB = id === undefined ? G.world.buildings.find(x => x.type === 'hotel' && x.town === 'harlow') : G.world.buildings[id];
      window.HT = {
        at(lx, ly) { TH.goto((HB.x + lx) * TS + 8, (HB.y + ly) * TS + 8); },
        loc() { const P = G.player; return [(P.x - HB.x * TS) / TS, (P.y - HB.y * TS) / TS]; },
        /* tutulan banyonun içinde, küvetin yanındaki boş karo */
        byTub(k) { const T = HOTEL_DOWN.rooms[k].tub; return [T[0] + (T[0] < HB.w / 2 ? 1 : -1), T[1]]; },
        objs(o) { let n = 0; for (let ly = 0; ly < HB.h; ly++) for (let lx = 0; lx < HB.w; lx++) if (G.world.obj[(HB.y + ly) * WW + HB.x + lx] === o) n++; return n; },
      };
      return HB.id;
    }, id);
    const HID = await setup();

    await t.step('bütün otellerde bodrum var: yukarı merdiven solda, aşağı merdiven sağda; dört banyo, her birinde küvet', async () => {
      const r = await p.evaluate(() => {
        const hs = G.world.buildings.filter(b => b.type === 'hotel');
        return { n: hs.length, bad: hs.filter(b => !downPlan(b) || !upPlan(b) || stairAt(b, true)?.hi !== 1 || stairAt(b, false)?.lo !== -1).map(b => b.id), up: HOTEL_UP.stairs, down: HOTEL_DOWN.stairs, tubs: HOTEL_DOWN.rooms.map(R => R.items.filter(i => i[2] === 'U').length) };
      });
      t.ok(r.n >= 5, 'oteller', r);
      t.eq(r.bad, [], 'hepsinde iki merdiven');
      t.eq([r.up, r.down], [[1], [8]], 'yukarı solda, aşağı sağda');
      t.eq(r.tubs, [1, 1, 1, 1], 'dört banyo');
    });

    await t.step('resepsiyonda yıkanılmaz: banyo tutulur, ücreti ödenir, sağdaki merdiven parlar (yalnız ilk seferde)', async () => {
      const r = await p.evaluate(() => {
        const P = G.player; TH.inside(HB); P.money = 20; P.clean = 10; G.law.level = 0;
        const ok = G.rentBath(HB), o = { ok, paid: +(20 - P.money).toFixed(2), clean: P.clean, room: G.bathRoom(HB), glow: G.stairGlow && [G.stairGlow.left, G.stairGlow.to] };
        G.rentBath(HB); o.twice = +(20 - P.money).toFixed(2);
        // aynı gün ikinci kez: yön gösterme yok
        G.stairGlow = null; G.bathRent = null; G.rentBath(HB); o.glow2 = G.stairGlow;
        // oda için de bir kez, soldaki
        G.rentRoom(HB); o.glowRoom = G.stairGlow && [G.stairGlow.left, G.stairGlow.to]; G.stairGlow = null; G.hotelRent = null; G.rentRoom(HB); o.glowRoom2 = G.stairGlow;
        o.svc = SVC.bath;
        return o;
      });
      t.ok(r.ok && r.room >= 0, 'banyo tutuldu', r);
      t.ok(Math.abs(r.paid - r.svc) < 0.02 && r.twice === r.paid, 'ücret bir kez ödenir', r);
      t.eq(r.clean, 10, 'resepsiyonda temizlenilmez');
      t.eq([r.glow, r.glow2], [[false, -1], null], 'banyo: sağdaki merdiven bir kez parlar');
      t.eq([r.glowRoom, r.glowRoom2], [[true, 1], null], 'oda: soldaki merdiven bir kez parlar');
    });

    await t.step('sağdaki merdivenden yürüyerek inilir: yükseklik kesintisiz, kat kolun ortasında değişir', async () => {
      await p.evaluate(() => { HT.at(9, 4); G.player.x = (HB.x + HB.w) * TS - 11; });
      t.ok(await walk('KeyW', () => HT.loc()[1] < 1.75), 'balkondan sahanlığa', await p.evaluate(() => HT.loc()));
      t.ok(await walk('KeyA', () => (HB.x + HB.w) * TS - G.player.x > 23), 'sahanlıktan kola');
      await p.evaluate(() => { window.ZL = []; const f = () => { const P = G.player; ZL.push([HB.floor | 0, G.floorZ(P.x, P.y) + (HB.floor === -1 ? -STAIR.H : 0)]); if (ZL.length < 400) requestAnimationFrame(f); }; f(); });
      const went = await walk('KeyS', () => HB.floor === -1 && HT.loc()[1] > 4.2);
      const r = await p.evaluate(() => { const z = ZL.splice(0); let j = 0; for (let i = 1; i < z.length; i++) j = Math.max(j, Math.abs(z[i][1] - z[i - 1][1])); return { jump: j, z0: z[0], z1: z[z.length - 1], floor: HB.floor, up: G.upB === HB, tubs: HT.objs(O.TUB), doors: HT.objs(O.RDOOR), solid: G.world.blocked(G.player.x, G.player.y, G.player.r - 0.5) }; });
      t.ok(went, 'bodruma yürünür', r);
      t.ok(r.jump < 9, 'yükseklik sıçramaz', r);
      t.eq([r.floor, r.up, r.tubs, r.doors, r.solid], [-1, true, 1, 4, false], 'bodrum: dört kapı, yalnız tutulan banyonun içi görünür');
    });

    await t.step('kapısı kapalı banyoya girilmez, tutulan banyonun kapısı açıktır; küvet yalnız içeriden kullanılır', async () => {
      const r = await p.evaluate(() => {
        const k = G.bathRoom(HB), out = [];
        for (let i = 0; i < 4; i++) { const R = HOTEL_DOWN.rooms[i], x = (HB.x + R.door[0]) * TS + 8, y = (HB.y + R.door[1]) * TS + (R.side === 2 ? 14 : 2); let bl = false; for (let d = -6; d <= 6; d += 2) bl = bl || G.world.blocked(x, y + d, 3); out.push(bl); }
        HT.at(4, 3.6); const corr = TH.actions();
        HT.at(...HT.byTub(k)); G.player.ang = HOTEL_DOWN.rooms[k].tub[0] < 5 ? Math.PI : 0;
        const its = G.findInteraction(60) || [];
        return { k, out, corr, bl: G.world.blocked(G.player.x, G.player.y, 4), tub: TH.actions(), n: its.length };
      });
      t.eq(r.out.map(b => !b), [0, 1, 2, 3].map(i => i === r.k), 'yalnız tutulanın kapısı açık');
      t.ok(!r.corr.includes('Küvete Gir'), 'koridordan küvete girilmez', r.corr);
      t.eq([r.bl, r.tub.includes('Küvete Gir')], [false, true], 'küvetin yanında', r);
    });

    await t.step('küvette oturup yıkanılır: şapka ve ceket çıkar, birkaç saniyede temizlenilir, küvetin yanına çıkılır', async () => {
      await p.evaluate(() => { G.player.clean = 10; TH.act(/Küvete Gir/); });
      await p.waitForFunction(() => G.bath && G.bath.t > 1.2, null, { timeout: 15000 });
      const a = await p.evaluate(() => ({ sit: !!G.player.sitAt, hat: G.player.lookNow().hat, len: G.player.lookNow().coatLen, acts: TH.actions(), clean: G.player.clean }));
      t.eq([a.sit, a.hat, a.len, a.acts], [true, 'none', 0, ['Küvet', 'Küvetten Çık']], 'küvetin içinde');
      t.ok(a.clean > 10 && a.clean < 100, 'yavaş yavaş temizlenir', a);
      await p.waitForFunction(() => !G.bath, null, { timeout: 30000 });
      const b = await p.evaluate(() => ({ clean: G.player.clean, sit: !!G.player.sitAt, bl: G.world.blocked(G.player.x, G.player.y, 4), hat: G.player.lookNow().hat === 'none', hat0: G.player.look.hat === 'none', floor: HB.floor }));
      t.ok(b.clean > 99, 'tertemiz', b); t.eq([b.sit, b.bl, b.hat, b.floor], [false, false, b.hat0, -1], 'ayağa kalkar, giyinir');
    });

    await t.step('yürüyünce banyo yarıda kalır', async () => {
      const acts = await p.evaluate(() => { const k = HB.openRoom; G.bathRent.until = G.clock + 180; HT.at(...HT.byTub(k)); G.player.ang = HOTEL_DOWN.rooms[k].tub[0] < 5 ? Math.PI : 0; G.player.clean = 5; const a = TH.actions(); TH.act(/Küvete Gir/); return a; });
      t.ok(acts.includes('Küvete Gir'), 'yeniden girilebilir', acts);
      await p.waitForFunction(() => G.bath && G.bath.t > 0.6, null, { timeout: 15000 });
      const went = await walk('KeyS', () => !G.bath);
      const r = await p.evaluate(() => ({ clean: G.player.clean, bl: G.world.blocked(G.player.x, G.player.y, 3) }));
      t.ok(went && r.clean < 60 && !r.bl, 'yarıda kalkıldı', r);
    });

    await t.step('bodrumda kaydedilen oyun bodrumda, banyo odası açık olarak yüklenir', async () => {
      const k = await p.evaluate(() => { G.bathRent.until = G.clock + 180; const k = G.bathRoom(HB); HT.at(...HT.byTub(k)); return k; });
      await p.evaluate(async () => { G.saveGame(true); await G.loadGame(G.slot, 'auto'); });
      await t.sleep(700); await setup(HID);
      const r = await p.evaluate(() => ({ floor: HB.floor, up: G.upB === HB, k: G.bathRoom(HB), open: HB.openRoom, bl: G.world.blocked(G.player.x, G.player.y, 4), glow: G.hints.stair_bath }));
      t.eq([r.floor, r.up, r.k, r.open, r.bl], [-1, true, k, k, false], 'bodrum geri kuruldu', r);
      t.ok(r.glow, 'yön gösterme bir daha çıkmaz');
    });

    await t.step('merdivenden lobiye çıkılır; aranırken bodruma inilmez', async () => {
      await p.evaluate(() => { HT.at(8, 4); G.player.x = (HB.x + HB.w) * TS - 25.5; });
      const up = await walk('KeyW', () => !HB.floor && HT.loc()[1] < 1.9);
      const r = await p.evaluate(() => ({ floor: HB.floor | 0, up: G.upB, counter: HT.objs(O.COUNTER), tubs: HT.objs(O.TUB) }));
      t.ok(up, 'lobiye çıkıldı', r); t.eq([r.floor, r.up, r.counter > 0, r.tubs], [0, null, true, 0], 'lobi');
      await p.evaluate(() => { G.law.level = 1; G.law.unseen = 0; G.law.lastX = G.player.x; G.law.lastY = G.player.y; G.law.spawnT = 999; TH.feeds.length = 0; });
      const down = await walk('KeyS', () => HB.floor === -1, null, 2500);
      const q = await p.evaluate(() => { const f = TH.feeds.filter(x => /aşağı inemezsin/.test(x)).length; G.law.level = 0; return { floor: HB.floor | 0, f }; });
      t.ok(!down && q.floor === 0 && q.f >= 1, 'aranırken inilmez', q);
    });
  },
};
