'use strict';
/* Aileler, yaşlanma, düğün, cenaze ve dilden dile yayılan haber (js/families.js, js/ceremony.js, js/gossip.js) */
module.exports = {
  name: 'Aileler, törenler ve dedikodu',
  async run(t) {
    const p = await t.newGame();
    const go = (h) => p.evaluate((h) => { if (h > G.hour) G.advanceClock((h - G.hour) * 60); }, h);
    const step = (s) => p.evaluate((s) => { for (let i = 0; i < 60 * s; i++) G.update(1 / 60); }, s);

    await t.step('aynı evdekiler ailedir: eş, çocuk, büyük; soyadları birdir, kimse kendi akrabasıyla evli değildir', async () => {
      const r = await p.evaluate(() => {
        const o = { kids: 0, orphan: 0, pairs: 0, badSur: 0, badAge: 0, badHome: 0, two: 0 };
        for (const T of G.world.towns) for (const r of G.residents(T)) {
          const ix = G.kinIx(T), s = ix.get(r.sp);
          if (OCCS[r.occ].kid) { o.kids++; if (!r.ma && !r.pa) o.orphan++; for (const q of [ix.get(r.ma), ix.get(r.pa)]) if (q) { if (q.age - r.age < 17) o.badAge++; if (q.home !== r.home) o.badHome++; } if (!ix.get(r.pa || r.ma) || ix.get(r.pa || r.ma).name.split(' ').pop() !== r.name.split(' ').pop()) o.badSur++; }
          if (s) { o.pairs++; if (s.sp !== r.id) o.two++; if (s.name.split(' ').pop() !== r.name.split(' ').pop()) o.badSur++; if (s.ma && s.ma === r.ma) o.two++; }
        }
        return o;
      });
      t.ok(r.kids > 20 && r.pairs > 60, 'aileler kurulmadı', r);
      t.ok(!r.orphan && !r.badSur && !r.badAge && !r.badHome && !r.two, 'aile bağı bozuk', r);
    });

    await t.step('akrabalıklar kayıt yüklenince ve kasaba yeniden kurulunca aynı kalır', async () => {
      const r = await p.evaluate(() => {
        const snap = () => JSON.stringify(G.world.towns.map(T => G.residents(T).map(r => [r.id, r.name, r.sp, r.ma, r.pa, Math.round(r.age * 100), r.occ, r.look.hair])));
        const a = snap(); for (const T of G.world.towns) T._res = null; const b = snap();
        const K = JSON.parse(JSON.stringify(G.kin)); G.kinLoad(K); for (const T of G.world.towns) T._res = null; return { same: a === b, load: a === snap() };
      });
      t.ok(r.same && r.load, 'aileler değişti', r);
    });

    await t.step('aileler gelmeden önceki kayıt: kimsenin adı ve yüzü değişmez, akrabalıklar üstüne kurulur', async () => {
      const r = await p.evaluate(() => {
        const K = G.kin, M = G.resMem, d = G.dpy; G.resMem = { 'harlow:20': { op: 5, dead: -9 }, 'harlow:22': { op: 0, dead: -5 } };
        // eski sürümün sırası: taban sakinler, ölenlerin yerine kasabanın tohumundan yenileri
        for (const T of G.world.towns) T._res = null; G.kinLoad(undefined); const od = G.kin.od.slice();
        const L = G.residents(TH.town('harlow')), n = L.filter(r => /n$/.test(r.id)).map(r => r.name), par = L.filter(r => r.sp).length, sur = L.filter(r => r.sp && G.kinIx(r.t).get(r.sp).name.split(' ').pop() !== r.name.split(' ').pop()).length;
        for (const T of G.world.towns) T._res = null; const n2 = G.residents(TH.town('harlow')).filter(r => /n$/.test(r.id)).map(r => r.name);
        G.kin = K; G.resMem = M; for (const T of G.world.towns) T._res = null; return { od, n, n2, par, sur, d };
      });
      t.ok(r.od.length === 2 && r.n.length === 2 && r.n.join() === r.n2.join(), 'yerine gelenler sabit değil', r);
      t.ok(r.par > 6 && r.sur > 0, 'eski kayıtta soyadı değişmemeli', r);
    });

    await t.step('düğün: ailesi seven oyuncuyu çağırır; konuklar gelir, nikâh kıyılır, bando çalar, dans edilir', async () => {
      const a = await p.evaluate(() => {
        const T = TH.town('harlow'), L = G.residents(T), free = (f) => L.filter(r => (r.sex === 'f') === f && !r.sp && !OCCS[r.occ].kid && !['elder', 'keeper', 'drifter'].includes(r.occ));
        const a = free(true)[0], b = free(false)[0]; G.resOpinion({ res: a }, 50); G.wedPlan(T, a, b, G.day, G.day); G.kin.last = G.day - 1; G.lifeDay(G.day);
        window.WC = T.buildings.find(q => q.type === 'church'); window.WE = [a, b]; const at = G.frontAt(WC, 30, 90); TH.goto(at[0], at[1]);
        return { inv: TH.feeds.some(f => /çağırıyor/.test(f)), w: G.kin.w.length, sp: a.sp === b.id && b.sp === a.id, sur: a.name.split(' ').pop() === b.name.split(' ').pop(), jr: G.kinJournal().includes('evleniyor') };
      });
      t.ok(a.inv && a.w === 1 && a.sp && a.sur && a.jr, 'düğün kurulmadı', a);
      await go(11.45); await step(16);
      const m = await p.evaluate(() => ({ st: G._cerS && G._cerS.st, guests: G.ents.filter(e => e.plan && e.plan.act === 'cer').length, arch: G.ents.some(e => e.type === 'arch') }));
      t.ok(m.arch && m.guests >= 8, 'tören yeri boş', m);
      for (let i = 0; i < 8 && !(await p.evaluate(() => G._cerS && G._cerS.st === 9)); i++) await step(4);
      const r = await p.evaluate(() => {
        const S = G._cerS, g = G.ents.find(e => e.res === WE[0]), A = G.npcActions(g).map(a => a.n), op = G.opOf(WE[0]); G.player.money = 20; G.npcActions(g).find(a => /Hediye/.test(a.n)).fn();
        return { st: S.st, att: S.e.att, A, up: G.opOf(WE[0]) - op, money: G.player.money };
      });
      t.ok(r.st === 9 && r.att && r.A.some(x => /Tebrik/.test(x)) && r.up > 8 && r.money === 15, 'nikâh kıyılmadı', r);
      await go(12.6); await step(8);
      const d = await p.evaluate(() => ({ dans: G.ents.filter(e => e.plan && e.plan.dc && e.mv > 0.4).length, band: (G._band && G._band.L.length) || 0 }));
      t.ok(d.dans >= 2 && d.band >= 2, 'dans ya da bando yok', d);
      await go(14.3); await step(2);
      t.ok(await p.evaluate(() => !G._cerS && !G.ents.some(e => e.type === 'arch' && !e.remove)), 'tören toplanmadı');
    });

    await t.step('ecel: dükkân mirasçıya kalır, mezar kazılır, ertesi gün cenaze olur, başsağlığı dilenir', async () => {
      const a = await p.evaluate(() => {
        const T = TH.town('harlow'), L = G.residents(T); TH.goto(T.cx + 4000, T.cy); for (const r of L) if (r.ent) { r.ent.remove = true; r.ent = null; }
        const r = L.find(r => r.occ === 'keeper' && G.kinOf(r).some(q => q.k === 'es') && r.work.type !== 'church'), b = r.work, n0 = G.population(T); for (const q of G.kinOf(r)) G.resOpinion({ res: q.r }, 40); G.visited.add('harlow');
        const ok = G.kinDie(r, T, G.day), k = G.keeperOf(b); window.FD = r.id;
        return { ok, heir: !!k && k.id !== r.id, mem: G.memorials.some(m => m.id === r.id), ev: G.kin.ev.some(e => e.k === 'fun' && e.m === r.id), less: n0 - G.population(T), lost: G.kinOf(r).every(q => G.resMem[q.r.id].lost), line: G.kinLine(G.kinOf(r)[0].r) };
      });
      t.ok(a.ok && a.heir && a.mem && a.ev && a.less === 1 && a.lost && /^\p{Lu}.*öldü/u.test(a.line), 'ölümün izi eksik', a);
      await p.evaluate(() => { G.advanceClock((24 - G.hour + 9.7) * 60); const at = G.frontAt(WC, 30, 90); TH.goto(at[0], at[1]); }); await step(6);
      t.ok(await p.evaluate(() => G.ents.some(e => e.type === 'coffin') && G.ents.filter(e => e.plan && e.plan.act === 'cer').length > 0), 'kilisede uğurlama yok');
      await go(12); await p.evaluate(() => { const r = G.memorials.find(m => m.id === FD); TH.goto(r.tile % WW * TS + 40, Math.floor(r.tile / WW) * TS + 70); }); await step(7);
      const g = await p.evaluate(() => { const S = G._cerS, n = S && S.ppl.find(x => x.cres), op = n && G.opOf(n.cres), A = n ? G.npcActions(n) : []; if (A.length) A[0].fn(); return { n: S ? S.ppl.length : 0, a: A.map(x => x.n), up: n ? G.opOf(n.cres) - op : 0 }; });
      t.ok(g.n >= 2 && /Başsağlığı/.test(g.a[0]) && g.up > 0, 'mezar başı boş', g);
    });

    await t.step('birini öldürürsen: gören varsa ailesi unutmaz; maskeliyken adın çıkmaz', async () => {
      const r = await p.evaluate(() => {
        const T = TH.town('harlow'), L = G.residents(T).filter(r => !r.dead && G.kinOf(r).length && !r.ent), out = {}; G.rum = []; const P = G.player;
        const kill = (r, mask) => { P.inv.mask_bandana = 1; P.mask = mask ? 'mask_bandana' : null; P.maskBlown = false; TH.goto(T.cx, T.cy); const n = new NPC(P.x + 20, P.y, 'town', { look: r.look, name: r.name }); n.res = r; r.ent = n; const w = new NPC(P.x + 40, P.y, 'town', {}); w.ang = Math.PI; G.ents.push(n, w); n.dead = true; G.mem(r).dead = G.day; G.recordDeath(n, true); w.remove = n.remove = true; };
        const a = L[0], fa = G.kinOf(a).map(q => q.r); kill(a, false); G.law.level = 0; G.law.masked = false; const b = L.find(r => r !== a && !fa.includes(r) && !G.kinOf(r).some(q => fa.includes(q.r) || q.r === a)), fb = G.kinOf(b).map(q => q.r); kill(b, true); P.mask = null;
        const m = G.resMem[fa[0].id]; G.resOpinion({ res: fa[0] }, 90); out.op = m.op; out.line = G.kinLine(fa[0]); out.slain = fa.every(r => G.resMem[r.id].slain); out.mask = fb.some(r => G.resMem[r.id].slain); out.lost = fb.every(r => G.resMem[r.id].lost); out.rum = G.rum.map(R => [R.k, R.who]);
        return out;
      });
      t.ok(r.slain && r.op <= -40 && /^\p{Lu}.*(öldürdün|vurduğunda)/u.test(r.line), 'aile unuttu', r);
      t.ok(!r.mask && r.lost && JSON.stringify(r.rum) === '[["kill",1],["kill",0]]', 'maskeli cinayet sana yazıldı', r);
    });

    await t.step('haber dilden dile yayılır, posta arabasıyla başka kasabaya gider, bilenlerin sana bakışı değişir', async () => {
      const r = await p.evaluate(() => {
        const T = TH.town('harlow'), O = TH.town('dustcreek'); G.rum = []; G._rumH = undefined; const R = G.rumAdd('kill', { t: T, v: 'Test Kişi', who: 1 }), n = () => { const X = R.tw.harlow; return X.all ? 99 : X.kn.length; };
        const a = n(), not = G.rumFolk(T).find(r => !G.rumKnows(r, R) && G.opOf(r) === 0 && !G.resMem[r.id]?.slain), o0 = G.opOf(not); G.rumTick(); G.clock += 60 * 14; G.rumTick(); const b = n(), far0 = !!R.tw.dustcreek; G.clock += 1440 * 4; G.rumTick();
        const c = n(), far = !!R.tw.dustcreek, all = Object.keys(R.tw).length, o1 = G.opOf(not), K = G.rumFolk(O).find(r => G.rumKnows(r, R)), line = G.rumLine(K); G.clock -= 1440 * 4 + 60 * 14;
        const P = [new NPC(0, 0, 'town', {}), new NPC(0, 0, 'town', {})]; const X = G.rumFolk(T); R.tw.harlow = { c: 0, kn: [X[1].id] }; P[0].res = X[0]; P[1].res = X[1]; let s = null; for (let i = 0; i < 60 && !s; i++) s = G.rumTalk(P, T);
        return { a, b, c, far0, far, all, o0, o1, line, s, learn: G.rumKnows(X[0], R), first: P[0].res === X[1], jr: G.rumJournal().includes('Test Kişi') };
      });
      t.ok(r.a === 1 && r.b > r.a && r.b < 99 && r.c === 99, 'yayılma hızı', r);
      t.ok(!r.far0 && r.far && r.all > 8 && r.o1 === r.o0 - 14 && /Harlow/.test(r.line), 'uzak kasaba duymadı', r);
      t.ok(r.s && r.learn && r.first && r.jr, 'sohbette anlatılmadı', r);
    });

    await t.step('yirmi yıl: çocuklar büyür, yaşlılar ölür, doğanlar olur; dükkânlar sahipsiz, kasabalar boş kalmaz', async () => {
      const r = await p.evaluate(() => {
        TH.goto(TH.town('harlow').cx + 6000, TH.town('harlow').cy); G.advanceClock(1440 * 5); for (const T of G.world.towns) T._res = null;   // vurulanların yerine yenileri gelsin
        const n0 = G.population(), id = G.residents(TH.town('harlow')).filter(r => OCCS[r.occ].kid).map(r => r.id), t0 = performance.now();
        for (let y = 0; y < 20; y++) G.advanceClock(1440 * G.dpy); const ms = (performance.now() - t0) / (20 * G.dpy), L = G.residents(TH.town('harlow')), vac = [];
        for (const T of G.world.towns) if (!T.ghost) for (const b of T.buildings) if (b.enter && b.staff && !b.shut && b.type !== 'sheriff' && !G.keeperOf(b)) vac.push(T.id + ':' + b.type);
        const snap = () => JSON.stringify(G.world.towns.map(T => G.residents(T).filter(r => !r.dead).map(r => { const m = G.kinMate(r); return [r.id, r.name, r.occ, m && m.id, r.ma, r.work && r.work.id].join(); }).sort())), a = snap(); for (const T of G.world.towns) T._res = null; G.day; const b = snap();
        return { n0, n1: G.population(), ms, grown: L.filter(r => id.includes(r.id) && !OCCS[r.occ].kid).length, kids: id.length, b: G.kin.b.length, w: G.kin.w.length, nat: Object.values(G.resMem).filter(m => m.nat).length, vac, kb: JSON.stringify(G.kin).length, same: a === b, left: id.filter(i => !L.some(r => r.id === i)).length, over: G.world.towns.filter(T => !T.ghost && G.popAlive(T) > G.popCap(T) + 4).map(T => T.id) };
      });
      t.ok(r.grown + r.left === r.kids && r.grown > 0 && r.b > 20 && r.w > 10 && r.nat > 5, 'zaman işlemedi', r);
      t.ok(!r.vac.length && !r.over.length && r.n1 > r.n0 * 0.9 && r.n1 < r.n0 * 1.7, 'nüfus dengesi', r);
      t.ok(r.kb < 60000 && r.ms < 40, 'kayıt büyüdü ya da gün dönümü yavaş', r);
      t.ok(r.same, 'yeniden kurulan kasaba farklı', r);
    });
  }
};
