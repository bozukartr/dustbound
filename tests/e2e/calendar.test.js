'use strict';
/* Yıl uzunluğu (30 / 20 / 10 gün), daha kısa yıllarla başlamış eski kayıtların takvimi (js/data.js calOf) ve oyun sırasında
   değişen yaşlanma hızı */
module.exports = {
  name: 'Takvim',
  async run(t) {
    const p = await t.newGame();
    await t.step('Yavaş 30, normal 20, hızlı 10 gün; dört mevsim eşit', async () => {
      const r = await p.evaluate(() => { const out = {}, c = G.cal; G.cal = null; for (const id of ['slow', 'normal', 'fast']) { G.pace = id; const s = [0, 0, 0, 0], c0 = G.clock; for (let d = 0; d < G.dpy; d++) { G.clock = d * 1440 + 600; s[G.season]++; } G.clock = G.dpy * 1440; out[id] = [G.dpy, G.year, Math.max(...s) - Math.min(...s) <= 1]; G.clock = c0; } G.pace = 'normal'; G.cal = c; return out; });
      t.ok(r.slow[0] === 30 && r.normal[0] === 20 && r.fast[0] === 10 && Object.values(r).every(v => v[1] === 1891 && v[2]), JSON.stringify(r));
    });
    await t.step('Her eski biçimde (6, 6→12, 12 gün) yıl ve mevsim yerinde kalır, sonraki yıllar yeni uzunlukla gelir', async () => {
      const bad = await p.evaluate(() => {
        const out = [];
        for (const q of LIFE_PACES) for (const kind of ['ilk', 'karma', 'ikinci']) for (let D = 1; D < 400; D += 3) {
          const [w1, w0] = q.was, h = 45, save = { pace: q.id, clock: D * 1440 + 500 };
          const old = kind === 'ilk' ? [[0, w0, 0]] : kind === 'ikinci' || D <= h ? [[0, w1, 0]] : [[0, w0, 0], [h, w1, Math.floor(h / w0) * w1 + Math.floor(h % w0 * w1 / w0) - h]];
          if (kind === 'karma' && D > h) save.cal = { d: h, o: w0, s: old[1][2] }; else if (kind !== 'ilk') save.cal = 0;
          // [yıl, mevsim]: tam sayılarla
          const at = (c, d) => { const [, n, s] = calSeg(c, d), y = Math.floor((d + s) / n); return [y, Math.floor((d + s - y * n) / n * 4)]; }, c = calOf(save);
          for (let d = 0; d < D; d++) if (Math.abs(calYears(c, q.dpy, d) - calYears(old, w1, d)) > 1e-9) { out.push([q.id, kind, D, d]); break; }   // geçmişin tarihleri değişmez
          const a = at(c, D), b = at(old, D); if (a[0] !== b[0] || a[1] !== b[1]) out.push(['gün', q.id, kind, D, a, b]);
          const turn = []; for (let d = D + 1; d < D + 6 * q.dpy; d++) if (at(c, d)[0] !== at(c, d - 1)[0]) turn.push(d);
          if (turn.some((d, i) => i && d - turn[i - 1] !== q.dpy) || turn[0] - D > q.dpy) out.push(['yıl', q.id, kind, D]);
        }
        return out.slice(0, 5);
      });
      t.ok(!bad.length, JSON.stringify(bad));
    });
    await t.step('Yaşlanma hızı oyun sırasında değişince yaş, mevsim ve yıl yerinde kalır', async () => {
      const r = await p.evaluate(() => { const c0 = G.clock, c = G.cal, out = []; for (const D of [10, 35, 60]) { G.cal = null; G.pace = 'normal'; G.clock = D * 1440 + 600; const a = [G.age, G.season]; for (const id of ['slow', 'fast', 'slow', 'normal']) { G.paceSet(id); out.push(G.age === a[0] && G.season === a[1] && G.dpy === LIFE_PACES.find(p => p.id === id).dpy); } } G.clock = c0; G.cal = c; G.pace = 'normal'; return out; });
      t.ok(r.every(Boolean), JSON.stringify(r));
    });
    await t.step('Eski kayıt açılınca yaş, yıl ve komşuların yaşı değişmez; yılbaşı bir kez gelir', async () => {
      const r = await p.evaluate(async () => {
        G.clock = 45 * 1440 + 600; G.devFlush(true); G.saveGame(true); const k = slotKey(G.slot, 'auto'), d = JSON.parse(Platform.get(k)); delete d.cal; const raw = JSON.stringify(d); Platform.set(k, raw);
        const M = SaveKeep.metaOf(d); await G.loadGame(G.slot, 'auto'); const o = { card: [M.year, M.age], year: G.year, age: G.age, date: G.dateStr(), cal: G.cal };
        const y = [], f = G.devYear; G.devYear = function (v) { y.push([v, G.day]); return f.call(this, v); }; const T_ = TH.town('harlow'), a = G.residents(T_).map(r => [r.id, G.ageOf(r)]);
        G.saveGame(true); await G.loadGame(G.slot, 'auto'); const b = new Map(G.residents(TH.town('harlow')).map(r => [r.id, G.ageOf(r)])); o.same = a.every(([i, v]) => !b.has(i) || Math.abs(b.get(i) - v) < 1e-6) && a.length > 10; o.cal2 = G.cal;
        for (let i = 0; i < 36; i++) G.advanceClock(1440); G.devYear = f; o.turns = y; o.end = [G.year, G.age]; return o;
      });
      t.ok(r.year === 1897 && r.age === 25 && r.card[0] === 1897 && r.card[1] === 25, 'yıl/yaş: ' + JSON.stringify(r));
      t.ok(r.same && JSON.stringify(r.cal) === JSON.stringify(r.cal2), 'yeniden kayıtta takvim: ' + JSON.stringify([r.same, r.cal, r.cal2]));
      t.ok(r.turns.length === 2 && r.turns.map(v => v[0]).join() === '1898,1899' && r.turns[1][1] - r.turns[0][1] === 20 && r.end[0] === 1899, 'yılbaşı: ' + JSON.stringify([r.turns, r.end]));
    });
  },
};
