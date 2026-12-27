'use strict';
/* Silahla el işleri (js/gunplay.js): çekme, yerine koyma, doldurma; kasabalının elindeki silah */
module.exports = {
  name: 'Silah çekme, koyma, doldurma',
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; });

    await t.step('silah değişince önce eskisi yerine konur, sonra yenisi çekilir', async () => {
      const r = await p.evaluate(() => {
        const P = { id: 1 }, out = []; let t = 0; const run = (h, n, ok = true) => { const L = []; for (let i = 0; i < n; i++) { t += 1 / 60; const q = Gunplay.swap(P, t, h, ok); L.push(q ? [q.id, +q.w.toFixed(2)] : null); } return L; };
        run(null, 3); const a = run('cattleman', 40), b = run('repeater', 40), c = run(null, 40), d = run('cattleman', 5), e = run('cattleman', 5, false), f = run('cattleman', 40);
        const ids = (L) => [...new Set(L.filter(Boolean).map(x => x[0]))]; return { a: ids(a), b: ids(b), c: ids(c), peak: Math.max(...b.filter(Boolean).map(x => x[1])), aEnd: a[39], len: b.filter(Boolean).length / 60, e: e.filter(Boolean).length, f: ids(f) };
      });
      t.eq(JSON.stringify([r.a, r.b, r.c]), JSON.stringify([[null, 'cattleman'], ['cattleman', 'repeater'], ['repeater', null]]), 'sıra'); t.ok(r.peak === 1 && r.aEnd === null && r.len < 0.5, 'kısa ve biter', r); t.ok(r.e === 0 && r.f.includes('cattleman'), 'eller doluyken oynamaz, boşalınca çeker', r);
    });

    await t.step('ateş edilince çekme hareketi kesilir', async () => {
      const r = await p.evaluate(() => { const P = { id: 1 }; Gunplay.swap(P, 1, null, true); Gunplay.swap(P, 1.02, 'cattleman', true); const a = !!Gunplay.swap(P, 1.06, 'cattleman', true); P.gunShot = { t: 1.07 }; return { a, b: Gunplay.swap(P, 1.08, 'cattleman', true) }; });
      t.ok(r.a && r.b === null, 'kesildi', r);
    });

    await t.step('doldurma: silah sol elde, sağ el kemerle yuva arasında; el sıçramaz', async () => {
      const r = await p.evaluate(() => {
        const out = []; for (const [wk, n, T] of [['pistol', 3, 1.9], ['long', 3, 2.4], ['single', 1, 1.6], ['shotgun', 2, 2.2]]) {
          let jump = 0, trips = 0, was = false, L = null, bad = 0, brk = 0, low = 99; for (let q = 0; q <= 1; q += 1 / 60 / T) {
            const o = Gunplay.reload({ wk, n, q }), v = [...o.right, ...o.left]; if (v.some(x => !Number.isFinite(x))) bad++; if (L && o.w > 0.5) jump = Math.max(jump, Math.hypot(v[0] - L[0], v[1] - L[1], v[2] - L[2])); L = v; if (o.cart && !was) trips++; was = !!o.cart; brk = Math.max(brk, o.brk); low = Math.min(low, v[1]);
          }
          const a = Gunplay.reload({ wk, n, q: 0 }).w, b = Gunplay.reload({ wk, n, q: 1 }).w; out.push({ wk, trips, n, jump: +jump.toFixed(2), bad, brk: +brk.toFixed(2), low: +low.toFixed(1), a, b });
        }
        return out;
      });
      for (const q of r) t.ok(!q.bad && q.trips === q.n && q.jump < 2.1 && q.a < 0.01 && q.b < 0.01 && q.low < 11, 'doldurma', q); t.ok(r[3].brk > 0.5 && r[0].brk === 0, 'çifte kırılır', r);
    });

    await t.step('kasabalı nişan alınca silahı eline alır, tehlike geçince yerine koyar', async () => {
      const r = await p.evaluate(() => {
        const o = {}; for (const w of ['cattleman', 'repeater']) {
          const e = { id: 5, weapon: w, role: 'bandit' }; let t = 0, first = null, lift = 0; const st = { aim: false, mv: 0 }, tick = () => { t += 1 / 60; return Gunplay.npc(e, st, t); };
          const calm = tick(), back = !!(calm && calm.back); st.aim = true; for (let i = 0; i < 60; i++) { const q = tick(); if (q && q.hand && first === null) first = i / 60; if (q) lift = q.lift; } st.aim = false; let gone = null; for (let i = 0; i < 200; i++) { const q = tick(); if ((!q || !q.hand) && gone === null) gone = i / 60; } o[w] = { back, first, lift: +lift.toFixed(2), gone };
        }
        return o;
      });
      for (const w of ['cattleman', 'repeater']) t.ok(r[w].first > 0.05 && r[w].first < 0.4 && r[w].lift > 0.95 && r[w].gone > 1 && r[w].gone < 2.2, w, r[w]); t.ok(r.repeater.back && !r.cattleman.back, 'tüfek sırtta görünür', r);
    });
  },
};
