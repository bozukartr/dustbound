'use strict';
/* Nüfus dengesi ve dışa doğru büyüyen kasaba (js/growth.js): altmış yılda nüfus kasabanın taşıdığı kadar kalır, binalar artar;
   sınırsız kalabalıklaşmış eski kayıt açılırken dengelenir, tanıdıkların gitmez */
module.exports = {
  name: 'Nüfus ve büyüme',
  async run(t) {
    const p = await t.newGame({ real3D: false });
    await p.evaluate(() => { window.TROAD = T.ROAD; UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; const H = TH.town('harlow'); TH.goto(H.cx + 6000, H.cy); });

    await t.step('kasabanın içinde yer yoksa bina kıyıya dikilir: yoldan ayrı değil, kapısı açık, suya ve yola taşmaz', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, T = TH.town('dustcreek'), out = { none: G.devSpot(T, 'house') === null, made: 0, bad: [] };
        for (let k = 0; k < 6; k++) {
          const s = G.devFind(T, 'house'); if (!s) break; const D = BUILDINGS.house; for (let y = s.y; y < s.y + D.h; y++) for (let x = s.x; x < s.x + D.w; x++) { const i = y * WW + x, q = W.tile[i]; if (q === window.TROAD || isWaterT(q) || W.flags[i] & 8) out.bad.push([x, y, q]); }
          const b = G.devPlace(T, 'house', { tier: 1, prog: 0 }, true); if (!b) break; out.made++;
          const d = b.door; if (W.blocked(d.x, d.y + 10, 4)) out.bad.push('kapı ' + b.x + ',' + b.y);
        }
        return out;
      });
      t.ok(r.none && r.made === 6, 'kıyıya dikilmedi', r); t.eq(r.bad, [], 'kötü yer');
    });

    await t.step('altmış yıl: nüfus sınırda kalır, kasabalar büyür, ölen kasabaya ev yapılmaz, kütük şişmez', async () => {
      const r = await p.evaluate(() => {
        const B = () => Object.fromEntries(G.world.towns.map(T => [T.id, T.buildings.length])), b0 = B(), n0 = G.population(), P = G.player, over = [], H = TH.town('harlow');
        for (let y = 0; y < 60; y++) { for (let k = 0; k < G.dpy; k += 2) { Object.assign(P, { hp: 100, hunger: 100, thirst: 100, energy: 100 }); G.advanceClock(2880); } G.devFlush(true); if (y % 5 === 4) for (const T of G.world.towns) if (!T.ghost && G.popCap(T) >= 20 && G.popAlive(T) > G.popCap(T) * 1.15 + 4) over.push([G.year, T.id, G.popAlive(T), G.popCap(T)]); }
        const b1 = B(), grown = Object.keys(b0).filter(k => b1[k] >= b0[k] + 4).length, kids = G.residents(H).filter(r => !r.dead && OCCS[r.occ].kid).length, n = new Map(); H._res = null; for (const q of G.residents(H)) if (!q.dead && q.home) n.set(q.home, (n.get(q.home) || 0) + 1);
        return { n0, n1: G.population(), over, grown, hb: [b0.harlow, b1.harlow], kids, alive: G.popAlive(H), crowd: Math.max(...n.values()), births: G.kin.b.length, ppl: G.settlement.people.length, size: JSON.stringify([G.kin, G.settlement, G.resMem]).length, year: G.year, left: Object.values(G.resMem).filter(m => m.gone !== undefined).length };
      });
      t.eq(r.over, [], 'taşan kasaba'); t.ok(r.n1 > r.n0 * 0.9 && r.n1 < r.n0 * 2.2, 'toplam nüfus', r);
      t.ok(r.grown >= 6 && r.hb[1] >= r.hb[0] + 8, 'kasabalar büyümedi', r); t.ok(r.kids <= r.alive * 0.25 && r.crowd <= 12, 'çocuk ya da ev kalabalığı', r);
      t.ok(r.births < 400 && r.size < 260000 && r.left > 5, 'kütük', r);
    });

    await t.step('kalabalıklaşmış eski kayıt: fazlası göçmüş olur, tanıdığın, esnaf ve yakınları kalır; eksik binalar dikilir', async () => {
      const a = await p.evaluate(() => {
        const H = TH.town('harlow'); H._res = null; const L = G.residents(H), ma = L.find(r => r.sex === 'f' && !r.dead && !OCCS[r.occ].kid && r.occ !== 'baby'), d = G.day;
        for (let i = 0; i < 170; i++) { const id = 'b:' + (d - 600) + ':0:k' + i; G.kin.b.push({ id, t: 'harlow', ma: ma.id, pa: null, d: d - 600 + i, n: 'Kalabalık', s: i % 2 ? 'f' : 'm' }); G.kin.p[id] = { o: i % 2 ? 'farmhand' : 'laborer' }; }
        H._res = null; const n = G.popAlive(H), dost = G.residents(H).filter(r => /:k\d+$/.test(r.id) && r.age > 20).slice(0, 3); for (const r of dost) G.mem(r).op = 45; window.DOST = dost.map(r => r.id);
        const shops = H.buildings.filter(b => b.enter && b.staff && !b.shut && G.keeperOf(b)).length; delete G.kin.v2; G.saveGame(true, 'manual'); return { n, shops };
      });
      const r = await p.evaluate(async () => {
        const ok = await G.loadGame(G.slot, 'manual'), H = TH.town('harlow'), n = G.popAlive(H), cap = G.popCap(H), shops = H.buildings.filter(b => b.enter && b.staff && !b.shut && G.keeperOf(b)).length, st = [n, G.kin.b.length]; G.saveGame(true, 'manual'); await G.loadGame(G.slot, 'manual');
        return { ok, n, cap, shops, dost: DOST.every(id => G.residents(TH.town('harlow')).some(r => r.id === id)), v2: G.kin.v2, again: [G.popAlive(TH.town('harlow')), G.kin.b.length], st, lost: G._saveLost };
      });
      t.ok(a.n > 200 && r.ok && r.n <= r.cap + 6 && r.v2 === 1, 'kalabalık sürüyor', [a, r]); t.ok(r.dost && r.shops >= a.shops, 'tanıdık ya da esnaf gitti', [a, r]);
      t.ok(Math.abs(r.again[0] - r.st[0]) <= 1 && r.again[1] === r.st[1] && !r.lost, 'yeniden açılınca değişti', r);
    });
  },
};
