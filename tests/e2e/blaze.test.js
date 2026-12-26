/* Ateş (js/blaze.js): alev yakar ve tutuşturur; insan, hayvan, at, ağaç ve araba yanar, söner, iz bırakır */
module.exports = {
  name: 'Ateş', timeout: 110000,
  async run(t) {
    const p = await t.newGame({ gfx: 0 });
    await p.evaluate(() => {
      UI.closeAll(); UI.fade = f => f(); G.spawnEvent = () => {}; G.wlTick = () => {}; G.ncTick = () => {}; G.spawnTraveler = () => {}; G.spawnAnimals = () => {}; const U = G.update.bind(G), W = G.world;
      window.up = (n, heal = true) => { for (let i = 0; i < n; i++) { const P = G.player; P.hunger = P.thirst = P.energy = 90; P.poison = 0; if (heal) P.hp = P.maxHp; G.weather.type = 'clear'; G.weather.i = 0; const E = G.envCache; if (E) E.rain = window.RAIN || 0; U(0.05); if (G.envCache) G.envCache.rain = window.RAIN || 0; } };
      window.go = (x, y) => { const P = G.player; P.x = x; P.y = y; if (G.horse) { G.horse.x = x + 260; G.horse.y = y; } up(4); };
      window.clear = () => { for (const e of G.ents) if (e !== G.horse) e.remove = true; G.blzNew(); G.rem.length = 0; G.law.level = 0; G.player.fire = null; G.player.char = 0; UI.workTarget = null; up(4); };
      window.near = (e, x, y, r) => dist(e.x, e.y, x, y) < r;
      // ıssız, ılık, kuru bir yer; trees: çevrede en az bu kadar ağaç
      window.spot = (trees = 0) => { for (let i = 0; i < 90000; i++) { const x = rnd(900, WW * 16 - 900), y = rnd(900, WW * 16 - 900); if (W.blocked(x, y, trees ? 12 : 44) || W.isWaterPx(x, y) || G.remCivil({ x, y }) || G.remRoad(x, y) || W.townAt(x, y, 60)) continue; const h = W.climateAt(x, y); if (h < 0.42 || h > 0.64) continue; let n = 0; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (G.blzKind(((y >> 4) + b) * WW + (x >> 4) + a) === 'tree') n++; if (trees ? n < trees : n > 0) continue; return [x, y]; } return null; };
      window.A = spot();
    });
    await t.step('yanan eve yaklaşınca can azalır, uzaklaşınca durur; alevin dibinde üstün tutuşur; ölüm nedeni alevdir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, W = G.world, T2 = W.towns.find(q => !q.ghost), o = {}; go(T2.cx, T2.cy); up(30); let b = null;
        for (const q of T2.buildings.filter(b => FIRE_B.has(b.type) && b.door)) { G.tfire.cur = { t: T2.id, b: G.bKey(q), h: 0.8, d: 0.6, me: 0, c: G.clock }; if (G.fireOpen(T2, q)) { b = q; break; } } if (!b) return { yok: 1 };
        const y1 = (b.y + b.h) * TS, run = (d, n) => { P.fire = null; G.blzEnts.clear(); P.scorch = 0; P.burnAcc = 0; P.x = b.door.x; P.y = y1 + d; P.hp = P.maxHp; for (let i = 0; i < n; i++) { P.x = b.door.x; P.y = y1 + d; G._fireS.f.h = 0.8; G._fireS.f.d = 0.6; up(1, false); } return Math.round((P.maxHp - P.hp) * 10) / 10; };
        o.far = run(120, 40); o.mid = run(30, 40); o.heat = G._heatK; o.near = run(16, 40); o.sh = P.shield > 0.2; o.fire0 = !!P.fire; run(6, 40); o.fire = !!P.fire; P.fire = null; G.blzEnts.clear(); P.hp = 2; run(6, 0); P.hp = 2; let n = 0; const st = G.state; while (G.state === 'play' && n++ < 200) { P.x = b.door.x; P.y = y1 + 8; G._fireS.f.h = 0.8; up(1, false); } o.dead = G.state; o.why = G.deathCause; o.log = (G.dmgLog || []).map(q => q.src);
        G.state = 'play'; P.hp = P.maxHp; P.dead = false; P.lastFall = null; document.querySelector('.deathscreen')?.remove(); UI.closeAll(); G.fireClean(); G.tfire.cur = null; return o;
      });
      t.ok(!r.yok && r.far === 0, 'uzakta yakmaz', r); t.ok(r.mid > 0 && r.near > r.mid * 2 && r.near > 6 && r.sh && r.heat > 0.05, 'yaklaştıkça artar', r); t.ok(!r.fire0 && r.fire, 'alevin dibinde tutuşur', r); t.ok(r.dead === 'dead' && r.why === 'yanma' && r.log.includes('yangin'), 'ölüm nedeni', r);
    });
    await t.step('üstün yanarken yuvarlanınca ya da suya girince söner; yağmur da söndürür', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, W = G.world, o = {}; G.state = 'play'; go(A[0], A[1]); clear(); o.on = G.ignite(P, null); up(10); o.burn = P.fire && P.fire.h > 0.3; const hits = G.findInteraction(0), a = hits && hits.actions[0]; o.act = a && a.n; o.kn = a && a.kneel;
        UI.workTarget = { key: 'x', x: P.x, y: P.y, actions: [a] }; UI.workT = 0; let n = 0; const d0 = Input.down; Input.down = (k) => k === 'work' || d0.call(Input, k); while (P.fire && n++ < 80) up(1); o.roll = n < 50 && !P.fire; o.low = P.kneelPose() ? 1 : 0; Input.down = d0; UI.workTarget = null; up(20);
        G.ignite(P, null); up(6); window.RAIN = 1; n = 0; while (P.fire && n++ < 200) up(1); o.rain = n < 120; window.RAIN = 0; up(30);
        let w = null; for (let i = 0; i < 200000 && !w; i++) { const x = rnd(600, WW * 16 - 600), y = rnd(600, WW * 16 - 600); if (W.waterDepth(x, y) > 5 && W.waterDepth(x, y) < 11) w = [x, y]; } P.x = A[0]; P.y = A[1]; up(1); G.ignite(P, null); up(4); P.x = w[0]; P.y = w[1]; up(2); o.water = !P.fire; o.wet = G.ignite(P, null); go(A[0], A[1]); return o;
      });
      t.ok(r.on && r.burn && r.act === 'Yerde Yuvarlan' && r.kn === 'roll', 'yanıyor', r); t.ok(r.roll, 'yuvarlanınca söner', r); t.ok(r.rain && r.water && r.wet === false, 'su ve yağmur', r);
    });
    await t.step('insan, hayvan ve at yanar: koşuşur, ölür ve kömürleşir; oyuncu birinin üstünü söndürebilir; suçu tanık görür', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, o = {}; go(A[0], A[1]); clear(); const mk = (x, y, q = {}) => { const e = new NPC(x, y, 'town', Object.assign({ look: randomLook('m') }, q)); G.addEnt(e); return e; };
        const n = mk(A[0] + 40, A[1]), c = new Animal(A[0] - 60, A[1], 'deer'), h = new Horse(A[0], A[1] + 70, 'morgan', { owner: 'npc' }); G.addEnt(c); G.addEnt(h); up(2); const x0 = n.x, y0 = n.y, hh = h.hp; for (const e of [n, c, h]) G.ignite(e, null); n.fire.roll = false; n.fire.wat = null; up(20); o.run = dist(n.x, n.y, x0, y0) > 12; o.hp = [n.hp < n.maxHp, c.hp < c.maxHp || c.dead, h.hp < hh];
        for (let i = 0; i < 30 && !(n.dead && c.dead && h.dead); i++) { for (const e of [n, c, h]) { if (e.fire && !e.dead) { e.fire.h = 1; e.fire.roll = false; e.fire.wat = null; e.fire.life = 99; } if (dist(e.x, e.y, A[0], A[1]) > 260) { e.x = A[0] + 50; e.y = A[1]; } } up(20); } o.dead = [n.dead, c.dead, h.dead]; for (const e of [n, c, h]) if (e.fire) e.fire.life = 99; up(400); o.char = [n, c, h].map(e => +(e.char || 0).toFixed(2)); o.name = [G.remName(n), G.remName(c)]; o.pack = G.remPack(n).char === n.char; o.meat = []; G.carryableActions(c, (x, y, l, a) => { o.meat = a.map(q => q.n); }, 0);
        // yere yatıp yuvarlanır ve kurtulur
        const m = mk(P.x + 30, P.y); up(2); G.ignite(m, null); m.fire.roll = true; m.fire.at = 0.1; m.fire.wat = null; let rolled = false, k = 0; while (m.fire && k++ < 200) { up(1); if (m.low && m.low.k === 'roll') rolled = true; } o.self = rolled && !m.fire && !m.dead;
        const s = mk(P.x + 14, P.y); up(1); s.x = P.x + 14; s.y = P.y; G.ignite(s, null); s.fire.roll = false; const a = G.npcActions(s); o.help = a.map(q => q.n); a[0].fn(); o.saved = !s.fire && !s.dead;
        // kasabada birini yakmak suçtur
        G.law.bounty = 0; const v = mk(P.x + 24, P.y), w2 = mk(P.x + 60, P.y - 20); w2.ang = Math.PI; up(1); G.ignite(v, P); let seen = 0; const cr = G.crime; G.crime = function (ty, ...q) { if (/assault|murder/.test(ty)) seen++; return cr.call(this, ty, ...q); }; for (let i = 0; i < 40; i++) { if (v.fire) v.fire.roll = false; up(2); } G.crime = cr; o.crime = seen; clear(); return o;
      });
      t.ok(r.run && r.hp.every(Boolean), 'koşuşur, canı azalır', r); t.eq(r.dead, [true, true, true], 'söndürülmezse ölür'); t.ok(r.char.every(q => q > 0.8) && /yanmış/.test(r.name[0]) && r.pack && !r.meat.includes('Derisini Yüz'), 'kömürleşir', r); t.ok(r.self, 'yuvarlanıp kurtulur', r); t.ok(r.help.length === 1 && r.saved, 'söndürme', r); t.ok(r.crime > 0, 'suç', r);
    });
    await t.step('ağaç yanar, yakınına sıçrar ama sınırsız yayılmaz; kara gövde kalır, kayıttan döner, haftalar sonra yeşerir; yağmur söndürür', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player, W = G.world, o = {}, F = spot(9); go(F[0], F[1]); clear(); let i = -1, bd = 1e9; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const j = ((F[1] >> 4) + b) * WW + (F[0] >> 4) + a, d = a * a + b * b; if (G.blzKind(j) === 'tree' && d < bd) { bd = d; i = j; } }
        const o0 = W.obj[i], tx = (i % WW) * 16 + 8, ty = Math.floor(i / WW) * 16 + 8; P.x = tx + 130; P.y = ty; o.go = G.igniteTile(i, null); o.twice = G.igniteTile(i, null); o.solid = W.solid[i] === 5; let mx = 0; for (let k = 0; k < 60 && G.blz.length; k++) { up(40); mx = Math.max(mx, G.blz.length); } o.max = mx; o.done = G.blz.length; o.n = G.burnt.size; o.obj = W.obj[i] === O.DEAD; o.again = G.blzKind(i);
        const S = JSON.parse(JSON.stringify(G.blzSave())); o.save = S.length; G.saveGame(true); await G.loadGame(G.slot, 'auto'); UI.closeAll(); const W2 = G.world; o.load = [G.burnt.size, W2.obj[i] === O.DEAD, !!W2.fireTiles]; G.player.x = 900; G.player.y = 900; G.blzRegrow(G.day + 40); o.grow = [G.burnt.size, W2.obj[i] === o0];
        G.player.x = tx + 130; G.player.y = ty; up(4); window.RAIN = 0; o.re = G.igniteTile(i, null); up(20); window.RAIN = 1; let k = 0; while (G.blz.length && k++ < 60) up(20); window.RAIN = 0; o.rain = [k < 30, W2.obj[i] === o0]; up(20); clear(); return o;
      });
      t.ok(r.go && !r.twice && r.solid, 'tutuştu', r); t.ok(r.max <= 26 && r.done === 0 && r.n >= 1 && r.obj && r.again === null, 'söndü, gövde kaldı', r); t.eq(r.load, [r.n, true, false], 'kayıttan'); t.eq(r.grow, [0, true], 'yeniden yeşerdi'); t.ok(r.re && r.rain[0] && r.rain[1], 'yağmur kurtardı', r);
    });
    await t.step('yanan ya da atları kaçmış arabaya binilmez; binerken tutuşursa koltuktan atlanır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, o = {}; go(A[0], A[1]); clear(); const mk = () => { const w = Wagon.owned(A[0] + 26, A[1], 0); w.mine = false; w.cargo = true; G.addEnt(w); return w; }, acts = (w) => { let L = []; G.wagonActions(w, (x, y, l, a) => { L = a.map(q => q.n); }); return L; };
        let w = mk(); up(1); o.before = acts(w); G.ignite(w, null); up(2); o.fire = !!w.fire && !w.hc; o.burning = acts(w); P.mount(w); o.no = P.riding === null || P.riding === undefined || P.riding === false; clear();
        w = mk(); w.hc = null; o.bare = acts(w); P.mount(w); o.no2 = !P.riding; clear(); w = mk(); P.mount(w); o.anim = !!P.mountAnim && P.riding === w; G.ignite(w, null); up(3); o.off = !P.riding && !P.mountAnim && !w.rider; clear();
        w = mk(); P.mount(w, true); up(4); o.ride = P.riding === w; G.ignite(w, null); up(3); o.off2 = !P.riding; clear(); return o;
      });
      t.ok(r.before.includes('Arabayı Sür') && r.fire && r.burning.length === 0 && r.no, 'yanan arabaya binilmez', r); t.ok(!r.bare.includes('Arabayı Sür') && r.no2, 'atsız araba sürülmez', r); t.ok(r.anim && r.off && r.ride && r.off2, 'tutuşunca iner', r);
    });
    await t.step('at arabası yanar: sürücü atlar, atlar kaçar, enkazı günlerce kalır ve kayıttan döner', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, P = G.player, o = {}, rd = W.roads.filter(r => r.pts.length > 80).find(r => { const q = r.pts[40]; return !G.remCivil({ x: q[0], y: q[1] }); }), w = new Wagon(rd, 40, 1, false); P.x = w.bx + 70; P.y = w.by + 60; clear(); G.addEnt(w); up(1); G.law.bounty = 0; const old = new Set(G.ents); let cr = 0; const c0 = G.crime; G.crime = function (k, ...q) { if (k === 'arson') cr++; return c0.call(this, k, ...q); };
        o.on = G.ignite(w, P); up(4); G.crime = c0; o.crime = cr; o.drv = [!!w.driver, G.ents.some(e => e.kind === 'npc' && e.role === 'traveler')]; o.hs = G.ents.filter(e => e.kind === 'horse' && !old.has(e)).length; const x = w.bx, y = w.by; for (let k = 0; k < 80 && !w.remove; k++) up(20); o.gone = w.remove; const e = G.ents.find(q => q.rem1 === 'cart'); o.cart = !!e && dist(e.x, e.y, x, y) < 12; o.rec = G.saveRem().some(q => q.k === 'cart'); o.name = e && G.remThing(e); clear(); return o;
      });
      t.ok(r.on && r.crime === 1, 'tutuştu, kundakçılık', r); t.eq(r.drv, [false, true], 'sürücü indi'); t.eq(r.hs, 2, 'atlar kaçtı'); t.ok(r.gone && r.cart && r.rec, 'enkaz', r);
    });
  },
};
