'use strict';
/* Araba olduğu yerde dönüp kalmaz (js/townlife.js approach, wayCheck; js/traffic.js jamThink, statics): park yerine hangi yandan ve
   hangi yönle gelirse gelsin arkasında kalan noktaya dönmek için tur atmadan yanaşır; önünde bağlı at, başıboş at ya da atlı oyuncu
   dururken ileri geri gitmeyi sürdürmez, çevresinden dolanıp yoluna gider */
module.exports = {
  name: 'Arabalar olduğu yerde dönmez',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; G.trafficTick = () => {}; const T_ = window.TT = TH.town('harlow'), b = window.GB = T_.buildings.find(q => q.type === 'general'); G.clock = Math.floor(G.clock / 1440) * 1440 + 600;
      TH.goto(b.door.x - 260, b.door.y + 230); for (let i = 0; i < 40; i++) G.update(1 / 30); TH.clearNpcs(); G.townTick = () => {};
      for (const e of G.ents) if ((e.kind === 'wagon' && !e.mine) || e.kind === 'horse') e.remove = true; G.update(1 / 30);
      window.SLOT = [b.door.x + (WAGON_HITCH + WAGON_OFF + WAGON_HL), b.curbY || b.door.y + 34, b];
      window.ARABA = (x, y, a, leg) => { const r = G.world.roads.find(q => !q.spur), w = new Wagon(r, 1, 1, true); w.keep = true; w.x = x; w.y = y; w.ang = a; w.trail(true); w.stopT = TT; w.leg = leg; w.shop = GB; w.exitPt = [TT.gates[0].x * TS + 8, TT.gates[0].y * TS + 8]; G.addEnt(w); return w; };
      window.SUR = (w, sn, bitti) => { const o = { t: 0, tur: 0, geri: 0, ok: false }, P = G.player, px = P.x, py = P.y; let a = w.ang, g = 0; for (let i = 0; i < sn * 30; i++) { if (!P.riding) { P.x = px; P.y = py; } G.update(1 / 30); o.tur += Math.abs(angDiff(a, w.ang)); a = w.ang; if (w.backD > 0 && !g) o.geri++; g = w.backD > 0; o.t = i / 30; if (bitti(w)) { o.ok = true; break; } if (w.remove) break; } w.remove = true; if (w.driverEnt) w.driverEnt.remove = true; G.update(1 / 30); o.tur = +(o.tur / (Math.PI * 2)).toFixed(2); return o; };
    });

    await t.step('park yerinin çevresinde nereden ve hangi yönle gelirse gelsin tur atmadan yanaşır', async () => {
      const r = await p.evaluate(() => {
        const out = [];
        for (const [dx, dy] of [[-41, 13], [-26, -4], [-70, 30], [-54, 40], [30, 34], [60, 20], [-10, 40], [-120, 48]]) for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 4]) {
          const x = SLOT[0] + dx, y = SLOT[1] + dy; if (!TownPath.cartFits(x, y)) continue;
          const w = ARABA(x, y, a, 'in'); if (Traffic.wall(w)) { w.remove = true; continue; } w.slot = SLOT; w.route = [[SLOT[0] - 54, SLOT[1]], [SLOT[0], SLOT[1]]]; w.ri = 0; w.wayCheck(true);
          const o = SUR(w, 30, (q) => q.parkT > 0 || !!q.driverEnt); out.push([dx, dy, +a.toFixed(1), o]);
        }
        return out;
      });
      const kal = r.filter(q => !q[3].ok), don = r.filter(q => q[3].tur > 1.15);
      t.ok(r.length >= 16, 'deneme sayısı', r.length); t.ok(kal.length <= 1, 'yanaşamayan', kal); t.eq(don, [], 'olduğu yerde tur atan');
    });

    await t.step('önünde bağlı at, başıboş at ya da atlı oyuncu dururken ileri geri gitmeyi sürdürmez, çıkıp gider', async () => {
      const r = await p.evaluate(() => {
        const out = [], P = G.player;
        for (const k of ['bagli', 'at', 'atli']) {
          const w = ARABA(SLOT[0], SLOT[1], 0, 'out'); let h = null;
          if (k === 'atli') { const q = new Horse(SLOT[0] + 34, SLOT[1] + 6, 'morgan', { owner: 'player' }); G.addEnt(q); P.x = q.x; P.y = q.y; P.mount(q, true); P.mountAnim = null; q.ang = -Math.PI / 2; h = q; }
          else { h = new Horse(SLOT[0] + 34, SLOT[1] + 6, 'morgan', { owner: 'npc' }); h.hitch = k === 'bagli'; h.ang = Math.PI / 2; G.addEnt(h); }
          w.route = w.leaveSlot(); w.ri = 0; const x0 = w.x, y0 = w.y, u = h.update; h.update = () => {};
          out.push([k, SUR(w, 60, (q) => Math.hypot(q.x - x0, q.y - y0) > 170)]); h.update = u;
          if (P.riding) { P.riding.rider = null; P.riding = null; } h.remove = true; TH.goto(GB.door.x - 260, GB.door.y + 230); G.update(1 / 30);
        }
        return out;
      });
      for (const [k, o] of r) t.ok(o.ok && o.geri <= 5 && o.tur < 2.2, k + ': yoluna gitti', o);
    });
  },
};
