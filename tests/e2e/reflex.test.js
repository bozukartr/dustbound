/* Refleksler (js/reflex.js): ses, sıyıran mermi, vuruş, çarpma, doğrultulan silah, patlama, yangın */
module.exports = {
  name: 'refleksler: irkilme, eğilme, vuruş, sendeleme, eller yukarı, patlama, yangın',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame({ gfx: 2, init: () => { window.__d3Soft = true; } });
    await p.evaluate(() => {
      G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings(); UI.closeAll();
      const u = G.update; G.update = function (dt) { if (window.HOLD && !window.GO) return; return u.call(this, dt); };   // zamanı test yürütür
      window.adv = (s, f) => { window.GO = 1; for (let k = 0; k < Math.round(s * 30); k++) { G.update(1 / 30); if (f && f()) break; } window.GO = 0; };
      const T = G.world.towns.find(q => q.id === 'dustcreek') || G.world.towns[0], W = G.world, x0 = T.x < 4000 ? T.x * TS : T.x, y0 = T.y < 4000 ? T.y * TS : T.y;
      let C = null; for (let r = 260; r < 900 && !C; r += 40) for (let a = 0; a < 40 && !C; a++) { const x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r; let ok = true; for (let dx = -150; dx <= 150 && ok; dx += 10) for (let dy = -70; dy <= 70; dy += 10) if (W.blocked(x + dx, y + dy, 5) || W.isWaterPx(x + dx, y + dy) || W.indoorPx(x + dx, y + dy)) { ok = false; break; } if (ok) C = [x, y]; }
      window.C0 = C; G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0.1, fogI: 0 };
      window.scene = (L) => {
        const P = G.player; for (const e of G.ents) if (['npc', 'animal', 'horse', 'wagon'].includes(e.kind)) e.remove = true; G.ents = G.ents.filter(e => !e.remove);
        P.x = C[0]; P.y = C[1] + 40; P.vx = P.vy = 0; P.hp = P.maxHp = 9999; P.aiming = P.rsAim = false; P.weapon = 'fists'; P.rf = null; G.law.level = 0; G.law.bounty = 0;
        return L.map(([dx, dy, role, o]) => { const n = new NPC(C[0] + dx, C[1] + dy, role || 'town', o || {}); n.t = 99; n.ang = Math.PI / 2; G.addEnt(n); return n; });
      };
      window.HOLD = 1;
    });
    await t.step('silah sesi: herkes kendi gecikmesiyle irkilir, sonra kaçar ya da siner; kanun adamı bakmaya gider', async () => {
      const r = await p.evaluate(() => {
        const N = scene([[-90, 0], [-50, -20], [-10, 0], [30, -20], [70, 0], [110, -10, 'law']]), at = N.map(() => 0), hold = N.map(() => 0); let k = 0;
        const x0 = N.map(n => [n.x, n.y]); G.noise(C0[0] - 140, C0[1] - 60, 620, 'gun');
        adv(1, () => { k++; N.forEach((n, i) => { if (n.rf && !at[i]) at[i] = k; if (n.rf && n.rf.t < n.rf.hold && Math.hypot(n.x - x0[i][0], n.y - x0[i][1]) < 1.5) hold[i]++; }); });
        const L = N[5], st = N.map(n => n.state), d0 = dist(L.x, L.y, C0[0] - 140, C0[1] - 60); L.t = 14; adv(2.5); return { at, hold, st, law: d0 - dist(L.x, L.y, C0[0] - 140, C0[1] - 60), look: !!L.rfLook, kinds: new Set(at).size, run: (() => { const [n] = scene([[0, 0]]); n.state = 'flee'; n.t = 9; const x = n.x, y = n.y; let st = 0, px = x, py = y; for (let i = 0; i < 6; i++) { G.noise(x - 90, y, 620, 'gun'); adv(0.25, () => { if (i > 1 && dist(n.x, n.y, px, py) < 0.4) st++; px = n.x; py = n.y; }); } return { st, d: dist(x, y, n.x, n.y) }; })() };
      });
      t.ok(r.at.every(k => k > 0), 'hepsi irkildi', r); t.ok(r.kinds >= 3, 'aynı karede değil, sırayla', r.at);
      t.ok(r.hold.slice(0, 5).every(k => k >= 5), 'koşmadan önce bir an donup kaldılar', r.hold);
      t.ok(r.st.slice(0, 5).every(s => s === 'flee' || s === 'cower'), 'sonra kaçtılar ya da sindiler', r.st);
      t.ok(r.st[5] !== 'flee' && r.st[5] !== 'cower' && r.law > 15, 'kanun adamı kaçmaz, sese yürür', r); t.ok(r.run.d > 45 && r.run.st < 3, 'kaçan, her atışta yeniden donmaz', r.run);
    });
    await t.step('yanından mermi geçen eğilir, uzaktaki eğilmez', async () => {
      const r = await p.evaluate(() => { const N = scene([[0, 0], [0, -60]]), k = []; Reflex.whiz(C0[0] - 100, C0[1] - 12, 1, 0, 200, G.player, null); adv(0.4, () => { for (const n of N) if (n.rf) k.push(n.rf.k); }); return { a: N[0].rf && N[0].rf.k, b: N[1].rf && N[1].rf.k }; });
      t.eq(r.a, 'duck', 'eğildi', r); t.ok(!r.b, '48 px ötedeki eğilmedi', r);
    });
    await t.step('vurulan yerini tutar, bacağından vurulan aksar; art arda vuruş kilitlemez', async () => {
      const r = await p.evaluate(() => {
        const [n, m] = scene([[0, 0], [60, 0]]), R = Math.random, x = n.x; Math.random = () => 0.9; Juice.flinch(n, 0, 1); Math.random = R; const z = n.rf && n.rf.zone, side = n.rf && n.rf.side; adv(1.3);
        const gait = Reflex.gait(n, null), cl = n.rs && n.rs.cl && n.rs.cl.zone, went = n.x - x; let free = 0; for (let i = 0; i < 12; i++) { Juice.flinch(m, 0, 1); adv(0.2, () => { if (!m.rf || m.rf.t >= m.rf.hold) free++; }); }
        adv(12); return { z, side, gait, cl, went, free, end: Reflex.gait(n, null) };
      });
      t.eq(r.z, 'leg', 'yer vuruşa göre', r); t.ok(r.gait === 'limp' && r.cl === 'leg', 'aksıyor, bacağını tutuyor', r); t.ok(r.went > 1.5, 'vuruş yönünde sendeledi', r.went);
      t.ok(r.free > 25, 'art arda vuruşta da kıpırdayabildiği kareler var', r.free); t.ok(r.end !== 'limp', 'bir süre sonra toparlandı', r.end);
    });
    await t.step('koşarak çarpan sendeletir, yürüyen yalnız omuz vurur', async () => {
      const r = await p.evaluate(() => {
        const go = (v) => { const [n] = scene([[0, 0]]), P = G.player, x = n.x; P.x = n.x - 8; P.y = n.y; P.vx = v; P.vy = 0; G.bodyHit(P, n, 1); const w = n.rf && { k: n.rf.k, pow: n.rf.pow }; adv(0.6); return { ...w, d: n.x - x }; };
        return { run: go(95), walk: go(40) };
      });
      t.ok(r.run.k === 'push' && r.run.pow > 0.8, 'sendeledi', r); t.ok(r.run.d > 3 && r.walk.d < r.run.d, 'hızla orantılı', r);
    });
    await t.step('silah doğrultulunca eller havada kalır, silah inince çömelir ve kalkar', async () => {
      const r = await p.evaluate(() => {
        const [n] = scene([[0, 0]]), P = G.player; P.guns = P.guns || {}; const g = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(P), 'isArmed'); Object.defineProperty(P, 'isArmed', { configurable: true, get: () => window.ARM });
        window.ARM = true; const aim = () => { P.aiming = window.ARM; P.aimAng = Math.atan2(n.y - P.y, n.x - P.x); }, ua = P.updateAim; P.updateAim = aim; const up = []; let k = 0;
        adv(4, () => { aim(); if (++k % 30 === 0) up.push([n.state, n.anim && n.anim.k, Reflex.standing(n)]); }); window.ARM = false; P.aiming = false; let low = 0; adv(5, () => { P.aiming = false; if (n.state === 'cower' && !Reflex.standing(n)) low++; }); if (g) delete P.isArmed; delete P.updateAim;
        return { up, low, end: n.state };
      });
      t.ok(r.up.slice(1).every(q => q[0] === 'cower' && q[1] === 'handsup' && q[2]), 'dört saniye boyunca elleri havada', r.up); t.ok(r.low > 5, 'sonra çömeldi', r.low); t.ok(r.end !== 'cower', 'sonunda kalktı', r.end);
    });
    await t.step('patlama: dibindeki savrulur ve kalkar, uzaktaki yüzünü kapatır', async () => {
      const r = await p.evaluate(() => { const N = scene([[40, 0], [95, 0]]); N[0].hp = N[0].maxHp = 900; Reflex.blast(C0[0], C0[1], 55); const fall = !!N[0].fall, k = N[1].rf && N[1].rf.k, x = N[1].x; let rise = false; adv(6, () => { if (N[0].rise) rise = true; }); return { fall, k, rise, up: !N[0].fall && !N[0].rise && !N[0].dead, went: N[1].x - x }; });
      t.ok(r.fall && r.rise && r.up, 'savruldu, kalktı', r); t.eq(r.k, 'brace', 'yüzünü kapattı', r); t.ok(r.went > 3, 'geriye sendeledi', r);
    });
    await t.step('yangın: yakındaki yüzünü koluyla kapatır, geri çekilir; kimse selam verip hâl hatır sormaz', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, T = W.towns.find(q => q.id === 'dustcreek'), b = T.buildings.find(q => FIRE_B.has(q.type) && q.door && !q.burnt && !q.shut && G.fireLayout(T, q)); if (!b) return { yok: 1 };
        const f = G.frontAt(b, 0, 14); window.C0 = [f[0], f[1]]; scene([]); const P = G.player, q = G.frontAt(b, 10, 90); P.x = q[0]; P.y = q[1]; T.spawned = true; G.curTown = T.id; if (!G.fireStart(T, b)) return { yok: 2 };
        const S = G._fireS; S.f.d = 0.4; S.f.h = 1; adv(1, () => { S.f.h = 1; P.x = q[0]; P.y = q[1]; }); const n = new NPC(f[0], f[1], 'town'), d = () => dist(n.x, n.y, clamp(n.x, b.x * TS, (b.x + b.w) * TS), clamp(n.y, b.y * TS, (b.y + b.h) * TS)); n.t = 99; G.addEnt(n); const d0 = d(); let sh = 0;
        adv(4, () => { S.f.h = 1; P.x = q[0]; P.y = q[1]; P.hp = P.maxHp; n.t = 99; if (n.rs) sh = Math.max(sh, n.rs.sh || 0); }); const near = G.fireNear(n.x, n.y); let said = ''; const sub = n.say; n.say = (l) => { said = l; }; const st = window.setTimeout; window.setTimeout = (fn) => { fn(); return 0; }; try { G.greet(n); } finally { window.setTimeout = st; n.say = sub; }
        const pop = []; Reflex.crack(f[0], f[1], 160, 1.3); adv(0.3, () => { if (n.rf) pop.push(n.rf.k); }); G.fireClean(); return { sh, d0, d1: d(), near, said, fire: REACT.fire.map(l => Tr(l)).includes(said) || REACT.fire.includes(said), pop: pop[0] || (n.rf && n.rf.k) };
      });
      t.ok(!r.yok, 'yanacak ev var', r); t.ok(r.sh > 0.35, 'kolunu yüzüne kaldırdı', r); t.ok(r.d1 > r.d0 + 4, 'sıcaktan geri çekildi', r); t.ok(r.near && r.fire, 'selama yangınla karşılık verdi', r); t.ok(!!r.pop, 'çatırtıda irkildi', r);
    });
    t.eq(await p.evaluate(() => { window.HOLD = 0; return (D3.state && D3.state.err) || null; }), null, '3B çizici hatasız');
  },
};
