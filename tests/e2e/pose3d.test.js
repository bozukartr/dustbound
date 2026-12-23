'use strict';
/* Duruşların doğallığı: bekleyen ve otlayan at (toynaklar yerde, sürekli salınma yok), yokuşta at ve binici, derin suda
   yıkanma, yüzerken silah ve olta olmaması, yuvarlanan çalıların yalnız çölde ve seyrek olması. */
module.exports = {
  name: 'Duruşlar: atın beklemesi, yokuşta binici, derin suda yıkanma, çöl çalısı',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame({ viewport: { width: 800, height: 480 }, init: () => { window.__testSeed = 77; } });
    await p.evaluate(() => {
      UI.closeAll(); TH.clearNpcs(); G.godMode = true; G.eventT = G.travelT = 1e6; G.spawnTick = () => {}; G.trafficTick = () => {};
      window.__d3Soft = true; G.settings.gfx = 2; G.settings.gfxAuto = false; G.settings.hyRes = 1; G.applySettings();
    });
    await p.waitForFunction(() => D3.on3D() && D3.stream.terr, null, { timeout: 60000 });
    await p.evaluate(() => {
      const U = G.update, R = G.render; window.FR = (n, up = true) => { for (let i = 0; i < n; i++) { if (up) U.call(G, 1 / 60); else G.t += 1 / 60; R.call(G, 1 / 60); } };
      G.update = () => {}; G.render = () => {};
      const { M4 } = D3, B = new Float32Array(16 * 24);
      window.PZ = {
        horse(pose, root) { D3.skelPose(D3.HORSE_SK, pose, root || M4.ident(), B); return B; },
        // dört toynağın yeri (alt kemiklerin ucunda)
        hooves(pose) { const b = PZ.horse(pose); return [[6, [6.9, 0, -2.6]], [8, [6.9, 0, 2.6]], [10, [-8.2, 0, -2.7]], [12, [-8.2, 0, 2.7]]].map(([i, q]) => M4.xform(b.subarray(i * 16, i * 16 + 16), q)); },
        muzzle(pose) { return M4.xform(PZ.horse(pose).subarray(48, 64), [21, 27.4, 0]); },
      };
    });

    await t.step('Bekleyen at: toynaklar yerde, baş ve boyun çoğu zaman durur, ağırlık bir arka bacaktan öbürüne geçer', async () => {
      const r = await p.evaluate(() => {
        let up = 0, low = 0, still = 0, n = 0, rest = new Set(), jump = 0, last = null, lift = 0;
        for (let T = 0; T < 120; T += 0.05) {
          const h = PZ.hooves(D3.HPOSE.stand(T, 2.3)), m = PZ.muzzle(D3.HPOSE.stand(T, 2.3));
          for (const q of h) { up = Math.max(up, q[1]); low = Math.min(low, q[1]); }
          if (h.filter(q => q[1] > 0.9).length > 1) lift += 0.05 / 1.2;   // yüzde
          if (h[2][1] > 0.6) rest.add('sol'); if (h[3][1] > 0.6) rest.add('sağ');
          if (last) { const d = Math.hypot(m[0] - last[0], m[1] - last[1], m[2] - last[2]); jump = Math.max(jump, d); if (d < 0.012) still++; n++; }
          last = m;
        }
        return { up: +up.toFixed(2), low: +low.toFixed(2), still: +(still / n).toFixed(2), rest: [...rest], jump: +jump.toFixed(2), lift: +lift.toFixed(1) };
      });
      console.log('      ', JSON.stringify(r));
      t.ok(r.low > -0.5 && r.up < 2.6 && r.lift < 3, 'iki ayak neredeyse hiç birlikte kalkmaz, hiçbiri yere gömülmez', r);
      t.ok(r.rest.length === 2 && r.still > 0.3, 'iki arka bacak nöbetleşe dinlenir; sürekli salınmaz', r);
      t.ok(r.jump < 0.6, 'hareketler sıçramaz', r);
    });
    await t.step('Otlayan at: burnu otta, ön bacakları dik, bakan at oyuncuya döner', async () => {
      const r = await p.evaluate(() => {
        let hi = 0, lo = 9, low = 0, knee = 9;
        for (let T = 0; T < 90; T += 0.1) { const P = D3.HPOSE.graze(T, 2.3), m = PZ.muzzle(P); hi = Math.max(hi, m[1]); lo = Math.min(lo, m[1]); for (const q of PZ.hooves(P)) low = Math.min(low, q[1]); knee = Math.min(knee, D3.M4.xform(PZ.horse(P).subarray(80, 96), [6.9, 9.2, -2.6])[1]); }
        const L = PZ.muzzle(D3.HPOSE.stand(5, 2.3, 0, 0, 1)), Rr = PZ.muzzle(D3.HPOSE.stand(5, 2.3, 0, 0, -1));
        return { hi: +hi.toFixed(1), lo: +lo.toFixed(1), low: +low.toFixed(2), knee: +knee.toFixed(1), look: [+L[2].toFixed(1), +Rr[2].toFixed(1)] };
      });
      console.log('      ', JSON.stringify(r));
      t.ok(r.hi < 6 && r.lo > 0.2 && r.low > -0.6 && r.knee > 7.5, 'burun çimde, dizler yere çökmez', r);
      t.ok(Math.sign(r.look[0]) === -Math.sign(r.look[1]) && Math.abs(r.look[0]) > 4, 'baş iki yana döner', r);
    });
    await t.step('Yokuşta binici: çıkarken öne, inerken geriye; yan yamaçta dik; at tepeye yüklenir', async () => {
      const r = await p.evaluate(() => {
        const { M4 } = D3, H = new Float32Array(16 * 24), out = {};
        const lean = (pt, rl) => {   // gövdenin dünyada düşeyden sapması: öne (+) ve sağa (+), derece
          const root = M4.mul(M4.rotZ(pt), M4.rotX(-rl)), pose = D3.POSE.ride(3, 0, 1, 0, 0, 0); if (pt || rl) D3.balance.rideBalance(pose, pt, rl, 0);
          D3.skelPose(D3.LIVE_SK, pose, root, H); const b = H.subarray(32, 48), u = [b[4], b[5], b[6]];
          return [+(Math.atan2(u[0], u[1]) * 57.3).toFixed(1), +(Math.atan2(u[2], u[1]) * 57.3).toFixed(1)];
        };
        out.flat = lean(0, 0); out.up = lean(0.38, 0); out.down = lean(-0.38, 0); out.side = lean(0, 0.21); out.steep = lean(0.54, 0);
        const hf = (q) => PZ.hooves(D3.HPOSE.stand(9, 2.3, 0, 0, 0, q)).reduce((a, v) => a + v[0] / 4, 0); out.shift = +(hf(0.38) - hf(0)).toFixed(2); out.shiftDown = +(hf(-0.38) - hf(0)).toFixed(2);
        return out;
      });
      console.log('      ', JSON.stringify(r));
      t.ok(r.up[0] > r.flat[0] + 4 && r.steep[0] > r.flat[0] + 6, 'çıkarken düzdekinden de öne eğilir', r);
      t.ok(r.down[0] < r.flat[0] - 8, 'inerken geriye yaslanır', r);
      t.ok(Math.abs(r.side[1]) < 3, 'yan yamaçta dik kalır', r);
      t.ok(r.shift < -2 && r.shiftDown > 2, 'atın gövdesi tepeye doğru, toynaklarının önüne kayar', r);
    });
    await t.step('Derin suda yıkanan suyun içinde kalır, ellerini yüzüne götürür; sığda diz çökmez, beline kadar suda', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, W = G.world, o = {}; let deep = null, wade = null;
        for (let k = 0; k < 3e5 && !(deep && wade); k++) { const x = P.x + Math.cos(k) * k * 0.05, y = P.y + Math.sin(k) * k * 0.05, d = W.waterDepth(x, y); if (!deep && d > 22) deep = [x, y]; if (!wade && d > 6 && d < 8) wade = [x, y]; }
        const put = (q) => { P.x = q[0]; P.y = q[1]; P.vx = P.vy = 0; P.mv = 0; G.cam.x = P.x; G.cam.y = P.y; D3.state.la = null; P.kneel = null; P.act = null; };
        const K = D3.renderer, rr = K.render; let acts = null; K.render = function (sc, v, a, ...z) { acts = a; return rr.call(this, sc, v, a, ...z); };
        const head = () => { const b = acts.find(q => q.bones && P._b3 && q.blink !== undefined && Math.abs(q.bones[12] + D3.state.scene.OX - P.x) < 6 && Math.abs(q.bones[14] + D3.state.scene.OZ - P.y) < 6).bones, X = (i, q) => D3.M4.xform(b.subarray(i * 16, i * 16 + 16), q); return { baş: +X(3, [0, 21.5, 0])[1].toFixed(1), ayak: +X(12, [0, 0, -1.85])[1].toFixed(1), el: +Math.hypot(...[0, 1, 2].map(k => X(7, [0.6, 9.25, 4.55])[k] - X(3, [1.8, 20.5, 0.8])[k])).toFixed(1) }; };
        try {
          put(deep); FR(20, false); o.yüzer = head(); o.swims = P.swims; o.acts = (P.addItem('fishing_rod', 1, true), P.addItem('gold_pan', 1, true), TH.actions());
          const run = () => { let s = null; for (let k = 0; k <= 60; k++) { P.reachAt('wash', P.x + 6, P.y, k / 60 * 2.05, 2.05); FR(1, false); const h = head(); if (!s || h.el < s.el) s = h; if (k === 0) o.ilk = h; } return s; };
          o.derin = run(); put(wade); FR(20, false); o.sığ = run(); o.acts2 = TH.actions(); o.wadeSwims = P.swims;
        } finally { K.render = rr; }
        return o;
      });
      console.log('      ', JSON.stringify(r));
      t.ok(r.swims && r.yüzer.baş < 9 && r.derin.baş < 9.5 && r.derin.ayak < -8, 'derinde baş yüzeyde, ayaklar suyun altında (suyun üstünde durmaz)', r);
      t.ok(r.derin.el < 5 && r.yüzer.el > r.derin.el + 1.5, 'el yüze gider', r);
      t.ok(r.sığ.ayak < -4 && r.sığ.ayak > -9 && r.sığ.el < 5, 'sığda dibe basar, yüzünü yıkar', r);
      t.ok(r.acts.includes('Yıkan') && !r.acts.includes('Balık Tut') && !r.acts.includes('Altın Ele'), 'yüzerken olta ve elek yok', r.acts);
      t.ok(!r.wadeSwims && r.acts2.includes('Balık Tut'), 'sığda olta var', r.acts2);
    });
    await t.step('Yüzerken nişan alınmaz, ateş edilmez, sigara yakılmaz, dürbün açılmaz', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, W = G.world; let q = null; for (let k = 0; k < 3e5 && !q; k++) { const x = P.x + Math.cos(k) * k * 0.05, y = P.y + Math.sin(k) * k * 0.05; if (W.waterDepth(x, y) > 22) q = [x, y]; }
        P.weapons.add('cattleman'); P.equipWeapon('cattleman'); P.clip.cattleman = 6; P.x = q[0]; P.y = q[1]; P.crouch = true;
        const dn = Input.down, pr = Input.pressed; Input.down = (a) => a === 'aim' || a === 'fire'; Input.pressed = (a) => a === 'fire';
        try { for (let i = 0; i < 20; i++) P.update(1 / 60); P.addItem('cigar', 1, true); P.addItem('binoculars', 1, true); const n = P.count('cigar'); G.consume('cigar'); G.consume('binoculars'); return { aim: P.aiming, clip: P.clip.cattleman, crouch: P.crouch, puro: P.count('cigar') - n, dürbün: !!G.binoc }; } finally { Input.down = dn; Input.pressed = pr; }
      });
      t.ok(!r.aim && r.clip === 6 && !r.crouch, 'silah kullanılmaz, çömelmez', r);
      t.ok(r.puro === 0 && !r.dürbün, 'puro harcanmaz, dürbün açılmaz', r);
    });
    await t.step('Yuvarlanan çalı yalnız çölde, dakikada bir kadar; çöl dışında durur', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, b0 = W.biomeAt, tw = W.townAt, sol = W.isSolidPx, o = {}; W.townAt = () => null; W.isSolidPx = () => false;
        const run = (biome) => { W.biomeAt = () => biome; G.amb.tumbles.length = 0; let n = 0, most = 0; for (let i = 0; i < 60 * 1200; i++) { const a = G.amb.tumbles.length; G.ambientLife(1 / 60); if (G.amb.tumbles.length > a) n++; most = Math.max(most, G.amb.tumbles.length); } return [n, most]; };
        const env = G.envCache; G.envCache = { rain: 0, snow: 0, dust: 0 };
        try {
          for (const q of ['DESERT', 'DRY', 'REDROCK', 'GRASS', 'SAND']) o[q] = run(q);
          W.biomeAt = () => 'GRASS'; G.amb.tumbles.push({ x: G.cam.ox + 100, y: G.cam.oy + 100, vx: 60, r: 4, rot: 0, bt: 0 }); for (let i = 0; i < 300; i++) G.ambientLife(1 / 60); o.stop = G.amb.tumbles.length ? +Math.abs(G.amb.tumbles[0].vx).toFixed(2) : 'yok';
        } finally { W.biomeAt = b0; W.townAt = tw; W.isSolidPx = sol; G.envCache = env; G.amb.tumbles.length = 0; }
        return o;
      });
      console.log('      ', JSON.stringify(r));
      t.ok(['DRY', 'REDROCK', 'GRASS', 'SAND'].every(k => r[k][0] === 0), 'çöl dışında hiç çıkmaz', r);
      t.ok(r.DESERT[0] >= 6 && r.DESERT[0] <= 36 && r.DESERT[1] === 1, '20 dakikada ortalama 20; aynı anda en çok bir tane', r);
      t.ok(r.stop < 1, 'çöl dışına yuvarlanan durur', r);
    });
  },
};
