'use strict';
/* İşletme çekirdeği (js/bizcore.js): satış gerçek malı yer; fiyat, çalışan ve donanım sonucu değiştirir; gün gün defter;
   kendi üretimin kendi dükkânını besler; kayıt ve eski kaydın geçişi. */
module.exports = {
  name: 'İşletme çekirdeği',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.evaluate(() => {
      G.player.money = 50000; G.bank = 5000; window.TW = TH.town('stclement');
      // yalıtılmış deneme dükkânı: olay, soygun ve tanıtım yok
      window.MK = (type, o = {}) => { const b = TW.buildings.find(b => b.type === type && !b.shut) || G.world.buildings.find(b => b.type === type && b.town && !b.shut); for (const q of G.biz.slice()) G.bizRemove(q); const z = G.bizNew({ type, town: b.town, bid: b.id }); z.mgr = { name: 'Usta Yönetici', trait: 'honest', mood: 70 }; Object.assign(z, o); G.biz.push(z); G.bizReady(); return z; };
      window.DAYS = (z, n) => { const ev = G.bizEventRoll, rb = G.bizRobbery; G.bizEventRoll = () => {}; G.bizRobbery = () => {}; G.player.hp = 100; for (let i = 0; i < n; i++) { G.advanceClock(1440); Object.assign(G.player, { hunger: 90, thirst: 90, energy: 90 }); } G.bizEventRoll = ev; G.bizRobbery = rb; return z.led.slice(-n); };
      window.AVG = (L, k) => L.reduce((a, d) => a + (d[k] || 0), 0) / L.length;
    });

    await t.step('satış rafı ve depoyu azaltır; mal yoksa müşteri eli boş gider; kasadaki para satılanın tutarıdır', async () => {
      const r = await p.evaluate(() => {
        const z = MK('general'); z.src = 'self'; z.cash = 0; const P = G.bizProds(z).find(q => q.id === 'beans'), sh0 = z.sh.beans = 5;
        z.mgr.trait = 'honest'; z.pm = {}; let sold = 0, sum = 0; for (let i = 0; i < 40; i++) { const R = G.bizServe(z, { want: [P], self: true }); sold += R.got.length; sum += R.sum; }
        const out = { sold, left: z.sh.beans, cash: z.cash, sum, price: G.prodPrice(z, P), ls: z.cur.ls, tip: z.cur.tip };
        const y = MK('barber'), S = G.bizProds(y).find(q => q.id === 'shave'); y.g = { soap: 0.0505, herbs: 0 }; y.mt = 9999; let cut = 0; for (let i = 0; i < 40; i++) cut += G.bizServe(y, { want: [S], self: true }).got.length;
        return Object.assign(out, { cut, soap: y.g.soap });
      });
      t.eq([r.sold, r.left], [5, 0], 'raftaki beş konserve satılır'); t.ok(r.ls >= 35, 'gerisi yok diye gider', r.ls);
      t.near(r.sum, r.price * 5, 0.02, 'tutar fiyattan'); t.near(r.cash, r.sum + r.tip, 0.02, 'para (ve bahşiş) kasada');
      t.eq(r.cut, 5, '0,05 koli sabun beş tıraşa yeter'); t.near(r.soap, 0, 0.005, 'sabun biter');
    });

    await t.step('uzun sıçramada her gün deftere ayrı yazılır; kâr = gelir − gider', async () => {
      const r = await p.evaluate(() => {
        const z = MK('bakery'), d0 = G.bday; const L = DAYS(z, 6), g = (d) => d.rev + d.bulk + d.tip - d.cogs - d.wage - d.up - d.ad - d.tax - d.oth;
        return { days: L.map(d => d.d - d0), off: Math.max(...L.map(d => Math.abs(g(d) - d.net))), n: L.map(d => d.n), rev: AVG(L, 'rev'), last: z.last, net: L[5].net };
      });
      t.eq(r.days, [0, 1, 2, 3, 4, 5], 'altı ayrı gün'); t.ok(r.off < 0.03, 'defter tutar', r.off); t.ok(r.n.every(v => v > 5), 'her gün müşteri', r.n); t.ok(r.rev > 2, 'satış', r.rev); t.near(r.last, r.net, 0.01, 'dünkü kâr');
    });

    await t.step('fiyat: pahalı dükkâna az kişi gelir ve vazgeçer, ucuz dükkân kalabalıktır', async () => {
      const r = await p.evaluate(() => { const go = (m) => { const z = MK('general'); G.staffHire(z, G.staffPool(z)[0]); for (const q of G.bizProds(z)) G.prodSet(z, q.id, m); const v = G.bizPull(z).v, L = DAYS(z, 5); return { v, n: AVG(L, 'n'), lp: AVG(L, 'lp') }; }; return { cheap: go(0.8), norm: go(1), dear: go(1.6) }; });
      t.ok(r.cheap.v > r.norm.v && r.norm.v > r.dear.v, 'çekicilik fiyatla düşer', r); t.ok(r.cheap.n > r.dear.n * 1.15, 'müşteri sayısı', r); t.ok(r.dear.lp > r.norm.lp + 2, 'pahalı diye gidenler', r);
    });

    await t.step('tezgâhtar kuyruğu, usta üretimi, hamal temizliği artırır', async () => {
      const r = await p.evaluate(() => {
        const z = MK('bakery'), pool = (role) => ({ id: 'x', role, sex: 'f', sk: 3, tr: '', name: 'Deneme ' + role, seed: 5, w: G.fairWage(role, 3, '', 1) });
        const a = [G.bizServeCap(z), G.bizMakePool(z)]; G.staffHire(z, pool('clerk')); const b = [G.bizServeCap(z), G.bizMakePool(z)]; G.staffHire(z, pool('maker')); const c = [G.bizServeCap(z), G.bizMakePool(z)];
        const full = z.staff.length >= G.bizSlots(z), over = G.staffHire(z, pool('porter')); G.staffFire(z, z.staff[0]); G.staffHire(z, pool('porter')); z.cln = 40; DAYS(z, 3); return { a, b, c, full, over: !!over, cln: z.cln, wage: AVG(z.led.slice(-2), 'wage') };
      });
      t.ok(r.b[0] > r.a[0] * 1.3 && r.b[1] === r.a[1], 'tezgâhtar', r); t.ok(r.c[1] > r.b[1] * 1.3, 'usta', r); t.ok(r.full && !r.over, 'küçük dükkânda iki kişilik yer'); t.ok(r.cln > 45, 'hamal temizler', r.cln); t.ok(r.wage > 0.5, 'ücret deftere yazılır', r.wage);
    });

    await t.step('donanım: yerleşir, etki eder, yıpranır, bozulunca etkisiz kalır, onarılır', async () => {
      const r = await p.evaluate(() => {
        const z = MK('bakery'), f0 = G.bizFx(z), cap0 = G.depotCap(z), m0 = G.player.money; G.bizEqBuy(z, 'O'); G.bizEqBuy(z, 'δ'); const f1 = G.bizFx(z), placed = G.bizEqCount(z);
        const paid = m0 - G.player.money; DAYS(z, 3); const wear = z.wear.O; z.wear.O = 0; G.bizTouch(z); const f2 = G.bizFx(z).make, c = G.bizRepairCost(z, 'O'); G.bizEqFix(z, 'O');
        const b = G.bizBuilding(z), W = G.world; let door = 0; const D = Math.floor(b.door.x / TS), y0 = b.y + b.h - 2; for (let y = y0; y > y0 - 2; y--) if (!W.solid[y * WW + D]) door++;
        return { mk: [f0.make, f1.make, f2, G.bizFx(z).make], cap: [cap0, G.depotCap(z)], placed: [placed.O, placed['δ']], paid, price: BIZ_EQ.O.p + BIZ_EQ['δ'].p, wear, c, door };
      });
      t.ok(r.mk[1] > r.mk[0], 'ikinci fırın üretimi artırır', r.mk); t.ok(r.mk[2] < r.mk[1], 'bozuk fırın işlemez', r.mk); t.near(r.mk[3], r.mk[1], 0.001, 'onarım geri getirir'); t.eq(r.cap[1] - r.cap[0], 4, 'depo rafı +4 sandık');
      t.eq(r.placed, [2, 1], 'dükkâna kendiliğinden yerleşir'); t.near(r.paid, r.price, 0.02, 'liste fiyatı'); t.ok(r.wear < 100 && r.wear > 80, 'yıpranır', r.wear); t.ok(r.c > 0, 'onarım ücreti'); t.eq(r.door, 2, 'kapı önü açık kalır');
    });

    await t.step('sipariş: azalan mal ertesi sabah gelir; kendi değirmenin fırınına ucuza un verir', async () => {
      const r = await p.evaluate(() => {
        const z = MK('bakery'); z.src = 'auto'; for (const g in z.g) z.g[g] = 0.1; G.bank = 500; DAYS(z, 2); const got = z.g.flour, had = z.ord.length;
        const b = G.world.buildings.find(b => b.type === 'mill' && b.town && !b.shut), m = G.bizNew({ type: 'mill', town: b.town, bid: b.id }); G.biz.push(m); m.g.flour = 8; const own = G.bizMakers('flour').includes(m), spare = G.bizSpare(m, 'flour');
        z.g.flour = 0; z.ord = []; const c0 = m.cash, o = G.bizOrder(z, 'flour', 2); return { got, had, own, spare, chain: G.chainPrice(z, 'flour') < G.goodTown('flour', z.town) * 1.18, left: m.g.flour, paid: m.cash - c0, from: z.ord[0] && z.ord[0].own };
      });
      t.ok(r.got > 0.5, 'un geldi', r); t.ok(r.own && r.spare > 2, 'değirmenin fazlası', r); t.ok(r.chain, 'zincir fiyatı ucuz'); t.near(r.left, 6, 0.01, 'değirmenin deposundan düşer'); t.ok(r.from !== undefined, 'sipariş kendi değirmeninden');
    });

    await t.step('her tür yönetici tek başına da zarar etmez; iyi yönetilen dükkân belirgin çok kazanır', async () => {
      const r = await p.evaluate(() => { const o = {}; for (const k of ['bakery', 'saloon', 'smith', 'hotel']) { const z = MK(k), a = AVG(DAYS(z, 8), 'net'); const y = MK(k); for (const role of ['clerk', 'maker']) G.staffHire(y, { id: 'q', role, sex: 'm', sk: 3, tr: '', name: 'İyi ' + role, seed: 3, w: G.fairWage(role, 3, '', BIZ[k].tier) * 1.05 }); G.bizEqBuy(y, 'α'); G.bizEqBuy(y, 'm'); y.rat = 4; const b = AVG(DAYS(y, 8), 'net'); o[k] = [+a.toFixed(2), +b.toFixed(2)]; } return o; });
      for (const k in r) t.ok(r[k][0] > -1, k + ' kendi başına ayakta', r); t.ok(Object.keys(r).filter(k => r[k][1] > r[k][0]).length >= 3, 'emek karşılığını verir', r);
    });

    await t.step('kayıt: dükkânın her şeyi korunur; güncellemeden önceki kayıt yeni düzene geçer', async () => {
      const r = await p.evaluate(async () => {
        const z = MK('bakery'); G.staffHire(z, G.staffPool(z)[0]); G.bizEqBuy(z, 'α'); G.prodSet(z, 'bread', 1.2); G.bizRename(z, 'Altın Somun'); G.firm.xp = 123; DAYS(z, 2); const key = (z) => JSON.stringify([z.nm, z.pm, z.sh, z.g, z.wear, z.plan.m, z.staff.map(s => [s.name, s.role, s.w, s.sk]), z.led.length, z.hrs, z.cash]);
        const a = key(z), x0 = G.firm.xp; G.saveGame(true); await G.loadGame(G.slot, 'auto'); const y = G.biz[0], b = G.bizBuilding(y), same = key(y) === a, eq = G.bizEqCount(y)['α'], sign = b.sgn, xp = G.firm.xp;
        const sv = G.saveBiz(), gen = TH.town('stclement').buildings.find(q => q.type === 'general'); G.loadBiz({ list: [{ type: 'general', town: 'stclement', bid: gen.id, stock: 6, cash: 14, since: 1, last: 1, total: 30, bank: true, mgr: { name: 'Eski Dost', trait: 'honest' } }], lots: [] }); G.bizReady(); const o = G.biz[0];
        const old = { cash: o.cash, bank: o.bank, mgr: o.mgr.name, stock: o.stock, depot: G.depotUsed(o), shelf: Object.values(o.sh).some(v => v > 0), firm: !!G.firm }; G.advanceClock(1440 * 2); old.led = o.led.length; old.n = o.led[1].n;
        return { same, eq, sign, xp, x0, old, sv: !!sv.firm };
      });
      t.ok(r.same, 'dükkân birebir aynı'); t.eq(r.eq, 1, 'yazar kasa yerinde'); t.eq(r.sign, 'Altın Somun', 'tabela'); t.near(r.xp, r.x0, 0.001, 'şirket puanı');
      t.eq([r.old.cash, r.old.bank, r.old.mgr, r.old.stock], [14, true, 'Eski Dost', undefined], 'eski kayıttaki kasa ve yönetici'); t.ok(r.old.depot > 3 && r.old.shelf && r.old.firm, 'yeni düzende mal ve şirket', r.old); t.ok(r.old.led === 2 && r.old.n > 5, 'çalışmaya devam eder', r.old);
      t.eq(errs, [], 'sayfa hatası yok');
    });
  },
};
