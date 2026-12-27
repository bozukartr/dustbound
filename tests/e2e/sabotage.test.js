'use strict';
/* Karanlık rekabet (js/sabotage.js): rakip kule, depo ve rafineri yanar, patlar; ekonomiye, kanuna ve misillemeye yansır */
module.exports = {
  name: 'Karanlık rekabet',
  timeout: 120000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; Object.defineProperty(G, 'year', { configurable: true, get: () => 1905 }); window.gunEkle = (n) => { G.clock += n * 1440; }; window.gec = (s) => { for (let k = 0; k < s * 20; k++) G.blzTick(0.05); };
      // i. saha şirketin: n kuyu. Oyuncu yanında ya da uzakta durur
      window.saha = (i, n, own) => { const T = G.tycoon, f = T.oil.f[i], F = G.oilFields()[i]; G.blzNew(); Object.assign(f, { own: own === undefined ? F.co : own, w: Array.from({ length: n }, () => ({ s: 'ok' })), tk: 0, hurt: 0, gd: 0, left: 0, known: true, rem: F.res }); T.oil.mk = 1; T.dark = null; delete T.dist['o' + i]; G.law.level = 0; G.law.bounty = 0; G.law.rec = []; G.reports = []; G.lawLoc = null; G._sabC = undefined; for (const e of G.ents) if (e.oilPost !== undefined) e.remove = true; G._sabP = null; G.oilApply(i); G.secDirty(); return f; };
      window.git = (i, dx = 0, dy = 110) => { const q = G.oilPos(i); G.player.x = q.x + dx; G.player.y = q.y + dy; }; window.uzak = () => { const q = G.world.towns[0]; G.player.x = q.cx; G.player.y = q.cy; };
      window.nesne = (i, a, b) => { const F = G.oilFields()[i]; return G.world.obj[(F.y + b) * WW + F.x + a]; }; window.sabit = (v, f) => { const r = Math.random; Math.random = () => v; try { return f(); } finally { Math.random = r; } };
      const t = G.world.towns.find(q => G.oilFields().every(F => dist(q.cx, q.cy, F.x * TS, F.y * TS) > 1500)); if (t) { G.player.x = t.cx; G.player.y = t.cy; }
    });

    await t.step('meşale, kibrit ve molotof rakip kuleyi tutuşturur; kule bir süre sonra çöker, üretim durur, fiyat ve payın artar', async () => {
      const r = await p.evaluate(() => {
        const f = saha(0, 3), g = saha(1, 2, 'p'); saha(0, 3); git(0); const o = { cap: G.oilCap(0), pay: G.sectors().petrol.share, fiyat: G.oilSell(), ad: null }, q = G.sabPlants().find(q => q.k === 'well' && q.i === 0 && q.w === 1);
        const T = G.fireTarget(q.x, q.y + 14, 26); o.ad = T && T.n; T.go(G.player); o.once = nesne(0, 0, -3) === O.DERRICK; o.durum = f.w[1].s; gec(16); o.sonra = nesne(0, 0, -3) === O.WELLWRECK; o.cap2 = G.oilCap(0); o.pay2 = G.sectors().petrol.share; o.fiyat2 = G.oilSell(); o.isi = G.heatAt(q.x + 14, q.y).k;
        gec(90); o.sondu = !G.blz.some(b => b.k === 'oil'); G.shatter(G.sabPlants().find(q => q.w === 0 && q.i === 0).x + 12, G.sabPlants().find(q => q.w === 0 && q.i === 0).y, G.player); o.molotof = f.w[0].s; return o;
      });
      t.ok(r.ad === 'Sondaj Kulesi' && r.once && r.durum === 'burn' && r.sonra && r.sondu, 'kule yanar ve çöker', r); t.ok(r.cap2 < r.cap && r.pay2 > r.pay && r.fiyat2 > r.fiyat && r.isi > 0.3, 'ekonomi ve ısı', r); t.eq(r.molotof, 'burn', 'molotof');
    });

    await t.step('depo patlar, yanındakileri tutuşturur, saha petrol toplayamaz; kurşun depoyu üç isabette tutuşturur, dinamit kuleyi hemen devirir', async () => {
      const r = await p.evaluate(() => {
        const o = {}; let f = saha(0, 5); git(0, 0, 200); const d = () => G.sabPlants().find(q => q.k === 'tank' && q.i === 0), q = d(); let n = 0; const E = G.explode; G.explode = function (...a) { n++; return E.apply(this, a); };
        const x = q.x - 100, y = q.y; G.sabShot(x, y, 1, 0, 160, 30); G.sabShot(x, y, 1, 0, 160, 30); o.iki = !!G.sabFire('tank', 0); G.sabShot(x, y, 1, 0, 160, 30); o.uc = !!G.sabFire('tank', 0); sabit(0.1, () => gec(9.4)); o.patladi = n; o.depo = nesne(0, -5, 4) === O.TANKWRECK; o.cap = G.oilCap(0); o.yayildi = f.w.filter(w => w.s === 'burn').length; G.explode = E;
        f = saha(0, 5); const k = G.sabPlants().find(q => q.k === 'well' && q.w === 2 && q.i === 0); G.explode(k.x + 20, k.y, G.player); o.din = f.w[2].s; gec(1.6); o.dustu = nesne(0, 4, -1) === O.WELLWRECK;
        G.player.addItem('dynamite', 1); const z = G.sabPlants().find(q => q.i === 0 && q.k === 'well'); G.player.x = z.x + 16; G.player.y = z.y; const F = G.oilFields()[0], A = G.oilActs(Math.floor(z.x / TS), Math.floor(z.y / TS), O.DERRICK).acts.find(a => a.hold); A.fn(); o.fitil = G.projs.some(p => p.type === 'dynamite' && p.fuse > 8); o.kalan = G.player.count('dynamite'); G.projs.length = 0; return o;
      });
      t.ok(!r.iki && r.uc && r.patladi >= 1 && r.depo && r.cap === 0 && r.yayildi >= 1, 'depo', r); t.ok(r.din === 'burn' && r.dustu && r.fitil && r.kalan === 0, 'dinamit', r);
    });

    await t.step('gören olursa suç yazılır, görülmezse şüphe birikir; bekçi elindeki ateşi görünce uyarır, sonra saldırır; dedektif ödül koydurur', async () => {
      const r = await p.evaluate(() => {
        const o = {}; saha(0, 4); git(0); G.sabIgnite(G.sabPlants()[0], G.player); o.gizli = [G.reports.length, G.law.level, Math.round(G.sabD().heat)]; o.tek = G.sabD().rev.length; G.sabIgnite(G.sabPlants().find(q => q.i === 0), G.player); o.tek2 = G.sabD().rev.length;
        saha(0, 4); git(0); const P = G.player, w = new NPC(P.x + 40, P.y, 'stranger', { state: 'idle', home: { x: P.x + 40, y: P.y, r: 20 } }); w.weapon = null; w.oilPost = 0; w.ang = Math.PI; G.addEnt(w); const s = G.witnessSees; G.witnessSees = () => true; G.sabIgnite(G.sabPlants().find(q => q.i === 0), P); o.tanik = G.reports.length + G.law.level + (G.lawLoc ? 1 : 0); o.supheli = Math.round(G.sabD().heat); w.remove = true;
        saha(0, 4); const b = new NPC(P.x + 60, P.y, 'stranger', { state: 'idle', home: { x: P.x + 60, y: P.y, r: 20 }, weapon: 'repeater' }); b.oilPost = 0; G.addEnt(b); G._sabP = { i: 0, L: [b], w: 0 }; P.torchOn = 1; let u = 0; const S = b.say; b.say = function (...a) { u++; return S.apply(this, a); }; G.sabPost(); o.uyari = [u, b.hostile]; for (let k = 0; k < 7; k++) G.sabPost(); o.saldiri = b.hostile; P.torchOn = 0; b.remove = true; G._sabP = null; G.witnessSees = s;
        saha(0, 2); G.sabD().heat = 80; sabit(0.1, () => G.sabFound()); o.odul = G.law.bounty; o.heat = G.sabD().heat; return o;
      });
      t.eq(r.gizli, [0, 0, 14], 'kimse görmedi'); t.eq([r.tek, r.tek2], [1, 1], 'art arda yanan tek suç'); t.ok(r.tanik >= 1 && r.supheli < 14, 'tanık', r); t.eq(r.uyari, [1, false], 'önce uyarı'); t.ok(r.saldiri && r.odul > 0 && r.heat < 40, 'saldırı ve dedektif', r);
    });

    await t.step('şirket onarır; üst üste darbede sahasını ucuza satar, sonunda çekilir ve birkaç yıl dönmez', async () => {
      const r = await p.evaluate(() => {
        const o = {}, f = saha(0, 4); uzak(); G.sabMark(G.sabPlants().find(q => q.i === 0 && q.k === 'well')); G.sabMark(G.sabPlants().find(q => q.i === 0 && q.k === 'tank')); o.cap = G.oilCap(0); gunEkle(8); G.sabDaily(); o.onardi = [f.w.every(w => w.s === 'ok'), G.oilCap(0) > 0, nesne(0, -5, 4) === O.OILTANK];
        saha(0, 4); const tam = G.oilOfferPrice(0); f.hurt = 70; G.sabDaily(); o.ucuz = [!!G.tycoon.dist.o0, G.oilOfferPrice(0) < tam]; f.hurt = 130; G.sabDaily(); o.cekildi = [f.own, f.w.length, nesne(0, 0, -3) === O.DERRICK, f.left > G.year]; G.oilYear(G.year); o.donmez = f.own; return o;
      });
      t.ok(r.cap === 0 && r.onardi.every(Boolean), 'onarım', r); t.ok(r.ucuz.every(Boolean), 'ucuza satar', r); t.eq(r.cekildi, [null, 0, false, true], 'çekildi'); t.eq(r.donmez, null, 'dönmez');
    });

    await t.step('misilleme senin tesisini yakar, bekçi önler; yanan kule ve depo parayla onarılır', async () => {
      const r = await p.evaluate(() => {
        const o = {}, f = saha(1, 3, 'p'); const g = saha(0, 2); f.own = 'p'; f.w = [{ s: 'ok' }, { s: 'gush' }, { s: 'ok' }]; uzak(); const L = G.sabPlants; const D = G.sabD(); D.rev = [{ d: G.day, c: g.own }]; f.gd = 1; sabit(0.1, () => G.sabRevenge()); o.bekci = G.sabPlants().filter(q => q.own === 'p').length; D.rev = [{ d: G.day, c: g.own }]; f.gd = 0; sabit(0.1, () => G.sabRevenge()); o.yandi = G.sabPlants().filter(q => q.own === 'p').length;
        G.sabMark(G.sabPlants().find(q => q.own === 'p' && q.k === 'tank')); f.w[1].s === 'gush' && G.sabMark(G.sabPlants().find(q => q.i === 1 && q.w === 1 && q.k === 'well')); G.player.money = 2000; const F = G.sabFixList(1); o.is = F.length; for (const q of F) G.sabFix(q); o.sonra = [f.w.map(w => w.s).join(), f.tk, G.oilCap(1) > 0]; o.para = G.player.money < 2000;
        G.bank = 50; f.gd = 1; G.sabDaily(); o.ucret = 50 - G.bank; G.bank = 0; G.player.money = 0; G.sabDaily(); o.birakti = f.gd; return o;
      });
      t.eq([r.bekci, r.yandi], [4, 3], 'bekçi ve misilleme'); t.ok(r.is === 2 && r.sonra[0] === 'ok,gush,ok' && r.sonra[1] === 0 && r.sonra[2] && r.para, 'onarım', r); t.eq([r.ucret, r.birakti], [3, 0], 'bekçinin yevmiyesi');
    });

    await t.step('rakip rafineri kurulur, senin fiyatını kırar; yakılınca patlayıp yıkılır, fiyatın yükselir; kayıtta kalır', async () => {
      const r = await p.evaluate(() => {
        const o = {}, O_ = G.tycoon.oil; saha(0, 2); O_.rr = []; uzak(); G.rrNew(); const R = O_.rr[0]; if (!R) return { yok: 1 };
        o.kes0 = G.rrCut(); R.ready = G.day; G.sabDaily(); o.acik = R.done && G.world.obj[R.y * WW + R.x] === O.REFINERY; o.kes1 = G.rrCut(); G.player.x = R.x * TS; G.player.y = R.y * TS + 40; const A = G.refActs(G.player.x, G.player.y); o.ad = A && A.label;
        let n = 0; const E = G.explode; G.explode = function (...a) { n++; return E.apply(this, a); }; G.sabIgnite(G.sabPlants().find(q => q.k === 'ref' && q.i === 0), G.player); gec(12); o.ayakta = G.world.obj[R.y * WW + R.x] === O.REFINERY; gec(9); o.patlama = n; G.explode = E; o.enkaz = G.world.obj[R.y * WW + R.x] === O.REFWRECK; o.kes2 = G.rrCut(); o.kati = G.world.solid[(R.y + 1) * WW + R.x + 1];
        const d = JSON.parse(JSON.stringify(G.saveTycoon())); G.blzNew(); G.loadTycoon(d); o.kayit = [G.tycoon.oil.rr[0].burnt > 0, G.world.obj[R.y * WW + R.x] === O.REFWRECK, G.sabD().heat > 0]; const e = JSON.parse(JSON.stringify(d)); delete e.dark; delete e.oil.rr; for (const f of e.oil.f) { delete f.hurt; delete f.tk; } G.loadTycoon(e); G.sabDaily(); o.eski = !!G.tycoon.dark; G.loadTycoon(d); return o;
      });
      t.ok(!r.yok && r.acik && r.kes0 === 1 && r.kes1 < 1, 'rafineri açıldı', r); t.ok(/Rafinerisi/.test(r.ad) && r.ayakta && r.patlama >= 2 && r.enkaz && r.kes2 === 1 && r.kati, 'patladı', r); t.ok(r.kayit.every(Boolean) && r.eski, 'kayıt', r);
    });

    await t.step('kundaklanan rakip dükkânın sahibi ucuza satar; dinamit dükkânı tutuşturur; kaçakçıda karanlık işler', async () => {
      const r = await p.evaluate(() => {
        const o = {}, W = G.world, P = G.player; G.sabD().job = null; const t = W.towns.find(t => t.buildings.filter(b => b.type === 'saloon' || b.type === 'general').length && t.spawned) || W.towns.find(t => t.spawned) || W.towns[0], b = t.buildings.find(b => FTL.B.has(b.type) && BIZ[b.type] && !b.shut && !G.bizOf(b)); o.b = !!b; if (!b) return o; delete G.tycoon.dist[G.bKey(b)];
        const h = G.sabD().heat; G.sabShop(b, 'player'); o.ucuz = [G.bizDistress(b), G.bizForSale(b), G.sabD().heat > h]; let k = null; const I = G.igniteB, C = G.blzCanB; G.blzCanB = () => true; G.igniteB = (x) => { k = x; return true; }; const fb = G.fireBNear; G.fireBNear = () => [b]; G.explode(b.door.x, b.door.y + 12, P); o.dinamit = k === b; G.igniteB = I; G.blzCanB = C; G.fireBNear = fb;
        // iş verme
        const s = W.buildings.find(x => BIZ[x.type] && x.type !== 'bank' && x.town && !x.shut && x.enter && !G.bizOf(x) && !x.def.lock && W.buildings.some(q => q !== x && q.town === x.town && q.type === x.type && !q.shut && q.enter && !q.def.lock)); G.buyBiz(s, 0); o.acik = G.darkOpen(); saha(0, 3); G.sabD(); const here = W.towns.find(q => q.id === s.town), L = G.sabTargets(here); o.turler = [...new Set(L.map(q => q.k))]; P.money = 1000; const q = L.find(q => q.k === 'well'); o.tut = G.sabHire(q); o.para = P.money; o.ikinci = G.sabHire(q); const h0 = G.oilPos(q.i), tw = W.towns.find(z => dist(z.cx, z.cy, h0.x, h0.y) > 1500); P.x = tw.cx; P.y = tw.cy; gunEkle(1); sabit(0.5, () => G.sabJob()); o.yandi = G.tycoon.oil.f[q.i].w.filter(w => w.s === 'burn').length; o.is = G.sabD().job;
        saha(0, 3); G.sabD().job = { k: 'well', i: 0, n: 'x', d: 0 }; sabit(0.95, () => G.sabJob()); o.yakalandi = G.law.bounty > 0; G.law.bounty = 0; const z = L.find(q => q.k === 'scare'); if (z) { G.sabD().job = { k: 'scare', b: z.b, n: z.n, d: 0 }; sabit(0.3, () => G.sabJob()); o.korku = !!G.tycoon.dist[z.b]; P.x = tw.cx; }
        UI.openDark(W.buildings.find(x => x.type === 'fence')); o.menu = document.querySelector('.modal, .menu')?.textContent.length > 20; UI.closeAll(); return o;
      });
      t.ok(r.b && r.ucuz.every(Boolean) && r.dinamit, 'dükkân', r); t.ok(r.acik && r.turler.includes('well') && r.tut && r.para === 850 && !r.ikinci && r.yandi >= 1 && r.is === null, 'iş verme', r); t.ok(r.yakalandi && r.korku && r.menu, 'yakalanma, gözdağı, menü', r);
    });
  },
};
