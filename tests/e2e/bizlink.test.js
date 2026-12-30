'use strict';
/* İşletme verisinin bağlantı denetimi (js/bizdata.js, js/data.js): boşta kalan mal, ürün, donanım, olay ya da görev yok.
   - Her toptan malın dünyada bir satıcısı ve en az bir tüketicisi vardır; simgesi, üç çizicide görünüşü ve fiyatı bellidir.
   - Her tarif var olan mallardan yapılır; rafa konan eşya oyunda gerçekten vardır; donanım isteyen ürünün donanımı satılır.
   - Her donanımın etkisi, çizimi, küçük resmi ve satıldığı bir işletme türü vardır; tanıtım, olay ve sözleşme işler. */
module.exports = {
  name: 'İşletme verisi: bağlantılar',
  async run(t) {
    const p = await t.newGame();
    const TS_ = await p.evaluate(() => Object.keys(BIZ).filter(k => !BIZ[k].fin && k !== 'bank'));

    await t.step('her işletme türünün müşterisi, ürünleri, saatleri, tasarımları ve ustası var', async () => {
      const r = await p.evaluate((L) => {
        const bad = [];
        for (const k of L) {
          const T = BIZ_T[k], P = k === 'warehouse' ? G.whProds() : PRODS[k];
          if (!T) { bad.push(k + ': BIZ_T yok'); continue; }
          if (!P || P.filter(q => q.w > 0).length < 3) bad.push(k + ': en az üç ürün');
          if (!(T.cust > 0 && T.items > 0 && T.cap > 0) || !BIZ_CURVE[T.cv] || BIZ_CURVE[T.cv].length !== 24) bad.push(k + ': müşteri ya da saat eğrisi');
          if (!T.maker || !(T.hrs[1] !== T.hrs[0])) bad.push(k + ': usta ya da saat');
          if (!TIER_PLANS[k] && k !== 'hotel' && !BIZ[k].big) bad.push(k + ': tasarım yok');
          if (!G.secOf(k)) bad.push(k + ': sektörsüz');
          if (!BIZ[k].from && !G.world.buildings.some(b => b.type === k)) bad.push(k + ': dünyada yok');   // from: sonradan açılır (benzin istasyonu, js/fuel.js)
          if (!(G.bizTypeEst(k, TH.town('stclement')).net > 0)) bad.push(k + ': zararına');
        }
        return bad;
      }, TS_);
      t.eq(r, [], 'eksik işletme türleri');
    });

    await t.step('her malın satıcısı ve tüketicisi var; simge ve görünüş tanımlı', async () => {
      const r = await p.evaluate((L) => {
        const bad = [], uses = {}, makes = {};
        for (const k of L) for (const q of k === 'warehouse' ? [] : PRODS[k]) { for (const g in q.r || {}) (uses[g] = uses[g] || []).push(k); if (q.k === 'bulk') (makes[q.out] = makes[q.out] || []).push(k); for (const g in q.by || {}) (makes[g] = makes[g] || []).push(k); }
        for (const g in GOODS) {
          const K = GOODS[g];
          if (!K.src.length) continue;   // yalnız hikâyede taşınan yükler
          if (!K.src.some(([b]) => G.world.buildings.some(q => q.type === b && !q.shut))) bad.push(g + ': satıcı yok');
          if (!uses[g] && !FIRM_ORDERS.some(o => o.g.includes(g))) bad.push(g + ': tüketici yok');
          if (!uses[g] && g !== 'lux') bad.push(g + ': hiçbir dükkân kullanmıyor');
          if (!/svg|x-ic|img|canvas/i.test(Icons.good(g))) bad.push(g + ': simge yok');
          if (!['crate', 'barrel', 'sack', 'bale', 'basket', 'churn', 'ties'].includes(K.look)) bad.push(g + ': görünüş ' + K.look);
          if (!(G.goodTown(g, TH.town('stclement')) > 0)) bad.push(g + ': fiyat yok');
        }
        for (const g in uses) if (!GOODS[g]) bad.push('tarifte bilinmeyen mal ' + g);
        for (const g in makes) if (!GOODS[g]) bad.push('üretilen bilinmeyen mal ' + g);
        return { bad, made: Object.keys(makes).length, used: Object.keys(uses).length };
      }, TS_);
      t.eq(r.bad, [], 'kopuk mallar'); t.ok(r.made >= 8, 'dükkânların ürettiği toptan mallar', r.made); t.ok(r.used >= 18, 'dükkânların kullandığı mallar', r.used);
    });

    await t.step('her ürün: adı, simgesi, fiyatı, kârı; donanım isteyenin donanımı o dükkânda satılır', async () => {
      const r = await p.evaluate((L) => {
        const bad = [];
        for (const k of L) {
          const z = { type: k, town: 'stclement', off: {}, pm: {}, ads: [] };
          for (const q of k === 'warehouse' ? G.whProds() : PRODS[k]) {
            const id = k + '/' + q.id;
            if (q.k === 'bulk') { if (!GOODS[q.out]) bad.push(id + ': çıktı yok'); }
            else {
              if (q.it && !ITEMS[q.it]) bad.push(id + ': eşya yok'); if (!G.prodName(q)) bad.push(id + ': ad yok'); if (!/svg|x-ic|img|canvas/i.test(G.prodIcon(q))) bad.push(id + ': simge yok');
              const pr = G.prodBase(z, q), c = G.prodCost(z, q); if (!(pr > 0) || !(pr > c)) bad.push(id + `: fiyat ${pr} maliyet ${c}`);
              if (!['shelf', 'svc'].includes(q.k)) bad.push(id + ': tür ' + q.k);
            }
            const need = q.eq || q.only; if (need && !Object.keys(BIZ_EQ).some(e => BIZ_EQ[e].fx.prod === need && (!BIZ_EQ[e].t || BIZ_EQ[e].t.includes(k)))) bad.push(id + ': donanımı satılmıyor ' + need);
          }
        }
        return bad;
      }, TS_);
      t.eq(r, [], 'kopuk ürünler');
    });

    await t.step('her donanım: etkisi, çizimi, satıldığı dükkân; ürün etkisi gerçek bir ürüne işler', async () => {
      const r = await p.evaluate((L) => {
        const bad = [], cats = BIZ_EQ_CATS.map(c => c.id);
        for (const k in BIZ_EQ) {
          const E = BIZ_EQ[k], o = INT_KEY[k];
          if (o === undefined) { bad.push(k + ': iç plan harfi yok'); continue; }
          if (!E.n || !E.d || !(E.p > 0)) bad.push(k + ': ad, açıklama, fiyat');
          if (!cats.includes(E.c)) bad.push(k + ': bölüm ' + E.c);
          if (!Object.keys(E.fx || {}).length) bad.push(k + ': etkisiz');
          const T = E.t || L; for (const q of T) if (!BIZ[q]) bad.push(k + ': bilinmeyen tür ' + q);
          if (E.fx.prod) { const F = BIZ_PRODFX[E.fx.prod]; if (!F) bad.push(k + ': ürün etkisi yok ' + E.fx.prod); else for (const id in F) if (!T.some(q => (PRODS[q] || []).some(x => x.id === id))) bad.push(k + ': ' + id + ' bu dükkânlarda yok'); }
          const c = document.createElement('canvas'); try { if (o >= O.TILL && o <= O.GRAMO) { c.width = c.height = 40; const X = c.getContext('2d'); BizArt.draw(X, o, 20, 24, G.world, 0, { x: 0, y: 0, w: 6, h: 6 }, 0.5); const D = X.getImageData(0, 0, 40, 40).data; let n = 0; for (let i = 3; i < D.length; i += 4) if (D[i]) n++; if (n < 60) bad.push(k + ': boş çizim ' + n); } } catch (e) { bad.push(k + ': çizim ' + e.message); }
          if (!G.heThumb(k)) bad.push(k + ': küçük resim');
        }
        return bad;
      }, TS_);
      t.eq(r, [], 'kopuk donanım');
    });

    await t.step('görevler, huylar, tanıtımlar, olaylar, sözleşmeler ve piyasa haberleri çalışır', async () => {
      const r = await p.evaluate(() => {
        const bad = [], b = TH.town('stclement').buildings.find(q => q.type === 'bakery'); G.player.money = 5000; G.bank = 500; G.buyBiz(b, 100); const z = G.bizOf(b);
        for (const s of ['clerk', 'maker', 'porter', 'guard']) if (!BIZ_ROLES[s] || !(G.fairWage(s, 2, '', 1) > 0) || !G.roleName(z, s)) bad.push('görev ' + s);
        for (const k in STAFF_TRAITS) if (!STAFF_TRAITS[k].n || !STAFF_TRAITS[k].d) bad.push('huy ' + k);
        for (const k in BIZ_ADS) { z.ads = []; const a0 = G.bizPull(z).v; if (!G.adStart(z, k)) bad.push('tanıtım ' + k); else if (!(G.bizPull(z).v > a0)) bad.push('tanıtım etkisiz ' + k); }
        z.ads = []; const c = G.staffPool(z)[1]; G.staffHire(z, c);
        for (const k in BIZ_EVENTS) for (let q = 0; q < BIZ_EVENTS[k].opts.length; q++) {
          z.ev = []; for (const id in z.sh) z.sh[id] = 9; const D = {}; if (!z.staff.length) G.staffHire(z, G.staffPool(z).find(s => s.role === 'maker'));
          if (k === 'raise' || k === 'recipe') D.s = z.staff[0].id; if (k === 'broken') { D.q = 'O'; z.wear.O = 0; } if (k === 'rival') D.r = 'Rakip'; if (k === 'bulkbuy') D.m = 5;
          G.bizEventAdd(z, k, D, 3); const e = z.ev[0]; if (!/\S/.test(G.bizEventText(z, e)) || /undefined|NaN|\{/.test(G.bizEventText(z, e))) bad.push('olay metni ' + k); G.bizEvent(z, e, q); if (z.ev.includes(e) && e.ask) bad.push('olay kapanmadı ' + k + q);
        }
        for (const o of FIRM_ORDERS) { if (!o.g.every(g => GOODS[g] && GOODS[g].src.length)) bad.push('sözleşme malı ' + o.id); }
        for (const n of MARKET_NEWS) if (!GOODS[n.g] || !n.t || !(n.k > 0)) bad.push('haber ' + n.g);
        for (const tw of G.world.towns) G.visited.add(tw.id);
        G.firm.xp = 9999; const seen = new Set(); for (let i = 0; i < 600; i++) { G.firm.con = []; const c = G.conMake(); if (!c) continue; seen.add(c.o); if (!G.conBuilding(c) || !(c.pay > 0)) bad.push('sözleşme yeri ' + c.o); }
        for (const o of FIRM_ORDERS) if (!seen.has(o.id)) bad.push('hiç çıkmayan sözleşme ' + o.id);
        G.firm.con = []; return [...new Set(bad)];
      });
      t.eq(r, [], 'kopuk şirket verisi');
    });
  },
};
