'use strict';
/* Büyük silah fabrikası (js/factory.js, js/factory3d.js): Harlow'un kıyısında kurulur, kimseye çarpmaz; makineler ancak kömür, demir
   ve kereste varken vardiyada döner; işçiler sabah gelir, öğlen oturur, akşam evine gider; fabrika durursa silah pahalanır; satın
   alınınca işletme düzeniyle çalışır; kayıtta aynı kalır, eski kayıtlara kendiliğinden gelir */
module.exports = {
  name: 'Büyük silah fabrikası', timeout: 240000,
  async run(t) {
    const p = await t.newGame(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; G.frame = () => {}; G.render = () => {}; G.weather.type = 'clear';
      window.FB = {
        at(h) { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; G._fabN = null; },
        go(x, y) { const b = G.fabB(); TH.goto((b.x + x) * TS, (b.y + y) * TS); },
        sn(s) { for (let i = 0; i < s * 20; i++) G.update(1 / 20); },
        w() { return G.fabStaff().filter(([r, i]) => i >= 0 && i < FAB_BENCH && r.ent && !r.ent.remove && r.ent.post).map(([r]) => r.ent); }, inn(e) { return G.world.buildingAtPx(e.x, e.y) === G.fabB(); },
        gun(n) { for (let i = 0; i < n; i++) { G.clock += 1440; G.fabTick(); } },
      };
    });

    await t.step('Harlow\'un dışında bir tane; kapısına yürünür, bahçesinde başka bina yok, haritada adı var, müdürü ve tapusu var', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, b = G.fabB(), F = G.fab, L = W.buildings.filter(q => q.type === 'armsworks'), out = { n: L.length, town: b.town, son: b.id === W.buildings.length - 1 || b.id > 200, enter: b.enter };
        out.carp = W.buildings.filter(q => q !== b && !q.fab && q.x < F.X + FAB.W && q.x + q.w > F.X && q.y < F.Y + FAB.H && q.y + q.h > F.Y).length; const O_ = [O.FBOILER, O.FENGINE, O.FHAMMER, O.FLATHE, O.FBENCH, O.FTRAP, O.FCOAL, O.FIRON]; out.mak = O_.map(o => { let n = 0; for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (W.obj[(b.y + y) * WW + b.x + x] === o) n++; return n; });
        out.poi = W.pois.filter(q => q.id === 'fab').length; const kr = G.keeperOf(b); out.kr = !!kr && G.occName(kr); out.satilik = G.bizForSale(b); out.fiyat = G.bizPrice(b); out.arsa = (W.lots || []).some(l => G.lotTypes(l).includes('armsworks')); out.yayil = G.fabIn(F.X + 3, F.Y + 3) && !G.fabIn(F.X - 5, F.Y);
        const e = new NPC(F.t.spawn ? F.t.spawn.x : b.door.x - 900, F.t.spawn ? F.t.spawn.y : b.door.y, 'town', {}); TH.goto(e.x, e.y + 20); G.addEnt(e); for (const q of [...F.way, [b.door.x, b.door.y + 12]]) for (let k = 0; k < 20 * 30; k++) { G.clock = Math.floor(G.clock / 1440) * 1440 + 11 * 60; if (G.navGo(e, q[0], q[1], 1 / 20, 60, { near: 8 }) !== 'moving') break; } out.yol = Math.round(Math.hypot(e.x - b.door.x, e.y - b.door.y - 12)); e.remove = true; out.ara = Math.round(Math.min(...F.t.buildings.filter(q => q !== b && !q.fh).map(q => F.X - q.x - q.w))); out.agac = F.rd.filter(q => { const i = (q[1] | 0) * WW + (q[0] | 0); return W.obj[i]; }).length; return out;
      });
      t.eq([r.n, r.town, r.carp, r.poi, r.arsa], [1, 'harlow', 0, 1, false], 'tek fabrika, boş arazide'); t.eq(r.mak, [1, 1, 2, 5, 6, 1, 2, 2], 'makineler yerinde'); t.ok(r.enter && r.son && r.yayil, 'girilir, en sona eklenir', r); t.eq(r.kr, 'Fabrika Müdürü', 'müdürü var'); t.ok(r.satilik && r.fiyat === 7500, 'satılık', r); t.ok(r.yol < 30, 'kasabadan kapısına yürünür', r); t.ok(r.ara > 45 && r.ara < 90 && r.agac === 0, 'kasabadan ayrı durur, yolu açıktır', r);
    });

    await t.step('üretim gerçek: vardiyada malzeme azalır, sandık artar; kömür bitince durur, pazar pahalanır; kömür satınca yeniden başlar', async () => {
      const r = await p.evaluate(() => {
        const out = {}, F = G.fab, b = G.fabB(); FB.go(13, 20); FB.at(6.7); G.fabTick(); F.td = Math.floor(G.clock / 1440); F.tr = []; for (const g of FAB.RAW) F.g[g] = G.fabNeed(g) * 1.35; const a = { ...F.g }, gz = [F.made.guns, F.made.arms]; out.kapali = G.fabNow().why; FB.at(7.2); G.fabTick(); out.acik = G.fabNow().on; FB.at(12.3); G.fabTick(); out.ogle = G.fabNow().why; FB.at(17.5); G.fabTick();
        out.dus = FAB.RAW.every(g => F.g[g] < a[g] - 1); out.yap = [+(F.made.guns - gz[0]).toFixed(1), +(F.made.arms - gz[1]).toFixed(1)]; const r = G.fabRec('guns'), q = G.fabRec('arms'); out.tarif = Math.abs((a.iron - F.g.iron) - (F.made.guns - gz[0]) * r.iron - (F.made.arms - gz[1]) * q.iron) < 0.01;
        FB.at(9); F.c = G.clock; F.td = Math.floor(G.clock / 1440); F.tr = []; F.g.coal = 0; F.miss = 'coal'; G._fabN = null; out.dur = G.fabNow().why; const m0 = F.made.guns; FB.at(11); G.fabTick(); out.bos = F.made.guns === m0; out.al = G.goodsBuyer(b, 'coal'); out.silahAl = G.goodsBuyer(b, 'guns');
        const p0 = G.goodTown('guns', 'harlow'); for (let i = 0; i < 4; i++) G.fabDay({ guns: 0, arms: 0 }); out.pah = +(G.goodTown('guns', 'harlow') / p0).toFixed(2); for (let i = 0; i < 9; i++) G.fabDay({ guns: 4, arms: 5 }); out.nor = +(G.goodTown('guns', 'harlow') / p0).toFixed(2);
        TH.goto(b.staff.x, b.staff.y + 30); for (let i = 0; i < 6; i++) G.addEnt(new Crate(b.door.x + i * 4, b.door.y + 10, 'coal')); const para = G.player.money; G.sellGoods(b, 'coal', 6); out.kom = F.g.coal; out.kazan = G.player.money > para; out.yine = G.fabNow().on; return out;
      });
      t.eq([r.kapali, r.acik, r.ogle], ['off', true, 'lunch'], 'vardiya'); t.ok(r.dus && r.tarif && r.yap[0] > 3 && r.yap[0] < 4.2 && r.yap[1] > 4 && r.yap[1] < 5.2, 'malzeme sandığa dönüşür', r); t.eq([r.dur, r.bos], ['coal', true], 'kömürsüz çalışmaz'); t.ok(r.al && r.al.k > 1 && r.al.n > 5 && !r.silahAl, 'eksik mala fazla öder', r);
      t.ok(r.pah > 1.15 && r.pah < 1.23 && r.nor <= 1.02, 'durunca silah pahalanır, çalışınca düşer', r); t.ok(r.kom >= 5 && r.kazan && r.yine, 'getirdiğin kömürle döner', r);
    });

    await t.step('nüfus: dört ev, yirmi yeni kişi; işçiler evi, ailesi, adı olan sakinler; öbür sakinler aynı kalır', async () => {
      const r = await p.evaluate(() => {
        const t = G.fab.t, L = G.residents(t), W = L.filter(r => r.occ === 'factory'), yeni = L.filter(r => /:f\d+$/.test(r.id)), H = G.fabHouses(), out = { pop: G.devPop(t) - G.devPop0(t), n: L.length, isci: W.length, yeni: yeni.length, ev: H.length };
        out.evli = yeni.filter(r => r.sp).length; out.cocuk = yeni.filter(r => r.occ === 'kid' && (r.ma || r.pa)).length; out.evi = W.every(r => r.home && r.home.type === 'house' && r.work === G.fabB()); out.dolu = H.every(b => L.filter(r => r.home === b).length >= 3 && L.filter(r => r.home === b).every(r => yeni.includes(r))); out.ad = new Set(W.map(r => r.name)).size; out.yas = W.every(r => r.age >= 16 && r.age < 75);
        // fabrika olmasaydı da aynı insanlar burada olurdu
        const ad = L.filter(r => !yeni.includes(r)).map(r => r.id + r.name).join(), b = G._fabB; G._fabB = null; t._res = null; const M = G.residents(t).map(r => r.id + r.name).filter(x => !x.startsWith('harlow:dfab') && !/d900001/.test(x)).join(); G._fabB = b; t._res = null; out.ayni = ad.split(',').filter(x => !/d900001/.test(x)).join() === M; return out;
      });
      t.eq([r.pop, r.isci, r.yeni, r.ev], [20, 19, 20, 4], 'yeni gelenler'); t.ok(r.evi && r.dolu && r.ad >= 17 && r.yas, 'gerçek sakinler', r); t.ok(r.evli >= 2 && r.cocuk === 3, 'aileler', r); t.ok(r.ayni, 'eski sakinler değişmez', r);
    });

    await t.step('işçiler: sabah kasabadan yürür, iş başında çalışır, öğlen kantinde yer, akşam döner; gece kimse yok', async () => {
      const r = await p.evaluate(() => { try {
        const out = {}, F = G.fab, b = G.fabB(), T_ = F.t; for (const g of FAB.RAW) F.g[g] = 12; F.miss = ''; F.td = Math.floor(G.clock / 1440); F.tr = []; const h = G.fabHouses()[0].door; TH.goto(h.x + 40, h.y + 50); for (const e of FB.w()) e.remove = true; FB.at(4.4); FB.sn(3); out.gece = FB.w().length;
        while (G.hour < 6) FB.sn(1); out.yolda = FB.w().filter(e => e.post.yol && e.x > 1560 * TS && e.x < F.X * TS).length; TH.goto(F.gx - 60, F.gy); while (G.hour < 7.5) FB.sn(1); out.gelen = FB.w().filter(FB.inn).length; out.kasaba = T_.spawned; while (G.hour < 8.1) FB.sn(1);
        const W = FB.w(); out.n = W.length; out.basta = W.filter(e => FB.inn(e) && (e.post.at || ['porter', 'fore'].includes(e.post.w))).length; out.poz = W.filter(e => e.act3).length; out.silah = W.filter(e => e.weapon).map(e => e.post.w).join(); out.alet = W.filter(e => e.prop3).map(e => e.prop3.id).sort().join(); out.mudur = !!b.staffNpc && !b.staffNpc.remove && G.isOpen(b); out.sakin = W.every(e => e.res && e.name === e.res.name);
        let hz = 0; for (const e of W) { const a = {}; if (!e.act3) continue; e.act3(a, new Float32Array(16), G.t, {}); if ([2, 3, 4, 5, 6, 7].some(k => a[k] && a[k].some(v => !isFinite(v) || Math.abs(v) > 3.2))) hz++; } out.hz = hz;
        FB.at(12.02); FB.sn(26); out.oturan = FB.w().filter(e => e.state === 'sit' && G.world.buildingAtPx(e.x, e.y) === F.mess).length; FB.at(13.5); FB.sn(34); out.geri = FB.w().filter(FB.inn).length; FB.at(18); FB.sn(26); out.cikan = FB.w().filter(e => e.post.yol && e.x < b.door.x).length;
        TH.goto(h.x + 40, h.y + 50); while (G.hour < 21) FB.sn(1); out.kalan = FB.w().length; while (G.hour < 23) FB.sn(1); out.evde = G.fabStaff().filter(([r, i]) => i >= 0 && !r.ent && r.inside === r.home).length; out.fabda = G.fabStaff().filter(([r]) => r.inside === G.fabB() || (r.ent && r.ent.post)).length; return out; } catch (e) { throw new Error(e.stack.slice(0, 900)); }
      });
      t.eq(r.gece, 0, 'gece yola çıkan yok'); t.ok(r.yolda >= 8, 'sabah kasabadan yürürler', r); t.ok(r.gelen >= 10 && !r.kasaba, 'düdüğe yetişirler (kasaba uzakta kalsa da)', r); t.eq(r.n, 14, 'on dört işçi'); t.ok(r.basta >= 12 && r.poz >= 8 && r.hz === 0 && r.sakin && r.mudur, 'iş başında', r); t.eq(r.silah, 'test', 'silah yalnız denemecide'); t.eq(r.alet, 'hammer,hammer,hammer,oilcan,shovel', 'aletleri ellerinde');
      t.ok(r.oturan >= 13 && r.geri >= 12, 'öğle paydosu', r); t.ok(r.cikan >= 9 && r.kalan === 0 && r.fabda === 0 && r.evde >= 7, 'akşam evlerine (birkaçı salonda, sokakta olabilir)', r);
    });

    await t.step('toptan: en ucuz silah sandığı burada ama ancak yapıldığı kadar; içeride vardiya çalışılır, pano üretimi gösterir', async () => {
      const r = await p.evaluate(async () => {
        const out = {}, F = G.fab, b = G.fabB(); FB.at(10); F.g.guns = 3.4; F.g.arms = 0.5; G._fabN = null; const L = G.goodsAt(b), s = G.world.buildings.find(q => q.type === 'gunsmith' && q.town === 'harlow'); out.L = L.map(x => [x.g, x.lim]); out.ucuz = L[0].p < G.goodsAt(s).find(x => x.g === 'guns').p; TH.goto(b.staff.x, b.staff.y + 30); G.player.money = 900; G.player.carry = null; G.buyGoods(b, 'guns', L[0].p, 8); out.kalan = +F.g.guns.toFixed(1); out.para = Math.round(900 - G.player.money - L[0].p * 3); if (G.player.carry) G.player.carry = null;
        G.fabBoard(); out.pano = document.querySelectorAll('.fabrow').length; UI.closeAll(); out.bak = G.fabFurn(b, O.PBOARD).acts.length; out.is = JOBS[b.def.work].n; out.svc = UI.svcItems(b, 'work').length; out.dukkan = SHOPS.armsworks.weapons.length; return out;
      });
      t.eq(r.L, [['guns', 3]], 'stok kadar satar'); t.ok(r.ucuz, 'silahçıdan ucuz'); t.eq([r.kalan, r.para], [0.4, 0], 'üç sandık alınır'); t.eq([r.pano, r.bak, r.svc, r.dukkan], [5, 1, 1, 6], 'pano, iş, satış'); t.eq(r.is, 'Fabrikada Çalış', 'iş');
    });

    await t.step('satın alınınca senin deponla döner: gündelikler, toptan satış, saatler; malı bitince makineler durur', async () => {
      const r = await p.evaluate(() => {
        const out = {}, b = G.fabB(); G.law.level = 0; G.player.money = 9000; G.bank = 1500; out.al = G.buyBiz(b); const z = G.bizOf(b); out.para = Math.round(G.player.money); z.src = 'auto'; G.bizEventRoll = () => {}; G.bizRobbery = () => {}; FB.at(10); G.fabTick(); out.on = G.fabNow().on; out.g = G.fabNow().g === z.g; const d = Math.floor(G.clock / 1440); for (let i = 0; i < 6; i++) G.advanceClock(1440);
        const D = z.led.slice(-3); out.toptan = D.every(q => q.bulk > 60); out.ucret = +D[2].wage.toFixed(1); out.net = D.map(q => Math.round(q.net)); out.silah = Math.min(...D.map(q => (q.it.b_guns || 0))); out.dusuk = [G.fab.low.guns, G.fab.low.arms]; FB.at(10); z.g.coal = 0; G._fabN = null; out.dur = G.fabNow().why; z.g.coal = 5; z.off.b_guns = z.off.b_arms = 1; G._fabN = null; out.idle = G.fabNow().why; z.off = {}; z.hrs = [9, 15]; FB.at(16); out.saat = G.fabNow().why; z.hrs = [7, 18];
        out.pay = +(G.sectors().demir.share !== undefined ? G.sectors().demir.share : G.sectors().demir.mine / G.sectors().demir.tot).toFixed(2); return out;
      });
      t.eq([r.al, r.para, r.on, r.g], [true, 1500, true, true], 'satın alınır, dönmeye devam eder'); t.ok(r.toptan && r.silah >= 2, 'her gün sandık satar', r); t.ok(r.ucret > 4.5 && r.ucret < 5.5, 'gündelikler ödenir', r); t.ok(r.net.every(n => n > 0 && n < 120) && r.net.reduce((a, n) => a + n, 0) / 3 > 30, 'kârı büyük ama ölçülü', r); t.ok(r.dusuk[0] < 0.35, 'üretim sürdükçe pazar rahat', r); t.eq([r.dur, r.idle, r.saat], ['coal', 'idle', 'off'], 'durma nedenleri'); t.ok(r.pay < 0.5, 'tek başına sektörü ele geçirmez', r);
    });

    await t.step('kayıt: numarası, yeri, sahibi ve deposu aynı; fabrikasız eski kayda kendiliğinden gelir, öbür binalar kaymaz', async () => {
      const r = await p.evaluate(async () => {
        const sum = () => { const b = G.fabB(), z = b && G.bizOf(b); return [b && b.id, b && b.x, b && b.y, G.fab.s, z ? Math.round(z.g.iron * 10) : 0, G.world.buildings.length, G.cmp.fort.bs[0].id, G.cmp.prison.bs[0].id, Math.round(G.fab.tot)]; }, out = {}; FB.at(10); G.player.hp = 100; const x = G.fabB().door; TH.goto(x.x, x.y + 60); G.saveGame(true); out.a = sum(); out.evA = G.fabHouses().map(b => b.id).length; out.ok = await G.loadGame(G.slot, 'auto'); await new Promise(r => setTimeout(r, 200)); out.b = sum();
        // eski kayıt: fabrika alanı yok, işletme listesinde de yok
        const k = slotKey(G.slot, 'auto'), d = JSON.parse(Platform.get(k)); delete d.fab; d.biz = []; Platform.set(k, JSON.stringify(d)); out.ok2 = await G.loadGame(G.slot, 'auto'); await new Promise(r => setTimeout(r, 200)); out.c = sum(); out.note = G.loadNote && G.loadNote.bad; out.tek = G.world.buildings.filter(b => b.type === 'armsworks').length; G.fabTick(); out.w = G.fab.up; out.ev = [out.evA, G.fabHouses().length, G.residents(G.fab.t).filter(r => r.occ === 'factory').length]; return out;
      });
      t.ok(r.ok && r.ok2, 'açılır', r); t.eq(r.b, r.a, 'aynı fabrika'); t.eq([r.tek, r.w], [1, true], 'eski kayda gelir ' + JSON.stringify(r)); t.eq(r.ev, [4, 4, 19], 'evleri ve işçileriyle'); t.eq(r.c.slice(6, 8), r.a.slice(6, 8), 'kale ve hapishane yerinde'); t.ok(!r.note || !r.note.length, 'bozuk parça yok', r.note);
    });
    await t.step('ilk yer doluysa (oyuncunun kampı, evi) yedek yerlerden birine kurulur: kapısı ve yolu açık', async () => {
      const r = await p.evaluate(async () => {
        const out = { bos: FAB.sites.map((s, i) => i < 2 || G.fabFree(s, [])), yol: [], ad: [] }, F0 = G.fab;
        for (const i of [2, 3, 4]) { G.fabMount({ s: i }, []); const F = G.fab, b = G.fabB(); if (!b) { out.yol.push('yok'); continue; } const W = G.world; (out.arb = out.arb || []).push(F.cp && F.cp.S[0] > 500 && F.cp.L - F.cp.S[1] > 500 ? F.cp.P.filter(p => W.blocked(p[0], p[1], 7)).length : -1); const q = F.rd[F.rd.length - 1], k_ = q && W.tile[(q[1] | 0) * WW + (q[0] | 0)], n = k_ === T.ROAD || isStoneT(k_); let k = 0, at = [F.gx - 40, F.gy]; const e = new NPC(at[0], at[1], 'town', {}); TH.goto(at[0], at[1] + 20); G.addEnt(e); FB.at(11); for (; k < 20 * 40; k++) if (G.navGo(e, b.door.x, b.door.y + 12, 1 / 20, 60, { near: 6 }) !== 'moving') break; out.yol.push(!!n && Math.hypot(e.x - b.door.x, e.y - b.door.y - 12) < 30); out.ad.push(b.town); e.remove = true; }
        return out;
      });
      t.eq(r.bos, [true, true, true, true, true], 'yedek yerler boş'); t.eq(r.yol, [true, true, true], 'yol bağlanır, kapısına yürünür'); t.eq(r.ad, ['fortmercy', 'coyote', 'cedarfalls'], 'kasabaları'); t.eq(r.arb, [0, 0, 0], 'araba yolları açık');
    });
    t.eq(errs, [], 'sayfa hatası yok');
  },
};
