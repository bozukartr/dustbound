'use strict';
/* Nakliyeciler: işe alma, sefer (karışık yük, kendi depon, sözleşme), yolda araba, baskın, kayıt */
module.exports = {
  name: 'Nakliyeciler',
  async run(t) {
    const p = await t.newGame();
    await t.step('nakliyeci tutulur, deposu azalan işletmeye eksik mallarını getirir', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, tw = TH.town('longhorn');
        G.player.money = 3000; G.bank = 200;
        const ok = (b) => G.bizForSale(b) && !BIZ[b.type].fin && b.type !== 'warehouse', shop = tw.buildings.find(ok) || W.buildings.find(ok);
        G.buyBiz(shop); const z = G.bizOf(shop), src0 = z.src, need = Object.keys(G.bizNeed(z)); for (const g in z.g) z.g[g] = 0.2; const depot = () => need.reduce((a, g) => a + (z.g[g] || 0), 0);
        const c = G.haulCandidates(tw); const cand = c.find(x => x.trait !== 'coward') || c[0];
        G.hireHauler(cand, tw.buildings.find(b => b.type === 'stable'));
        const h = G.haulers[0]; G.advanceClock(31);
        const planned = h.state, list = h.list.map(q => q.g);
        let n = 0; for (; n < 400 && !(h.state === 'idle' && depot() > 2); n++) { G.advanceClock(15); if (h.state === 'raid') { G.raids = []; h.state = 'toBiz'; } }
        return { cands: c.length, planned, src0, src1: z.src, wanted: list.length > 0 && list.every(g => G.bizTakes(z, g)), stock: depot(), bankSpent: G.bank < 200, mins: n * 15 };
      });
      t.ok(r.cands > 0, 'iş arayan olmalı'); t.eq(r.planned, 'toSrc', 'nakliyeci mal almaya çıkmalı');
      t.eq([r.src0, r.src1], ['auto', 'haul'], 'ilk nakliyeciyle dükkânın malını o taşır'); t.ok(r.wanted, 'dükkânın kullandığı mallar'); t.ok(r.stock > 2, 'depo dolmalı', r); t.ok(r.bankSpent, 'mal parası bankadan ödenmeli');
    });
    await t.step('hikâyede işte tutulan nakliyeci (Reyes) yolu daha çabuk alır', async () => {
      const r = await p.evaluate(() => {
        const mk = (fast) => ({ trait: 'reliable', fast, x: 0, y: 0, ri: 0, route: [[1e6, 0]] }), a = mk(0), b = mk(1); G.haulMove(a, 5); G.haulMove(b, 5); return [a.x, b.x];
      });
      t.ok(r[0] > 0 && Math.abs(r[1] / r[0] - 1.15) < 0.01, 'yüzde on beş', r);
    });
    await t.step('oyuncu yakındayken araba yolda görünür ve ilerler', async () => {
      const r = await p.evaluate(() => {
        const h = G.haulers[0], W = G.world, A = TH.town('harlow'), B = TH.town('carverjct');
        const shop = G.bizBuilding(G.biz[0]), wh = B.buildings.find(b => b.type === 'warehouse');
        h.tgt = shop.id; h.src = wh.id; h.g = Object.keys(G.bizNeed(G.biz[0]))[0]; h.list = [{ g: h.g, n: 4 }]; h.con = null; h.n = 4; h.trait = 'reliable';
        h.x = A.cx; h.y = A.cy; G.haulGo(h, 'toSrc', wh.door.x, wh.door.y + 10);
        h.ri = Math.floor(h.route.length * 0.4); h.x = h.route[h.ri][0]; h.y = h.route[h.ri][1];
        TH.goto(h.x + 40, h.y + 40); G.advanceClock(0.01);
        window.hx0 = h.x; return { pts: h.route.length, ent: !!h.ent };
      });
      t.ok(r.pts > 20, 'kasabalar arası rota', r.pts); t.ok(r.ent, 'araba yolda olmalı');
      // araba hemzemin geçitte yaklaşan treni bekleyebilir: ilerleyene dek en çok 10 sn beklenir
      let moved = null;
      for (let k = 0; k < 40; k++) {
        await t.sleep(250);
        moved = await p.evaluate(() => { const h = G.haulers[0]; return { d: Math.abs(h.x - hx0) + Math.abs(h.ent ? 0 : 1), ent: !!h.ent, sync: h.ent && Math.abs(h.ent.x - h.x) < 2 }; });
        if (moved.d > 10) break;
      }
      t.ok(moved.d > 10, 'araba ilerlemeli', moved); t.ok(moved.sync, 'dünyadaki araba rotayla eşleşmeli');
    });
    await t.step('baskına yetişilip haydutlar yenilirse yük kurtulur', async () => {
      const r = await p.evaluate(() => {
        const h = G.haulers[0]; h.cargo = ['dry', 'dry']; h.con = null; h.state = 'toBiz'; const b = G.world.buildings[h.tgt]; G.haulGo(h, 'toBiz', b.door.x, b.door.y);
        G.player.x += 3000; G.haulStartRaid(h); const R = G.raids[0];
        G.advanceClock(30); const waited = h.state;
        G.player.x = R.x + 200; G.player.y = R.y; G.advanceClock(1);
        const spawned = R.bandits.length; for (const bn of R.bandits) bn.hurt(9999, 'player', 'gun'); G.advanceClock(1);
        return { waited, spawned, left: G.raids.length, cargo: h.cargo.length, st: h.state };
      });
      t.eq(r.waited, 'raid', 'nakliyeci baskında beklemeli'); t.ok(r.spawned >= 1, 'haydutlar belirmeli'); t.eq(r.left, 0, 'baskın kapanmalı'); t.eq(r.cargo, 2, 'yük kurtulmalı');
    });
    await t.step('yetişilemeyen baskın kapanır; maaş ödenmezse nakliyeci bırakır', async () => {
      const r = await p.evaluate(() => {
        const h = G.haulers[0]; h.trait = 'fast'; h.cargo = ['dry']; h.state = 'toBiz'; G.player.x += 6000;
        const rr = Math.random; Math.random = () => 0.99; G.haulStartRaid(h); G.advanceClock(200); Math.random = rr;
        const after = { raids: G.raids.length, st: h.state, cargo: h.cargo.length };
        G.bank = 0; G.player.money = 0; G.haulDaily(); G.haulDaily();
        return { after, left: G.haulers.length };
      });
      t.eq(r.after.raids, 0, 'baskın zaman aşımıyla kapanmalı'); t.eq(r.after.cargo, 0, 'yük gitmeli'); t.eq(r.after.st, 'rest', 'nakliyeci yaralı dinlenmeli');
      t.eq(r.left, 0, 'iki gün maaş alamayan bırakmalı');
    });
    await t.step('kendi depondaki malı sözleşmenin kapısına götürür', async () => {
      const r = await p.evaluate(() => {
        const tw = TH.town('stclement'), wb = tw.buildings.find(b => b.type === 'warehouse' && !G.bizOf(b)) || G.world.buildings.find(b => b.type === 'warehouse' && !b.shut);
        G.player.money = 2000; G.bank = 500; G.biz = []; const w = G.bizNew({ type: 'warehouse', town: wb.town, bid: wb.id }); G.biz.push(w); w.g.cloth = 6;
        const cb = tw.buildings.find(b => b.type === 'church' && !b.shut), c = { id: 'kt', o: 'church', who: 'Kilise', town: 'stclement', bt: cb ? 'church' : 'doctor', g: 'cloth', n: 3, done: 0, pay: 20, days: 5, exp: G.bday + 4, on: false, honor: 0 };
        G.firm.con = [c]; G.conTake(c); c.hl = true;
        G.haulers = []; G.hireHauler(G.haulCandidates(tw)[0], tw.buildings.find(b => b.staff)); const h = G.haulers[0]; let own = false, n = 0;
        for (; n < 200 && G.firm.con.includes(c); n++) { G.advanceClock(10); if (h.con && h.src === wb.id) own = true; if (h.state === 'raid') { G.raids = []; h.state = 'toBiz'; } }
        G.fireHauler(h, true);
        return { done: !G.firm.con.includes(c), own, left: w.g.cloth, n };
      });
      t.ok(r.done, 'sözleşme tamamlanır', r); t.ok(r.own, 'malı kendi depondan alır'); t.near(r.left, 3, 1.01, 'depodan düşer');
    });
    await t.step('nakliyeci kayıtla korunur', async () => {
      const r = await p.evaluate(async () => {
        G.player.money = 100; const tw = TH.town('longhorn'); G.hireHauler(G.haulCandidates(tw)[0], tw.buildings.find(b => b.type === 'stable'));
        const n = G.haulers.length; G.saveGame(true); await G.loadGame(G.slot, 'auto');
        return { n, after: G.haulers.length, name: G.haulers[0] && G.haulers[0].name };
      });
      t.eq(r.after, r.n, 'nakliyeci sayısı'); t.ok(r.name, 'ad korunmalı');
    });
  },
};
