/* Yere yakın işlerin duruşları (js/lowpose.js): dua, saygı, zar, kilit, sürünme. Eller işin üstünde, dizler yerde; kimse kollarını havaya kaldırmaz */
module.exports = {
  name: 'Yerdeki duruşlar', timeout: 90000,
  async run(t) {
    const p = await t.newGame({ gfx: 0 });
    await p.evaluate(() => {
      UI.closeAll(); UI.fade = f => f(); G.wlTick = () => {}; G.ncTick = () => {}; const P = G.player, U = G.update.bind(G);
      window.up = (n, f) => { for (let i = 0; i < n; i++) { P.hunger = P.thirst = P.energy = 90; U(0.05); if (f && f()) return i; } return n; };
      window.bodyOf = (L, time, ph) => {   // iskeletin dünyadaki yeri: eller, dizler, bilekler, baş (kök yerde, +x ileri)
        const M4 = D3.M4, o = LowPose.make(L, time, ph), I = M4.ident(), B = new Float32Array(24 * 16), at = (b, v) => M4.xform(B.subarray(b * 16, b * 16 + 16), v);
        D3.skelPose(D3.LIVE_SK, o.p, I, B); D3.contactHands(o.p, B, o.f === 'chest' ? B.subarray(32, 48) : I, 1, null, o.h); D3.skelPose(D3.LIVE_SK, o.p, I, B);
        return { hl: at(5, [0.6, 9.25, -4.55]), hr: at(7, [0.6, 9.25, 4.55]), kl: at(8, [0.25, 5.2, -1.8]), kr: at(10, [0.25, 5.2, 1.8]), al: at(9, [0.05, 1.05, -1.85]), ar: at(11, [0.05, 1.05, 1.85]), head: at(3, [0, 21, 0]), hip: at(1, [0, 9.4, 0]), sh: at(2, [0, 16.9, 0]) };
      };
    });
    await t.step('dizler yerde, gövde öne eğik, iki el birden havaya kalkmaz', async () => {
      const r = await p.evaluate(() => {
        const bad = [], see = {}; const D = { t: 0, i: 3, sum: [9, 14], f: [6, 1], d: [[0, 0], [1, 0]], x: 0, y: 0, ang: 0, r: 4 };
        for (const k of LowPose.KINDS) if (k !== 'roll' && k !== 'light') for (const v of [0, 1]) for (const side of k === 'dice' ? [0, 1] : [0]) for (let s = 0; s < (k === 'dice' ? 14 : 6); s += 0.1) {
          D.t = s; const b = bodyOf({ k, t: s, v, side, D, dd: 8, w: s * 5 }, s, 0.7), say = (n, x) => bad.push([k, v, side, +s.toFixed(1), n, +x.toFixed(2)]);
          if (Math.min(b.hl[1], b.hr[1]) > b.sh[1] + 0.8) say('iki el havada', b.hl[1]); if (b.sh[0] < b.hip[0]) say('geriye yatık', b.sh[0] - b.hip[0]);
          for (const n of ['kl', 'kr', 'al', 'ar', 'hl', 'hr']) if (b[n][1] < 0.1) say(n + ' yerin altında', b[n][1]); if (Math.min(b.kl[1], b.kr[1]) > (k === 'dice' ? 8.2 : 2.2)) say('diz havada', b.kl[1]);
          if (b.head[1] > 17.5) say('ayakta', b.head[1]); if (k === 'pray' && s > 3.2) see.pray = [Math.hypot(b.hl[0] - b.hr[0], b.hl[1] - b.hr[1], b.hl[2] - b.hr[2]), b.head[1] - b.hr[1], b.hr[0] - b.sh[0]];
        }
        return { bad: bad.slice(0, 6), n: bad.length, see };
      });
      t.ok(r.n === 0, 'duruş kusuru', r); t.ok(r.see.pray[0] < 1.6 && r.see.pray[1] > 0 && r.see.pray[2] > 1, 'eller çenenin altında kavuşuk', r.see);
    });
    await t.step('yanarken yere kapanır, bir yana tam tur yuvarlanır, yüzüstü biter; gövde yere gömülmez; öbür yana geri döner', async () => {
      const r = await p.evaluate(() => {
        const M4 = D3.M4, q = LowPose.ROLL, at = (B, b, v) => M4.xform(B.subarray(b * 16, b * 16 + 16), v), o = { lo: 9, hi: 0, face: [], a: [], start: 0 };
        for (const sd of [1, -1]) for (let s = 0; s <= q.AT + q.T * 2; s += 0.05) { const m = { kneel: Math.min(1, s / LOW.LAY) }, L = { k: 'roll', t: s, sd }, P = LowPose.make(L, s, 0.4, m), B = new Float32Array(24 * 16); D3.skelPose(D3.LIVE_SK, P.p, LowPose.layRoot(P), B); if (s < 0.02) o.start = P.w; if (s < q.AT + 0.12) continue; for (const [b, v] of [[3, [0, 21, 0]], [1, [0, 9.4, 0]], [2, [0, 16.9, 0]], [2, [0, 16, 4]], [2, [0, 16, -4]]]) { const y = at(B, b, v)[1]; o.lo = Math.min(o.lo, y); o.hi = Math.max(o.hi, y); } if (sd > 0) { const f = at(B, 2, [3, 15, 0])[1] - at(B, 2, [-3, 15, 0])[1]; o.face.push(+f.toFixed(1)); } }
        o.a = [LowPose.rollA(q.AT), LowPose.rollA(q.AT + q.T), LowPose.rollA(q.AT + q.T * 2)].map(v => +v.toFixed(3)); o.turn = [Math.min(...o.face), Math.max(...o.face)]; const e = { x: 0, y: 0, move(x, y) { this.x += x; this.y += y; } }, L = { t: 0 }; let far = 0; for (let s = 0; s <= q.AT + q.T * 2; s += 1 / 60) { L.t = s; LowPose.rollMove(e, L, 1, 0); far = Math.max(far, Math.abs(e.y)); } o.far = +far.toFixed(1); o.back = Math.abs(e.y) < 1.5 && Math.abs(e.x) < 0.01; return o;
      });
      t.ok(r.start === 0 && r.lo > -0.3 && r.hi < 9.5, 'yerde, gömülmeden', r); t.ok(r.a[0] === 0 && Math.abs(r.a[1] - 2 * Math.PI) < 0.01 && Math.abs(r.a[2]) < 0.01 && r.turn[0] < -4 && r.turn[1] > 4, 'tam tur: yüzüstü ve sırtüstü', r); t.ok(r.far > 15 && r.far < 24 && r.back, 'yana gider, geri döner', r);
    });
    await t.step('çağrı kesilince doğrulur, kalkmadan yürümez', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, e = new NPC(P.x + 40, P.y, 'town', { name: 'Dua Eden' }); e.keep = true; G.addEnt(e); let on = true; const S = G.ncNpc; e.nc = { r: 'x' }; G.ncNpc = function (a, dt, d) { if (a !== e) return S.call(this, a, dt, d); if (!on) { a.x += dt * 20; a.mv = 0.5; return true; } LowPose.hold(a, 'pray'); a.mv = 0; return true; };
        up(20); const a = e.low && e.low.k, T = e.low.t; on = false; let x = null, still = 0; const x0 = e.x; up(20, () => { if (e.low) return false; if (x === null) x = e.x; if (e.x === x) still++; return e.x !== x; }); const out = { a, T, still, gone: !e.low, slip: x - x0, walk: e.x > x }; G.ncNpc = S; e.remove = true; return out;
      });
      t.eq(r.a, 'pray', 'diz çökmüş', r); t.ok(r.T > 0.8 && r.gone && r.walk && r.still >= 6 && r.still <= 12 && r.slip <= 1.01, 'önce doğrulur sonra yürür', r);
    });
    await t.step('zar: sırayla atarlar, zar karşıdakinin önüne düşer, toplamı büyük olan kazanır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, L = G.world.towns.find(x => !x.ghost); P.x = L.cx; P.y = L.cy + 20; G.clock = (Math.floor(G.clock / 1440) + 1) * 1440 + 10 * 60; up(60); const F = G.ents.filter(e => G.wlFree(e) && !G.isKid(e) && dist2(e.x, e.y, P.x, P.y) < 500 * 500), a = F[0], b = F[1]; if (!b) return { no: F.length };
        b.x = a.x + 40; b.y = a.y; for (const o of G.ents) if (o.kind === 'npc' && o !== a && o !== b) o.remove = true; P.x = a.x + 20; P.y = a.y + 60; const ok = G.wlStart(a, 'dice', { d: b }), rolls = [], who = []; let last = -1, D = null, both = 0, m = 0, mm = null;
        const n = up(700, () => { if (!a.wl) return true; D = a.wl.D || D; if (!D) return false; if (a.low && b.low && a.low.k === 'dice' && b.low.k === 'dice') both++; if (D.i !== last) { last = D.i; const T = LowPose.turn(D), to = T.who ? a : b, x = (D.d[0][0] + D.d[1][0]) / 2, y = (D.d[0][1] + D.d[1][1]) / 2; rolls.push(+dist(to.x, to.y, x, y).toFixed(1)); who.push(T.who); mm = [G.wilPurse(a.res), G.wilPurse(b.res)]; } return false; });
        const w = D.sum[0] >= D.sum[1] ? 0 : 1, now = [G.wilPurse(a.res), G.wilPurse(b.res)]; up(12); return { ok, n, both, rolls, who, sum: D.sum, win: now[w] >= mm[w] && now[1 - w] <= mm[1 - w], up: !a.low && !b.low };
      });
      t.ok(r.ok && r.both > 200, 'ikisi de çömelir', r); t.eq(r.who, [0, 1, 0, 1], 'sıra', r); t.ok(r.rolls.every(x => x > 5 && x < 13), 'zar sıradakinin önünde', r); t.ok(r.win && r.up, 'kazanan ve kalkış', r);
    });
    await t.step('ızgara: çömelip demiri çeker, ayağa kalkmadan sürünüp öte yana geçer', async () => {
      const r = await p.evaluate(() => {
        const e = new NPC(300, 300, 'town', { name: 'Kaçan' }), w = { tm: 0 }, K = []; let done = false, n = 0; while (!done && n++ < 200) { w.tm += 0.05; if (e.low) LowPose.tick(e, 0.05); done = LowPose.crawl(e, w, 304, 296, 260, 0.05, false); const k = e.low && e.low.k; if (K[K.length - 1] !== k) K.push(k); }
        const C = G.cmp.prison, P = G.player; P.x = C.gx; P.y = C.gy + 120; if (G.horse) { G.horse.x = P.x + 60; G.horse.y = P.y; } up(20); const h = G.ents.filter(o => o.type === 'cmphole');
        return { K, x: e.x, y: Math.round(e.y), sec: n * 0.05, hole: h.length, at: h[0] && Math.abs(h[0].x - ((C.X + C.D.loose[0]) * TS + 8)) };
      });
      t.eq(r.K, ['lock', 'crawl'], 'arada kalkmaz', r); t.ok(r.x === 304 && r.y === 260 && r.sec < 4, 'öte yanda', r); t.ok(r.hole === 1 && r.at < 1, 'duvarda açıklık görünür', r);
    });
  },
};
