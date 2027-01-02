'use strict';
/* Şirket (js/bizfirm.js): basamaklar, çalışan bulma ve moral, tanıtım (kapıda çalan bando), kararlar, sözleşme, kredi, vergi,
   sigorta, soygun, dükkândaki çalışanlar, ad ve tabela, satış. */
module.exports = {
  name: 'Şirket',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.evaluate(() => {
      G.player.money = 5000; G.bank = 1000; const TW = window.TW = TH.town('stclement'), b = window.B = TW.buildings.find(b => b.type === 'bakery' && !b.shut); G.buyBiz(b, 135); window.Z = G.bizOf(b);
      window.STEP = (n, r) => { for (let i = 0; i < n; i++) { G.fno = (G.fno || 0) + 1; Input.poll(1 / 30); G.update(1 / 30); Input.endFrame(); } };
      window.NOON = () => { G.clock = Math.floor(G.clock / 1440) * 1440 + 11 * 60; G.bizTick(); };
      window.QUIET = (fn) => { const a = G.bizEventRoll, c = G.bizRobbery; G.bizEventRoll = () => {}; G.bizRobbery = () => {}; try { return fn(); } finally { G.bizEventRoll = a; G.bizRobbery = c; } };
    });

    await t.step('kasabada iş arayanlar: aynı gün aynı kişiler; tutulan işe başlar, morali ücretle değişir, mutsuz olan gider', async () => {
      const r = await p.evaluate(() => QUIET(() => {
        const z = Z, L = G.staffPool(z), M = G.staffPool(z), roles = new Set(L.map(c => c.role)); const s = G.staffHire(z, L[0]), out = { same: L.map(c => c.name).join() === M.map(c => c.name).join(), n: L.length, roles: roles.size, gone: !G.staffPool(z).some(c => c.name === s.name) };
        const m0 = s.mood; for (let i = 0; i < 6; i++) G.staffDaily(z); G.staffWage(z, s, s.w * 1.6); const m1 = s.mood; for (let i = 0; i < 12; i++) G.staffDaily(z); const m2 = s.mood; G.staffBonus(z, s);
        s.tr = ''; s.w = 0.1; s.sick = 0; let k = 0; const rr = Math.random; Math.random = () => 0.2; for (; k < 60 && z.staff.includes(s); k++) G.staffDaily(z); Math.random = rr; return Object.assign(out, { m0, m1, m2, quit: k }); }));
      t.ok(r.same && r.n >= 4 && r.roles >= 3 && r.gone, 'aday listesi', r); t.ok(r.m2 > r.m1, 'iyi ücret morali yükseltir', r); t.ok(r.quit < 60, 'boğaz tokluğuna çalışmaz, ayrılır', r.quit);
    });

    await t.step('içerideyken çalışanlar yerinde görünür ve seninle konuşur; ikramiye günde bir kez', async () => {
      const r = await p.evaluate(() => { NOON(); for (const role of ['clerk', 'maker']) G.staffHire(Z, Object.assign(G.staffPool(Z).find(c => c.role === role), {})); TH.inside(B); STEP(40);
        const E = Z.staff.map(s => s.ent), inn = E.map(e => !!e && G.world.buildingAtPx(e.x, e.y) === B && !G.world.blocked(e.x, e.y, 3)); const e = E.find(Boolean), acts = G.npcActions(e).map(a => a.n), said = []; e.say = (q) => said.push(q);
        const A = G.npcActions(e); A[0].fn(); const w0 = G.player.money; A[1].fn(); const w1 = G.player.money; G.npcActions(e)[1].fn(); const out = { inn, acts, said, paid: w0 - w1, again: w1 - G.player.money }; TH.goto(B.door.x, B.door.y + 60); STEP(5); out.left = Z.staff.filter(s => s.ent).length; return out; });
      t.eq(r.inn, [true, true], 'ikisi de içeride, boş karoda'); t.ok(r.acts.some(a => /İşler Nasıl/.test(a)) && r.acts.some(a => /İkramiye/.test(a)), 'konuşma seçenekleri', r.acts);
      t.ok(r.said.length >= 2, 'yanıt verir', r.said); t.ok(r.paid > 0 && r.again === 0, 'ikramiye günde bir kez', r); t.eq(r.left, 0, 'sen çıkınca kaldırılırlar');
    });

    await t.step('tanıtım: bedeli ödenir, çekicilik artar, süresi biter; bandolu tanıtımda üç çalgıcı kapıda çalar', async () => {
      const r = await p.evaluate(() => { NOON(); Z.ads = []; Z._pk = 0; const v0 = G.bizPull(Z).v, m0 = G.player.money; G.adStart(Z, 'band'); const v1 = G.bizPull(Z).v, twice = G.adStart(Z, 'band'); TH.goto(B.door.x, B.door.y + 70); STEP(45);
        const L = G._band.L.map(e => [e.band, e.anim && e.anim.k, Math.round(dist(e.x, e.y, B.door.x, B.door.y))]), door = G._band.L.every(e => Math.abs(e.x - B.door.x) > 14); const shout = !!G.adShout(G.bizTown(Z.town)); QUIET(() => G.advanceClock(1440 * 2)); STEP(40); return { v0, v1, paid: m0 - G.player.money, twice, L, door, shout, ads: Z.ads.length, gone: G._band.L.length }; });
      t.ok(r.v1 > r.v0 * 1.2 && r.paid > 0 && !r.twice, 'ilan', r); t.eq(r.L.map(q => q[0]).sort(), ['drum', 'fiddle', 'horn'], 'üç çalgıcı'); t.ok(r.L.every(q => q[0] === q[1] && q[2] < 90) && r.door, 'kapının yanında çalarlar, yolu kapamazlar', r.L); t.ok(r.shout, 'gazeteci çocuk adını bağırır'); t.eq([r.ads, r.gone], [0, 0], 'süre bitince dağılırlar');
    });

    await t.step('karar bekleyen olay: süresi dolunca yönetici güvenli seçeneği uygular', async () => {
      const r = await p.evaluate(() => { Z.ev = []; G.bizEventAdd(Z, 'press', {}, 1); const hud = Z.ev.length; const rr = Math.random; Math.random = () => 0.999; try { G.advanceClock(1440 * 2); } finally { Math.random = rr; } return { hud, left: Z.ev.filter(e => e.ask).length }; });
      t.eq(r, { hud: 1, left: 0 }, 'karar kendiliğinden kapanır');
    });

    await t.step('sözleşme: imzala, malı kapısına bırak, ödemeni ve itibarını al; yetişmezse cayma bedeli', async () => {
      const r = await p.evaluate(() => { const cb = TW.buildings.find(b => b.type === 'doctor'); const mk = () => ({ id: 'k' + Math.random(), o: 'doctor', who: 'Kasaba Doktoru', town: 'stclement', bt: 'doctor', g: 'meds', n: 3, done: 0, pay: 25, days: 3, exp: G.bday + 4, on: false, honor: 0 });
        G.firm.con = [mk()]; const c = G.firm.con[0]; const none = G.conAt(cb); G.conTake(c); G.firm.con.push(mk()); const second = G.conTake(G.firm.con[1]); G.firm.con.length = 1; G.world.discovered; TH.goto(cb.door.x, cb.door.y + 12); STEP(3);
        G.addEnt(new Crate(cb.door.x + 20, cb.door.y + 14, 'meds')); G.addEnt(new Crate(cb.door.x - 20, cb.door.y + 14, 'dry')); STEP(2); const m0 = G.player.money + G.bank, x0 = G.firm.xp; G.conDeliver(c, cb); const part = c.done; G.player.carry = new Crate(0, 0, 'meds'); for (let i = 0; i < 1; i++) G.addEnt(new Crate(cb.door.x + 26, cb.door.y + 20, 'meds')); STEP(2); G.conDeliver(c, cb);
        const out = { none: !!none, second: !!second, part, done: !G.firm.con.length, paid: G.player.money + G.bank - m0, xp: G.firm.xp > x0, dry: G.ents.some(e => e.kind === 'crate' && e.g === 'dry' && !e.remove) };
        const late = mk(); G.firm.con = [late]; G.conTake(late); const b0 = G.bank; QUIET(() => { const cm = G.conMake; G.conMake = () => null; G.advanceClock(1440 * 5); G.conMake = cm; }); return Object.assign(out, { broke: !G.firm.con.includes(late), honor: G.honor }); });
      t.ok(!r.none && !r.second, 'imzasız teslim yok; Esnaf aynı anda bir sözleşme yürütür', r); t.eq(r.part, 1, 'yalnız istenen mal alınır'); t.ok(r.done && r.dry, 'üç sandık tamam'); t.near(r.paid, 25, 0.01, 'ödeme'); t.ok(r.xp, 'şirket puanı'); t.ok(r.broke, 'geciken sözleşme bozulur');
    });

    await t.step('şirket basamağı: puanla yükselir, çalışan yeri ve nakliyeci artar, toptan mal ucuzlar', async () => {
      const r = await p.evaluate(() => { G.firm.xp = 0; const a = [G.firmLv(), G.bizSlots(Z), G.haulMax(), G.bizEqPrice(Z, 'α')]; G.firmXp(FIRM_LV[2].need + 1); return { a, b: [G.firmLv(), G.bizSlots(Z), G.haulMax(), G.bizEqPrice(Z, 'α')] }; });
      t.eq(r.a[0], 0, 'Esnaf'); t.eq(r.b[0], 2, 'üçüncü basamak'); t.ok(r.b[1] > r.a[1] && r.b[2] > r.a[2] && r.b[3] < r.a[3], 'ayrıcalıklar', r);
    });

    await t.step('kredi, vergi, sigorta ve ödenmeyen kredide el koyma', async () => {
      const r = await p.evaluate(() => QUIET(() => { const b0 = G.bank, m0 = G.player.money, mx = G.loanMax(); G.loanTake(100); const L = Object.assign({}, G.firm.loan), got = G.bank + G.player.money - b0 - m0; G.advanceClock(1440); const paid = L.left - G.firm.loan.left;
        G.firm.tax = 12; G.firm.due = 0; const d = G.dpy - (G.bday % G.dpy); const ln = G.firm.loan; G.firm.loan = null; G.bank = 0; G.advanceClock(1440 * d); G.firm.loan = ln; const due = G.firm.due; G.bank = 200; G.taxPay(); const due2 = G.firm.due;
        Z.cash = 100; Z.ins = false; G.robLoss(Z); const a = 100 - Z.cash; Z.cash = 100; Z.ins = true; G.robLoss(Z); const c = 100 - Z.cash; Z.ins = false;
        const n0 = G.biz.length; G.bank = 0; for (const z of G.biz) { z.cash = 0; z.bank = false; } let k = 0; for (; k < 9 && G.firm.loan; k++) { G.bank = 0; G.firmDaily(); } return { mx, got, paid, pay: L.pay, due, due2, a, c, k, n0, n1: G.biz.length }; }));
      t.ok(r.mx >= 100 && Math.abs(r.got - 100) < 0.01, 'kredi verilir', r); t.near(r.paid, r.pay, 0.02, 'günlük taksit'); t.ok(r.due > 10, 'yıl dönümünde vergi', r.due); t.eq(r.due2, 0, 'vergi ödenir'); t.ok(r.a > 5 && r.c < r.a * 0.35, 'sigorta zararın çoğunu karşılar', r); t.ok(r.n1 === r.n0 - 1 && r.k <= 6, 'beş ödenmeyen taksitte dükkâna el konur', r);
    });

    await t.step('soygun: haydutlar göz önünde belirmeden gelir; yenilirse kasa kurtulur, uzaktaysan para gider', async () => {
      const r = await p.evaluate(() => { G.firm.loan = null; G.player.money = 3000; if (!G.bizOf(B)) G.buyBiz(B, 135); window.Z = G.bizOf(B); const z = Z; NOON(); z.cash = 80; TH.goto(B.door.x + 30, B.door.y + 40); STEP(4); G.bizRobbery(z); STEP(1); const H = G.heist, seen = H.b.filter(n => G.onScreenResident(n, -10)).length, n = H.b.length; for (const e of H.b) e.hurt(9999, 'player', 'gun'); STEP(6); const kept = z.cash, over = !G.heist;
        z.robT = -99; TH.goto(B.door.x + 4000, B.door.y); G.bizRobbery(z); return { seen, n, kept, over, far: z.cash }; });
      t.ok(r.n >= 2 && r.seen === 0, 'en az iki haydut, ekranın dışından', r); t.ok(r.over && r.kept >= 79.9, 'kasa kurtulur', r); t.ok(r.far < 60, 'sen uzaktayken para gider', r.far);
    });

    await t.step('işletme başarımları açılır ve kazanımları işler', async () => {
      const r = await p.evaluate(() => { const A = G.achieved, off = (k) => { delete A[k]; }, K = ['boss', 'counter', 'patron', 'supplier', 'fivestar', 'magnate']; K.forEach(off); Z.rat = 4.7; G.firm.xp = FIRM_LV[4].need; Object.assign(G.stats, { businesses: 1, served: 40, hired: 8, contracts: 6 });
        const l0 = G.loanTotal(100), r0 = G.bizRate(Z, 12); G.checkAchievements ? G.checkAchievements() : G.updateStats(); return { got: K.filter(k => A[k]).length, loan: [l0, G.loanTotal(100)], rate: G.bizRate(Z, 12) / r0 }; });
      t.eq(r.got, 6, 'altı başarım'); t.ok(r.loan[1] < r.loan[0], 'kredi faizi düşer', r.loan); t.near(r.rate, 1.05, 0.002, 'yüzde beş müşteri');
    });

    await t.step('ad ve tabela değişir; satılan dükkân eski hâline döner; banka ayrı değerlenir', async () => {
      const r = await p.evaluate(() => { const z = Z; G.bizRename(z, 'Altın Somun'); const s1 = B.sgn, n1 = G.bizName(z); G.bizEqBuy(z, 'α'); const pr = G.bizSellPrice(z), b0 = G.bank, c = z.cash; G.bizSell(z); return { s1, n1, pr, got: G.bank - b0 - c, s2: B.sgn, plan: !!B.plan, own: !!G.bizOf(B), till: Object.values(G.world.obj.slice ? {} : {}).length }; });
      t.eq([r.s1, r.n1], ['Altın Somun', 'Altın Somun'], 'yeni ad tabelada'); t.near(r.got, r.pr, 0.02, 'satış bedeli bankaya'); t.eq([r.s2, r.plan, r.own], [null, false, false], 'eski hâli');
      t.eq(errs, [], 'sayfa hatası yok');
    });
  },
};
