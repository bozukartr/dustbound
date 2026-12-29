'use strict';
/* Patronun ölümü ve şirketin kaderi (js/succession.js): tereke, toptan satın alma, varis, şüphe, dedektif, pusu */
module.exports = {
  name: 'Patron suikastı ve tereke',
  timeout: 120000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; window.__taleFast = 1; Object.defineProperty(G, 'year', { configurable: true, get: () => 1905 }); G.firm.xp = 5000; G.player.money = 90000; G.honor = 0; for (const w of G.world.towns) G.visited.add(w.id);
      // iki petrolcüye saha
      G.tycoon.oil.f.forEach((f, i) => { f.own = i < 2 ? 2 : i < 4 ? 3 : null; f.w = i < 4 ? [{ s: 'ok' }, { s: 'ok' }] : []; }); G.secDirty(); for (const id in MAGNATES) G.magS(id).met = 1;
      window.temiz = () => { G.mags.sus = 0; G.mail.in = []; G.mail.out = []; G.law.level = 0; G.law.bounty = 0; UI.closeAll(); };
      window.gun = (n) => { for (let i = 0; i < n; i++) { G.clock += 1440; G.sucDaily(); } };
    });

    await t.step('petrol patronu ölünce avukat yazar; sahaları toptan alınır, pay büyür, erken alım şüphe çeker', async () => {
      const r = await p.evaluate(() => {
        temiz(); const o = {}, id = G.magOil(2), s = G.magS(id); G.magS('vane').r = 20; o.pay0 = G.sectors().petrol.share; G.magDied({ patron: id, x: -9e5, y: -9e5 }); o.olu = [G.magOn(id), !!s.est, G.magR('vane') < 20]; o.sus = Math.round(G.susp()); const e = G.mail.in.find(e => e.k === 's_estate'); e.st = 1; e.at = G.clock - 1; const v = G.mailView(e); o.mektup = v.x.join(' ').includes(MAGNATES[id].n) && /saha/.test(v.x.join(' ')); o.baskin = G.mail.in.some(e => e.k === 'm_fun'); o.gazete = G.dev.log.some(e => e.v === 'patronol');
        const tek = G.tycoon.oil.f.reduce((a, f, i) => a + (f.own === 2 ? G.oilOfferPrice(i) : 0), 0), m0 = G.player.money + G.bank, bed = s.est.p; o.ucuz = bed < tek; o.aldi = G.mailAct(e, v.acts[0]); o.odenen = m0 - G.player.money - G.bank === bed; o.saha = G.tycoon.oil.f.slice(0, 2).map(f => f.own); o.pay1 = G.sectors().petrol.share; o.sus1 = Math.round(G.susp()); o.bitti = [s.est, s.sold, G.magOn(id), G.estates().length]; o.olmaz = G.magBuyCo(id); return o;
      });
      t.eq([r.olu, r.mektup, r.baskin, r.gazete, r.ucuz, r.aldi, r.odenen], [[false, true, true], true, true, true, true, true, true], 'tereke'); t.eq(r.saha, ['p', 'p'], 'sahalar'); t.ok(r.pay1 > r.pay0 + 0.3 && r.sus1 >= r.sus + 20, 'pay ve şüphe', r); t.eq([r.bitti, r.olmaz], [[null, 1, false, 0], false], 'bitti');
    });

    await t.step('sektör patronunun dükkânları alınır, kalanlar ucuza düşer; fiyat kırdırılır, para yetmezse olmaz', async () => {
      const r = await p.evaluate(() => {
        temiz(); const o = {}, id = 'quill', s = G.magS(id), n0 = G.biz.length, sec0 = G.sectors().gida.share; G.magDied({ patron: id, x: -9e5, y: -9e5 }); const L = G.estList(id); o.say = L.length; o.kendi = L.some(b => G.bizTown(b.town).id === 'harlow'); const m = G.player.money; G.player.money = 1; G.bank = 0; o.yok = [G.estCan(id), G.magBuyCo(id)]; G.player.money = m; const R = Math.random; Math.random = () => 0.01; const p0 = s.est.p; G.estHaggle(id); o.kir = s.est.p < p0; Math.random = R; o.al = G.magBuyCo(id); o.yeni = G.biz.length - n0; o.pay = G.sectors().gida.share > sec0; o.ucuz = G.world.buildings.some(b => b.town && SECTORS.gida.types.includes(b.type) && G.bizDistress(b)); return o;
      });
      t.ok(r.say >= 2 && r.kendi && r.yeni === r.say, 'dükkânlar', r); t.eq([r.yok, r.kir, r.al, r.pay, r.ucuz], [[false, false], true, true, true, true], 'pazar');
    });

    await t.step('alınmazsa varis geçer: adı, yüzü ve sözleri değişir; şüpheliysen düşmandır, adam yollar; o da ölürse şirket dağılır', async () => {
      const r = await p.evaluate(() => {
        temiz(); const o = {}, id = 'hammond', s = G.magS(id), R = Math.random; G.magDied({ patron: id, x: -9e5, y: -9e5 }); G.mags.sus = 90; Math.random = () => 0.99; gun(9); Math.random = R; o.varis = [G.magOn(id), MAGNATES[id].n, G.magR(id) <= -60, s.met]; o.mektup = G.mail.in.some(e => e.k === 'm_heir' && e.c.q === 1 && G.mailView(e).who === 'Jonah Hammond'); o.son = G.mail.in.some(e => e.k === 's_estlast'); o.soz = G.magTalks(id).length === HEIR_TALK().length + HEIR_LIFE().length; o.dert = LETTERS.m_q_hammond_1.ok();
        const P = G.player, W = G.world; G.insideB = null; const y = W.pois.find(q => q.kind === 'landmark' && !W.townAt(q.x, q.y, 400)); P.x = y.x + 40; P.y = y.y + 40; const n = G.ents.length, e = G.sucAmbush(id); o.pusu = [G.ents.length > n, !!e && e.hostile]; for (const q of G.ents) if (q.role === 'bandit') q.remove = true; G.ents = G.ents.filter(q => !q.remove);
        G.magDied({ patron: id, x: -9e5, y: -9e5 }); Math.random = () => 0.99; gun(9); Math.random = R; o.dagildi = [G.magOn(id), s.gone, G.world.buildings.some(b => b.town && SECTORS.demir.types.includes(b.type) && G.bizDistress(b))]; return o;
      });
      t.eq([r.varis, r.mektup, r.son, r.soz, r.dert], [[true, 'Jonah Hammond', true, 0], true, true, true, null], 'varis'); t.eq([r.pusu, r.dagildi], [[true, true], [false, 1, true]], 'pusu ve dağılma');
    });

    await t.step('şüphe: gören haber verirse herkes bilir; masaya çağrılmaz, dedektif gelir, ödül konur; zamanla unutulur, maskeliyse az', async () => {
      const r = await p.evaluate(() => {
        temiz(); const o = {}, R = Math.random; G.magS('ames').r = 40; G.applyCrime({ type: 'murder', name: 'x', bounty: 5, lvl: 2, masked: false, desc: {}, x: 0, y: 0, victim: { patron: 'latch', dead: 1 } }, false); o.bilinen = [G.susp(), G.magR('ames') < 40]; o.masa = [G.tableGuests().length, LETTERS.m_table.ok()]; G.law.level = 0; Math.random = () => 0.05; const b0 = G.law.bounty; G.mail.in = []; gun(1); o.ded = [G.mail.in.some(e => e.k === 's_det'), G.law.bounty > b0]; const e = G.mail.in.find(e => e.k === 's_det'), s0 = G.susp(); e.st = 1; G.mailAct(e, G.mailView(e).acts[2]); o.rusvet = G.susp() < s0; Math.random = () => 0.99; G.mags.sus = 40; gun(30); o.unut = G.susp(); Math.random = R; G.mags.sus = 0; G.magKnown('latch', true); o.maske = G.susp() < 10; o.soz = [G.suspWord(), (G.mags.sus = 80, !!G.suspWord())]; G.mags.sus = 0; return o;
      });
      t.eq([r.bilinen, r.masa, r.ded, r.rusvet, r.unut, r.maske, r.soz], [[100, true], [0, null], [true, true], true, 0, true, ['', true]], 'şüphe');
    });

    await t.step('patron kendi kasabasında masada oturur: selam ve sohbet, masasına oturulur; vurulunca koruması ateş açar', async () => {
      const r = await p.evaluate(() => {
        temiz(); const o = {}, W = G.world, T = W.towns.find(q => q.id === 'stclement'), P = G.player; const D = new Date(); const b = T.buildings.find(q => ['hotel', 'saloon', 'cantina'].includes(q.type) && !q.def.lock && G.meetTable(q)); P.x = b.door.x; P.y = b.door.y + 24; T.spawned = true; G._out = null; G.meet = null; const mv = (h) => { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; }; for (let d = 0; d < 12 && !G._out; d++) { G.clock += 1440; mv(13); if (Math.floor(G.hour) !== 13) G.clock += (13 - G.hour) * 60; G._outT = 0; G.mags.sus = 45; G.outTick(); }
        o.var = !!G._out; if (!o.var) return o; const O = G._out, id = O.who[0]; o.kasaba = MAGNATES[id].town; o.koruma = O.G.length; const A = []; G.outScan((x, y, l, a) => A.push(l, ...a.map(q => q.n))); o.sec = A; P.x = O.t.cx - 20; P.y = O.t.cy + 16; G.insideB = b; const r0 = G.magR(id); G.outHi(); let c = 0; while (G.tk && c++ < 60) { if (G.tk.ask) G.tk.ask[0].fn(); UI.closeAll(); G.taleTalkTick(0.5); } o.selam = [c < 60, G.magR(id) > r0]; o.kayit = typeof JSON.stringify(G.saveMail()); O.L[0].hostile = true; G.outTick(); o.ates = O.G.some(g => g.hostile); return o;
      });
      t.eq([r.var, r.kasaba, r.koruma, r.sec && r.sec.slice(1), r.selam, r.kayit, r.ates], [true, 'stclement', 1, ['Selam Ver', 'Masasına Otur'], [true, true], 'string', true], 'rastlaşma');
    });

    await t.step('kayıtta kalır: tereke, varis, şüphe; Günlük\'te satılık şirket düğmesi', async () => {
      const r = await p.evaluate(() => {
        temiz(); const o = {}; G.magDied({ patron: 'latch', x: -9e5, y: -9e5 }); G.magS('sloane').heir = { n: 'Miriam Sloane', sex: 'f', seed: 9 }; G.mags.sus = 33; const d = JSON.parse(JSON.stringify(G.saveMail())); G.loadMail(null); o.bos = [G.estates().length, MAGNATES.sloane.n, G.susp()]; G.loadMail(d); o.geri = [G.estates(), MAGNATES.sloane.n, G.susp()]; UI.openJournal('posta'); const b = document.querySelector('[data-est="latch"]'); o.dugme = !!b; G.player.money = 90000; const n = G.biz.length; b.click(); o.al = G.biz.length > n; UI.closeAll(); return o;
      });
      t.eq([r.bos, r.geri, r.dugme, r.al], [[0, 'Everett Sloane', 0], [['latch'], 'Miriam Sloane', 33], true, true], 'kayıt');
    });
  },
};
