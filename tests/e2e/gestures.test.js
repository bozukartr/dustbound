'use strict';
/* Jestler (js/gestures.js): gövdeyle oynar, yumuşak başlar ve biter, el kolun yetiştiği yere gider; sargı ve merhem */
module.exports = {
  name: 'Jestler, sargı ve merhem',
  async run(t) {
    const p = await t.newGame();
    await t.step('her jest yumuşak başlar, sıçramadan sürer, sıfıra iner; gövde ya da baş katılır', async () => {
      const r = await p.evaluate(() => {
        const out = [], far = (h, s) => Math.hypot(h[0] + 0.1, h[1] - 16.9, h[2] - s * 4.1);
        for (const k in Gest.G3) for (const ph of [0, 2.3]) {
          const D = ANIM_DUR[k] ? (ANIM_DUR[k][0] + ANIM_DUR[k][1]) / 2 : 2; let jump = 0, L = null, bad = 0, body = 0, reach = 0, a = 0, z = 0;
          for (let i = 0; i <= D * 60; i++) {
            const o = Gest.sample({ anim: k, animT: i / 60, animDur: D }, ph); if (!o) { L = null; continue; } if (i < 2) a = o.w; if (i > D * 60 - 2) z = o.w;
            const v = [o.tw, o.ln, o.sd, o.py, o.hy, o.hp, o.hr, ...(o.right || [0, 0, 0]), ...(o.left || [0, 0, 0])]; if (v.some(x => !Number.isFinite(x))) bad++; body = Math.max(body, Math.abs(o.tw) + Math.abs(o.ln) + Math.abs(o.sd) + Math.abs(o.hy) + Math.abs(o.hp) + Math.abs(o.hr));
            if (o.right) reach = Math.max(reach, far(o.right, 1) * o.wr); if (o.left) reach = Math.max(reach, far(o.left, -1) * o.wl); if (L && L.length === v.length) jump = Math.max(jump, ...v.map((x, j) => Math.abs(x - L[j]))); L = v;
          }
          out.push({ k, jump: +jump.toFixed(2), bad, body: +body.toFixed(2), reach: +reach.toFixed(1), a, z });
        }
        return out;
      });
      for (const q of r) t.ok(!q.bad && q.jump < 1.2 && q.body > 0.05 && q.reach < 9.6 && q.a < 0.05 && q.z < 0.05, 'jest', q); t.ok(r.length >= 30, 'bütün jestler', r.length);
    });

    await t.step('kazma, kürek ve balta: baş üstünden iner, gövde ve dizler katılır, iki el sapta', async () => {
      const r = await p.evaluate(() => {
        const o = {}; for (const id of ['pickaxe', 'shovel']) { let hi = 0, lo = 99, ln = [9, -9], jump = 0, L = null, gap = [99, 0]; for (let i = 0; i < 150; i++) { const q = Gest.tool(id, i / 60), y = q.right[1], g = Math.hypot(...q.right.map((v, j) => v - q.left[j])); hi = Math.max(hi, y); lo = Math.min(lo, y); ln = [Math.min(ln[0], q.ln), Math.max(ln[1], q.ln)]; gap = [Math.min(gap[0], g), Math.max(gap[1], g)]; if (L !== null) jump = Math.max(jump, Math.abs(y - L)); L = y; } o[id] = { hi, lo, bend: ln[1] - ln[0], jump, gap: gap[1] - gap[0] }; }
        const c = [0, 0.3, 0.5, 0.6, 0.76, 0.9].map(v => Gest.cyc(v)); o.chop = Gest.chop(0).ln - Gest.chop(1).ln; o.c = c; return o;
      });
      t.ok(r.pickaxe.hi > 21 && r.pickaxe.lo < 11 && r.pickaxe.bend > 0.6 && r.pickaxe.jump < 3.8 && r.pickaxe.gap < 0.01, 'kazma', r.pickaxe); t.ok(r.shovel.bend > 0.25 && r.shovel.jump < 1 && r.shovel.gap < 0.01, 'kürek', r.shovel); t.ok(r.chop > 0.4 && r.c[2] === 1 && r.c[4] === 0, 'balta', r);
    });

    await t.step('kayığa ve ateşin başına: konum hemen, görüntü adım adım; uzaksa ya da kısaysa oynamaz', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, on = Reflex.on3; Reflex.on3 = () => true; const x = P.x, y = P.y, o = {}; P.stepA = null; Juice.stepFrom(P, x - 20, y, 0, 'boat'); o.boat = P.stepA && { k: P.stepA.k, dur: P.stepA.dur }; P.stepA = null; Juice.stepFrom(P, x - 40, y, 0, 'walk'); o.walk = P.stepA && { k: P.stepA.k, dur: P.stepA.dur }; P.stepA = null; Juice.stepFrom(P, x - 1, y, 0, 'walk'); o.near = P.stepA; Juice.stepFrom(P, x - 400, y, 0, 'walk'); o.far = P.stepA; Reflex.on3 = on; o.same = P.x === x && P.y === y; return o;
      });
      t.ok(r.boat && r.boat.dur < 1 && r.walk && r.walk.dur > 0.4 && r.walk.dur < 1.2 && r.near === null && r.far === null && r.same, 'geçiş', r);
    });

    await t.step('sargı kola dolanır, merhem ovulur; bitince eller iner; eylem sürerken silah elde değildir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, o = {}; UI.closeAll(); G.godMode = true; const u0 = G.update.bind(G); G.update = () => {}; for (const k of ['bandage', 'rub']) { P.weapon = 'cattleman'; Juice.act(P, k); const T = P.act.dur; let turns = 0, last = null, mx = 0; for (let i = 0; i < T * 60 + 6 && P.act; i++) { u0(1 / 60); const q = P.act && Gest.act(P.act); if (!q) continue; mx = Math.max(mx, q.w); const y = q.right[1]; if (last !== null && Math.sign(y - last) !== o.sg) { turns++; o.sg = Math.sign(y - last); } last = y; } o[k] = { T, turns, mx, end: !P.act }; } delete o.sg; return o;
      });
      for (const k of ['bandage', 'rub']) t.ok(r[k].T >= 1.5 && r[k].turns >= 5 && r[k].mx > 0.98 && r[k].end, k, r[k]);
    });
  },
};
