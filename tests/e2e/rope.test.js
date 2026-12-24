'use strict';
/* Kement ipi (js/rope.js): ilmek yay çizerek uçar, ip avuçtan açılır ve ilmeğin arkasındaki düğüme bağlıdır; tutunca
   ip kementteki kişiye bağlı kalır, ilmek gövdede sıkılıp sargı olur (insanda göğüste, hayvanda boyunda); kol ipin
   yönüne uzanır (ip arkadaysa geride sürükler); yakındayken ip yere sarkar, çekince gerilir; ıskalayınca ya da
   bırakınca ip ele geri sarılır. 3B'de ip modelin sağ avucundan çıkar, sargı kemiğe bağlı modeldir.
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

    await t.step('ip avuçtan çıkar: kol ipin yönüne uzanır, ip arkadaysa kol geride; ipin ucu göğüsteki (hayvanda boyundaki) sargıda', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, e = P.rope;
        P.x = e.x - 30; P.y = e.y + 2; RUN(0.4); P.ang = 0; P.ropeUpdate(1 / 30);
        const rel = P.ropeRel(), h = Rope.hand(P), q0 = P.ropeSim.P[0], loc = Rope.holdLocal(rel, 0);
        const front = { rel, hand: [h.x - P.x, h.y - P.y], exp: [loc[0], loc[1]], q0: dist(q0.x, q0.y, h.x, h.y) };
        P.ang = Math.PI; const relB = P.ropeRel(), hb = Rope.holdLocal(relB, 0); P.ang = 0;
        // ipin ucu: yatan kişinin göğsündeki sargı (gövdenin yönünde ROPE.CHEST önde, sargının boyu içinde)
        const A = Rope.anchor(e), ca = Math.cos(e.ang), sa = Math.sin(e.ang), ax = (A.x - e.x) * ca + (A.y - e.y) * sa, ay = -(A.x - e.x) * sa + (A.y - e.y) * ca;
        const qn = P.ropeSim.P[P.ropeSim.P.length - 1];
        // hayvan: boynunda
        const a = new Animal(P.x + 40, P.y + 40, 'deer'); a.ang = 0.5; G.addEnt(a);
        const An = Rope.anchor(a), nk = a.def.len * ROPE.NECK, neck = dist(An.x, An.y, a.x + Math.cos(a.ang) * nk, a.y + Math.sin(a.ang) * nk);
        a.remove = true;
        return { front, relB, hb, ax, ay, chest: ROPE.CHEST, band: ROPE.BAND, end: dist(qn.x, qn.y, A.x, A.y), neck };
      });
      t.ok(Math.abs(r.front.rel) < 0.4, 'ip önde (gövdeye göre yön)', r.front);
      t.ok(Math.hypot(r.front.hand[0] - r.front.exp[0], r.front.hand[1] - r.front.exp[1]) < 0.01, 'el, kolun çizildiği yerde (holdLocal)', r.front);
      t.ok(r.front.exp[0] > 4, 'kol öne uzanır', r.front);
      t.ok(r.front.q0 < 0.01, 'ip tam avuçtan çıkar', r.front);
      t.ok(Math.abs(r.relB) > 2.5 && r.hb[0] < -3, 'ip arkadaysa el geride (sürükler)', { relB: r.relB, hb: r.hb });
      t.ok(Math.abs(r.ax - r.chest) < 0.01 && Math.abs(r.ay) <= r.band + 0.01, 'ipin ucu göğüsteki sargıda', r);
      t.ok(r.end < 1, 'ipin son noktası sargıda', r.end);
      t.ok(r.neck < 0.01, 'hayvanda boynunda', r.neck);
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
        RUN(0.1);
        // uçuşta ip ilmeğin arkasındaki düğüme bağlıdır (ilmek ileride, açık)
        const pr = G.projs.find(q => q.type === 'lasso'), kn = pr && Rope.knot(pr), last = pr && pr.rope.P[pr.rope.P.length - 1];
        var knot = pr ? { d: dist(last.x, last.y, kn.x, kn.y), behind: (kn.x - pr.x) * pr.vx + (kn.y - pr.y) * pr.vy < 0, r: dist(kn.x, kn.y, pr.x, pr.y) } : null;
        RUN(1.2, () => G.projs.some(q => q.type === 'lassoback'));
        const back2 = G.projs.some(q => q.type === 'lassoback');
        RUN(0.8);
        return { back, gone, back2, gone2: !G.projs.some(q => q.type === 'lassoback' || q.type === 'lasso'), rope: !!P.rope, sim: !!P.ropeSim, knot };
      });
      t.ok(r.knot && r.knot.d < 0.5 && r.knot.behind && Math.abs(r.knot.r - 6) < 0.5, 'uçuşta ip ilmeğin arkasındaki düğümde', r.knot);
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

    await t.step('3B: ip modelin sağ avucundan çıkar; kementteki kişinin göğsünde kemiğe bağlı ip sargısı, ipin ucu sargının üstünde', async () => {
      await p.evaluate(() => {
        window.__d3Soft = true; G.settings.gfx = 2; G.applySettings();
        const P = G.player; TH.clearNpcs();
        const e = SPAWN(40, 0); G.lassoHit(e); P.ropeSim = Rope.make(Rope.hand(P)); P.ropeCatchT = 5; e.lasT = 99; window.E3 = e;
      });
      await p.waitForFunction(() => D3.on3D() && G.player._hand3D && window.E3._ring3D && Math.abs(G.t - window.E3._ring3D.t) < 0.2, null, { timeout: 60000 });
      const r = await p.evaluate(() => {
        const P = G.player, e = E3, H = P._hand3D, R = e._ring3D, c = Math.cos(P.ang), s = Math.sin(P.ang), dx = H.x - P.x, dy = H.y - P.y;
        const hand = Rope.hand(P), A = Rope.anchor(e, hand), u = [A.x - R.x, A.y - R.y, A.z - R.z];
        const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cu = dot(u, R.U) / dot(R.U, R.U), cv = dot(u, R.V) / dot(R.V, R.V);
        return { fwd: c * dx + s * dy, hz: H.z, same: dist(hand.x, hand.y, H.x, H.y) + Math.abs(hand.z - H.z), ringZ: R.z, ell: cu * cu + cv * cv, mesh: [...D3.state.meshes.keys()].some(k => k.startsWith('ropeB|h')) };
      });
      await p.evaluate(() => { E3.lasT = 0; G.player.releaseRope(); G.settings.gfx = 0; G.applySettings(); window.__d3Soft = false; });
      t.ok(r.fwd > 3 && r.hz > 9 && r.hz < 19, 'el önde, bel-göğüs hizasında', r);
      t.ok(r.same < 0.01, 'ip modelin avucundan çıkar', r);
      t.ok(r.mesh, 'ip sargısı modeli çizildi', r);
      t.ok(r.ringZ > 0.5 && r.ringZ < 5, 'sargı yatan kişinin göğsünde', r);
      t.ok(Math.abs(r.ell - 1) < 0.02, 'ipin ucu sargının üstünde', r);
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

    await t.step('Bizon ve ayı kementte tutulmaz: bir süre zorlar, oyuncuyu sürükler, ipi koparıp kaçar; geyik kementte kalır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, o = {}; G.godMode = true;
        const out = (ty) => {
          if (P.rope) P.releaseRope(); G.ents = G.ents.filter(e => e === P || e === G.horse); G.projs.length = 0;
          const s = TH.openSpot(P.x + 200, P.y, 120); P.x = s[0]; P.y = s[1]; RUN(1.2);
          const a = new Animal(P.x + 60, P.y, ty); a.state = 'idle'; a.t = 99; G.addEnt(a); AIM(a); P.throwLasso(); RUN(1.2, () => !!P.rope);
          const q = { tuttu: P.rope === a }, x = P.x, y = P.y; let T = 0;
          RUN(ty === 'deer' ? 2.5 : 9, () => { T += 1 / 30; return P.rope !== a; });
          q.sn = +T.toFixed(1); q.koptu = P.rope !== a; q.suruk = Math.round(dist(x, y, P.x, P.y)); q.ip = G.projs.some(k => k.type === 'ropeend'); q.st = a.state;
          RUN(1.5); q.d = Math.round(dist(P.x, P.y, a.x, a.y)); return q;
        };
        for (const ty of ['bison', 'bear', 'deer']) o[ty] = out(ty);
        return o;
      });
      t.ok(r.bison.tuttu && r.bison.koptu && r.bison.sn > 2.5 && r.bison.sn < 8 && r.bison.suruk > 30 && r.bison.ip && r.bison.d > 90, 'bizon zorlar, koparır, kaçar', r);
      t.ok(r.bear.tuttu && r.bear.koptu && r.bear.sn > 1.5 && r.bear.sn < 6, 'ayı daha çabuk koparır', r);
      t.ok(r.deer.tuttu && !r.deer.koptu, 'geyik kementte kalır', r);
    });
  },
};
