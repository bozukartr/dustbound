'use strict';
/* Sık ormanda görüş (js/view3d.js woodView): ağaçlar sıklaştıkça oyuncunun çevresinde açıklık büyür, yakındaki kişi ve
   hayvanların önü de açılır; açık arazide ve bina içinde bu kapalıdır; gölgelendirici hatasız çizer */
module.exports = {
  name: 'Sık ormanda görüş',
  timeout: 120000,
  async run(t) {
    const p = await t.newGame({ viewport: { width: 640, height: 400 }, init: () => { window.__testSeed = 77; } });
    await p.evaluate(() => { UI.closeAll(); TH.clearNpcs(); G.godMode = true; G.spawnTick = () => {}; window.__d3Soft = true; G.settings.gfx = 2; G.settings.gfxAuto = false; G.settings.hyRes = 1; G.applySettings(); });
    await p.waitForFunction(() => D3.on3D() && D3.stream.terr, null, { timeout: 60000 });
    await t.step('ormanda açıklık büyür ve ekrana çizilir; açıkta kapanır', async () => {
      const r = await p.evaluate(async () => {
        const W = G.world, R = new RNG(5), tall = new Set([O.PINE, O.OAK, O.BIRCH, O.CYPRESS, O.SNOWPINE]); let best = null, open = null;
        for (let k = 0; k < 40000; k++) {
          const x = R.int(200, WW - 200), y = R.int(200, WH - 200), i = y * WW + x; if (W.solid[i] || W.tile[i] === T.WATER || W.tile[i] === T.DEEP) continue;
          let n = 0; for (let j = -4; j <= 7; j++) for (let q = -6; q <= 6; q++) if (tall.has(W.obj[(y + j) * WW + x + q])) n++;
          if (!best || n > best.n) best = { n, x, y }; if (!n && !open) open = { x, y };
        }
        const sc = { OX: 0, OZ: 0 }, see = (q) => { TH.goto(q.x * 16 + 8, q.y * 16 + 8); D3.state.wood = null; let v; for (let i = 0; i < 240; i++) v = D3.woodView(G, sc, 1 / 60); return v; };
        const o = { n: best.n }, near = new NPC(best.x * 16 + 80, best.y * 16 - 40, 'bandit', { state: 'static' }), far = new NPC(best.x * 16 + 700, best.y * 16, 'bandit', { state: 'static' }); near.hostile = true; G.addEnt(near); G.addEnt(far);
        const v = see(best); o.r = v && Math.round(v.r); o.eyes = v && v.eyes.length; o.eye = v && v.eyes.some(e => Math.abs(e[0] - near.x) < 30); o.far = v && v.eyes.some(e => Math.abs(e[0] - far.x) < 30);
        G.player.aiming = true; o.aim = Math.round((D3.woodView(G, sc, 1 / 60) || {}).r); G.player.aiming = false;
        await new Promise(f => setTimeout(f, 2500)); o.drawn = !!(D3.state.view && D3.state.view.wood); o.err = D3.renderer.gl.getError();
        near.remove = far.remove = true; o.open = see(open); return o;
      });
      t.ok(r.n > 14 && r.r > 70, 'sık ormanda açıklık en az üç kat büyür', r); t.ok(r.aim > r.r, 'nişan alınca daha da açılır', r);
      t.ok(r.eye && !r.far, 'yakındaki kişinin önü açılır, uzaktakinin değil', r); t.ok(r.drawn && r.err === 0, 'hatasız çizilir', r); t.eq(r.open, null, 'açık arazide kapalı');
    });
  },
};
