/* Geride kalanlar (js/remains.js): bırakılan ölü yerinde ve duruşunda kalır, zamanla çürür, kayıttan döner */
module.exports = {
  name: 'Geride kalanlar', timeout: 110000,
  async run(t) {
    const p = await t.newGame({ gfx: 0 });
    await p.evaluate(() => {
      UI.closeAll(); UI.fade = f => f(); G.spawnEvent = () => {}; G.wlTick = () => {}; G.ncTick = () => {}; G.spawnTraveler = () => {}; G.spawnAnimals = () => {}; const U = G.update.bind(G);
      window.up = (n) => { for (let i = 0; i < n; i++) { const P = G.player; P.hunger = P.thirst = P.energy = 90; P.hp = P.maxHp; P.poison = 0; U(0.05); if (G.state === 'dead') G.state = 'play'; } };
      window.go = (x, y) => { const P = G.player; P.x = x; P.y = y; if (G.horse) { G.horse.x = x + 40; G.horse.y = y; } up(24); };
      // ıssız, ılık, yoldan ve yerleşimden uzak bir yer
      window.wild = (road) => { const W = G.world; for (let i = 0; i < 60000; i++) { const x = rnd(600, WW * 16 - 600), y = rnd(600, WW * 16 - 600); if (W.blocked(x, y, 40) || W.isWaterPx(x, y) || W.blocked(x + 60, y, 30) || G.nearestTown(x, y) && dist2(G.nearestTown(x, y).cx, G.nearestTown(x, y).cy, x, y) < 2200 * 2200 || G.remCivil({ x, y }) || W.pois.some(q => dist2(q.x, q.y, x, y) < 500 * 500)) continue; const h = W.climateAt(x, y); if (h < 0.5 || h > 0.66) continue; if (!!G.remRoad(x, y) !== !!road) continue; return [x, y]; } return null; };
      window.mk = (x, y, o) => { const e = new NPC(x, y, 'bandit', Object.assign({ name: 'Issız Kişi', look: randomLook('m'), money: 4 }, o)); G.addEnt(e); return e; };
    });
    await t.step('ıssızda bırakılan insan, geyik ve at uzaklaşıp dönünce aynı yerdedir', async () => {
      const r = await p.evaluate(() => {
        const A = window.A = wild(false), P = G.player; go(A[0], A[1]); for (const e of G.ents) if (e.kind !== 'horse') e.remove = true; up(1);
        const n = mk(A[0] + 30, A[1] + 10), d = new Animal(A[0] - 30, A[1] + 12, 'deer'), h = new Horse(A[0] + 5, A[1] - 40, 'morgan', { owner: 'npc' }); G.addEnt(d); G.addEnt(h);
        n.hurt(999, 'npc', 'gun'); d.hurt(999, 'player', 'gun'); h.dead = true; h.hp = 0; h.state = 'dead'; n.looted = true; n.pose = Array.from({ length: 45 }, (_, i) => i % 3 === 1 ? 12 : (i * 7) % 90 - 40); up(30);
        const w = [n, d, h].map(e => [Math.round(e.x), Math.round(e.y)]), nm = n.name, look = JSON.stringify(n.look); const day0 = G.day; go(A[0] + 1800, A[1]);
        const far = [G.rem.length, G.ents.filter(e => e.dead).length]; G.clock += 3.4 * 1440; up(24); const rot = G.rem.map(q => +q.rot.toFixed(1)); go(A[0] - 20, A[1] + 60);
        const L = G.ents.filter(e => e.dead), q = L.find(e => e.kind === 'npc'), b = ['npc', 'animal', 'horse'].map(k => { const e = L.find(o => o.kind === k); return e && [Math.round(e.x), Math.round(e.y)]; });
        return { w, b, far, rot, left: G.rem.length, same: q && q.name === nm && JSON.stringify(q.look) === look && q.looted === true, pose: q && q.pose && q.pose.length, st: L.map(e => G.rotStage(e)), days: G.day - day0 };
      });
      t.eq(r.far, [3, 0], 'uzaklaşınca kayda geçer'); t.ok(r.b.every((q, i) => q && Math.abs(q[0] - r.w[i][0]) <= 1 && Math.abs(q[1] - r.w[i][1]) <= 1), 'aynı yerde', r); t.ok(r.same && r.pose === 45 && r.left === 0 && r.days >= 3, 'aynı kişi, aynı duruş', r); t.ok(r.st.every(s => s >= 2), 'çürümüş', r);
    });
    await t.step('kayıt: uzaktaki de yakındaki de yüklemeden sonra yerinde; süresi işlemeyi sürdürür', async () => {
      const a = await p.evaluate(() => { const n = mk(A[0] + 60, A[1] + 40, { name: 'Yakındaki' }); n.hurt(999, 'npc', 'gun'); up(24); let B2; do B2 = wild(false); while (dist2(B2[0], B2[1], A[0], A[1]) < 2500 * 2500); G.rem.push({ k: 'animal', type: 'bison', x: B2[0], y: B2[1], rot: 1, rotC: G.clock, rd: G.clock }); G.saveGame(true); return { slot: G.slot, rem: G.rem.length, n: G.ents.filter(e => e.dead).length }; });
      await p.evaluate(async (s) => { await G.loadGame(s, 'auto'); UI.closeAll(); }, a.slot);
      const b = await p.evaluate(() => { up(24); const L = G.ents.filter(e => e.dead); const o = { near: L.map(e => e.kind + ':' + (e.name || e.type)).sort(), far: G.rem.map(q => q.type), pose: (L.find(e => e.name === 'Issız Kişi') || {}).pose }; const r0 = G.rem[0] ? G.rem[0].rot : -1; G.clock += 1440; up(24); o.on = G.rem[0].rot > r0 + 0.3; o.pose = o.pose && o.pose.length; return o; });
      t.eq(a.n, 4); t.ok(b.near.length === 4 && b.near.includes('npc:Yakındaki') && b.near.includes('npc:Issız Kişi') && b.pose === 45, 'yakındakiler', b); t.ok(b.far.length === 1 && b.far[0] === 'bison' && b.on, 'uzaktaki', b);
    });
    await t.step('aşamalar: taze, soluk, çürüyen, yarı iskelet, iskelet; soğukta yavaş, küçük av çabuk; sonunda toprağa karışır', async () => {
      const r = await p.evaluate(() => {
        const at = (h) => { const W = G.world, C = W.climateAt; W.climateAt = () => h; const v = [G.rotRate({ k: 'npc', x: 0, y: 0 }), G.rotRate({ k: 'animal', type: 'rabbit', x: 0, y: 0 })]; W.climateAt = C; return v; };
        G.rem.length = 0; const far = [A[0] + 4000, A[1]], b = { k: 'npc', name: 'Eski', role: 'town', look: randomLook('m'), x: far[0], y: far[1], rot: 0, rotC: G.clock, rd: G.clock, civil: false }; G.rem.push(b); const S = []; let gone = 0;
        for (let i = 0; i < 240 && !gone; i++) { S.push(G.rotStage(b)); G.clock += 720; G.remTick(); if (!G.rem.includes(b)) gone = i / 2; }
        return { hot: at(0.8), mild: at(0.55), cold: at(0.1), up: S.every((v, i) => !i || v >= S[i - 1]), set: [...new Set(S)], gone };
      });
      t.ok(r.hot[0] > r.mild[0] && r.mild[0] > r.cold[0] * 2 && r.mild[1] > r.mild[0], 'hızlar', r); t.eq(r.set, [0, 1, 2, 3, 4]); t.ok(r.up && r.gone > 15, 'sıra ve son', r);
    });
    await t.step('kasabada cenazeci kaldırır; yol kıyısındaki bulunup gömülür; ıssızdaki kalır', async () => {
      const r = await p.evaluate(() => {
        const T = G.world.towns.find(q => !q.ghost), P = G.player, W = wild(true), o = {}; G.rem.length = 0; for (const e of G.ents) if (e.dead) e.remove = true; up(24);
        const base = (x, y, n) => ({ k: 'npc', name: n, role: 'town', look: randomLook('m'), x, y, ang: 0, rot: 0.2, rotC: G.clock, rd: G.clock }); G.clock = (Math.floor(G.clock / 1440) + 1) * 1440 + 9 * 60; up(24);
        G.rem.push(base(T.cx, T.cy, 'Kasabalı'), Object.assign(base(W[0], W[1], 'Yolcu'), { road: 1 }), base(A[0] + 4000, A[1] + 100, 'Issız')); G.remTick(); o.a = G.rem.map(q => q.name); G.clock += 5 * 60; G.remTick(); o.b = G.rem.map(q => q.name); G.clock += 8 * 60; G.clock = (Math.floor(G.clock / 1440) + 1) * 1440 + 9 * 60; const c0 = window.chance; const rr = Math.random; G.remTick(); o.c = G.rem.map(q => q.name);
        for (let i = 0; i < 12 && G.rem.some(q => q.name === 'Yolcu'); i++) { G.clock += 1440; const q = G.rem.find(q => q.name === 'Yolcu'); q.rot = 1; G.remTick(); } o.d = G.rem.map(q => q.name); o.g = G.ents.filter(e => e.kind === 'grave' && e.who === 'Yolcu').length; return o;
      });
      t.ok(r.a.length === 3 && r.b.includes('Kasabalı'), 'hemen kaybolmaz', r); t.ok(!r.c.includes('Kasabalı'), 'ertesi gün kaldırılmış', r); t.ok(!r.d.includes('Yolcu') && r.g === 1 && r.d.includes('Issız'), 'yol kıyısı', r);
    });
    await t.step('etkileşim: bir günlüğün eti, çürüyenin postu yok; kemik omza alınmaz, boynuz durur; ne zamandır yattığı okunur', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, o = {}; go(A[0], A[1]); for (const e of G.ents) if (e.kind !== 'horse') e.remove = true; G.rem.length = 0; up(1); P.carry = null;
        const an = (rot, d = 0) => { for (const e of G.ents) if (e.dead) e.remove = true; G.ents = G.ents.filter(e => !e.remove); const e = new Animal(P.x + 12, P.y, 'deer'); e.male = true; e.dead = true; e.hp = 0; e.state = 'dead'; e.rot = rot; e.rotC = G.clock; e.rd = G.clock - d * 1440; G.addEnt(e); return e; };
        const acts = (e) => { let L = null; const lab = []; G.carryableActions(e, (x, y, l, a, w, lift) => { L = a.map(q => q.n).concat(lift ? [lift.n] : []); lab.push(l); }, 0); return [lab[0], L]; }; const inv = (k) => P.inv[k] || 0;
        let e = an(0.1); o.fresh = acts(e); let m = inv('raw_game'), h = inv('deer_hide'); G.skin(e); o.f = [inv('raw_game') > m, inv('deer_hide') > h || !!P.carry]; P.carry = null;
        e = an(1, 1); o.old = acts(e); m = inv('raw_game'); h = inv('deer_hide'); G.skin(e); o.o = [inv('raw_game') > m, inv('deer_hide') > h || !!P.carry]; P.carry = null;
        e = an(2.2, 3); o.rot = acts(e); o.tell = G.remTell(e); e = an(9, 12); o.bone = acts(e); const a0 = inv('antler'); let boy; G.carryableActions(e, (x, y, l, a) => { boy = a[0]; }, 0); boy.fn(); o.ant = [inv('antler') - a0, acts(e)[1]]; e.remove = true;
        const n = mk(P.x + 12, P.y, { name: 'Biri' }); n.dead = true; n.hp = 0; n.state = 'dead'; n.looted = true; n.rot = 2; n.rotC = G.clock; n.rd = G.clock; o.n2 = acts(n); n.rot = 9; o.n4 = acts(n); n.rot = 2; P.clean = 90; G.pickUp(n); const S = JSON.parse(JSON.stringify(G.serCarry(n))); o.car = [P.clean < 70, S.rot === 2, G.rotStage(G.deserCarry(S))]; P.carry = null; P.lift = null; return o;
      });
      t.ok(r.fresh[1].includes('Derisini Yüz') && r.fresh[1].includes('Omzuna Al') && r.f[0] && r.f[1], 'taze', r); t.ok(r.old[1].includes('Derisini Yüz') && !r.o[0] && r.o[1], 'bir günlük', r); t.eq(r.rot[1], ['İncele']); t.ok(/3 gündür/.test(r.tell) && /Çürümüş/.test(r.tell), 'süre', r.tell);
      t.eq(r.bone[1], ['Boynuzunu Al', 'İncele']); t.eq(r.ant, [1, ['İncele']]); t.ok(r.n2[1].includes('Omzuna Al') && !r.n4[1].includes('Omzuna Al') && /kemikleri/.test(r.n4[0]), 'insan', r); t.eq(r.car, [true, true, 2]);
    });
  },
};
