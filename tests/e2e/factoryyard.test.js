'use strict';
/* Fabrikanın tesisi (js/factoryyard.js): ofis, kantin, ambar; mal ve sevkiyat arabaları gerçekten gelir, hamallar sandıkları tek tek
   taşır, depodaki sayı tutar; uzaktayken de aynı iş saatle yürür; araba soyulursa mal gelmez; senin fabrikanda gelen sipariş, giden satıştır */
module.exports = {
  name: 'Fabrika tesisi', timeout: 240000,
  async run(t) {
    const p = await t.newGame(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; G.frame = () => {}; G.render = () => {}; G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0.1, fogI: 0 };
      window.FY = {
        at(h) { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; G._fabN = null; }, go(x, y) { TH.goto((G.fab.X + x) * TS, (G.fab.Y + y) * TS); },
        sn(s, f) { for (let i = 0; i < s * 20; i++) { G.update(1 / 20); if (f && f()) return true; } return false; }, plan() { const F = G.fab; for (const q of F.tr) if (q.w) { q.w.remove = true; q.w = null; } F.tr = []; F.td = -1; F.c = G.clock; },
        top(g) { return Object.values(G.fab.g).reduce((a, v) => a + v, 0); }, tut() { return G.ents.filter(e => e.post && e.post.hold).length; },
      };
    });

    await t.step('yapılar: ofis, kantin, ambar açık arazide; kapıları vardiyada açılır; araba yolu kapıdan girer, rampadan geçer, öbür kapıdan çıkar', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, F = G.fab, C = F.cp, out = { tur: F.bs.map(b => b.type), giris: F.bs.every(b => b.enter), kapali: C.P.filter(q => W.blocked(q[0], q[1], 8)).length, ro: !!F.ro }; FY.go(30, 18); FY.at(10); out.acik = F.bs.every(b => G.doorOpen(b)); FY.at(2); out.gece = F.bs.some(b => G.doorOpen(b)); FY.at(10);
        const inY = (q) => q[0] > F.X * TS && q[1] > F.Y * TS && q[1] < (F.Y + FAB.H) * TS && q[0] < (F.X + FAB.W) * TS; out.uc = [inY(C.P[0]), C.P.some(inY), inY(C.P[C.P.length - 1])]; out.sira = C.y0 < C.S[0] && C.S[0] < C.S[1] && C.S[1] < C.y1; out.uzun = Math.round(C.L);
        out.kose = Math.max(...C.P.slice(2).map((q, i) => { const a = C.P[i], b = C.P[i + 1]; return Math.abs(angDiff(Math.atan2(b[1] - a[1], b[0] - a[0]), Math.atan2(q[1] - b[1], q[0] - b[0]))); })); out.koltuk = F.mess.seats.length; out.rol = G.fabStaff().filter(([r]) => r.fr).map(([r]) => G.occName(r)); return out;
      });
      t.eq(r.tur, ['fabhq', 'fabmess', 'fabstore'], 'üç yapı'); t.ok(r.giris && r.acik && !r.gece, 'kapılar', r); t.eq([r.kapali, r.ro, r.sira], [0, true, true], 'yol açık'); t.eq(r.uc, [false, true, false], 'yoldan gelir, yola gider'); t.ok(r.uzun > 2500 && r.kose < 0.8, 'dönüşler arabaya uygun', r); t.eq(r.koltuk, 16, 'on altı sandalye');
      t.eq(r.rol.slice().sort(), ['Genel Müdür', 'Kantin Aşçısı', 'Rampa Hamalı', 'Rampa Hamalı', 'Sevkiyat Memuru'], 'görevliler');
    });

    await t.step('mal kabul: araba kapıdan girer, rampada durur; hamallar sandıkları yığına taşır; boşalınca güney kapısından çıkar', async () => {
      const r = await p.evaluate(() => {
        const F = G.fab, out = {}; F.g = { iron: 5, wood: 3, coal: 4, guns: 3, arms: 3 }; FY.go(58, 22); FY.at(6.2); FY.plan(); G.fabSim(); FY.sn(1); FY.at(6.6); FY.sn(5); const L = F.tr.filter(q => q.k === 'in'); out.n = L.length; out.yuk = L[0].c.length; const q = L[0]; out.basta = L[0].c.join();
        FY.sn(90, () => q.w && q.st === 1); const w = q.w; FY.sn(1); out.durdu = !!w && q.st === 1 && w.spd === 0; out.yer = w && [Math.round((w.x / TS - F.X) * 2) / 2, Math.round((w.y / TS - F.Y) * 2) / 2]; out.surucu = !!(w && w.driver); G.fabNow().why; const say = () => FAB.RAW.reduce((a, g) => a + F.g[g], 0) + q.c.length + FY.tut(); const uret = () => F.made.guns * 4.3 + F.made.arms * 1.3, s0 = say() + uret(); let tas = 0, mem = 0, son = 0;
        FY.sn(70, () => { if (FY.tut()) tas = Math.max(tas, FY.tut()); const c = G.fabWho('clerk'); if (c && c.y / TS - F.Y > 12.5 && c.post.at) mem = 1; son = say() + uret(); return q.st === 2; }); out.bos = q.st === 2 && q.c.length === 0; out.tas = tas; out.mem = mem; out.fark = +(son - s0).toFixed(2); let kapi = 0; FY.sn(110, () => { if (q.w && Math.abs(q.w.y / TS - F.Y - FAB.H) < 1 && Math.abs(q.w.x / TS - F.X - 42.5) < 2.2) kapi = 1; return q.st === 3 || (q.w === null && q.st > 2); }); out.kapi = kapi; out.artik = q.w && Math.round(F.cp.L - q.w.s); return out;
      });
      t.ok(r.n >= 2 && r.yuk === 8, 'eksik mal arabalara bölünür', r); t.ok(r.durdu && r.surucu, 'rampada durur', r); t.ok(Math.abs(r.yer[0] - 59) <= 1 && Math.abs(r.yer[1] - 15) <= 0.6, 'yanaşma yeri', r); t.ok(r.bos && r.tas >= 1 && r.tas <= 2, 'sandıkları hamallar taşır', r); t.eq(r.mem, 1, 'memur rampaya çıkar'); t.ok(Math.abs(r.fark) < 0.35, 'sandık sayısı tutar', r); t.eq(r.kapi, 1, 'güney kapısından çıkar');
    });

    await t.step('sevkiyat: yapılan sandıklar arabaya yüklenir, depodan düşer; geriye elde satılacak pay kalır', async () => {
      const r = await p.evaluate(() => {
        const F = G.fab, out = {}; F.g.iron = F.g.wood = F.g.coal = 12; FY.go(62, 21); FY.at(13.6); F.c = G.clock; F.g.guns = 7.2; F.g.arms = 6.4; let q = F.tr.find(q => q.k === 'out' && q.st === 0); if (!q) { FY.plan(); G.fabPlanDay(Math.floor(G.clock / 1440)); q = F.tr.find(q => q.k === 'out'); } for (const o of F.tr) if (o !== q && o.k === 'in') { o.st = 3; if (o.w) { o.w.remove = true; o.w = null; } } q.at = G.clock + 25; const m0 = [F.made.guns, F.made.arms]; FY.sn(60, () => q.w && q.st === 1); out.geldi = q.st === 1; FY.sn(80, () => q.st === 2); out.gitti = q.st === 2; out.yuk = q.c.slice().sort().join(); out.w = q.w && q.w.crates === q.c;
        out.fark = +(7.2 + 6.4 + F.made.guns - m0[0] + F.made.arms - m0[1] - F.g.guns - F.g.arms - q.c.length).toFixed(2); out.kal = [Math.floor(F.g.guns), Math.floor(F.g.arms)]; G.fabTripBoard(); out.defter = document.querySelectorAll('.fabrow').length; UI.closeAll(); return out;
      });
      t.ok(r.geldi && r.gitti && r.w, 'yüklenir, gider', r); t.ok(/guns/.test(r.yuk) && /arms/.test(r.yuk) && r.yuk.split(',').length >= 6, 'silah ve cephane', r); t.ok(Math.abs(r.fark) < 0.05, 'depodan düşer', r); t.ok(r.kal.every(n => n >= 3 && n <= 5), 'pay kalır', r); t.ok(r.defter >= 2, 'sevkiyat defteri');
    });

    await t.step('kantin ve ofis: öğlen masalar dolar, aşçı servis yapar, oyuncu da yer; genel müdür makamındadır, günde iki kez dolaşır', async () => {
      const r = await p.evaluate(() => {
        const F = G.fab, W = G.world, out = {}; F.tr = []; FY.go(43.5, 13); FY.at(11.98); FY.sn(30); const O_ = G.ents.filter(e => e.post && e.state === 'sit' && W.buildingAtPx(e.x, e.y) === F.mess); out.otur = O_.length; out.ayri = new Set(O_.map(e => Math.round(e.x) + ',' + Math.round(e.y))).size; out.tabak = F.heaps.filter(h => h.type === 'fmeal' && h.n === 1).length; const a = G.fabWho('cook'); out.asci = a && a.post.tk; G.player.hunger = 40; G.player.money = 20; const A = G.fabYardFurn(F.mess, O.COUNTER); out.ac = A.acts.length; A.acts[0].fn(); out.tok = G.player.hunger > 60; UI.closeAll(); let hz = 0; for (const e of [...O_, a]) { const q = {}; e.act3(q, new Float32Array(16), G.t, {}); if ([2, 3, 4, 5, 6, 7].some(k => q[k] && q[k].some(v => !isFinite(v) || Math.abs(v) > 3.2))) hz++; } out.hz = hz;
        FY.at(13.5); FY.sn(4); out.kalk = G.ents.filter(e => e.post && e.state === 'sit').length; FY.go(10.5, 27.4); FY.at(11); FY.sn(30); const m = G.fabWho('gm'); out.makam = m && W.buildingAtPx(m.x, m.y) === F.hq && m.post.tk; const D = G.fabYardFurn(F.hq, O.DESK); out.is = D.acts.map(x => x.n); FY.at(9.3); FY.sn(26); out.tur = m && W.buildingAtPx(m.x, m.y) === G.fabB(); return out;
      });
      t.ok(r.otur >= 14 && r.ayri === r.otur, 'herkes ayrı sandalyede', r); t.eq([r.tabak, r.asci, r.tok, r.hz], [8, 'servis', true, 0], 'sofra, aşçı, yemek'); t.ok(r.kalk <= 2, 'paydos bitince kalkarlar', r); t.eq(r.makam, 'makam', 'müdür ofisinde'); t.ok(r.is.some(n => /Satın Al/.test(n)) && r.is.includes('Fabrikanın Durumu') && r.is.includes('İş İste'), 'işler onunla konuşulur', r); t.ok(r.tur, 'tesisi dolaşır', r);
    });

    await t.step('uzaktayken: günler geçer, arabalar saatle gelip gider; fabrika durmaz, depo ne boşalır ne taşar', async () => {
      const r = await p.evaluate(() => {
        const F = G.fab, out = { son: [], ek: 0, miss: 0 }; TH.goto(G.world.towns[3].cx, G.world.towns[3].cy); FY.at(4.5); FY.plan(); const m = []; let dun = ''; for (let i = 0; i < 12; i++) { let iki = 0; for (let k = 0; k < 144; k++) { G.clock += 10; G.fabSim(); const h = G.hour; if (h > 7.2 && h < 17.8 && FAB.RAW.some(g => F.g[g] < 0.02)) iki++; } if (F.miss) out.miss++; else if (iki > 2 && !dun) out.ek++; dun = F.miss; m.push(Math.round(F.last.guns + F.last.arms)); out.son.push(Math.round(FY.top())); } out.m = m; out.st = F.tr.every(q => q.st === 3 || q.at > G.clock - 200); return out;
      });
      t.ok(r.ek === 0, 'malzemesiz kalmaz', r); t.ok(r.m.slice(2).filter(n => n >= 8).length >= 8, 'günlük üretim sürer', r); t.ok(r.son.every(n => n > 8 && n < 70) && r.st, 'depo dengede', r);
    });

    await t.step('soygun: sürücüsü indirilen mal arabası yüküyle sana kalır, fabrikaya o mal gelmez; sevkiyat soyulursa pazar pahalanır', async () => {
      const r = await p.evaluate(() => {
        const F = G.fab, out = {}; FY.go(30, 26); FY.at(7); F.g = { iron: 6, wood: 4, coal: 5, guns: 4, arms: 4 }; FY.plan(); G.fabPlanDay(Math.floor(G.clock / 1440)); const q = F.tr[0]; q.at = G.clock + 55; FY.sn(8, () => !!q.w); const w = q.w; out.var = !!w; const n = q.c.length, d0 = FAB.RAW.reduce((a, g) => a + F.g[g], 0); out.men = !!w; w.throwDriver(G.player); FY.sn(0.3); out.st = q.st; out.yuk = w.crates.length === n && !w.fabT; out.ara = G.cargoWagon(w); FY.sn(20); out.art = FAB.RAW.reduce((a, g) => a + F.g[g], 0) <= d0; out.eksik = F.miss; w.remove = true;
        const p0 = F.low.guns; const s = { id: 7, k: 'out', at: 0, st: 1, c: ['guns', 'arms', 'guns'], w: null }; G.fabLost({ crates: s.c }, s); out.paha = F.low.guns > p0; return out;
      });
      t.ok(r.var && r.st === 9 && r.yuk && r.ara, 'araba yüküyle kalır', r); t.ok(r.art && r.eksik && r.paha, 'fabrikaya etkisi', r);
    });

    await t.step('senin fabrikan: verilen sipariş arabayla gelir, sandıklar arabayla gider, parası gün sonunda kasada; sürücün indirilemez', async () => {
      const r = await p.evaluate(() => {
        const out = {}, b = G.fabB(), F = G.fab; G.law.level = 0; G.player.money = 9000; G.bank = 2000; G.buyBiz(b); const z = G.bizOf(b); G.bizEventRoll = () => {}; G.bizRobbery = () => {}; FY.plan(); z.src = 'none'; z.ord = []; z.g = { iron: 6, wood: 4, coal: 5, guns: 9, arms: 8 }; const d = Math.floor(G.clock / 1440); FY.at(18.5); G.bizOrder(z, 'iron', 6, d); G.bizOrder(z, 'coal', 3, d); out.sip = z.ord.reduce((a, o) => a + o.n, 0);
        FY.go(58, 22); G.clock = (d + 1) * 1440 + 5.2 * 60; G._fabN = null; F.c = G.clock - 20; G.fabSim(); const L = F.tr.filter(q => q.k === 'in'); out.araba = L.map(q => q.c.length); G.clock = (d + 1) * 1440 + 7.1 * 60; FY.sn(2); const i0 = z.g.iron; out.bekle = z.ord.length; const q = L[0]; q.at = G.clock + 20; FY.sn(60, () => q.st === 1); if (q.w) out.koru = !G.ents.some(e => false) && (() => { const A = []; G.wagonActions(q.w, (x, y, n, a) => A.push(...a)); return A.every(a => !/İndir/.test(a.n)); })(); FY.sn(80, () => q.st >= 2); out.indi = q.st >= 2; FY.sn(3); out.demir = z.g.iron > i0; for (const o of L) o.at = Math.min(o.at, G.clock); FY.go(-200, -200); for (let k = 0; k < 12; k++) { G.clock += 30; G.fabTick(); G.bizTick(); } out.bitti = z.ord.length;
        const s = F.tr.find(q => q.k === 'out'); out.shp = JSON.stringify(z.shp || {}); FY.at(20); G.fabTick(); out.shp2 = Object.values(z.shp || {}).reduce((a, v) => a + v, 0); const c0 = z.cash + G.bank; const t0 = G.clock; G.advanceClock((Math.floor(t0 / 1440) + 1) * 1440 + 30 - t0); const D = z.led[z.led.length - 1]; out.satis = D.bulk; out.adet = (D.it.b_guns || 0) + (D.it.b_arms || 0); out.sifir = Object.values(z.shp || {}).reduce((a, v) => a + v, 0); return out;
      });
      t.eq(r.sip, 9, 'sipariş verildi'); t.eq(r.araba.reduce((a, n) => a + n, 0), 9, 'siparişler arabada'); t.ok(r.bekle > 0 && r.indi && r.demir && r.bitti === 0, 'arabayla gelir', r); t.ok(r.koru !== false, 'sürücün korunur'); t.ok(r.shp2 >= 6 && r.sifir === 0 && r.adet >= r.shp2 && r.satis > 100, 'sevkiyatın parası gün sonunda', r);
    });

    await t.step('kayıt: yoldaki arabalar ve yükleri geri gelir; tesisin yapıları aynı yerdedir', async () => {
      const r = await p.evaluate(async () => {
        const F = G.fab, out = {}; FY.go(58, 22); FY.at(9); FY.plan(); const z = G.bizOf(G.fabB()); F.tr = [{ id: 991, k: 'in', at: G.clock + 60, st: 0, c: ['iron', 'coal', 'wood'] }, { id: 996, k: 'out', at: G.clock + 300, st: 0, c: [] }]; F.td = Math.floor(G.clock / 1440); G.player.hp = 100; const a = [F.bs.map(b => [b.id, b.x, b.y]).join('|'), F.tr.map(q => q.k + q.at.toFixed(0) + q.c.join()).join('|'), G.world.buildings.length]; FY.sn(2); G.saveGame(true); out.a = a; out.ok = await G.loadGame(G.slot, 'auto'); await new Promise(r => setTimeout(r, 200)); const E = G.fab; out.b = [E.bs.map(b => [b.id, b.x, b.y]).join('|'), E.tr.map(q => q.k + q.at.toFixed(0) + q.c.join()).join('|'), G.world.buildings.length]; out.tek = G.world.buildings.filter(b => b.fab).length; G.fabTick(); out.ar = G.ents.filter(e => e.kind === 'wagon' && e.fabT).length; return out;
      });
      t.ok(r.ok, 'açılır'); t.eq(r.b, r.a, 'arabalar ve yapılar'); t.eq(r.tek, 3, 'bir kez kurulur'); t.ok(r.ar <= 1, 'araba çoğalmaz', r);
    });
    t.eq(errs, [], 'sayfa hatası yok');
  },
};
