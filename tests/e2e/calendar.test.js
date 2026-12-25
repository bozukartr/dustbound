'use strict';
/* Yıl uzunluğu (18 / 12 / 6 gün) ve daha kısa yıllarla başlamış eski kayıtların takvimi (js/data.js calOf) */
module.exports = {
  name: 'Takvim',
  async run(t) {
    const p = await t.newGame();
    await t.step('Yavaş 18, normal 12, hızlı 6 gün; dört mevsim eşit', async () => {
      const r = await p.evaluate(() => { const out = {}; for (const id of ['slow', 'normal', 'fast']) { G.pace = id; const s = [0, 0, 0, 0], c0 = G.clock; for (let d = 0; d < G.dpy; d++) { G.clock = d * 1440 + 600; s[G.season]++; } G.clock = G.dpy * 1440; out[id] = [G.dpy, G.year, Math.max(...s) - Math.min(...s) <= 1]; G.clock = c0; } G.pace = 'normal'; return out; });
      t.ok(r.slow[0] === 18 && r.normal[0] === 12 && r.fast[0] === 6 && Object.values(r).every(v => v[1] === 1891 && v[2]), JSON.stringify(r));
    });
    await t.step('Eski kayıtta yıl ve mevsim yerinde kalır, sonraki yıllar yeni uzunlukla gelir', async () => {
      const bad = await p.evaluate(() => {
        const out = [];
        for (const q of LIFE_PACES) for (let D = 0; D < 240; D++) {
          const c = calOf({ pace: q.id, clock: D * 1440 + 500 }), y = (d) => Math.floor(calYears(c, q.dpy, d)), was = (d) => Math.floor(d / q.was);
          const se = (d, n) => Math.floor(d % n / n * 4), now = c ? (D + c.s) % q.dpy : D % q.dpy;
          if (y(D) !== was(D) || Math.floor(now / q.dpy * 4) !== se(D, q.was)) out.push([q.id, D]);
          for (let d = 0; d < D; d++) if (y(d) !== was(d)) out.push([q.id, D, d]);   // geçmişin tarihleri değişmez
          let turn = []; for (let d = D + 1; d < D + 6 * q.dpy; d++) if (y(d) !== y(d - 1)) turn.push(d);
          if (turn.some((d, i) => i && d - turn[i - 1] !== q.dpy) || turn[0] - D > q.dpy) out.push(['yıl', q.id, D]);
        }
        return out.slice(0, 5);
      });
      t.ok(!bad.length, JSON.stringify(bad));
    });
    await t.step('Eski kayıt açılınca yaş, yıl ve komşuların yaşı değişmez; yılbaşı bir kez gelir', async () => {
      const r = await p.evaluate(async () => {
        G.clock = 45 * 1440 + 600; G.devFlush(true); G.saveGame(true); const k = slotKey(G.slot, 'auto'), d = JSON.parse(Platform.get(k)); delete d.cal; const raw = JSON.stringify(d); Platform.set(k, raw);
        const M = SaveKeep.metaOf(d); await G.loadGame(G.slot, 'auto'); const o = { card: [M.year, M.age], year: G.year, age: G.age, date: G.dateStr(), cal: G.cal };
        const y = [], f = G.devYear; G.devYear = function (v) { y.push([v, G.day]); return f.call(this, v); }; const T_ = TH.town('harlow'), a = G.residents(T_).map(r => [r.id, G.ageOf(r)]);
        G.saveGame(true); await G.loadGame(G.slot, 'auto'); const b = new Map(G.residents(TH.town('harlow')).map(r => [r.id, G.ageOf(r)])); o.same = a.every(([i, v]) => !b.has(i) || Math.abs(b.get(i) - v) < 1e-6) && a.length > 10; o.cal2 = G.cal;
        for (let i = 0; i < 30; i++) G.advanceClock(1440); G.devYear = f; o.turns = y; o.end = [G.year, G.age]; return o;
      });
      t.ok(r.year === 1897 && r.age === 25 && r.card[0] === 1897 && r.card[1] === 25, 'yıl/yaş: ' + JSON.stringify(r));
      t.ok(r.same && JSON.stringify(r.cal) === JSON.stringify(r.cal2), 'yeniden kayıtta takvim: ' + JSON.stringify([r.same, r.cal, r.cal2]));
      t.ok(r.turns.length === 3 && r.turns.map(v => v[0]).join() === '1898,1899,1900' && r.turns[1][1] - r.turns[0][1] === 12 && r.end[0] === 1900, 'yılbaşı: ' + JSON.stringify([r.turns, r.end]));
    });
  },
};
