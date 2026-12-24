'use strict';
/* İlerledikçe açılanlar (js/unlocks.js): önceki adımı olmadan anlamsız seçenekler menüde durmaz, koşulu oluşunca açılır ve
   bildirilir; açılan kapanmaz, kayda girer; eski kayıtta kullanılmış hiçbir şey kilitlenmez. Temel eylemler hep açıktır. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
module.exports = {
  name: 'İlerledikçe açılanlar',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      G.render = () => {}; UI.toast = (n, s, k) => { (window.TST = window.TST || []).push([k, n]); };
      window.OP = (type, town) => { const b = G.world.buildings.find(q => q.type === type && q.town && (!town || q.town === town) && !q.shut); UI.closeAll(); UI.openBuilding(b); const L = TH.menuLabels(); UI.closeAll(); return L; };
      window.HAS = (L, re) => L.some(l => re.test(l));
      window.TABS = (sel) => $$(sel + ' .p-tabs .tab').map(n => n.textContent);
      G.clock = Math.floor(G.clock / 1440) * 1440 + 11 * 60; G.player.money = 20;
    });
    await t.step('başlangıç: toptan mal, nakliyeci, rakip teklifi, fayton ve malikane menüde yok; temel işler ve ilk dükkân açık', async () => {
      const r = await p.evaluate(() => {
        const mill = OP('mill'), wh = OP('warehouse'), st = OP('stable'), county = OP('county', 'stclement'), hotel = OP('hotel'), ta = OP('tailor'), gun = OP('gunsmith');
        UI.openBizMarket(G.world.buildings.find(b => b.type === 'county')); const tabs = TABS('.modal'); UI.closeAll();
        UI.openFirm(); const firm = TABS('.firmbook'); UI.closeAll();
        return {
          goods: [mill, wh, gun].some(L => HAS(L, /Toptan Mal/)), haul: HAS(st, /Nakliyeci/), coach: HAS(st, /Özel Fayton/), man: HAS(county, /Malikane/), offer: HAS(hotel, /Teklifi/), order: HAS(ta, /Postundan/), tabs, firm,
          free: [HAS(mill, /Değirmende Çalış/), HAS(st, /At Satın Al/), HAS(st, /Yük Arabası Satın Al/), HAS(st, /Posta Arabası Bileti/), HAS(gun, /Alışveriş/), HAS(gun, /Dükkanı Soy/),
            G.world.buildings.some(b => G.bizForSale(b) && HAS(OP(b.type, b.town), /Bu İşletmeyi/)), HAS(county, /Satılık İşletmeler ve Arsalar/), HAS(county, /Arazi Tapusu/)],
        };
      });
      t.ok(!r.goods && !r.haul && !r.coach && !r.man && !r.offer && !r.order, 'anlamı olmayanlar görünmez', r);
      t.ok(r.free.every(Boolean), 'iş, at, yük arabası, yolculuk, alışveriş, soygun, ilk dükkân, arsa ve tapu açık', r.free);
      t.eq(r.tabs, ['İşletmeler', 'Arsalar'], 'ilçe binasında yalnız satılıklar');
      t.eq(r.firm, ['Genel Bakış'], 'defterde nasıl başlanacağı yazar');
    });
    await t.step('eline geçen sandık işletmesiz de satılır, ama yenisi satın alınmaz', async () => {
      const r = await p.evaluate(() => {
        const b = G.world.buildings.find(q => q.type === 'warehouse' && q.town), P = G.player;
        P.x = b.door.x; P.y = b.door.y + 12; const c = new Crate(P.x + 6, P.y + 4, 'flour'); G.addEnt(c);
        UI.openBuilding(b); const row = TH.menuLabels().find(l => /Toptan Mal/.test(l)); TH.clickItem(/Toptan Mal Sat/);
        const L = TH.menuLabels(); UI.closeAll(); c.remove = true; return { row, L };
      });
      t.eq(r.row, 'Toptan Mal Sat', 'satır satışa döner');
      t.ok(r.L.length > 0 && !r.L.some(l => /sandık/.test(l)), 'yalnız satış', r.L);
    });
    await t.step('ilk işletme: toptan mal, nakliyeci ve defter sayfaları o anda açılır, bir kez bildirilir; satınca kapanmaz', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, b = G.world.buildings.find(q => G.bizForSale(q)); P.money = 3000; TST = []; G.buyBiz(b); P.money = 20;
        const o = { goods: HAS(OP('warehouse', G.world.buildings.find(q => q.type === 'warehouse' && !G.bizOf(q)).town), /Toptan Mal Al/), haul: HAS(OP('stable'), /Nakliyeci Tut/) };
        UI.openFirm(); o.firm = TABS('.firmbook').length; UI.closeAll();
        G.unlockTick(); G.unlockTick(); o.said = TST.filter(q => q[0] === 'open').map(q => q[1]); o.offer = HAS(OP('hotel'), /Teklifi/); o.news = !!G.hints['new:firm'];
        const z = G.biz[0]; G.biz = []; o.kept = HAS(OP('stable'), /Nakliyeci Tut/); G.biz = [z]; return o;
      });
      t.ok(r.goods && r.haul && r.firm === 4, 'açıldı', r);
      t.eq(r.said.filter(n => /Toptan/.test(n)).length, 1, 'bir kez bildirilir');
      t.ok(r.news, 'el kitabındaki konu yeni işaretli'); t.ok(!r.offer, 'rakip teklifi henüz yok'); t.ok(r.kept, 'açılan kapanmaz');
    });
    await t.step('ikinci işletme rakipleri, para fayton ve malikaneyi, teslim edilen suçlular azılı çeteyi açar', async () => {
      const r = await p.evaluate(() => {
        const o = {}, P = G.player; P.money = 5000; G.buyBiz(G.world.buildings.find(q => G.bizForSale(q))); G.unlockTick(); P.money = 20; G.bank = 0;
        const rival = G.world.buildings.find(b => G.bizOfferable(b) && b.enter); UI.openBuilding(rival); o.offer = HAS(TH.menuLabels(), /Teklifi/); UI.closeAll();
        o.coach = HAS(OP('stable'), /Özel Fayton/); o.man = HAS(OP('county', 'stclement'), /Malikane/);
        UI.openBizMarket(G.world.buildings.find(b => b.type === 'county')); o.tabs = TABS('.modal'); UI.closeAll();
        G.bounties = null; UI.openBountyBoard(); o.b0 = G.bounties.length; UI.closeAll();
        G.stats.captures = 3; G.bounties = null; UI.openBountyBoard(); o.b1 = G.bounties.map(b => [b.gang, b.reward, b.hench]); UI.closeAll();
        o.post = G.unlocked('post'); G.stats.animals = 1; o.post2 = HAS(OP('tailor'), /Postundan/); return o;
      });
      t.ok(r.offer && r.coach && r.man, 'açıldı', r);
      t.eq(r.tabs, ['İşletmeler', 'Arsalar', 'Rakipler'], 'Rakipler sayfası; petrol yılı gelmedi');
      t.eq(r.b0, 3, 'önce üç ilan');
      t.ok(r.b1.length === 4 && r.b1[3][0] === 1 && r.b1[3][1] >= 130 && r.b1[3][2] >= 4 && r.b1.slice(0, 3).every(q => !q[0] && q[1] <= 100), 'dördüncü ilan azılı çete', r.b1);
      t.ok(!r.post && r.post2, 'ilk avdan sonra terzi siparişi');
    });
    await t.step('liste sıradakileri koşuluyla gösterir; kayıt açılanları saklar', async () => {
      const r = await p.evaluate(async () => {
        const h = G.unlocksHtml(), on = Object.keys(G.opened).sort(); G.saveGame(true); TST = [];
        await G.loadGame(G.slot, 'auto'); await new Promise(q => setTimeout(q, 1500));
        return { h, on, back: Object.keys(G.opened).sort(), said: TST.filter(q => q[0] === 'open') };
      });
      t.ok(/1900 yılına ulaş/.test(r.h) && /1912 yılına ulaş/.test(r.h) && !/İlk işletmeni al/.test(r.h), 'koşullar yalnız kapalılarda', r.h.slice(0, 300));
      t.eq(r.back, r.on, 'açılanlar kayıtta'); t.eq(r.said, [], 'yüklemede yeniden bildirilmez');
    });
    const DIR = path.join(__dirname, '..', 'fixtures', 'saves');
    await t.step('eski kayıtlar: işletmesi olanda her şey açık gelir, bildirim yağmaz', async () => {
      for (const f of ['171-uretilen-dunya', '181-hikaye', '189-korkuluk']) {
        const S = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, f + '.json.gz'))));
        const r = await p.evaluate(async (S) => {
          for (const k of ['auto', 'manual']) Platform.set(slotKey(2, k), S.raw);
          const M = G.slotMetaAll(); M[2] = { auto: S.meta, manual: S.meta }; Platform.set(SLOT_META, JSON.stringify(M)); TST = []; UI.closeAll();
          const ok = await G.loadGame(2, 'manual'); await new Promise(q => setTimeout(q, 1300)); return { ok, o: G.opened, said: TST.filter(q => q[0] === 'open') };
        }, S);
        t.ok(r.ok && ['post', 'trade', 'rivals', 'lux'].every(k => r.o[k]), `${f}: kullandıkları açık`, r); t.eq(r.said, [], `${f}: sessiz`);
      }
      // işletmesi olmayan ama nakliyecisi olan eski kayıt
      const q = await p.evaluate(async () => {
        const d = JSON.parse(Platform.get(slotKey(2, 'manual'))); d.opened = null; d.biz.list = []; d.biz.firm = null; Platform.set(slotKey(2, 'manual'), JSON.stringify(d));
        await G.loadGame(2, 'manual'); return { biz: G.biz.length, n: G.haulers.length, trade: !!G.opened.trade };
      });
      t.ok(q.biz === 0 && q.n > 0 && q.trade, 'nakliyecisi olan toptancıdan mal almayı sürdürür', q);
    });
  },
};
