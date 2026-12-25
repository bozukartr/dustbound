/* Hücre ve tutuklular (js/jail.js): kapalı parmaklık, içeridekiler, kefalet, kaçırma, oyuncunun yatması, kayıt */
module.exports = { name: 'Hücre ve tutuklular', timeout: 120000, async run(t) {
  const p = await t.newGame({ gfx: 0 });
  await t.step('her şerif ofisinin hücresi kapalı: duvar dibinden de geçilmez', async () => {
    const r = await p.evaluate(() => { const W = G.world, L = W.buildings.filter(b => b.type === 'sheriff'); return L.map(b => { const C = G.jailCell(b); if (!C) return [b.town, 0];
      // ofisin zemininden hücreye yürünerek varılabiliyor mu (4 birimlik gövde, 2 birimlik adım)
      const x0 = b.x * 16, y0 = b.y * 16, w = b.w * 16, h = b.h * 16, seen = new Set(), Q = [[(b.w >> 1) * 16 + 8, h - 26]]; let into = 0; seen.add(Q[0].join()); for (let k = 0; k < Q.length; k++) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const x = Q[k][0] + dx, y = Q[k][1] + dy, key = x + ',' + y; if (x < 0 || y < 0 || x > w || y > h - 8 || seen.has(key) || W.blocked(x0 + x, y0 + y, 3.6)) continue; seen.add(key); Q.push([x, y]); if (x0 + x > C.x0 && x0 + x < C.x1 && y0 + y > C.y0 && y0 + y < C.y1) into++; }
      const inside = !W.blocked(C.mid[0], C.mid[1], 3.6), s = b.staff && Q.some(q => Math.hypot(x0 + q[0] - b.staff.x, y0 + q[1] - b.staff.y) < 6); return [b.town, 1, into, inside, s, Q.length > 400]; }); });
    t.eq(r.length, 9, 'dokuz ofis'); for (const q of r) t.ok(q[1] && q[2] === 0 && q[3] && q[4] && q[5], 'hücre kapalı, şerifin masasına yürünür', q);
  });
  await t.step('kasabaya gelince içeride tutuklu olur, gerçekten hücrede durur', async () => {
    const r = await p.evaluate(() => { UI.closeAll(); G.ncTick = () => {}; G.clock = 11 * 60; const T = TH.town('harlow'), b = T.buildings.find(q => q.type === 'sheriff'); window.B = b; window.T1 = T; let n = 0; for (let k = 0; k < 40; k++) { G.jail.c.harlow = []; delete G.jail.d.harlow; G.jailRoll(T); n += G.jail.c.harlow.length ? 1 : 0; }
      G.jail.c.harlow = []; G.jailPut(T, 'drunk', { lk: randomLook('m'), nm: 'Test Bir' }); G.jailPut(T, 'burgle', { lk: randomLook('m'), nm: 'Test İki' }); G.player.x = b.x * 16 + 56; G.player.y = b.y * 16 + 74; G.jailTick(); for (let i = 0; i < 1200; i++) G.update(1 / 20);
      const C = G.jailCell(b), M = [...b._jail.values()]; return [n, M.length, M.every(e => e.x > C.x0 - 6 && e.x < C.x1 + 12 && e.y > C.y0 - 2 && e.y < C.y1 + 5), M.map(e => e.jail.k), !!b._jd, G.npcActions(M[0]).map(a => a.n)]; });
    t.ok(r[0] >= 28, 'ilk gelişte çoğunlukla biri var', r); t.eq(r[1], 2); t.ok(r[2] && r[4], 'içeride, kapı kanadı var', r); t.ok(r[5].some(a => /Kefalet/.test(a)) && r[5].some(a => /Suçunu/.test(a)), 'konuşulur, kefalet ödenir', r);
  });
  await t.step('gece uyurlar, süresi dolan kapıdan çıkar', async () => {
    const r = await p.evaluate(() => { G.clock = 23 * 60 + G.day * 1440; for (const q of G.jail.c.harlow) q.u = G.clock + 3 * 1440; G.jail.d.harlow = G.day; for (let i = 0; i < 700; i++) G.update(1 / 20); const s = [...B._jail.values()].map(e => e.state); G.clock = 10 * 60 + (G.day + 1) * 1440; G.jail.d.harlow = G.day; for (let i = 0; i < 100; i++) G.update(1 / 20);
      const rec = G.jail.c.harlow[0], e = B._jail.get(rec.id); const os = G.onScreen; G.onScreen = () => true; G.jailFree(T1, rec); let op = 0; for (let i = 0; i < 400; i++) { G.update(1 / 20); op = Math.max(op, B._jd.jd.k); } G.onScreen = os; return [s, op, !!e.jail, G.world.buildingAtPx(e.x, e.y) === B, G.jail.c.harlow.length]; });
    t.ok(r[0].every(s => s === 'sleep'), 'gece uyku', r); t.ok(r[1] > 0.9 && !r[2] && !r[3] && r[4] === 1, 'kapı açıldı, dışarı yürüdü', r);
  });
  await t.step('sakin tutuklanınca kasabada görünmez, çıkınca döner; yemek ve kefalet', async () => {
    const r = await p.evaluate(() => { const L = G.residents(T1), r = L.find(q => q.occ === 'laborer' && !q.dead); G.jail.c.harlow = []; const rec = G.jailPut(T1, 'brawl', { res: r }); for (let i = 0; i < 60; i++) G.update(1 / 20); const away = [G.schedule(r).act, !r.ent, !G.ents.some(e => e.res === r && !e.remove)]; const e = B._jail.get(rec.id), P = G.player; P.inv.bread = 1; const h0 = G.honor, a = G.npcActions(e).find(q => /Yemek/.test(q.n)); a.fn(); P.money = 50; const f = [!P.has('bread'), G.honor > h0, G.mem(r).op]; G.npcActions(e).find(q => /Kefalet/.test(q.n)).fn(); return [away, f, P.money < 50, G.jail.c.harlow.length, G.schedule(r).act, G.mem(r).op]; });
    t.eq(r[0], ['away', true, true]); t.ok(r[1][0] && r[1][1] && r[1][2] > 0, 'yemek', r); t.ok(r[2] && r[3] === 0 && r[4] !== undefined && r[5] >= 30, 'kefalet', r);
  });
  await t.step('ağır suçlu iki gün sonra sevk edilir; kayıt açılınca tutuklular aynı', async () => {
    const r = await p.evaluate(() => { G.jail.c.harlow = []; const a = G.jailPut(T1, 'murder', { lk: randomLook('m'), nm: 'Ağır Bir' }), b = G.jailPut(T1, 'debt', { lk: randomLook('m'), nm: 'Borçlu' }); const s = JSON.parse(JSON.stringify(G.jail)), J = G.jailLoad(s); const same = JSON.stringify(J.c) === JSON.stringify(G.jail.c); const bad = [G.jailLoad(null), G.jailLoad({ c: { harlow: [{ k: 'yok' }, 5] }, p: 3 })].every(q => q && Object.values(q.c).every(l => l.length === 0)); G.insideB = null; a.a -= 3 * 1440; G.jailTick(); return [same, bad, G.jail.c.harlow.map(q => q.nm), (G.jail.p || []).map(q => q.nm), G.jailBail(a), G.jailBail(b) > 0]; });
    t.ok(r[0] && r[1], 'kayıt', r); t.eq(r[2], ['Borçlu']); t.ok(r[3].includes('Ağır Bir') && r[4] === 0 && r[5], 'sevk', r);
  });
  await t.step('oyuncu hücrede yatar: silahları alınır, kapı kilitli, sonra hepsi geri verilir', async () => {
    const r = await p.evaluate(() => { const P = G.player; P.x = B.x * 16 + 56; P.y = B.y * 16 + 74; for (let i = 0; i < 30; i++) G.update(1 / 20); P.weapons = new Set(['fists', 'cattleman', 'knife']); P.weapon = 'cattleman'; const ok = G.jailMeIn(B, 2), C = G.jailCell(B), inn = [G.jailIn(C, P), P.weapon, P.weapons.size, G.world.blocked(P.x, P.y, 3.6)]; const J = G.jailLoad(JSON.parse(JSON.stringify(G.jail))); const A = G.jailDoorActs(B); UI.fade = (fn) => fn(); const c0 = G.clock; A.acts[0].fn(); return [ok, inn, J.me && J.me.w.length, A.acts[0].n, Math.round((G.clock - c0) / 1440), G.jail.me, G.jailIn(C, P), P.weapon, [...P.weapons].sort(), G.world.buildingAtPx(P.x, P.y) === B, G.world.blocked(P.x, P.y, 3)]; });
    t.eq(r[1], [true, 'fists', 1, false], 'içeride'); t.eq(r[2], 3); t.ok(/Cezanı Çek/.test(r[3]) && r[4] === 2 && r[5] === null && !r[6], 'süre doldu', r); t.eq(r[7], 'cattleman'); t.eq(r[8], ['cattleman', 'fists', 'knife']); t.ok(r[9] && !r[10], 'ofisin içinde, boş yerde', r);
  });
  await t.step('canlı teslim edilen haydut hücreye girer; maymuncukla açılınca kaçarlar', async () => {
    const r = await p.evaluate(() => { const P = G.player; G.jail.c.harlow = []; const e = new NPC(P.x + 6, P.y, 'bandit', { name: 'Kaçak' }); e.state = 'tied'; e.tieT = 99; G.addEnt(e); G.deliverToSheriff({ e }); const a = G.jail.c.harlow.filter(q => q.by).map(q => [q.nm, q.k, q.by]); for (let i = 0; i < 40; i++) G.update(1 / 20); P.addItem('lockpick', 1); const D = G.jailDoorActs(B); const h = G.honor; G.jailBreak(B); return [a, D && D.acts[0].n, G.jail.c.harlow.length, G.honor < h]; });
    t.eq(r[0], [['Kaçak', 'bandit', 1]]); t.ok(/Maymuncuk/.test(r[1]) && r[2] === 0 && r[3], 'kaçırma', r);
  });
} };
