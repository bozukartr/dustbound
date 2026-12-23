'use strict';
/* Yaya hareketinin yön hissi ve atın dayanıklılığı. Yaya: koşarken ve yürürken sağa sola kırınca hız yeni yöne çabuk
   döner, gövde eski yönde yana süzülmez; koşu dönüşte bir anda kesilmez; geri dönüş ve durma kısa. Ayaklar koşarken de
   alınan yol kadar adım atar. At: dörtnal uzun sürer, tükenince soluklanır (sürünmez), yolda ve bağla daha az yorulur.
   Kareler elle, sabit adımla yürütülür (1/60 sn): makinenin hızından bağımsız. */
module.exports = {
  name: 'Yön hissi: dönüşte kayma yok; at dayanıklılığı',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = 1e9; G.travelT = 1e9;
      window.ST = {
        dt: 1 / 60,
        spot(pad) { const s = TH.openSpot(undefined, undefined, pad) || TH.openSpot(undefined, undefined, 90) || TH.openSpot(undefined, undefined, 60); TH.goto(s[0], s[1]); TH.clearNpcs(); return s; },
        // koş (ya da yürü): a yönünde T sn, sonra b yönünde; b yönüne dik kayan yolu ve hızı ölçer
        turn(run, a, b, T = 1.6) {
          const P = G.player, down = Input.down, s = ST.spot(150);
          Input.down = (k) => k === 'sprint' ? run : false;
          const slope = G.slopeMul, sway = [P.drunk, P.poison]; G.slopeMul = () => 1; P.drunk = 0; P.poison = 0;
          const mv = (q) => ({ x: Math.cos(q), y: Math.sin(q), m: 1, kb: true });
          const step = (q) => { P.sta = 100; P.updateFoot(ST.dt, q === null ? { x: 0, y: 0, m: 0 } : mv(q), 30); };
          P.vx = P.vy = 0; P.ang = a; P.aiming = P.rsAim = false; P.crouch = false;
          try {
            P.x = s[0]; P.y = s[1];
            for (let t = 0; t < T; t += ST.dt) step(a);
            P.x = s[0]; P.y = s[1];   // ölçüm açık alanın ortasından başlar
            const v0 = Math.hypot(P.vx, P.vy), x0 = P.x, y0 = P.y;
            let slip = 0, settle = 0, low = v0;
            const nx = b === null ? 0 : -Math.sin(b), ny = b === null ? 0 : Math.cos(b);
            for (let k = 0; k < 60; k++) {
              step(b);
              const v = Math.hypot(P.vx, P.vy);
              low = Math.min(low, v);
              if (b === null) { if (v > 1.5) settle = (k + 1) * ST.dt; continue; }
              if (Math.abs(angDiff(Math.atan2(P.vy, P.vx), b)) > 0.1 && v > 2) settle = (k + 1) * ST.dt;
              if (k === 59) slip = Math.abs((P.x - x0) * nx + (P.y - y0) * ny);
            }
            const v1 = Math.hypot(P.vx, P.vy);
            const go = b === null ? Math.hypot(P.x - x0, P.y - y0) : (P.x - x0) * Math.cos(b) + (P.y - y0) * Math.sin(b);
            return { v0: +v0.toFixed(1), v1: +v1.toFixed(1), slip: +slip.toFixed(1), settle: +settle.toFixed(3), low: +low.toFixed(1), go: +go.toFixed(1) };
          } finally { Input.down = down; G.slopeMul = slope; P.drunk = sway[0]; P.poison = sway[1]; P.vx = P.vy = 0; }
        },
      };
    });
    const turn = (run, a, b) => p.evaluate(([r, x, y]) => ST.turn(r, x, y), [run, a, b]);
    const Q = Math.PI / 2;

    await t.step('Koşarken dik ve çapraz dönüşte gövde yana kaymaz', async () => {
      const r90 = await turn(true, 0, Q), r45 = await turn(true, 0, Q / 2), l90 = await turn(true, 0, -Q);
      console.log('      koşu 90°', JSON.stringify(r90), '45°', JSON.stringify(r45));
      t.ok(r90.v0 > 80 && r45.v0 > 80, 'koşu hızına ulaşır', { r90, r45 });
      t.ok(r90.slip < 8 && l90.slip < 8 && r45.slip < 6, 'eski yönde yarım karodan az süzülür', { r90, l90, r45 });
      t.ok(r90.settle < 0.25 && r45.settle < 0.2, 'yeni yöne çeyrek saniyede oturur', { r90, r45 });
      t.ok(r90.low > 50 && r45.low > 66, 'dönüş koşuyu kesmez', { r90, r45 });
    });
    await t.step('Yürürken dönüş, geri dönüş ve durma kısa', async () => {
      const w90 = await turn(false, 0, Q), back = await turn(true, 0, Math.PI), stop = await turn(true, 0, null);
      console.log('      yürüyüş 90°', JSON.stringify(w90), 'geri', JSON.stringify(back), 'dur', JSON.stringify(stop));
      t.ok(w90.slip < 5 && w90.settle < 0.25, 'yürürken yana kayma yok', w90);
      t.ok(back.settle < 0.25 && back.go > 35, 'geri dönüşte kısa bir duraklama, sonra yeni yöne', back);
      t.ok(stop.go < 9 && stop.settle < 0.5 && stop.go > 2, 'bırakınca birkaç pikselde durur (bir anda değil)', stop);
    });
    await t.step('Kalkış yine yumuşak: hız bir anda gelmez', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, down = Input.down, sl = G.slopeMul, out = []; ST.spot(120);
        Input.down = (k) => k === 'sprint'; G.slopeMul = () => 1; P.vx = P.vy = 0;
        try { for (let k = 1; k <= 60; k++) { P.sta = 100; P.updateFoot(ST.dt, { x: 1, y: 0, m: 1, kb: true }, 30); if (k === 3 || k === 12 || k === 60) out.push(+Math.hypot(P.vx, P.vy).toFixed(1)); } }
        finally { Input.down = down; G.slopeMul = sl; P.vx = P.vy = 0; }
        return out;
      });
      t.ok(r[0] < 35 && r[1] > 45 && r[1] < 80 && r[2] > 76, '0,05 / 0,2 / 1 sn hızları', r);
    });
    await t.step('Koşarken adımlar yolu karşılar (ayak yerde kaymaz)', async () => {
      const r = await p.evaluate(() => [32, 58, 88].map(v => {
        const e = {}, st = { mv: v / 58 }; let m, ph0 = 0, x = 0;
        for (let k = 0; k <= 120; k++) { x += v * ST.dt; m = ActorMotion.sample(e, 'human2', 1 + k * ST.dt, x, 0, 0, st); if (k === 60) ph0 = m.phase; }
        return { v, skate: +(1 - (m.phase - ph0) / TAU * ActorMotion.stride(m.mv, false) / v).toFixed(3) };
      }));
      console.log('      ayak kayması', JSON.stringify(r));
      t.ok(r.every(q => Math.abs(q.skate) < 0.04), 'yürüyüşte ve koşuda ayak kayması yok', r);
    });
    await t.step('At: dörtnal uzun sürer; tükenince sürünmez, tırısta soluklanıp yeniden kalkar', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, h = G.horse, down = Input.down, mv0 = h.move, tile = G.world.tileAtPx, ot = [], perk = G.hasPerk, skill = G.skill;
        ST.spot(120);
        h.x = P.x; h.y = P.y; h.ang = 0; h.state = 'idle'; h.dead = false; h.load = []; h.bond = 0; h.blown = false; h.shod = 0;
        P.mount(h, true); P.mountAnim = null;
        let road = false;
        h.move = (dx, dy) => { h.x += dx; h.y += dy; }; G.world.tileAtPx = () => road ? T.ROAD : T.GRASS; G.hasPerk = () => false; G.skill = () => 0;
        const go = (sprint, m = 1) => { Input.down = (k) => k === 'sprint' ? sprint : false; h.brk = false; h.rearT = 0; P.updateRiding(ST.dt, m ? { x: 0, y: -1, m, kb: true } : { x: 0, y: 0, m: 0 }); };
        const run = () => { h.sta = h.maxSta; h.blown = false; h.spd = 160; let t = 0; while (!h.blown && t < 120) { go(true); t += ST.dt; } return +t.toFixed(1); };
        try {
          h.maxSta = 100;
          const plain = run();
          let low = 1e9, t2 = 0; while (h.blown && t2 < 60) { go(true); t2 += ST.dt; if (t2 > 2) low = Math.min(low, h.spd); }
          for (let k = 0; k < 120; k++) go(true);
          const again = P.galloping && h.spd > 110;
          road = true; const onRoad = run(); road = false;
          h.bond = 300; const bond = run(); h.bond = 0;
          h.sta = 0; h.blown = true; h.spd = 0; let rest = 0; while (h.sta < h.maxSta - 0.01 && rest < 60) { go(false, 0); rest += ST.dt; }
          h.sta = 0; let trot = 0; while (h.sta < h.maxSta - 0.01 && trot < 90) { go(false); trot += ST.dt; }
          return { plain, blownFor: +t2.toFixed(1), low: Math.round(low), trotSpd: Math.round(95 * h.def.spd), again, onRoad, bond, rest: +rest.toFixed(1), trot: +trot.toFixed(1) };
        } finally { Input.down = down; delete h.move; G.world.tileAtPx = tile; G.hasPerk = perk; G.skill = skill; h.maxSta = h.def.sta; h.sta = h.maxSta; h.blown = false; P.dismount(); P.mountAnim = null; }
      });
      console.log('      at', JSON.stringify(r));
      t.ok(r.plain > 26 && r.plain < 34, '100 dayanıklılıkla yarım dakika dörtnal (önceden 11 sn)', r);
      t.ok(r.onRoad > r.plain * 1.2 && r.bond > r.plain * 1.15, 'yolda ve güçlü bağla daha uzun', r);
      t.ok(r.low > r.trotSpd * 0.85 && r.blownFor > 3 && r.blownFor < 6 && r.again, 'tükenince tırısta gider, birkaç saniyede yeniden kalkar', r);
      t.ok(r.rest < 8.5 && r.trot < 18, 'dururken ve tırısta çabuk toparlanır', r);
    });
  },
};
