'use strict';
/* Binicilik (js/rider.js): atta yürüyüş biçimine göre oturuş, üzengide kalan ayaklar, dizgin, biniş ve iniş, ürken at,
   araba sürücüsü, otomobilde geri bakış, kıça dönük kürekçi, camdan sarkan makinist. */
module.exports = {
  name: 'Bineklerin üstünde: at, araba, otomobil, kayık, tren',
  timeout: 400000,
  async run(t) {
    const p = await t.newGame({ gfx: 2, init: () => { window.__d3Soft = true; } });
    await p.evaluate(() => {
      G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings(); UI.closeAll(); G.godMode = true; G.eventT = G.travelT = G.trafficT = 1e9;
      const { M4 } = D3;
      window.RT = {
        // sabit hızda giden at: iz (mv sabit, evre ilerler)
        gait: (mv, phase = 0, x = {}) => Rider.track({ t: 1, mv, phase, turn: 0, pivot: 0, ...x }),
        // duruşu iskelete dök: ayak bilekleri ve eyerin çerçevesindeki yerleri (kök eyerde)
        bones(p, at = Rider.SEAT) { const B = new Float32Array(16 * 32); D3.skelPose(D3.LIVE_SK, p, M4.translate(...at), B); return B; },
        ankle(p, s, at) { const v = D3.LIVE_SK.piv[s < 0 ? 12 : 13]; return M4.xform(this.bones(p, at).subarray(16 * (s < 0 ? 9 : 11), 16 * (s < 0 ? 9 : 11) + 16), v); },
        d: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
        finite: (p) => Object.keys(p).filter(k => /^\d+$/.test(k)).every(k => p[k].every(Number.isFinite)),
      };
    });

    await t.step('adım, tırıs, dörtnal ve frende ayaklar üzengide; oturuş yürüyüşe göre değişir', async () => {
      const r = await p.evaluate(() => {
        const o = {}, seat = (mv, x) => { let far = 0, lo = 9, hi = -9, lean = 0, ok = true; for (let k = 0; k < 24; k++) { const q = Rider.ride(2 + k / 30, RT.gait(mv, k * Math.PI / 6, x), { ph: 1, id: 3, hero: true }); Rider.feet(q); ok = ok && RT.finite(q); for (const s of [-1, 1]) { const a = RT.ankle(q, s), f = q.foot; far = Math.max(far, RT.d(a, [f[0], f[1], s * f[2]])); } lo = Math.min(lo, q.t[1][1]); hi = Math.max(hi, q.t[1][1]); lean += q[2][2] / 24; } return { far: +far.toFixed(3), lo, hi, lean, ok }; };
        o.idle = seat(0); o.walk = seat(0.55); o.trot = seat(1.2); o.gallop = seat(2.7);
        const g = RT.gait(2, 0), b = Rider.ride(2, Object.assign(RT.gait(2, 0), { br: 1 }), { ph: 1, id: 3, hero: true }), bx = b.H.left[0], n = Rider.ride(2, g, { ph: 1, id: 3, hero: true });
        o.brake = [b[2][2] - n[2][2], b.foot[0] - n.foot[0], bx - n.H.left[0]];
        const L = Rider.ride(2, RT.gait(2, 0, { turn: 1 }), { ph: 1, id: 3, hero: true }), R = Rider.ride(2, RT.gait(2, 0, { turn: -1 }), { ph: 1, id: 3, hero: true });
        o.turn = [L[2][0], R[2][0], L[3][1], R[3][1]];
        const up = Rider.ride(2, RT.gait(0), { ph: 1, id: 3, rear: 1 }); o.rear = up[2][2];
        return o;
      });
      for (const k of ['idle', 'walk', 'trot', 'gallop']) t.ok(r[k].ok && r[k].far < 0.35, k + ': iki ayak da üzengide', r[k]);
      t.ok(r.trot.hi - r.trot.lo > 0.8 && r.walk.hi - r.walk.lo < 0.3, 'tırısta kalkıp oturur, adımda oturur', r);
      t.ok(r.gallop.lo > 0.3 && r.gallop.lean < -0.35 && r.walk.lean > -0.15, 'dörtnalda eyerden kalkık ve öne yatık', r);
      t.ok(r.brake[0] > 0.2 && r.brake[1] > 1 && r.brake[2] < -1, 'frende geriye yaslanır, ayaklar önde, dizgin geride', r.brake);
      t.ok(r.turn[0] > 0.05 && r.turn[1] < -0.05 && r.turn[2] < -0.1 && r.turn[3] > 0.1, 'dönüşte içe yatar ve dönüşe bakar', r.turn);
      t.ok(r.rear < -0.45, 'şahlanınca boyna kapanır', r.rear);
    });

    await t.step('ivme izi: fren ve dörtnala kalkış ayrı ayrı tanınır', async () => {
      const r = await p.evaluate(() => {
        const m = { t: 0, mv: 0.4, phase: 0, turn: 0, pivot: 0 }; Rider.track(m); let kick = 0, ac = 0, br = 0;
        for (let i = 1; i <= 60; i++) { m.t = i / 60; m.mv = Math.min(2.7, 0.4 + i / 60 * 3); Rider.track(m); kick = Math.max(kick, m.kk); ac = Math.max(ac, m.ac); }
        for (let i = 61; i <= 120; i++) { m.t = i / 60; Rider.track(m); } const calm = [m.br, m.ac];
        for (let i = 121; i <= 160; i++) { m.t = i / 60; m.mv = Math.max(0, m.mv - 0.08); Rider.track(m); br = Math.max(br, m.br); }
        return { kick, ac, br, calm };
      });
      t.ok(r.ac > 0.5 && r.kick > 0.5 && r.br > 0.6 && r.calm[0] < 0.05 && r.calm[1] < 0.05, 'hızlanma, topuk ve fren', r);
    });

    await t.step('biniş: yakındaki ayak üzengiye basar, gövde kesintisiz eyere geçer; iniş tersinden', async () => {
      const r = await p.evaluate(() => {
        const out = {};
        for (const side of [-1, 1]) {
          const ground = [0.4, 0, side * 12.5], R0 = Rider.ride(2, RT.gait(0), { ph: 1, id: 3 }); let jump = 0, last = null, st = 0, ok = true, head = 0;
          for (let i = 0; i <= 60; i++) { const k = i / 60, q = Rider.mount(2, 1, k, side, ground, R0); ok = ok && RT.finite(q.p); if (last) jump = Math.max(jump, RT.d(last, q.at)); last = q.at; if (k > 0.45) st = Math.max(st, RT.d(RT.ankle(q.p, side, q.at), [Rider.STIRRUP[0], Rider.STIRRUP[1], side * Rider.STIRRUP[2]])); }
          const a = Rider.mount(2, 1, 0, side, ground, R0), z = Rider.mount(2, 1, 1, side, ground, R0);
          out[side] = { ok, jump, st, start: RT.d(a.at, ground), end: RT.d(z.at, Rider.SEAT) };
        }
        return out;
      });
      for (const s of [-1, 1]) t.ok(r[s].ok && r[s].jump < 2.2 && r[s].st < 1.2 && r[s].start < 0.01 && r[s].end < 0.01, (s < 0 ? 'soldan' : 'sağdan') + ' biniş', r[s]);
    });

    await t.step('dünyada: at sürerken dizgin elden gem halkasına uzanır; silah sesinde at ürker, toynakları yerinde kalır', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player, s = TH.openSpot(undefined, undefined, 150) || TH.openSpot(); TH.goto(s[0], s[1]); TH.clearNpcs();
        if (!G.horse) { const h = new Horse(P.x, P.y, 'mustang', { owner: 'player', saddle: true }); G.addEnt(h); G.horse = h; }
        const h = G.horse; h.x = P.x; h.y = P.y; h.ang = 0; h.spd = 0; P.mount(h, true); P.mountAnim = null; P.ang = 0;
        const wait = (n) => new Promise(ok => { const f = () => n-- > 0 ? requestAnimationFrame(f) : ok(); f(); });
        await wait(30);
        const W = G.world, ox = D3.state.straps.map(q => ({ a: q.a, b: q.b, n: q.n })), near = ox.filter(q => q.n === 3);
        const g = W.groundZ(h.x, h.y), hand = near[0] && near[0].a, bit = near[1] && near[1].b, len = near[1] && Math.hypot(bit[0] - hand[0], bit[2] - hand[2]);
        const HP = D3.HPOSE, m = { mv: 0, pivot: 0, t: 1, phase: 0, turn: 0 }, B0 = new Float32Array(16 * 32), B1 = new Float32Array(16 * 32), id = D3.M4.ident();
        D3.skelPose(D3.HORSE_SK, HP.motion({ ...m }, 1, 0, {}), id, B0); D3.skelPose(D3.HORSE_SK, HP.motion({ ...m, sh: 1, sd: 1 }, 1, 0, {}), id, B1);
        const body = Math.hypot(B1[16 + 12] - B0[16 + 12], B1[16 + 13] - B0[16 + 13], B1[16 + 14] - B0[16 + 14]);
        const before = Reflex.shy(h); Reflex.shyAt(h.x + 60, h.y + 20, 260); const t0 = G.t; let peak = 0; while (G.t - t0 < 0.7) { await wait(1); const q = Reflex.shy(h); if (q) peak = Math.max(peak, q.k); }
        return { err: D3.state.err || null, n: near.length, hand: hand && [hand[1] - g, len], body, before, peak };
      });
      t.ok(!r.err && r.n >= 4 && r.hand[0] > 24 && r.hand[0] < 38 && r.hand[1] > 9 && r.hand[1] < 24, 'dizgin çizilir', r);
      t.ok(!r.before && r.peak > 0.15 && r.body > 0.5, 'at ürker, gövdesi kaçar', r);
    });

    await t.step('araba sürücüsü dizgini şaklatır, frende geriye yaslanır; geri giden sürücü omzunun üstünden bakar', async () => {
      const r = await p.evaluate(() => {
        const w = { mv: 0, bang: 0, phase: 0 }, pose = () => D3.POSE.coach(1, 0, 0); let fl = 0, lift = 0, back = 0, ok = true; const base = pose()[2][2];
        for (let i = 0; i < 240; i++) { const T = i / 60; w.mv = Math.min(1.3, T * 1.3); w.phase += 0.1; const q = pose(), D = Rider.coach(q, w, T, 0, true); fl = Math.max(fl, D.wave); lift = Math.max(lift, D.l[1]); ok = ok && RT.finite(q) && D.l.every(Number.isFinite); }
        for (let i = 240; i < 290; i++) { w.mv = Math.max(0, w.mv - 0.05); const q = pose(); Rider.coach(q, w, i / 60, 0, true); back = Math.max(back, q[2][2] - base); }
        const car = { back: true }, d = D3.POSE.drive(1, 0), y0 = d[3][1]; let k = 0; for (let i = 0; i < 60; i++) k = Rider.motor(D3.POSE.drive(1, 0), car, i / 60); const q = D3.POSE.drive(1, 0); Rider.motor(q, car, 1);
        return { ok, fl, lift, back, k, look: q[3][1] - y0 };
      });
      t.ok(r.ok && r.fl > 0.8 && r.lift > 11 && r.back > 0.15, 'şaklatma ve fren', r);
      t.ok(r.k > 0.95 && r.look < -0.7, 'geri bakış', r);
    });

    await t.step('kayıkta: çekişte kürek suda, dönüşte havada; kürekçi öne uzanıp geriye yaslanır', async () => {
      const r = await p.evaluate(() => {
        const n = 48, S = [], L = []; for (let i = 0; i < n; i++) { const ph = i / n * Math.PI * 2; S.push(Rider.stroke(ph)); L.push(Rider.row(1, ph, 0, 1)[2][2]); }
        const pull = S.filter(s => s.pull), back = S.filter(s => !s.pull);
        return { wet: pull.filter(s => s.dip > 0.9).length / pull.length, dry: back.every(s => s.dip === 0), lo: Math.min(...L), hi: Math.max(...L), wrap: Math.abs(Rider.stroke(-0.001).u - Rider.stroke(0.001).u) };
      });
      t.ok(r.wet > 0.6 && r.dry && r.lo < -0.4 && r.hi > 0.2 && r.wrap < 0.02, 'çekiş', r);
    });

    await t.step('tren: yakındaki lokomotifin camında makinist; uzaktakinde yok', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player, tr = G.trains[0], wait = (n) => new Promise(ok => { const f = () => n-- > 0 ? requestAnimationFrame(f) : ok(); f(); });
        if (P.riding) { P.riding.rider = null; P.riding = null; P.mountAnim = null; }
        tr.wait = 0; const st = tr.line.stops[1] || tr.line.stops[0]; tr.s = Math.max(200, st.d - 700); tr.dir = 1; tr.spd = 5; await wait(2);
        const q = tr.pos[0]; P.x = q[0]; P.y = q[1] + 60; await wait(40);
        const near = D3.state.crewSide && D3.state.crewSide.has(tr); P.x += 4000; await wait(10);
        const e = Rider.engineer(1, 3, 1, 0, 1), w = Rider.engineer(1, 3, 1, 1, 1);
        return { near, err: D3.state.err || null, ok: RT.finite(e) && RT.finite(w), rope: w[4][2] - e[4][2], lean: e[2][0] };
      });
      t.ok(r.near && !r.err && r.ok && r.lean > 0.3, 'makinist', r);
    });
  },
};
