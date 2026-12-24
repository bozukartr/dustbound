'use strict';
/* Taşınan bedenlerde bez bebek fiziği (js/physics3d.js Phys.limp): omuzdaki ve atın sağrısındaki kişi ve hayvan. Taşıyanın
   çerçevesi elle hareket ettirilir (sabit adım), çizimden bağımsız ölçülür; sonda gerçek çizimle denenir. */
module.exports = {
  name: 'Taşınan bedenler bez bebek: omuzda, atın arkasında; insan, hayvan',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame({ viewport: { width: 800, height: 480 }, init: () => { window.__testSeed = 77; } });
    await p.evaluate(() => {
      UI.closeAll(); TH.clearNpcs(); G.godMode = true; G.eventT = G.travelT = 1e6; G.spawnTick = () => {}; G.trafficTick = () => {};
      window.__d3Soft = true; G.settings.gfx = 2; G.settings.gfxAuto = false; G.settings.hyRes = 1; G.applySettings();
    });
    await p.waitForFunction(() => D3.on3D() && D3.stream.terr, null, { timeout: 60000 });
    await p.evaluate(() => {
      const U = G.update, R = G.render; window.FR = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) { U.call(G, dt); R.call(G, dt); } };
      G.update = () => {}; G.render = () => {};   // sahneyi durdur: fizik elle yürütülür
      const { M4 } = D3, S = Phys.S;
      const HORSE = [[-8.4, 21.4, 0, 6, 21, 0, 5.5], [-8, 20.6, -2.1, -8, 20.6, 2.1, 4.4]];
      window.RC = {
        npc(tied) { const n = new NPC(0, 0, 'bandit', {}); if (tied) n.state = 'tied'; else { n.dead = true; n.state = 'dead'; } return n; },
        ani(ty) { const a = new Animal(0, 0, ty); a.dead = true; return a; },
        // atın sağrısı: x yönünde v hızıyla giden, dörtnalda sallanan çerçeve
        horse(e, o = {}) {
          const sk = e.kind === 'npc' ? null : D3.animalSkel(e.def, e.type), D = sk && D3.animalDims(e.def, e.type), B = new Float32Array(16 * 24), C = Math.cos, W = this.W = { x: 0, t: 0, e, sk, B, max: 0, pen: 0, str: 0 };
          const slung = (x, y, z, yaw, f, s) => M4.mul(M4.translate(x, y, z), M4.mul(M4.rotY(yaw), M4.mul(M4.rotZ(-(Math.PI / 2 - f / 2)), M4.mul(M4.scale(s, s, s), M4.translate(0, -9.6, 0)))));
          const A = sk ? M4.mul(M4.translate(-6.5, 27.1 + D.bodyR * 0.82, 0), M4.mul(M4.rotY(-Math.PI / 2), M4.translate(0, -D.yb, 0))) : slung(-6.5, 29.05, 0, -Math.PI / 2, 1, 0.85);
          W.step = (dt, v, gal, yaw = 0) => {
            W.x += v * dt; W.t += dt; S.t += dt; S.dt = dt;
            const y = gal ? 1.5 * Math.sin(W.t * 19) : 0, HB = M4.mul(M4.translate(W.x, y, 0), M4.mul(M4.rotY(yaw), M4.rotZ(gal ? 0.06 * Math.sin(W.t * 19 + 1) : 0)));
            const caps = []; for (const c of HORSE) { const a = M4.xform(HB, c.slice(0, 3)), b = M4.xform(HB, c.slice(3, 6)); caps.push(...a, ...b, c[6]); }
            const L = W.L = Phys.limp(e, B, { sk, s: sk ? 1 : 0.85, M: Float64Array.from(M4.mul(HB, A)), C: caps, by: 'at', live: o.live, tied: o.live, OX: 0, OZ: 0 }), q = L.p, R = L.spec;
            for (let i = 0; i < R.n; i++) {   // kapsüle girme
              for (let c = 0; c < caps.length; c += 7) {
                const ax = caps[c], ay = caps[c + 1], az = caps[c + 2], ux = caps[c + 3] - ax, uy = caps[c + 4] - ay, uz = caps[c + 5] - az, k = clamp(((q[i * 3] - ax) * ux + (q[i * 3 + 1] - ay) * uy + (q[i * 3 + 2] - az) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1);
                if (!R.pins.includes(i)) W.pen = Math.max(W.pen, caps[c + 6] - Math.hypot(q[i * 3] - ax - ux * k, q[i * 3 + 1] - ay - uy * k, q[i * 3 + 2] - az - uz * k));
              }
            }
            for (let l = 0; l < R.links.length; l += 5) { const a = R.links[l] * 3, b = R.links[l + 1] * 3, d = Math.hypot(q[a] - q[b], q[a + 1] - q[b + 1], q[a + 2] - q[b + 2]), hi = R.links[l + 3] * L.s; if (R.links[l + 4] >= 0.9) W.str = Math.max(W.str, d / hi - 1); }
            return L;
          };
          W.run = (sec, v, gal, yaw) => { for (let i = 0; i < sec * 60; i++) W.step(1 / 60, typeof v === 'function' ? v(i / 60) : v, gal, typeof yaw === 'function' ? yaw(i / 60) : yaw); return W; };
          W.at = (i) => [W.L.p[i * 3] - W.x, W.L.p[i * 3 + 1], W.L.p[i * 3 + 2]].map(z => +z.toFixed(2));
          W.speed = () => { let m = 0; for (let j = 0; j < W.L.v.length; j++) m = Math.max(m, Math.abs(W.L.v[j] - (j % 3 ? 0 : W.v0 || 0))); return +m.toFixed(1); };
          return W;
        },
      };
    });

    await t.step('Ceset atın sağrısında iki yana sarkar, durunca durulur, atın içine girmez', async () => {
      const r = await p.evaluate(() => {
        const W = RC.horse(RC.npc()); W.run(1.5, 0, false);
        return { kalça: W.at(0), baş: W.at(2), el: W.at(7), diz: W.at(11), ayak: W.at(13), hız: W.speed(), pen: +W.pen.toFixed(2), str: +W.str.toFixed(3), nan: [...W.B].some(v => !Number.isFinite(v)) };
      });
      console.log('      ', JSON.stringify(r));
      t.ok(!r.nan && r.hız < 6, 'at dururken beden durulur', r);
      t.ok(r.baş[1] < r.kalça[1] - 5 && r.ayak[1] < r.kalça[1] - 4 && r.el[1] < r.baş[1] + 4, 'baş, kollar ve bacaklar aşağı sarkar', r);
      t.ok(Math.sign(r.baş[2]) === -Math.sign(r.ayak[2]) && Math.abs(r.baş[2]) > 3 && Math.abs(r.ayak[2]) > 3, 'gövde bir yanda, bacaklar öbür yanda', r);
      t.ok(r.pen < 0.5 && r.str < 0.12, 'atın gövdesine girmez, uzuvlar uzamaz', r);
    });
    await t.step('Dörtnalda uzuvlar savrulur; ani duruşta öne gider, sonra durulur', async () => {
      const r = await p.evaluate(() => {
        const W = RC.horse(RC.npc()); W.run(0.5, 0, false); const rest = W.at(8)[0];
        let lo = 1e9, hi = -1e9, hy = -1e9, ly = 1e9;
        W.run(1.2, (t) => Math.min(165, t * 140), true);
        for (let i = 0; i < 90; i++) { W.step(1 / 60, 165, true); const h = W.at(8); lo = Math.min(lo, h[0]); hi = Math.max(hi, h[0]); hy = Math.max(hy, h[1]); ly = Math.min(ly, h[1]); }
        const back = (lo + hi) / 2; let fwd = -1e9; for (let i = 0; i < 40; i++) { W.step(1 / 60, Math.max(0, 165 - i * 14), false); fwd = Math.max(fwd, W.at(8)[0]); }
        W.run(3, 0, false);
        return { rest, back: +back.toFixed(2), swing: +(hi - lo).toFixed(2), bounce: +(hy - ly).toFixed(2), fwd, end: W.at(8)[0], hız: W.speed(), pen: +W.pen.toFixed(2), str: +W.str.toFixed(3) };
      });
      console.log('      ', JSON.stringify(r));
      t.ok(r.swing > 0.8 && r.bounce > 1.5, 'dörtnalda el sallanır ve sıçrar', r);
      t.ok(r.fwd > r.back + 2, 'ani duruşta öne savrulur', r);
      t.ok(r.hız < 8 && Math.abs(r.end - r.rest) < 2.5, 'durunca eski yerine sarkıp durulur', r);
      t.ok(r.pen < 1.6 && r.str < 0.3, 'dörtnalda da atın içine girmez, kopmaz', r);
    });
    await t.step('Geyik sağrıda karın üstü yatar: ön ve arka bacakları iki yana, başı aşağı sarkar', async () => {
      const r = await p.evaluate(() => ['deer', 'wolf', 'cougar', 'boar', 'fox', 'elk', 'pronghorn', 'coyote'].map(ty => {
        const W = RC.horse(RC.ani(ty)); W.run(1.2, 0, false); const n = { ty, ense: W.at(0), burun: W.at(2), kuyruk: W.at(5), ön: W.at(8), arka: W.at(14), hız: W.speed() };
        W.run(1.5, (t) => Math.min(165, t * 200), true); W.run(1, 0, false);
        return Object.assign(n, { pen: +W.pen.toFixed(2), str: +W.str.toFixed(3), nan: [...W.B].some(v => !Number.isFinite(v)) });
      }));
      console.log('      ' + r.map(q => JSON.stringify(q)).join('\n      '));
      t.ok(r.every(q => !q.nan && q.hız < 8), 'durulur', r);
      t.ok(r.every(q => Math.sign(q.ön[2]) === -Math.sign(q.arka[2])), 'ön ve arka bacaklar iki yanda', r);
      t.ok(r.every(q => q.ön[1] < q.ense[1] - 2 && q.arka[1] < q.ense[1] - 2 && q.burun[1] < q.ense[1]), 'bacaklar ve baş aşağıda', r);
      t.ok(r.every(q => q.pen < 1.6 && q.str < 0.3), 'atın içine girmez, kopmaz', r);
    });
    await t.step('Bağlı ve ayık kişi çırpınır, elleri ve ayakları bağlı kalır; ceset kıpırdamaz', async () => {
      const r = await p.evaluate(() => [true, false].map(live => {
        const W = RC.horse(RC.npc(live), { live }); W.run(1, 0, false); let m = 0, tie = 0;
        for (let i = 0; i < 480; i++) { W.step(1 / 60, 0, false); m = Math.max(m, W.speed()); const a = W.at(7), b = W.at(8), c = W.at(13), d = W.at(14); tie = Math.max(tie, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2])); }
        return { live, m, tie: +tie.toFixed(2) };
      }));
      t.ok(r[0].m > 40 && r[0].tie < 3 && r[1].m < 8, 'yalnız ayık olan çırpınır', r);
    });
    await t.step('Omuzdan ata konunca bir anda ışınlanmaz, savrularak geçer', async () => {
      const r = await p.evaluate(() => {
        const e = RC.npc(), W = RC.horse(e), out = []; W.run(0.5, 0, false);
        const L = W.L, y0 = L.p[1]; for (let i = 0; i < L.p.length; i += 3) { L.p[i] += 24; L.p[i + 1] -= 8; } L.by = 'omuz'; L.M = null;
        for (let i = 0; i < 45; i++) { W.step(1 / 60, 0, false); if (i % 5 === 0) out.push(W.at(0)[0]); }
        return { same: W.L === L, out, d: +(L.p[1] - y0).toFixed(2) };
      });
      console.log('      ', JSON.stringify(r));
      t.ok(r.same && r.out[0] > 12 && r.out[2] < r.out[0] && Math.abs(r.out[8] + 6.5) < 1.2 && Math.abs(r.d) < 1, 'kalça yarım saniyede yerine varır', r);
    });
    await t.step('Bir kare için maliyeti küçük (atta dört, omuzda bir beden)', async () => {
      const ms = await p.evaluate(() => {
        const L = ['npc', 'npc', 'deer', 'wolf', 'npc'].map(k => { const e = k === 'npc' ? RC.npc() : RC.ani(k), W = RC.horse(e); W.run(0.2, 100, true); return W; });
        const t0 = performance.now(); for (let i = 0; i < 120; i++) for (const W of L) W.step(1 / 60, 100, true); return (performance.now() - t0) / 120;
      });
      console.log('       beş beden', ms.toFixed(3), 'ms/kare');
      t.ok(ms < 3, 'beş bedenin fiziği 3 ms altında (yazılım tarayıcısında)', ms);
    });
    await t.step('Oyunda: omuza alınan, ata konan ve at ölünce düşen beden kesintisiz bez bebek', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, h = G.horse, W = G.world, o = {}, s = TH.openSpot(undefined, undefined, 60) || [P.x, P.y];
        TH.goto(s[0], s[1]); TH.clearNpcs(); P.ang = 0; h.dead = false; h.load = []; h.x = P.x + 8; h.y = P.y - 26; h.ang = 0; h.hitch = 1; h.state = 'idle'; h.t = 1e9; D3.state.la = null; G.cam.x = P.x; G.cam.y = P.y;
        const load = () => D3.state.loads.find(l => l.limp);
        const n = new NPC(P.x + 10, P.y, 'bandit', {}); n.dead = true; n.hp = 0; n.state = 'dead'; n.looted = true; G.addEnt(n); FR(3);
        G.pickUp(n); FR(20); const a = load(); o.lift = !!a && a.by === P; FR(40); const b = load(); o.shoulder = !!b && b.limp === a.limp && +b.limp.p[1].toFixed(1);
        G.horse = h; G.stowOnHorse(h); FR(2); const c = load(); o.same = !!c && c.limp === b.limp && c.by === h; FR(45); const d = load(); o.horse = +(d.limp.p[1] - G.floorZ(h.x, h.y)).toFixed(1); o.head = +(d.limp.p[7] - d.limp.p[1]).toFixed(1);
        for (const ty of ['deer', 'rabbit', 'turkey', 'snake']) { const q = new Animal(0, 0, ty); q.dead = true; q.state = 'dead'; h.load.push(q); }
        FR(3); o.all = D3.state.loads.filter(l => l.limp).length; h.load.length = 1;
        h.hurt(9999); FR(2); o.rag = !!n._rag; o.high = n._rag && +(n._rag.p[1] - G.floorZ(n.x, n.y)).toFixed(1); FR(70); o.low = n._rag && +(n._rag.p[1] - G.floorZ(n.x, n.y)).toFixed(1); o.inWorld = G.ents.includes(n); o.err = D3.state.err;
        return o;
      });
      console.log('      ', JSON.stringify(r));
      t.ok(r.lift && r.shoulder > 16 && r.same, 'yerden omuza, omuzdan ata aynı beden', r);
      t.ok(r.horse > 24 && r.head < -4 && r.all === 5, 'sağrıda, başı aşağıda; geyik, tavşan, hindi ve yılan da', r);
      t.ok(r.inWorld && r.rag && r.high > 10 && r.low < 5, 'at ölünce sağrıdan yere yığılır', r);
    });
    await t.step('Yüksek arazide omuzdan indirilen ceset ve leş ayağının dibine düşer; yeniden alınır, arabaya yüklenir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, W = G.world; let s = null, sd = 7; const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
        for (let k = 0; k < 60000 && !s; k++) {
          const x = 300 + R() * (WW * 16 - 600), y = 300 + R() * (WH * 16 - 600);
          if (![T.GRASS, T.DRY, T.DESERT].includes(W.tileAtPx(x, y)) || W.groundZ(x, y) < 60 || Math.abs(W.gradeAt(x, y, 0)) > 0.06 || Math.abs(W.gradeAt(x, y, Math.PI / 2)) > 0.06) continue;
          s = [x, y]; for (let a = 0; a < 6.2; a += 0.7) for (const d of [30, 60, 90]) if (W.blocked(x + Math.cos(a) * d, y + Math.sin(a) * d, 10)) s = null;
        }
        if (!s) return { yok: true };
        G.horse.load = []; TH.goto(s[0], s[1]); TH.clearNpcs(); P.carry = null; D3.state.la = null; G.cam.x = P.x; G.cam.y = P.y; const F = (n) => FR(n, 1 / 30); F(3);
        const w = new Wagon(null, 0, 1, true, { x: P.x + 60, y: P.y + 40, ang: 0 }); w.driver = null; w.owner = 'player'; G.addEnt(w);
        const out = { h: Math.round(W.groundZ(s[0], s[1])) };
        for (const [ad, e] of [['ceset', RC.npc()], ['geyik', RC.ani('deer')]]) {
          P.x = s[0]; P.y = s[1]; e.hp = 0; e.looted = true; e.x = P.x + 10; e.y = P.y; G.ents.push(e); F(4); G.pickUp(e); F(20); G.dropCarry();
          let mx = -1e9; const gz = W.groundZ(P.x, P.y);
          for (let i = 0; i < 20; i++) { F(1); if (e._rag) mx = Math.max(mx, (e._rag.rest ? e._rag.rest[13] : e._rag.p[1]) - gz); else mx = Math.max(mx, 0); }
          const q = out[ad] = { mx: +mx.toFixed(1), d: Math.round(dist(e.x, e.y, P.x, P.y)), var: G.ents.includes(e) };
          G.pickUp(e); F(8); q.omuz = P.carry === e;
          P.x = w.bx - Math.cos(w.bang) * 34; P.y = w.by - Math.sin(w.bang) * 34; P.ang = w.bang; F(1);
          q.yukle = TH.act(/Arabaya Yükle/); F(1); q.arabada = w.load.includes(e) && !P.carry;
        }
        w.remove = true; return out;
      });
      console.log('      ', JSON.stringify(r));
      for (const k of ['ceset', 'geyik']) t.ok(!r.yok && Math.abs(r[k].mx) < 45 && r[k].d < 40 && r[k].var && r[k].omuz && r[k].yukle && r[k].arabada, k + ' ayağının dibinde, yeniden alınıp yüklendi', r);
    });
  },
};
