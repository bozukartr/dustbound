'use strict';
/* Belediye başkanlığı (js/mayor.js): seçim takvimi, meydan, kuyruk, destek ve oy, oyuncunun adaylığı, kararların etkisi, okul, kayıt */
module.exports = {
  name: 'Belediye başkanlığı',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      window.fit = () => { const P = G.player; P.hp = P.maxHp; P.energy = P.food = P.water = 100; if (P.hunger !== undefined) P.hunger = 100; if (P.thirst !== undefined) P.thirst = 100; };
      window.run = (s, f) => { for (let i = 0; i < 30 * s; i++) { if (i % 300 === 0) fit(); G.update(1 / 30); if (f && f(i)) return true; } return false; };
      window.sky = () => { G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0.1, fogI: 0 }; };
      window.set = (id) => { window.q = G.world.towns.find(o => o.id === id); G.mayNow(q); window.R = G.mayRec(q); return R; };
      // k: seçime kaç gün var, h: saat
      window.at = (h, k) => { G.clock = Math.max(0, R.n - k) * 1440 + h * 60; G.may.day = G.day; sky(); G.mayDaily(); if (!R.el && k >= 0) G.mayOpen(q, R, true); };
      window.go = (dx, dy) => { const s = G.maySite(q); G.player.x = s.x + dx; G.player.y = s.y + dy; return s; };
      window.menu = (k) => { const m = UI.stack[UI.stack.length - 1]; m.items.find(i => i.focusKey === k).fn(m); m.render(); };
      window.inv = G.devInvest; window.infl = G.influence;
    });

    await t.step('her kasabanın başkanı, ayrı günde seçimi ve meydanda yeri var; okul her birine sığar', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, bad = [], days = []; run(1.2);
        for (const o of W.towns) {
          const M = G.mayNow(o), Z = G.mayRec(o); if (!M || !Z) { bad.push([o.id, 'başkan yok']); continue; } days.push(Z.n - G.day); if (!G.kinIx(o).get(M.id)) bad.push([o.id, 'başkan kasabada değil']);
          const s = G.maySite(o); if (!s) { bad.push([o.id, 'meydan']); continue; }
          if (s.sp.length < 12 || s.tb.Q.length < 4) bad.push([o.id, 'dar']); if ([[s.x, s.y], [s.tb.x, s.tb.y], ...s.sp, ...s.tb.Q].some(a => W.blocked(a[0], a[1], 4) || W.buildingAtPx(a[0], a[1]) || W.isWaterPx(a[0], a[1]) || W.railNear(a[0], a[1], 26))) bad.push([o.id, 'engel']);
          if (!G.devSpot(o, 'school', { x: 0, y: 0 })) bad.push([o.id, 'okul yeri']);
        }
        return { bad, min: Math.min(...days), max: Math.max(...days), n: new Set(days).size, len: days.length, dpy: G.dpy };
      });
      t.eq(r.bad, [], 'kasabalar'); t.ok(r.min >= 4 && r.max <= r.dpy * 2 + 6 && r.n >= r.len - 3, 'seçimler günlere yayılmış', r);
    });

    await t.step('kampanyada afiş, masa ve memur; adayla konuşulur, destek bir kez verilir', async () => {
      const r = await p.evaluate(() => {
        set('dustcreek'); at(10.5, 2); go(0, 90); run(4); const S = G._mayS, out = { props: S.props.map(o => o.type).sort().join(), clerk: S.ppl.filter(n => n.cer.k === 'katip').length, n: R.el.L.length, ks: new Set(R.el.L.map(c => c.k)).size };
        const c = R.el.L[0], e = { res: G.kinIx(q).get(c.id), say() {}, id: 1 }, A = () => G.mayActs(e).map(a => a.n); out.a0 = A(); const o0 = G.opOf(e.res); G.mayActs(e).find(a => /Destekle/.test(a.n)).fn(); out.op = G.opOf(e.res) - o0; out.a1 = A(); out.sup = R.el.sup === c.id; G.player.money = 50; G.mayActs(e).find(a => /Bağış/.test(a.n)).fn(); out.money = G.player.money; out.a2 = A(); out.b = c.b;
        const o = { res: G.kinIx(q).get(R.el.L[1].id), say() {}, id: 2 }; out.a3 = G.mayActs(o).map(a => a.n); return out;
      });
      t.ok(/podium/.test(r.props) && /table/.test(r.props) && /poster/.test(r.props), 'eşyalar', r); t.eq([r.clerk, r.n, r.ks], [1, 2, 2], 'memur ve adaylar');
      t.ok(r.a0.includes('Destekle') && r.a0.includes('Vaadini Sor') && r.op > 5 && r.sup, 'destek', r); t.ok(!r.a1.includes('Destekle') && !r.a2.some(n => /Bağış/.test(n)) && !r.a3.includes('Destekle') && r.money === 30 && r.b >= 9, 'bir kez', r);
    });

    await t.step('konuşma günü aday kürsüde, halk karşısında; seçim günü kuyruk ilerler ve oy verenler ayrılır', async () => {
      const r = await p.evaluate(() => {
        at(16.4, 1); go(0, 100); let up = 0, half = 0; run(34, (i) => { if (i % 30) return false; const c = G.ents.find(e => e.plan && e.plan.up && dist(e.x, e.y, G._mayS.st.x, G._mayS.st.y) < 10); if (c) { up = 1; if (G.floorZ(c.x, c.y) > 4) up = 2; } half = Math.max(half, G.ents.filter(e => e.plan && e.plan.role === 'halk' && !e.remove && dist(e.x, e.y, e.plan.x, e.plan.y) < 9).length); return up === 2 && half >= 5; });
        const busy = G.streetBusy(q); at(9, 0); go(-60, 110); run(1.2); const D = new Set(); let line = 0; run(120, () => { const S = G._mayS; if (S.done) S.done.forEach(id => D.add(id)); if (S.line) line = Math.max(line, S.line.length); return D.size >= 5; });
        return { up, half, busy, box: G._mayS.box.type, done: D.size, line };
      });
      t.eq(r.up, 2, 'aday kürsünün üstünde'); t.ok(r.half >= 5 && r.busy, 'dinleyenler', r); t.ok(r.box === 'ballot' && r.done >= 5 && r.line >= 1, 'sandık', r);
    });

    await t.step('evi ya da dükkânı olan oy verir; destekleneni kazanınca işletme vergisi iner, vaadini yerine getirir', async () => {
      const r = await p.evaluate(() => {
        const S = G._mayS, out = { no: S.box.acts().map(a => a.n) }; G.devInvest = (o) => o === q ? 300 : 0; const V = S.box.acts(); out.yes = V.length; V.find(a => a.n.includes(R.el.L[0].n)).fn(); out.after = S.box.acts().map(a => a.n);
        R.el.L[0].b = 900; R.el.L[0].k = 'law'; const sup = R.el.sup, n0 = R.n; G.clock = R.n * 1440 + 17.99 * 60; run(3); out.win = R.m.id === sup; out.fr = R.fr; out.firm = G.mayFirm(q.id); out.next = R.n - n0; out.l = R.l; out.L = R.res.L.reduce((a, o) => a + o[2], 0); run(3); out.ds = G.ents.filter(e => e.mayD === q.id && !e.remove).length; out.rum = G.rum.some(o => o.k === 'mayor'); out.occ = G.occName(G.kinIx(q).get(R.m.id)); return out;
      });
      t.eq(r.no, ['Adaylara Bak'], 'kütükte olmayan'); t.eq(r.yes, 2, 'iki aday'); t.eq(r.after, ['Adaylara Bak'], 'bir oy'); t.ok(r.win && r.fr === 1 && r.firm < 0.8, 'dost başkan', r); t.eq(r.next, await p.evaluate(() => G.dpy * 2), 'iki yıl sonra'); t.ok(r.l === 2 && r.ds >= 1 && r.L > 8 && r.rum, 'yardımcılar ve haber', r); t.eq(r.occ, 'Belediye Başkanı', 'unvan');
    });

    await t.step('aday olmanın şartları; konuşma ve seçimle başkan olunur', async () => {
      const r = await p.evaluate(() => {
        const out = {}; set('harlow'); at(10.5, 2); go(0, 90); G.devInvest = () => 0; out.w1 = G.mayWhy(q); G.devInvest = (o) => o === q ? 400 : 0; G.influence = () => 5; out.w2 = G.mayWhy(q); G.influence = () => 70; G.law.bounty = 5; out.w3 = G.mayWhy(q); G.law.bounty = 0; G.honor = 30; out.w4 = G.mayWhy(q);
        G.player.money = 60; G.mayRun(q, null); UI.stack[0].items[0].fn(); out.money = G.player.money; out.k = R.el.L.find(c => c.me).k; at(16.5, 1); let A = null; run(12, (i) => { if (i % 15) return false; go(0, 30); G.mayScan((x, y, l, a) => { A = a; }); return !!A; }); out.sp = A && A[0].n; R.el.L.find(c => c.me).b = 900;
        G.clock = R.n * 1440 + 17.99 * 60; run(3); out.me = G.mayMe(q); out.name = G.mayName(q) === G.player.name; return out;
      });
      t.ok(/evin/.test(r.w1) && /Nüfuz/.test(r.w2) && /ödül/.test(r.w3) && r.w4 === '', 'şartlar', r); t.eq([r.money, r.k, r.sp], [35, 'school', 'Konuşma Yap'], 'başvuru'); t.ok(r.me && r.name, 'başkan', r);
    });

    await t.step('kararlar: vergi fiyata, kasaya ve memnuniyete; yardımcılar sokağa; okul yapılır ve çocuklar oraya gider', async () => {
      const r = await p.evaluate(() => {
        const out = {}; UI.closeAll(); R.x = 1; R.l = 0; go(0, 60); run(1.2); const f = () => G.mayFlow(q, R); G.mayPanel(q); const f1 = f(), m1 = G.priceMul(true); menu('tax'); out.x = R.x; out.up = f() > f1 && G.priceMul(true) > m1; menu('dep'); menu('dep'); out.l = R.l; out.dep = f() < G.devPop(q) * MAYOR.TAX[2]; R.c = 500; menu('sch'); out.c = 500 - R.c === G.maySchoolP(q); out.s = R.s; UI.closeAll();
        run(9); let b = G.maySchool(q); out.wip = b && b.wip; out.open0 = b && G.isOpen(b); const n0 = q.buildings.length; const a0 = R.a, w0 = R.w; G.clock += 7 * 1440; run(12); b = G.maySchool(q); out.done = !b.wip; out.so = R.so; out.pay = R.w > w0; out.mood = R.a < a0; out.one = q.buildings.filter(o => o.type === 'school').length;
        while (G.day % 7 === 0) G.clock += 1440; const env = G.envCache; G.clock = G.day * 1440 + 9 * 60; sky(); const kids = G.residents(q).filter(o => OCCS[o.occ].kid && o.occ !== 'baby' && !o.dead); out.kids = kids.length; out.sch = kids.filter(o => { const s = G.schedule(o); return s.act === 'cer' || (s.b && s.b.type === 'school'); }).length; out.t = !!G.keeperOf(b); return out;
      });
      t.ok(r.x === 2 && r.up && r.l === 2 && r.dep, 'vergi ve yardımcı', r); t.ok(r.c && r.s === 1 && r.wip && !r.open0, 'okul yapılıyor', r); t.ok(r.done && r.so === 1 && r.one === 1 && r.pay && r.mood && r.t, 'okul açıldı', r); t.ok(r.kids > 0 && r.sch >= r.kids - 1, 'çocuklar okulda', r);
    });

    await t.step('kayıt: başkanlık, okul ve kararlar yüklenince aynı; eski kayıtta başkanlar kendiliğinden gelir', async () => {
      const a = await p.evaluate(() => { G.saveGame(true); const d = JSON.parse(Platform.get(slotKey(G.slot, 'auto'))); window.old = d; return { m: d.may.t.harlow.m, x: d.may.t.harlow.x, l: d.may.t.harlow.l, n: d.may.t.harlow.n }; });
      await p.evaluate(() => { G.loadGame(G.slot, 'auto'); }); await p.waitForFunction(() => G.state === 'play');
      const b = await p.evaluate(() => { set('harlow'); return { m: R.m, x: R.x, l: R.l, n: R.n, s: !!G.maySchool(q), jr: /Belediyeler/.test(G.mayJournal()) }; });
      t.eq([b.m, b.x, b.l, b.n], [a.m, a.x, a.l, a.n], 'kayıt'); t.ok(b.s && b.jr, 'okul ve günlük', b);
      const c = await p.evaluate(() => { G.may = G.mayLoad(undefined); run(1.2); return { n: Object.keys(G.may.t).length, min: Math.min(...Object.values(G.may.t).map(o => o.n)) - G.day, m: !!G.mayNow(q) }; });
      t.ok(c.n === 13 && c.min >= 4 && c.m, 'eski kayıt', c);
    });

    await t.step('uzun yokluk, başkanın ölümü, kasayı alma ve görevden alınma', async () => {
      const r = await p.evaluate(() => {
        const out = {}; set('harlow'); G.devInvest = () => 0; const n0 = R.n; G.clock += (n0 - G.day + 5) * 1440; run(1.2); out.next = R.n > G.day && R.n - n0 === G.dpy * 2; out.res = !!R.res && !R.el;
        set('millbrook'); const m = G.mayNow(q), z = G.kinIx(q).get(m.id); R.n = G.day + 15; R.el = null; z.dead = true; const o = G.kinIx; G.kinIx = (x) => { const M = new Map(o.call(G, x)); M.delete(m.id); return M; }; G.may.day = G.day - 1; G.mayDaily(); G.kinIx = o; out.early = R.n - G.day; out.gone = !R.m || R.m.id !== m.id;
        set('harlow'); R.m = { id: 'me', n: G.player.name, k: 'tax', d: G.day, me: 1 }; R.c = 40; R.w = 0; R.el = null; R.n = G.day + 20; const a0 = R.a, h0 = G.honor, $ = G.player.money; G.mayPanel(q); const it = UI.stack[UI.stack.length - 1].items.find(i => i.focusKey === 'rob'); const cf = UI.confirm; UI.confirm = (a, b, y) => y(); it.fn(); UI.confirm = cf; out.rob = G.player.money - $; out.a = R.a - a0; out.h = G.honor - h0; UI.closeAll();
        G.law.bounty = 90; G.may.day = G.day - 1; G.mayDaily(); out.out = !G.mayMe(q); out.n = R.n - G.day; G.law.bounty = 0; return out;
      });
      t.ok(r.next && r.res, 'yoklukta seçim', r); t.ok(r.early === 4 && r.gone, 'erken seçim', r); t.ok(Math.abs(r.rob - 40) < 0.01 && r.a < -20 && r.h < 0, 'kasa', r); t.ok(r.out && r.n === 4, 'görevden alınma', r);
    });
  },
};
