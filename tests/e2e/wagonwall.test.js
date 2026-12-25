/* Arabalar binanın ve verandanın içinden geçmez: park yerlerine gidip gelen yollar ve gerçek trafikteki gövdeler */
module.exports = { name: 'Arabalar binaya girmez', async run(t) {
  const p = await t.newGame();

  await t.step('Kasaba kapılarından dükkân önüne giden araba yolları gövdeye yeter', async () => {
    const r = await p.evaluate(() => {
      const out = { n: 0, none: 0, bad: [] }, S = TownPath.cartRoute;
      let last = null; TownPath.cartRoute = function (...a) { return last = S.apply(this, a); };
      for (const T_ of G.world.towns) {
        if (T_.ghost) continue;
        const g = TownPath.grid(T_);
        for (const b of T_.buildings) if (['general', 'hotel', 'saloon', 'station', 'post'].includes(b.type) && !b.shut) for (const q of T_.gates) {
          const x = b.door.x + 57, y = b.curbY || b.door.y + 34;
          if (!TownPath.cartFits(x, y)) continue;
          last = null; const R = TownPath.find(T_, q.x * TS + 8, q.y * TS + 8, x, y, 6);
          out.n++; if (!last) { out.none++; continue; }
          for (let i = 1; i < R.length - 1; i++) if (!TownPath.cartWay(g, R[i - 1], R[i])) { out.bad.push([T_.id, b.type, i].join(' ')); break; }
        }
      }
      TownPath.cartRoute = S;
      return out;
    });
    t.ok(r.n > 60, 'Denetlenen yol az: ' + r.n);
    t.ok(r.none < r.n * 0.35, 'Geniş yol bulunamayan çok: ' + r.none + '/' + r.n);
    t.ok(!r.bad.length, 'Binaya değen yol: ' + r.bad.slice(0, 5).join(' | '));
  });

  await t.step('Trafikteki arabalar duvardan ve verandadan geçmiyor', async () => {
    const out = [];
    for (const id of ['harlow', 'bayounoir', 'sanrafael', 'millbrook']) out.push(await p.evaluate((id) => {
      const T_ = TH.town(id), W = G.world, o = { id, n: 0, wall: 0, parked: 0 };
      TH.goto(T_.cx, T_.cy);
      for (const e of G.ents) if (e.kind === 'wagon' && !e.mine) e.remove = true;
      for (const r of W.roads) if (!r.spur) for (const end of [0, r.pts.length - 1]) {
        const q = r.pts[end]; if (dist(q[0], q[1], T_.cx, T_.cy) > 1500) continue;
        const w = new Wagon(r, end ? Math.max(1, r.pts.length - 6) : Math.min(r.pts.length - 2, 5), end ? 1 : -1, o.n++ % 2 === 0); w.keep = true; G.addEnt(w);
      }
      for (let i = 0; i < 30 * 110; i++) {
        G.player.x = T_.cx; G.player.y = T_.cy; G.player.hp = 100; G.update(1 / 30);
        if (i % 10 === 0) for (const w of G.ents) if (w.kind === 'wagon' && !w.remove && w.driver) { if (Traffic.wall(w)) o.wall++; if (w.parkT > 0) o.parked++; }
      }
      return o;
    }, id));
    const wall = out.reduce((a, o) => a + o.wall, 0);
    t.ok(out.some(o => o.parked > 0), 'Hiçbir araba dükkân önüne park etmedi: ' + JSON.stringify(out));
    t.ok(wall <= 4, 'Arabanın gövdesi binaya girdi: ' + JSON.stringify(out));   // düzeltmeden önce aynı ölçümde 180'in üstündeydi
  });
} };
