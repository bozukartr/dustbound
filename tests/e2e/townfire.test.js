/* Kasabada yangın (js/townfire.js): kova zinciri, oyuncunun kovası, kurtulan ev, yanan evin iskeleyle yenilenmesi, kayıt */
const load = async (p) => { await p.evaluate(() => { G.loadGame(G.slot, 'auto'); }); await p.waitForFunction(() => G.state === 'play', null, { timeout: 30000 }); };
module.exports = {
  name: 'Kasabada yangın: kova zinciri, söndürme, yanan evin yeniden yapımı, kayıt', timeout: 170000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      window.FT = {
        run(s, dt = 1 / 20) { for (let i = 0; i < s / dt; i++) G.update(dt); },
        go(id = 'dustcreek') {
          const T = G.world.towns.find(q => q.id === id); G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0.1, fogI: 0 }; G.clock = Math.floor(G.clock / 1440) * 1440 + 14 * 60;
          TH.town(id); const b = T.buildings.find(b => FIRE_B.has(b.type) && !b.burnt && !b.shut && !G.devProtected(b) && G.fireLayout(T, b)), q = G.frontAt(b, 40, 70); G.player.x = q[0]; G.player.y = q[1]; G.player.hp = G.player.maxHp; this.run(3); this.b = b; this.t = T; return b;
        },
      };
    });

    await t.step('Yer: kasabaların evlerinde su, zincir ve yol bulunuyor', async () => {
      const r = await p.evaluate(() => G.world.towns.filter(t => !t.ghost).map(T => { const L = T.buildings.filter(b => FIRE_B.has(b.type) && b.door && !b.staff && !G.devProtected(b)), ok = L.map(b => G.fireLayout(T, b)).filter(Boolean); return { id: T.id, n: L.length, ok: ok.length, bad: ok.some(L => L.ch.length < 4 || L.ch.some(c => G.world.blocked(c[0], c[1], 3) || G.world.buildingAtPx(c[0], c[1]))) }; }));
      t.ok(r.every(q => q.ok >= 1), JSON.stringify(r)); t.ok(!r.some(q => q.bad), JSON.stringify(r.filter(q => q.bad)));
      t.ok(r.reduce((s, q) => s + q.ok, 0) >= r.reduce((s, q) => s + q.n, 0) * 0.6, JSON.stringify(r));
    });

    await t.step('Komşular zinciri kurar, alevi yavaşlatır; oyuncu kovayla söndürür, ev ve gönül kazanılır', async () => {
      const r = await p.evaluate(() => {
        const b = FT.go(), T = FT.t, o = {}; o.start = G.fireStart(T, b); const S = G._fireS; o.shut = b.shut; o.bn = JSON.stringify(G.dev.shut).includes('"' + G.bKey(b) + '"'); FT.run(25); o.have = S.have; o.N = S.N; o.pails = G.ents.filter(e => e.plan && e.plan.act === 'fire' && e.carry2 === 'pail').length; o.watch = [...S.who.values()].filter(w => w.i === undefined).length;
        o.h0 = S.f.h; const P = G.player, own = [...S.who.entries()].find(([, w]) => w.own); o.op0 = own ? G.mem({ id: own[0] }).op || 0 : 0; const hon = G.honor; let n = 0;
        while (!S.end && n < 14) { P.x = S.L.src[0] + 13; P.y = S.L.src[1] + 15; FT.run(0.1); const A = G.fireFillActs(); if (A[0]) A[0].fn(); FT.run(0.2); const q = G.frontAt(b, 14, 22); P.x = q[0]; P.y = q[1]; FT.run(0.1); let hit = 0; G.fireScan((x, y, l, a) => { if (a[0].n === Tr('Suyu Dök')) { hit = 1; a[0].fn(); } }); if (!hit) { o.nohit = 1; break; } FT.run(1); n++; }
        o.n = n; o.me = S.f.me; o.end = S.end; o.shut2 = !!b.shut; o.fire = b.fire; o.rum = G.rum.map(q => q.k); o.op1 = own ? G.mem({ id: own[0] }).op : 0; o.hon = G.honor - hon; o.st = G.stats.firesOut; FT.run(1); o.pail = P.pail; o.wp = G.waypoint; return o;
      });
      t.ok(r.start && r.shut && !r.bn, JSON.stringify(r)); t.ok(r.N >= 4 && r.have >= r.N - 1, 'zincir kuruldu ' + JSON.stringify(r)); t.ok(r.pails >= 1 && r.watch >= 1, JSON.stringify(r));
      t.eq(r.end, 'out', JSON.stringify(r)); t.ok(r.n <= 8 && r.me === r.n, JSON.stringify(r)); t.ok(!r.shut2 && !r.fire && r.rum.includes('saved') && r.st === 1 && r.hon > 0 && r.op1 > r.op0, JSON.stringify(r)); t.ok(!r.pail && !r.wp, JSON.stringify(r));
    });

    await t.step('Kimse söndürmezse ev yanar: kararır, iskele kurulur, birkaç günde yenisi yapılır; ev halkı komşuda kalır', async () => {
      const r = await p.evaluate(() => {
        G.fireClean(); const b = FT.go('carverjct'), T = FT.t, o = {}; G.fireStart(T, b); const S = G._fireS, own = G.residents(T).filter(r => r.home === b); let s = 0; const q = G.frontAt(b, 60, 120); while (!S.end && s < 200) { G.player.x = q[0]; G.player.y = q[1]; G.player.hp = G.player.maxHp; FT.run(1, 1 / 12); s++; }
        o.s = s; o.end = S.end; o.burnt = b.burnt; o.shut = b.shut; o.bn = G.dev.bn[G.bKey(b)]; o.own = own.length; o.moved = own.every(r => r.home !== b && r.home); o.wall = BLook.of(b).wall; const w = G.dev.wip[G.bKey(b)]; o.w = w && [w[0] - G.day, w[1] - w[0]];
        window.KB = G.bKey(b); G.saveGame(true); const raw = JSON.parse(Platform.get(slotKey(G.slot, 'auto'))); o.sv = raw.dev && raw.dev.bn; o.next = raw.tfire && raw.tfire.next > G.day; return o;
      });
      t.eq(r.end, 'lost', JSON.stringify(r)); t.ok(r.s > 45 && r.s < 180, 'süre ' + r.s); t.ok(r.burnt && r.shut && r.bn && r.moved && r.wall === '#2a2420', JSON.stringify(r)); t.ok(r.w && r.w[0] === 1 && r.w[1] >= 1 && r.sv && r.next, JSON.stringify(r));
      await load(p);
      const q = await p.evaluate(() => {
        const b = G.bByKey(KB), o = { b1: b.burnt, s1: b.shut, w1: !!b.wip }; const P = G.player; P.x = 40 * 16; P.y = 40 * 16; G.cam.x = P.x; G.cam.y = P.y; const w = G.dev.wip[KB]; G.clock += 1440 * (w[0] - G.day); G.devWorks(true); o.w2 = !!b.wip; o.b2 = b.burnt; G.clock += 1440 * (w[1] - G.day); G.devWorks(true); o.b3 = b.burnt; o.s3 = b.shut; o.w3 = b.wip; o.bn = JSON.stringify(G.dev.bn); return o;
      });
      t.ok(q.b1 && q.s1 && !q.w1, JSON.stringify(q)); t.ok(q.w2 && q.b2, JSON.stringify(q)); t.ok(!q.b3 && !q.s3 && !q.w3 && q.bn === '{}', JSON.stringify(q));
    });

    await t.step('Yangın sürerken kaydedip açınca yangın yerinde; oyuncu uzaklaşırsa sonuçlanır, izi kalmaz', async () => {
      await p.evaluate(() => {
        const b = FT.go('dustcreek'), o = {}; G.fireStart(FT.t, b); FT.run(6); G._fireS.f.me = 2; const h = G._fireS.f.h; G.saveGame(true); const raw = JSON.parse(Platform.get(slotKey(G.slot, 'auto'))); o.cur = !!raw.tfire.cur; o.noshut = !raw.dev.shut.includes(G.bKey(b)); window.FO = o; window.FH = h; });
      await load(p);
      const r = await p.evaluate(() => {
        const o = FO, h = FH; FT.run(2); const S = G._fireS; o.back = !!S; o.me = S && S.f.me; o.h = S && Math.abs(S.f.h - h) < 0.12;
        const P = G.player; P.x += 4000; P.y += 200; FT.run(2); o.end = S && S.end; FT.run(40, 1 / 10); o.gone = G._fireS === null; o.props = G.ents.filter(e => e.town3 && (e.type === 'trough' || e.type === 'bucket')).length; const B = G.bByKey(G.bKey(S.b)); o.state = !!B.fire || (!!B.shut !== !!B.burnt); return o;
      });
      t.ok(r.cur && r.noshut && r.back && r.me === 2 && r.h, JSON.stringify(r)); t.ok(r.end && r.gone && r.props === 0 && !r.state, JSON.stringify(r));
    });

    await t.step('Tutuşma koşulu: ilk günlerde, yağmurda, aranırken çıkmaz; sonra kendiliğinden çıkar', async () => {
      const r = await p.evaluate(() => {
        const o = {}, ran = Math.random; G.fireClean(); G.law.level = 0; FT.go('harlow'); const try1 = () => { G.tfire.cur = null; const R = Math.random; Math.random = () => 0.01; try { G.fireTick(); } finally { Math.random = R; } const y = !!G._fireS; if (y) { G.fireClean(); G.tfire.cur = null; } return y; };
        G.tfire.next = G.day + 3; o.early = try1(); G.tfire.next = 1; const env = G.envCache; G.envCache = Object.assign({}, env, { rain: 0.8 }); o.rain = try1(); G.envCache = env; G.law.level = 2; o.law = try1(); G.law.level = 0; G.tfire.next = 1; o.ok = try1(); Math.random = ran; return o;
      });
      t.ok(!r.early && !r.rain && !r.law, JSON.stringify(r)); t.ok(r.ok, JSON.stringify(r));
    });
  },
};
