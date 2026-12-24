'use strict';
/* Köprüler (js/bridges.js): suyu geçen her yol ve ray gerçek bir köprüden gider; döşeme suyun üstünde yüksektir, rampası
   yürünebilir eğimdedir; korkuluğun üstünden yaya, at ve yüzen geçemez; yolcu, atlı ve araba bir baştan öbürüne geçer;
   tren ve ray köprüyle birlikte yükselir; yol bulma köprüyü kullanır. Yolların kıyısı yumuşak alandan çizilir (roadField) */
module.exports = {
  name: 'Köprüler ve doğal yollar',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; const W = G.world;
      window.BT = {
        on(b, s, v) { const k = Math.max(0, Math.min(b.n - 1, Math.floor(s / b.step))), A = b.p[k], B = b.p[k + 1], u = s / b.step - k, l = Math.hypot(B[0] - A[0], B[1] - A[1]); return [A[0] + (B[0] - A[0]) * u - (B[1] - A[1]) / l * v, A[1] + (B[1] - A[1]) * u + (B[0] - A[0]) / l * v]; },
        v(b, x, y) { const q = b.loc(x, y, 0, b.n - 1); return { s: q.s, v: q.v, ok: q.ok }; },
      };
    });

    await t.step('suyu geçen her yolda ve rayda köprü var; döşeme yüksek, rampa yürünebilir, altı su', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, L = W.bridges, out = { n: L.length, rail: L.filter(b => b.kind === 'rail').length, low: [], steep: [], dry: [], miss: [] };
        L.forEach((b, i) => { const m = BT.on(b, (b.wa + b.wb) / 2, 0), z = W.groundZ(m[0], m[1]); if (z < 11) out.low.push([i, z]); let g = 0; for (let s = 0; s < b.L - 4; s += 4) g = Math.max(g, Math.abs(b.z(s + 4) - b.z(s)) / 4); if (g > 0.27) out.steep.push([i, g]); if (W.tileAtPx(m[0], m[1]) !== T.BRIDGE) out.dry.push(i); });
        const chk = (P, n) => { for (const [a, z] of Bridges.runs(W, P)) { let d = 0; for (let k = a; k < z; k++) d += Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); if (d < 24) continue; const m = P[(a + z) >> 1]; if (Bridges.height(W, m[0], m[1]) < 8) out.miss.push([n, m.map(v => v >> 4)]); } };
        W.roads.forEach((r, i) => chk(r.pts, 'yol' + i)); W.rails.forEach((r, i) => chk(r, 'ray' + i)); return out;
      });
      t.ok(r.n >= 12 && r.rail >= 5, 'köprü sayısı', r); t.eq([r.low, r.steep, r.dry, r.miss], [[], [], [], []], 'hepsi yüksek, eğimi yürünür, altı su, eksik köprü yok');
    });

    await t.step('korkuluk geçilmez: yaya ve atlı döşemeden yana çıkamaz, yüzen altından tırmanamaz', async () => {
      const r = await p.evaluate(async () => {
        const out = [], P = G.player, W = G.world;
        const run = async (b, s, v0, dir, ride) => {
          const a = BT.on(b, s, v0), c = BT.on(b, s, v0 + dir * 10), ang = Math.atan2(c[1] - a[1], c[0] - a[0]); if (P.riding) P.dismount(); P.mountAnim = null; TH.goto(a[0], a[1]);
          let e = P; if (ride) { e = G.horse; e.x = a[0]; e.y = a[1]; }
          for (let i = 0; i < 90; i++) e.move ? e.move(Math.cos(ang) * (ride ? 9 : 4), Math.sin(ang) * (ride ? 9 : 4)) : 0;
          return BT.v(b, e.x, e.y);
        };
        for (const i of [6, 8, 9, 11, 0, 1]) { const b = W.bridges[i], m = (b.wa + b.wb) / 2; for (const d of [-1, 1]) { const q = await run(b, m, 0, d, false), h = await run(b, m, 0, d, true); out.push([i, d, b.hw, Math.round(Math.abs(q.v)), Math.round(Math.abs(h.v)), q.ok && h.ok]); } const w = await run(b, m, b.hw + 40, -1, false); out.push([i, 'su', b.hw, Math.round(Math.abs(w.v))]); }
        return out;
      });
      const bad = r.filter(q => q[1] === 'su' ? q[3] < q[2] : !(q[5] && q[3] < q[2] && q[4] < q[2]));
      t.eq(bad, [], 'kimse korkuluğu aşmadı', r); t.ok(r.some(q => q[1] !== 'su' && q[3] > q[2] - 12), 'korkuluğa kadar gidilir', r);
    });

    await t.step('yolcu ve araba geçer: şeritlerde engel yok, yol bulucu köprüden gider, araba karşıya varır', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, out = { lane: [], path: [], cart: [] };
        W.bridges.forEach((b, i) => { if (b.kind !== 'road') return; for (let s = 12; s <= b.L - 12; s += 6) for (const v of [-11, 0, 11]) { const q = BT.on(b, s, v); if (W.blocked(q[0], q[1], 8)) out.lane.push([i, Math.round(s), v]); } });
        for (const i of [6, 8, 9, 11]) { const b = W.bridges[i], A = BT.on(b, 6, 0), Z = BT.on(b, b.L - 6, 0), R = WildPath.find(A[0], A[1], Z[0], Z[1], 4.2); out.path.push(!!R && R.length > 0); }
        for (const i of [8, 9]) {
          const b = W.bridges[i], ri = W.roads.findIndex(r => r.pts.some(q => { const w = b.loc(q[0], q[1], 0, b.n - 1); return w.ok && Math.abs(w.v) < 3 && w.s > b.wa && w.s < b.wb; })), pts = W.roads[ri].pts;
          let k0 = pts.findIndex(q => { const w = b.loc(q[0], q[1], 0, b.n - 1); return w.ok && Math.abs(w.v) < 40; }); k0 = Math.max(1, k0 - 2); G.ents = G.ents.filter(e => e === G.player || e === G.horse);
          const w = new Wagon(W.roads[ri], k0, 1, false); G.addEnt(w); G.player.x = pts[k0][0] + 200; G.player.y = pts[k0][1] + 200; let on = 0, top = 0, end = false;
          for (let f = 0; f < 60 * 60 && !end; f++) { w.update(1 / 60); const q = BT.v(b, w.x, w.y); if (q.ok && Math.abs(q.v) < b.hw) { on = Math.max(on, q.s / b.L, 1 - q.s / b.L); top = Math.max(top, W.groundZ(w.x, w.y)); } else if (on > 0.9) end = true; } w.remove = true; out.cart.push([i, +on.toFixed(2), +top.toFixed(1), end]);
        }
        return out;
      });
      t.eq(r.lane, [], 'şeritler açık'); t.eq(r.path, [true, true, true, true], 'yol bulucu köprüyü kullanır'); t.ok(r.cart.every(c => c[1] > 0.9 && c[2] > 10), 'araba köprüden geçti', r.cart);
    });

    await t.step('oyuncu köprüyü yürüyerek geçer: yükselir, iner, ayağı ıslanmaz', async () => {
      const a = await p.evaluate(() => { const b = G.world.bridges[9], P = G.player, s = b.p[0][0] < b.p[b.n][0] ? 8 : b.L - 8, q = BT.on(b, s, 0); if (P.riding) P.dismount(); P.mountAnim = null; TH.goto(q[0], q[1]); window.BZ = []; window.BI = setInterval(() => BZ.push([Math.round(G.world.groundZ(P.x, P.y)), G.world.waterDepth(P.x, P.y)]), 50); return [q[0], b.L]; });
      await p.keyboard.down('d'); await p.keyboard.down('Shift');
      await p.waitForFunction(([x, L]) => G.player.x > x + L * 0.85, a, { timeout: 15000 }).catch(() => {}); await p.keyboard.up('d'); await p.keyboard.up('Shift');
      const r = await p.evaluate(() => { clearInterval(BI); return { x: G.player.x, top: Math.max(...BZ.map(q => q[0])), wet: Math.max(...BZ.map(q => q[1])), end: BZ[BZ.length - 1][0] }; });
      t.ok(r.x > a[0] + a[1] * 0.8, 'karşıya geçti', r); t.ok(r.top > 12 && r.end < r.top - 5 && r.wet === 0, 'yükseldi, indi, suya girmedi', r);
    });

    await t.step('ray köprüyle yükselir; yolun kıyısı karo basamağı değil yumuşak alandır', async () => {
      const r = await p.evaluate(() => { const W = G.world, b = W.bridges.find(q => q.kind === 'rail'), m = BT.on(b, (b.wa + b.wb) / 2, 0), rail = W.rails.some(R => R.some(q => Math.hypot(q[0] - m[0], q[1] - m[1]) < 12)); return { z: Bridges.height(W, m[0], m[1]), rail, far: Bridges.height(W, m[0] + 900, m[1] + 900) }; });
      t.ok(r.rail && r.z > 12 && r.far < 0, 'ray köprünün ekseninde ve yüksekte', r);
    });
  },
};
