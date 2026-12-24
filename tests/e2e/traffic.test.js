'use strict';
/* Yol aklı (js/traffic.js): atlar, atlılar ve arabalar birbirinin içine girmez, sıkışınca zorlamaz. Yolda karşılaşan iki
   araba, yolu kapatan duran araba, yolun ortasındaki at ve oyuncu, burun buruna gelen atlılar, oyuncunun sürdüğü araba ve
   at. Gövdeler gerçek modelin boyunda ayrıca ölçülür. Çalınan at da uzakta inilince yerinde kalır. */
module.exports = {
  name: 'Yol aklı: iç içe geçmeyen atlar ve arabalar, yol verme, dolanma; çalınan at',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; const SP = G.spawnTick; G.spawnTick = () => {}; G.trafficTick = () => {};
      const P = G.player, W = G.world, U = G.update; G.update = () => {}; G.render = () => {};
      let sd = 5; Math.random = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
      // düz ve iki yanı boş yol parçası
      let best = null;
      for (const r of W.roads) {
        if (r.spur) continue; const q = r.pts;
        for (let i = 20; i < q.length - 46; i += 5) {
          const a = q[i], b = q[i + 40], L = dist(a[0], a[1], b[0], b[1]); let s = 0;
          for (let k = i; k < i + 40; k++) s += dist(q[k][0], q[k][1], q[k + 1][0], q[k + 1][1]);
          if (L < 360 || L / s < 0.985 || W.townAt(a[0], a[1], 40) || W.townAt(b[0], b[1], 40) || (best && L <= best.L)) continue;
          let ok = true;
          for (let k = i; k < i + 40 && ok; k++) {
            if (W.isWaterPx(q[k][0], q[k][1])) ok = false;
            for (const z of [-30, -15, 0, 15, 30]) if (W.blocked(q[k][0] + z, q[k][1] + z, 8) || W.blocked(q[k][0] - z, q[k][1] + z, 8) || (W.flags[(q[k][1] >> 4) * WW + (q[k][0] >> 4)] & 2)) ok = false;
          }
          if (ok) best = { r, i, L };
        }
      }
      const { r, i } = best, M = r.pts[i + 20], a0 = Math.atan2(r.pts[i + 24][1] - M[1], r.pts[i + 24][0] - M[0]);
      // gerçek model boylarıyla kapsüller (js/traffic.js'ten bağımsız ölçü)
      const caps = (e) => {
        const o = [], cap = (x, y, a, b, f, r2) => o.push([x + Math.cos(a) * b, y + Math.sin(a) * b, x + Math.cos(a) * f, y + Math.sin(a) * f, r2]);
        if (e.kind === 'wagon') { if (e.motor) cap(e.bx, e.by, e.bang, -13, 13, 10); else { for (const k of [-1, 1]) cap(e.x - Math.sin(e.ang) * k * 5.6, e.y + Math.cos(e.ang) * k * 5.6, e.ang, -7, 13, 4.6); cap(e.bx, e.by, e.bang, -9, 9, 8.6); } }
        else cap(e.x, e.y, e.mounted && e.hAng !== undefined ? e.hAng : e.ang, -7, 13, 4.6);
        return o;
      };
      const pen = (a, b) => { let m = -1e9; for (const A of caps(a)) for (const B of caps(b)) m = Math.max(m, A[4] + B[4] - segSeg(A[0], A[1], A[2], A[3], B[0], B[1], B[2], B[3])); return m; };
      const big = (e) => !e.remove && !e.dead && (e.kind === 'wagon' || (e.kind === 'horse' && (!e.rider || e.rider === P)) || (e.kind === 'npc' && e.mounted));
      window.YOL = {
        SP,
        r, i, a0,
        at: (k, lat, da) => { const q = r.pts[i + k]; return [q[0] - Math.sin(a0) * lat, q[1] + Math.cos(a0) * lat, a0 + da]; },
        temiz() {
          G.ents = G.ents.filter(e => e === P || e === G.horse);
          if (P.riding) { P.riding.rider = null; P.riding = null; } P.mountAnim = null; delete P.updateRiding;
          P.x = M[0] - Math.sin(a0) * 140; P.y = M[1] + Math.cos(a0) * 140;
          Object.assign(G.horse, { x: M[0] - Math.sin(a0) * 230, y: M[1] + Math.cos(a0) * 230, state: 'idle', spd: 0, hitch: 1 });
          G.cam.x = P.x; G.cam.y = P.y;
        },
        araba(k, dir) { const w = new Wagon(r, i + k, dir, false); w.ang = Math.atan2(r.pts[i + k + dir][1] - w.y, r.pts[i + k + dir][0] - w.x); w.bx = undefined; w.trail(true); G.addEnt(w); return w; },
        atli(k, d) {
          const q = r.pts[i + k], n = new NPC(q[0], q[1], 'town', { mounted: true }); if (n.mounted === true) n.mounted = { col: '#7a5434', mane: '#1a1410' };
          n.cityRide = n.streetRide = true; n.cspd = 46; n.cpts = []; for (let z = k; z >= 0 && z <= 40; z += d * 4) n.cpts.push([r.pts[i + z][0], r.pts[i + z][1], 0]);
          n.cpi = 1; n.hAng = n.ang = a0 + (d < 0 ? Math.PI : 0); G.addEnt(n); return n;
        },
        // sn boyunca yürütür: en derin iç içe geçme, en uzun yerinde sayma, kaçıncı saniyede bitti
        kos(sn, bit) {
          let mx = 0, T = -1; const D = new Map(); let dur = 0, don = 0;
          for (let f = 0; f < sn * 30; f++) {
            U.call(G, 1 / 30); P.hp = P.maxHp;
            const L = G.ents.filter(big);
            for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) if (Math.abs(L[a].x - L[b].x) < 90 && Math.abs(L[a].y - L[b].y) < 90) mx = Math.max(mx, pen(L[a], L[b]));
            for (const e of L) if ((e.kind === 'wagon' && e.driver && !e.driverEnt) || e.mounted) { let q = D.get(e); if (!q) D.set(e, q = { x: e.x, y: e.y, t: 0, a: e.ang }); if (e.kind === 'wagon') don = Math.max(don, Math.abs(angDiff(q.a, e.ang))); if (Math.hypot(e.x - q.x, e.y - q.y) > 10) { q.x = e.x; q.y = e.y; q.t = 0; } else dur = Math.max(dur, q.t += 1 / 30); }
            if (bit && bit()) { T = f / 30; break; }
          }
          return { sn: +T.toFixed(1), icice: +mx.toFixed(1), dur: +dur.toFixed(1), don: +don.toFixed(2), hayalet: G.ents.filter(e => e.kind === 'wagon' && e.ghostT > 0).length };
        },
        gecti: (w, dir) => w.remove || (dir > 0 ? w.pi >= i + 36 : w.pi <= i + 2),
        sur() { P.updateRiding = function (dt) { Player.prototype.updateRiding.call(this, dt, { kb: true, m: 1, x: 0, y: -1 }); }; },
      };
    });
    const ok = (r, m) => { t.ok(r.sn > 0, m + ': yoluna devam eder', r); t.ok(r.icice < 3.2, m + ': içinden geçmez', r); t.ok(r.don < 1.7, m + ': kendi çevresinde dönmez', r); };

    await t.step('Yolda karşı karşıya gelen iki araba durmadan yan yana geçer', async () => {
      const r = await p.evaluate(() => { const Y = YOL; Y.temiz(); const a = Y.araba(2, 1), b = Y.araba(38, -1); return Y.kos(40, () => Y.gecti(a, 1) && Y.gecti(b, -1)); });
      ok(r, 'karşılıklı'); t.ok(r.dur < 4, 'beklemeden', r);
    });
    await t.step('Şeritte duran araba: arkadan gelen dolanır, karşıdan gelene yol verir', async () => {
      const r = await p.evaluate(() => { const Y = YOL; Y.temiz(); const a = Y.araba(2, 1), b = Y.araba(39, -1); G.addEnt(Wagon.owned(...Y.at(20, 11, 0))); return Y.kos(60, () => Y.gecti(a, 1) && Y.gecti(b, -1)); });
      ok(r, 'duran araba'); t.ok(r.dur < 10, 'uzun beklemeden', r);
    });
    await t.step('Yolu enine kapatan araba ve yolun ortasındaki at: etrafından dolanır', async () => {
      const r = await p.evaluate(() => {
        const Y = YOL; Y.temiz(); let a = Y.araba(4, 1); G.addEnt(Wagon.owned(...Y.at(20, 8, Math.PI / 2))); const enine = Y.kos(60, () => Y.gecti(a, 1));
        Y.temiz(); a = Y.araba(4, 1); const q = Y.at(20, 0, Math.PI / 2); Object.assign(G.horse, { x: q[0], y: q[1], ang: q[2] }); const at = Y.kos(60, () => Y.gecti(a, 1));
        return { enine, at };
      });
      ok(r.enine, 'enine araba'); ok(r.at, 'yoldaki at');
    });
    await t.step('Yolda duran oyuncu: önce durup seslenir, çekilmezse yanından dolanır; oyuncuyu ezmez', async () => {
      const r = await p.evaluate(() => { const Y = YOL, P = G.player; Y.temiz(); const a = Y.araba(6, 1), q = Y.at(20, 11, 0); P.x = q[0]; P.y = q[1]; let durdu = false, once = 1e9; const s = Y.kos(60, () => { if (a.pi < Y.i + 20) { once = Math.min(once, dist(a.x, a.y, P.x, P.y)); if (a.spd < 1 && a._ah && a._ah.o === P) durdu = true; } return Y.gecti(a, 1); }); return { ...s, durdu, once: Math.round(once), hp: P.hp }; });
      ok(r, 'oyuncu'); t.ok(r.durdu, 'önünde durdu', r);
    });
    await t.step('Burun buruna gelen iki atlı birbirinin yanından geçer', async () => {
      const r = await p.evaluate(() => {
        const Y = YOL; Y.temiz(); const a = Y.atli(0, 1), b = Y.atli(40, -1), e = a.cpts[a.cpts.length - 1], f = b.cpts[b.cpts.length - 1]; let ta = false, tb = false;
        return Y.kos(40, () => { ta = ta || dist(a.x, a.y, e[0], e[1]) < 40; tb = tb || dist(b.x, b.y, f[0], f[1]) < 40; return ta && tb; });
      });
      ok(r, 'atlılar');
    });
    await t.step('Oyuncunun sürdüğü araba, otomobil ve at da duran arabanın içine girmez', async () => {
      const r = await p.evaluate(() => {
        const Y = YOL, P = G.player, o = {};
        const bin = (h) => { P.x = h.x; P.y = h.y; P.mount(h, true); Y.sur(); };
        Y.temiz(); G.addEnt(Wagon.owned(...Y.at(20, 0, 0))); let m = Wagon.owned(...Y.at(6, 0, 0)); G.addEnt(m); bin(m); o.araba = Y.kos(9); o.yol1 = Math.round(dist(m.x, m.y, ...Y.at(6, 0, 0)));
        Y.temiz(); G.addEnt(Wagon.owned(...Y.at(24, 0, 0))); m = Wagon.ownedCar(...Y.at(4, 0, 0)); G.addEnt(m); bin(m); o.otomobil = Y.kos(8); o.yol2 = Math.round(dist(m.x, m.y, ...Y.at(4, 0, 0)));
        Y.temiz(); G.addEnt(Wagon.owned(...Y.at(20, 0, Math.PI / 2))); const q = Y.at(4, -12, 0); Object.assign(G.horse, { x: q[0], y: q[1], ang: q[2], hitch: false }); bin(G.horse); o.at = Y.kos(8);
        Y.temiz(); return o;
      });
      t.ok(r.araba.icice < 3.2 && r.otomobil.icice < 3.2 && r.at.icice < 3.2, 'hiçbiri içine girmez', r);
      t.ok(r.yol1 > 60 && r.yol2 > 100, 'önündeki arabaya kadar gider', r);
    });
    await t.step('Çalınan at: kasabadan çok uzaklaşıp inince de yerinde kalır', async () => {
      const r = await p.evaluate(() => {
        const Y = YOL, P = G.player, W = G.world; Y.temiz(); G.spawnTick = Y.SP;
        let t = null, h = null;
        for (const id of ['harlow', 'dustcreek', 'stclement', 'millbrook']) {
          t = W.towns.find(q => q.id === id); if (!t) continue; TH.goto(t.cx, t.cy); Y.kos(2);
          if ((h = G.ents.find(e => e.kind === 'horse' && e.hitch && e.town === t.id))) break;
        }
        if (!h) return { yok: true };
        P.x = h.x + 14; P.y = h.y; G.setHorse(h); P.mount(h, true); G.law && (G.law.level = 0);
        const s = TH.openSpot(t.cx + 2600 * (t.cx > WW * 8 ? -1 : 1), t.cy, 60); P.x = h.x = s[0]; P.y = h.y = s[1]; Y.kos(3);
        const uzak = G.ents.includes(h) && !h.remove; P.dismount(false, true); Y.kos(8);
        return { uzak, inince: G.ents.includes(h) && !h.remove, benim: G.horse === h, d: Math.round(dist(h.x, h.y, P.x, P.y)) };
      });
      t.ok(!r.yok && r.uzak && r.inince && r.benim && r.d < 80, 'at yanında', r);
    });
  },
};
