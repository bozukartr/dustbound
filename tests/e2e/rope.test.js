'use strict';
/* Kement ipi (js/rope.js): ilmek yay çizerek uçar, ip elden açılır; tutunca ip kementteki kişiye bağlı kalır, ilmek
   gövdede sıkılır; yakındayken ip yere sarkar, çekince gerilir; ıskalayınca ya da bırakınca ip ele geri sarılır.
   Bağlı ya da baygın birinin üstü öldürmeden aranır (masumsa soygun, haydutsa suç değil) */
module.exports = {
  name: 'Kement ipi ve arama',
  async run(t) {
    const p = await t.newGame({});
    await p.evaluate(() => {
      const P = G.player; UI.closeAll(); UI.el.help.classList.add('hidden'); G.eventT = 1e9; G.hunterTick = () => {};
      TH.clearNpcs(); P.giveWeapon('lasso', true); P.weapon = 'lasso';
      const o = TH.openSpot(P.x + 400, P.y, 80); TH.goto(o[0], o[1]);
      window.RUN = (sec, fn) => { for (let f = 0; f < Math.round(sec * 30); f++) { G.fno++; G.update(1 / 30); G.player.hp = G.player.maxHp; if (fn && fn()) return true; } return false; };
      window.SPAWN = (dx, dy, o2) => { const e = new NPC(P.x + dx, P.y + dy, o2 && o2.role || 'town', o2 || {}); G.addEnt(e); return e; };
      window.AIM = (e) => { P.shotAng = () => Math.atan2(e.y - P.y, e.x - P.x); };
    });

    await t.step('ilmek yay çizerek uçar, ip elden açılır; tutunca ip kişiye bağlı kalır, ilmek gövdede sıkılır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, e = SPAWN(70, 0); AIM(e);
        P.throwLasso();
        const pr = G.projs.find(q => q.type === 'lasso');
        RUN(0.1);
        const mid = pr && { z: pr.z, n: pr.rope && pr.rope.P.length, z0: pr.z0 };
        RUN(0.5, () => !!P.rope);
        return { mid, rope: P.rope === e, sim: !!P.ropeSim, st: e.state, catchT: P.ropeCatchT };
      });
      t.ok(r.mid && r.mid.n === 14, 'ip noktaları', r.mid);
      t.ok(r.mid && r.mid.z > 3, 'ilmek havada (yay)', r.mid);
      t.ok(r.rope && r.sim && r.st === 'lassoed', 'tuttu: ip kişiye bağlı', r);
    });

    await t.step('yakındayken ip yere sarkar, çekince gerilir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, e = P.rope;
        P.x = e.x - 20; P.y = e.y; RUN(0.8);
        const sag = Math.min(...P.ropeSim.P.slice(2, -2).map(q => q.z));
        // çek: oyuncu uzaklaşır, kişi sürüklenir, ip düzleşir
        for (let k = 0; k < 30; k++) { P.x -= 3; RUN(1 / 30); }
        RUN(0.3);
        const Q = P.ropeSim.P, A = Q[0], B = Q[Q.length - 1], L = Math.hypot(B.x - A.x, B.y - A.y);
        let dev = 0; for (const q of Q) { const t1 = ((q.x - A.x) * (B.x - A.x) + (q.y - A.y) * (B.y - A.y)) / (L * L); const cx = A.x + (B.x - A.x) * t1, cy = A.y + (B.y - A.y) * t1; dev = Math.max(dev, Math.hypot(q.x - cx, q.y - cy)); }
        return { sag, d: dist(P.x, P.y, e.x, e.y), dev };
      });
      t.ok(r.sag < 1.5, 'gevşek ip yere değiyor', r);
      t.ok(r.d > 40 && r.d < 60 && r.dev < 4, 'çekince ip gergin ve düz', r);
    });

    await t.step('bırakınca ve ıskalayınca ip ele geri sarılır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player;
        P.releaseRope();
        const back = G.projs.some(q => q.type === 'lassoback');
        RUN(0.7);
        const gone = !G.projs.some(q => q.type === 'lassoback');
        // boşluğa at: ilmek düşer, ip geri sarılır
        P.shotAng = () => Math.PI / 2; P.fireCd = 0; P.throwLasso();
        RUN(1.2, () => G.projs.some(q => q.type === 'lassoback'));
        const back2 = G.projs.some(q => q.type === 'lassoback');
        RUN(0.8);
        return { back, gone, back2, gone2: !G.projs.some(q => q.type === 'lassoback' || q.type === 'lasso'), rope: !!P.rope, sim: !!P.ropeSim };
      });
      t.ok(r.back && r.gone, 'bırakılan ip geri sarıldı', r);
      t.ok(r.back2 && r.gone2, 'ıskalanan ilmek geri sarıldı', r);
      t.ok(!r.rope && !r.sim, 'elde ip kalmadı', r);
    });

    await t.step('bağlı birinin üstü öldürmeden aranır: masumsa soygun, haydutsa suç değil; bir kez', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, a = SPAWN(30, 20), b = SPAWN(-30, 20, { role: 'bandit', hostile: true });
        a.money = 2; b.money = 3;
        G.lassoHit(a); G.hogtie(a); P.rope = null; G.lassoHit(b); G.hogtie(b); P.rope = null;
        const acts = (e) => { TH.goto(e.x + 10, e.y); const it = TH.actions(); return it; };
        const aa = acts(a), m0 = P.money, c0 = G.crime, crimes = [];
        G.crime = function (k, ...x) { crimes.push(k); return c0.call(this, k, ...x); };
        try {
          G.searchNpc(b); var mb = P.money - m0, cb = crimes.length;
          G.searchNpc(a); var ma = P.money - m0 - mb;
        } finally { G.crime = c0; }
        const again = acts(a);
        return { aa, mb, ma, alive: !a.dead && !b.dead, crimeBandit: cb, crimeTown: crimes.slice(cb), looted: a.looted && b.looted, again };
      });
      t.ok(r.aa.includes('Üstünü Ara'), 'bağlıda Üstünü Ara', r.aa);
      t.ok(r.mb >= 2.99 && r.ma >= 1.99, 'paraları alındı', r);
      t.ok(r.alive && r.looted, 'ikisi de sağ', r);
      t.eq(r.crimeBandit, 0, 'haydudun üstünü aramak suç değil');
      t.eq(r.crimeTown, ['robbery'], 'masumun üstünü aramak soygun');
      t.ok(!r.again.includes('Üstünü Ara'), 'bir kez aranır', r.again);
    });

    await t.step('baygın birinin üstü de aranır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, e = SPAWN(40, -30, { role: 'bandit', hostile: true }); e.money = 1.5;
        e.knockDown ? e.knockDown(60) : (e.state = 'downed', e.downT = 60);
        TH.goto(e.x + 10, e.y);
        const acts = TH.actions(), m0 = P.money;
        if (acts.includes('Üstünü Ara')) G.searchNpc(e);
        return { st: e.state, acts, got: P.money - m0, looted: e.looted };
      });
      t.eq(r.st, 'downed', 'baygın');
      t.ok(r.acts.includes('Üstünü Ara') && r.got >= 1.49 && r.looted, 'baygının üstü arandı', r);
    });
  },
};
