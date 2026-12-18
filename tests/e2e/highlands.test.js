'use strict';
module.exports = {
  name: '3B sırtlar, ağaç ölçeği ve akarsu yatakları',
  async run(t) {
    const p = await t.newGame({ viewport: { width: 800, height: 560 } });
    await t.step('Yeni dünya geniş ve derin akarsular üretir, eski yatakların önbelleği ayrıdır', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, main = W.riverPaths[0];
        const deep = main.filter(([x, y]) => W.waterDepth(x * TS, y * TS) > 17).length;
        const old = Object.create(World.prototype);
        Object.assign(old, { tile: new Uint8Array(WW * WH).fill(T.GRASS), seed: W.seed, wideRivers: false, riverPaths: [] });
        old.genRivers();
        return { wide: W.wideRivers, deep: deep / main.length,
          same: W.riverPaths.every((line, i) => line.every(([x,y,r], j) => {
            const q = old.riverPaths[i][j];
            return q[0] === x && q[1] === y && r > q[2] * 1.5;
          })), keys: WorldCache.key(W.seed, true) !== WorldCache.key(W.seed, false) };
      });
      t.ok(r.wide && r.deep > 0.5 && r.same && r.keys, 'merkez derin, güzergâh sabit, önbellek ayrı', r);
    });
    await t.step('Ağaç siluetleri ve boyları türe göre ayrılır', async () => {
      const r = await p.evaluate(() => {
        const grow = (shape, size, pine) => {
          const m = new D3.Mesh(512);
          if (pine) D3.P3.pine(m, 0, 0, 0, size, D3.RNG(53), false, shape);
          else D3.P3.oak(m, 0, 0, 0, size, D3.RNG(53), null, shape);
          return { h: m.bb[4], width: m.bb[3] - m.bb[0] };
        };
        return [grow('apple', 1), grow('oak', 2), grow('birch', 2), grow('pine', 2, true),
          grow('cypress', 1.8, true), grow('sequoia', 3, true)];
      });
      const [apple, oak, birch, pine, cypress, giant] = r;
      t.ok(apple.h > 28 && oak.h > 65 && apple.h < oak.h && birch.width < oak.width &&
        pine.h > 80 && cypress.width < pine.width && giant.h > 125, 'meyve ağacı, yayvan meşe, ince huş ve dev sekoya', r);
    });
    await t.step('Blok sınırında sürekli, iki üçgenle birebir uyumlu sırt ve yaya tırmanış', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, W = G.world, tx = 640, ty = 640, x = tx * TS, y = ty * TS + 8;
        for (let j = -30; j <= 30; j++) for (let i = -30; i <= 54; i++) {
          const k = (ty + j) * WW + tx + i, high = i >= 0 && i < 40;
          W.flags[k] = W.obj[k] = 0; W.tile[k] = high ? T.CLIFF : T.ROAD; W.elev[k] = high ? 255 : 0;
        }
        W.refreshArea(tx - 30, ty - 30, tx + 54, ty + 30);
        let error = 0, step = 0;
        for (let i = -2; i < 43; i++) for (let j = -3; j <= 3; j++) {
          const X = tx + i, Y = ty + j, a = W.groundCorner(X,Y), b = W.groundCorner(X+1,Y);
          const c = W.groundCorner(X+1,Y+1), d = W.groundCorner(X,Y+1);
          step = Math.max(step, Math.abs(a-b), Math.abs(a-d));
          for (const [u,v,h] of [[12,4,(a+2*b+c)/4], [4,12,(a+2*d+c)/4]])
            error = Math.max(error, Math.abs(W.groundZ(X*TS+u,Y*TS+v)-h));
        }
        const old = D3.on3D;
        try {
          D3.on3D = () => true;
          TH.goto(x-10,y);
          P.vx = P.vy = 0; P.sta = P.maxSta;
          const walk = { m:1, x:1, y:0, kb:true };
          for (let i = 0; i < 240; i++) {
            P.updateFoot(1/60, walk, 25);
            if (i % 30 === 0) G.unstickOwned();
          }
          const pos = P.x - x, z = G.floorZ(P.x, P.y), stamina = P.maxSta - P.sta;
          let peak = z;
          for (let i = 0; i < 1250 && P.x < x + 650; i++) {
            P.updateFoot(1/60, walk, 25);
            if (i % 30 === 0) G.unstickOwned();
            peak = Math.max(peak, G.floorZ(P.x, P.y));
          }
          const crossed = P.x >= x + 640 && G.floorZ(P.x, P.y) === 0;
          const blocked = W.blocked(x+20,y,4,true), crest = W.groundZ(x + 320, y);
          const line = W.ridgeHit(x-20,y,1,0,700);
          W.obj[ty * WW + tx + 1] = O.BOULDER;
          W.refreshArea(tx+1,ty,tx+1,ty);
          const rock = W.blocked(x+24,y,4,true,true);
          W.tile[ty * WW + tx + 20] = T.BRIDGE;
          W.refreshArea(tx+20,ty,tx+20,ty);
          return { error, step, pos, z, peak, crossed, stamina, blocked, crest, line, rock, bridge: W.groundZ(x+328,y) };
        } finally { D3.on3D = old; }
      });
      t.ok(r.error < 0.0001 && r.step <= 8.501 && r.crest > 100, 'kesintisiz üçgen ağı ve yüksek zirve', r);
      t.ok(r.pos > 70 && r.z > 35 && r.stamina > 5, 'yürüyerek yükselir, dayanıklılık harcar', r);
      t.ok(r.peak > 100 && r.crossed, 'takılma kurtarması devreye girmeden zirveyi geçip iner', r);
      t.ok(r.line < 700 && r.rock && r.blocked && r.bridge === 0, 'sırt görüşü keser, kaya geçilmez, köprü düzdür', r);
    });
  },
};
