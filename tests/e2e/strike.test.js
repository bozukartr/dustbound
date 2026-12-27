'use strict';
/* Yakın dövüş hareketleri (js/strike.js): zincirlenen yumruklar, bıçak, dipçik; gard, yumuşak geçiş, kavgacı kasabalılar */
module.exports = {
  name: 'Yakın dövüş hareketleri',
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; G.settings.gfx = 2; G.applySettings(); for (const e of G.ents) if (e !== G.horse) e.remove = true; window.__u = G.update.bind(G); G.update = () => {}; window.STEP = (n, f) => { for (let i = 0; i < n; i++) { __u(1 / 60); if (f && f(i)) return i; } return n; }; STEP(3); });

    await t.step('yumruklar zincirlenir: sol, sağ, kroşe, aparkat; ara verince başa döner', async () => {
      const r = await p.evaluate(() => { const P = G.player, out = []; P.weapon = 'fists'; for (let i = 0; i < 4; i++) { P.melee(); out.push(P._stk.k); STEP(30, () => { Strike.sample(P, G.t); }); } STEP(180, () => { Strike.sample(P, G.t); }); const idle = Strike.sample(P, G.t); P.melee(); return { out, idle, again: P._stk.k }; });
      t.eq(r.out.join(), 'jab,cross,hook,upper', 'sıra'); t.ok(r.idle === null, 'dövüş bitince kollar iner', r); t.eq(r.again, 'jab', 'baştan başlar');
    });

    await t.step('silaha göre hareket: bıçak, meşale, dipçik, kabza', async () => {
      const r = await p.evaluate(() => { const P = G.player, o = {}; for (const [w, b] of [['knife'], ['torch'], ['repeater', 1], ['cattleman', 1]]) { P._stk = null; P.weapon = w; P.melee(!!b); o[w] = P._stk.k; STEP(40); } P._stk = null; return o; });
      t.eq(JSON.stringify(r), JSON.stringify({ knife: 'slash', torch: 'club', repeater: 'butt', cattleman: 'whip' }), 'hareketler');
    });

    await t.step('her vuruş öne uzanır, el sıçramadan yol alır, garda döner', async () => {
      const r = await p.evaluate(() => {
        const out = []; for (const kind in Strike.CHAIN) for (const k of Strike.CHAIN[kind]) {
          const e = { id: 3, _stk: { kind, i: 0, k, t0: 0, w: 1, t1: 0, v: null, from: null, gd: 9 } }; let far = 0, jump = 0, L = null, bad = 0;
          for (let u = 0; u < Strike.M[k].T + 0.1; u += 1 / 60) { const q = Strike.sample(e, u), v = [...q.right, ...q.left]; if (v.some(x => !Number.isFinite(x))) bad++; far = Math.max(far, q.right[0], q.left[0]); if (L) jump = Math.max(jump, Math.hypot(v[0] - L[0], v[1] - L[1], v[2] - L[2]), Math.hypot(v[3] - L[3], v[4] - L[4], v[5] - L[5])); L = v; }
          out.push({ k, far: +far.toFixed(1), jump: +jump.toFixed(1), bad });
        }
        return out;
      });
      for (const q of r) t.ok(!q.bad && q.far > 7 && q.jump < 4.6, 'yol', q);
    });

    await t.step('yumruk yalnız canlıları iter: demir kapı, kan lekesi, sandık, araba yerinde kalır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player; P._stk = null; P.weapon = 'fists'; P.ang = 0; for (const e of G.ents) if (e !== P && e !== G.horse) e.remove = true; STEP(2);
        const th = ['jaildoor', 'blood', 'crate', 'fire'].map((ty, i) => { const e = new Prop(P.x + 7, P.y + i - 2, ty); e.update = () => {}; G.ents.push(e); return e; }), at = th.map(e => [e.x, e.y]);
        const n = new NPC(P.x + 11, P.y, 'traveler', {}); n.update = () => {}; G.ents.push(n); const x0 = n.x, hp = n.hp; P.melee(); const r = { still: th.every((e, i) => e.x === at[i][0] && e.y === at[i][1]), push: n.x - x0, hurt: n.hp < hp };
        const w = Wagon.owned(P.x + 14, P.y, 0); G.ents.push(w); n.remove = true; STEP(1); const wx = w.x; P.x = w.x - 10; P.y = w.y; P.melee(); r.wagon = w.x - wx; for (const e of th) e.remove = true; w.remove = true; STEP(2); return r;
      });
      t.ok(r.still && r.hurt && r.push > 1 && r.wagon === 0, 'yalnız kişi itildi', r);
    });

    await t.step('kavga eden iki kasabalı gard alır, kol boyu durur, yumruk sallar', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, a = new NPC(P.x + 60, P.y, 'traveler', {}), b = new NPC(P.x + 68, P.y, 'traveler', {}); a.update = b.update = () => {}; G.addEnt(a); G.addEnt(b); const S = {}, K = new Set(); let g = 0, n = 0, w = null;
        STEP(500, () => { w = G.npcBout(a, b, 1 / 60, S); if (a._stk) { n++; if (a._stk.k) K.add(a._stk.k); if (!a._stk.k) g++; } if (b._stk && b._stk.k) K.add(b._stk.k); return !!w; }); return { w, K: [...K], g, d: Math.round(dist(a.x, a.y, b.x, b.y)) };
      });
      t.ok(r.K.length >= 2 && r.g > 0, 'yumruklar ve gard', r); t.ok(r.d >= 11, 'kol boyu ara', r);
    });
  },
};
