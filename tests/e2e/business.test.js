'use strict';
/* İşletme satın alma, depo, kasa, toptan mal, yük arabası, arsaya inşaat (benzetim: bizcore.test.js, şirket: bizfirm.test.js) */
module.exports = {
  name: 'İşletmeler',
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => { G.player.money = 5000; window.TW = TH.town('stclement'); window.MG = (t) => Object.keys(G.bizNeed(G.bizOf(SHOP)))[0]; });
    await t.step('satılık işletme alınır, eski sahibi işletmeci kalır', async () => {
      const r = await p.evaluate(() => {
        const shop = TW.buildings.find(b => G.bizForSale(b) && b.type === 'general') || TW.buildings.find(b => G.bizForSale(b) && !BIZ[b.type].fin && b.type !== 'warehouse');
        window.SHOP = shop; const kr = G.keeperOf(shop), m0 = G.player.money, pr = G.bizPrice(shop);
        G.buyBiz(shop); const z = G.bizOf(shop);
        return { ok: !!z, paid: m0 - G.player.money, pr, mgr: z && z.mgr.name, keeper: kr && kr.name, fill: z && G.bizFillness(z), depot: z && G.depotUsed(z), shelf: z && Object.values(z.sh).some(n => n > 0), forSale: G.bizForSale(shop) };
      });
      t.ok(r.ok, 'işletme kaydı olmalı'); t.near(r.paid, r.pr, 0.01, 'fiyat ödenmeli');
      if (r.keeper) t.eq(r.mgr, r.keeper, 'eski sahibi işletmeci');
      t.ok(!r.forSale, 'artık satılık olmamalı'); t.ok(r.depot > 0 && r.shelf && r.fill > 0.4, 'dükkân bir miktar malla devralınır', r);
    });
    await t.step('yük arabası alınır, toptan mal arabaya yüklenir ve dükkâna boşaltılır', async () => {
      const r = await p.evaluate(() => {
        const st = TW.buildings.find(b => b.type === 'stable'); G.buyWagon(st);
        const z = G.bizOf(SHOP), g = MG();
        const sup = G.world.buildings.find(b => b !== SHOP && G.goodsAt(b).some(x => x.g === g));
        const it = G.goodsAt(sup).find(x => x.g === g);
        G.myWagon.x = sup.door.x + 20; G.myWagon.y = sup.door.y + 20;
        G.buyGoods(sup, g, it.p, 3);
        const loaded = G.myWagon.crates.length;
        z.g[g] = 0;
        G.myWagon.x = SHOP.door.x + 20; G.myWagon.y = SHOP.door.y + 20; G.player.x = SHOP.door.x; G.player.y = SHOP.door.y + 10;
        const avail = G.deliverables(SHOP).length; G.deliverGoods(SHOP);
        return { wagon: !!G.myWagon, loaded, avail, stock: z.g[g], left: G.myWagon.crates.length };
      });
      t.ok(r.wagon, 'yük arabası olmalı'); t.eq(r.loaded, 3, 'arabaya 3 sandık'); t.eq(r.avail, 3, 'teslim edilebilir sandık'); t.near(r.stock, 3, 0.01, 'depo'); t.eq(r.left, 0, 'araba boşalmalı');
    });
    await t.step('omuzdaki sandık: yanlış mal kabul edilmez, doğru mal teslim edilir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, g = MG(), wrong = Object.keys(GOODS).find(k => !G.bizTakes(G.bizOf(SHOP), k));
        P.x = SHOP.door.x; P.y = SHOP.door.y + 10; P.ang = -Math.PI / 2;
        P.carry = new Crate(0, 0, wrong); const w = G.carryInteraction().actions.map(a => a.n);
        P.carry = new Crate(0, 0, g); const it = G.carryInteraction(); const s0 = G.bizOf(SHOP).g[g];
        it.actions[0].fn();
        return { wrongHasDeliver: w.some(x => /^Teslim Et/.test(x)), gained: G.bizOf(SHOP).g[g] - s0, carry: !!P.carry };
      });
      t.ok(!r.wrongHasDeliver, 'yanlış mal teslim edilememeli'); t.near(r.gained, 1, 0.01, 'depo 1 artmalı'); t.ok(!r.carry, 'omuz boşalmalı');
    });
    await t.step('omuzdaki post, leş ve ceset arabanın arkasından kasaya konur, tek tek indirilir, kayıtta kalır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, w = G.myWagon, o = TH.openSpot(SHOP.door.x, SHOP.door.y, 70);
        w.x = o[0]; w.y = o[1]; w.ang = 0; w.trail(true); w.crates.length = 0; w.load.length = 0;
        // arabanın arkası: gövdenin arkasında, atlardan uzakta
        const back = () => { TH.goto(w.bx - Math.cos(w.bang) * (WAGON_HL + 8), w.by - Math.sin(w.bang) * (WAGON_HL + 8)); P.ang = w.bang; };
        const stow = (e) => { back(); P.carry = e; const acts = G.findInteraction().actions.map(a => a.n); const ok = TH.act(/^Arabaya Yükle/); return { acts, ok, carry: !!P.carry }; };
        const deer = new Animal(0, 0, 'deer'); deer.dead = true; deer.state = 'dead'; deer.hp = 0;
        const body = new NPC(0, 0, 'bandit', {}); body.dead = true; body.state = 'dead';
        const res = [stow(new Pelt(0, 0, 'wolf_pelt', 1)), stow(deer), stow(body), stow(new Crate(0, 0, MG()))];
        const used = G.wagonUsed(w), loadKinds = w.load.map(e => e.kind).sort(), crates = w.crates.length;
        // arkasındayken (yük yokken) arabanın eylemlerinde her yük tek tek indirilir
        P.carry = null; back();
        const it = G.findInteraction(), acts = it ? it.actions.map(a => a.n) : [];
        const un = it && it.actions.find(a => /^İndir: .*Kurt/.test(a.n));
        if (un) un.fn();
        const took = P.carry && P.carry.kind, after = w.load.length;
        P.carry = null;
        const sv = G.saveBiz();
        return { res, used, loadKinds, crates, acts, took, after, saved: sv.wagon.load.length, savedKinds: sv.wagon.load.map(x => x.k || x.kind).sort() };
      });
      for (const s of r.res) { t.ok(s.acts.some(n => /^Arabaya Yükle/.test(n)), 'arabanın arkasında Arabaya Yükle olmalı', s.acts); t.ok(s.ok && !s.carry, 'yük kasaya konmalı'); }
      t.eq(r.used, 4, 'kasada 4 yük'); t.eq(r.crates, 1, 'sandık sandıkların arasında'); t.eq(r.loadKinds.join(), 'animal,npc,pelt', 'post, leş ve ceset kasada');
      t.ok(r.acts.some(n => /^İndir: .*Kurt/.test(n)) && r.acts.some(n => /^İndir: /.test(n)), 'her yük için İndir', r.acts);
      t.eq(r.took, 'pelt', 'post omza alınmalı'); t.eq(r.after, 2, 'kasada iki yük kalmalı'); t.eq(r.saved, 2, 'kayıtta iki yük');
    });
    await t.step('kasadaki yükler kayıttan geri gelir; araba dolunca yüklenmez', async () => {
      const r = await p.evaluate(() => {
        const w = G.myWagon, sv = JSON.parse(JSON.stringify(G.saveBiz()));
        const back = sv.wagon.load.map(x => G.deserCarry(x)).map(e => e && e.kind).sort();
        while (G.wagonUsed(w) < WAGON_CAP) w.crates.push(MG());
        const P = G.player; P.carry = new Pelt(0, 0, 'wolf_pelt', 1);
        const ok = G.stowOnWagon(w), carry = !!P.carry; P.carry = null;
        w.crates.length = 0; w.load.length = 0;
        return { back, ok, carry };
      });
      t.eq(r.back.join(), 'animal,npc', 'kayıttan leş ve ceset'); t.ok(!r.ok && r.carry, 'dolu arabaya yüklenmemeli');
    });
    await t.step('günler geçince satış kasada birikir, depo azalır; kasa alınır', async () => {
      const r = await p.evaluate(() => {
        const z = G.bizOf(SHOP), sum = () => Object.values(z.g).reduce((a, n) => a + n, 0) + Object.values(z.sh).reduce((a, n) => a + n, 0) * 0.02; z.src = 'self'; z.cash = 0; for (const g in G.bizNeed(z)) z.g[g] = 3; const s0 = sum();
        G.advanceClock(1440 * 2);
        const cash = z.cash, stock = sum(), m0 = G.player.money;
        G.bizCollect(z);
        return { cash, used: s0 - stock, got: G.player.money - m0, after: z.cash };
      });
      t.ok(r.cash > 1, 'kasada para birikmeli', r.cash); t.ok(r.used > 0, 'depo ve raf azalmalı', r.used); t.near(r.got, r.cash, 0.01, 'kasa alınmalı'); t.eq(r.after, 0, 'kasa boşalmalı');
    });
    await t.step('arsaya inşaat: 3 gün sonra girilebilir bina ve işletmeci', async () => {
      const r = await p.evaluate(() => {
        const lot = TW.lots[0]; G.buyLot(lot);
        const types = G.lotTypes(lot), type = types.includes('saloon') ? 'saloon' : types[0];
        G.startBuild(lot, type); const site = G.lotBiz(lot).site;
        G.advanceClock(1440 * 4);
        const z = G.lotBiz(lot), b = G.bizBuilding(z);
        return { site, built: !z.site, type: b && b.type, want: type, enter: b && b.enter, staff: b && !!b.staff, lot: b && b.lot };
      });
      t.ok(r.site, 'önce şantiye'); t.ok(r.built, 'inşaat bitmeli'); t.eq(r.type, r.want, 'bina türü'); t.ok(r.enter && r.staff, 'girilebilir ve tezgâhlı olmalı', r);
    });
    await t.step('işletmeler, arsa ve araba kayıttan yüklenince korunur', async () => {
      const r = await p.evaluate(async () => {
        const before = G.biz.map(z => z.bid + ':' + z.type).join(',');
        G.player.carry = new Crate(0, 0, 'dry'); G.saveGame(true); await G.loadGame(G.slot, 'auto');
        const lot = TH.town('stclement').lots[0], z = G.lotBiz(lot), b = G.bizBuilding(z);
        return { before, after: G.biz.map(z => z.bid + ':' + z.type).join(','), built: b && b.lot, wagon: !!G.myWagon, carry: G.player.carry && G.player.carry.g };
      });
      t.eq(r.after, r.before, 'işletme listesi'); t.ok(r.built, 'arsadaki bina yeniden kurulmalı'); t.ok(r.wagon, 'araba'); t.eq(r.carry, 'dry', 'omuzdaki sandık');
    });
    await t.step('menüler: işletme paneli, toptan mal, satılık listesi, günlük', async () => {
      const r = await p.evaluate(() => {
        const z = G.biz[0]; UI.openBuilding(G.bizBuilding(z)); const panel = TH.menuLabels(); UI.closeAll();
        UI.openBizMarket(TH.town('stclement').buildings.find(b => b.type === 'county')); const market = TH.menuLabels().length; UI.closeAll();
        UI.openJournal('is'); const jr = document.querySelectorAll('.jr-biz tr').length, fb = !!document.querySelector('[data-firm]'); UI.closeAll();
        return { panel, market, jr, fb };
      });
      t.ok(r.panel.some(x => /Kasayı Al/.test(x)) && !r.panel.some(x => /Soy/.test(x)), 'kendi işletmende kasa var, soygun yok', r.panel);
      t.ok(r.market > 0, 'satılık işletme listesi'); t.ok(r.jr >= 3 && r.fb, 'günlükte işletme tablosu ve defter düğmesi', r.jr);
    });
  },
};
