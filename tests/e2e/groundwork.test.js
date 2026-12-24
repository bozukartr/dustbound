'use strict';
/* Yere bırakılan fener ve gömme (js/groundwork.js): L'ye kısa basınca fener yanar ve söner, basılı tutunca yere konur; yanan
   fener yerde de yanar, yanarken geri alınır, bırakıldığı katta ve kayıtta kalır. Gömme: çukur cesedin yanına kazılır, kişi
   içine indirilir, üstü kapanır, geriye mezar kalır; yürüyünce yarıda kalır, mezara dönünce sürer. */
module.exports = {
  name: 'Yerdeki fener ve gömme',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = 1e9; G.travelT = 1e9;
      window.GT = {
        clear() { const P = G.player; if (P.riding) { P.dismount(); P.mountAnim = null; } P.bury = null; P.kneel = null; GT.sp = GT.sp || TH.openSpot(undefined, undefined, 110) || TH.openSpot(); TH.goto(...GT.sp); TH.clearNpcs(); for (const e of G.ents) if (e.kind === 'lamp' || e.kind === 'grave' || e.kind === 'gun') e.remove = true; G.ents = G.ents.filter(e => !e.remove && e.kind !== 'horse'); P.crouch = false; P.ang = 0; UI.reach = null; },
        // oyunu n kare (1/60 sn) ilerletir; tuşlar basılı kalır
        run(n, keys = [], stop) { for (const k of keys) { Input.keys.add(k); Input.justKeys.add(k); } let i = 0; for (; i < n && !(stop && stop()); i++) { Input.poll(1 / 60); G.update(1 / 60); Input.endFrame(); } for (const k of keys) Input.keys.delete(k); return i; },
        body() { const P = G.player, e = new NPC(P.x + 22, P.y, 'bandit', {}); e.hostile = false; e.state = 'idle'; G.addEnt(e); e.hurt(500, 'player', 'gun'); GT.run(40); e.looted = true; return e; },
        lamps() { return G.ents.filter(e => e.kind === 'lamp' && !e.remove); },
      };
    });

    await t.step('L: kısa basınca yanar ve söner, basılı tutunca yere konur', async () => {
      const r = await p.evaluate(async () => {
        GT.clear(); const P = G.player; P.addItem('lantern', 1, true); P.lantern = false;
        GT.run(4, ['KeyL']); GT.run(3); const lit = P.lantern;
        GT.run(4, ['KeyL']); GT.run(3); const off = !P.lantern;
        P.lantern = true; GT.run(32, ['KeyL']);
        for (let k = 0; k < 40 && !GT.lamps().length; k++) { await new Promise(q => setTimeout(q, 60)); GT.run(6); }
        const L = GT.lamps()[0];
        return { lit, off, n: GT.lamps().length, burn: L && L.lit, has: P.has('lantern'), hand: P.lantern, d: L && dist(L.x, L.y, P.x, P.y) };
      });
      t.ok(r.lit && r.off, 'kısa basış yakar ve söndürür', r);
      t.ok(r.n === 1 && r.burn, 'yanan fener yere konur ve yanmayı sürdürür', r);
      t.ok(!r.has && !r.hand, 'elde fener kalmaz', r);
      t.ok(r.d < 20, 'oyuncunun önüne konur', r);
    });

    await t.step('yerdeki yanan fener ışık verir; yanarken geri alınır', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player, L = GT.lamps()[0], near = G.lampNear(L.x + 20, L.y), far = G.lampNear(L.x + 200, L.y);
        TH.goto(L.x - 9, L.y); P.ang = 0; const act = TH.actions();
        const it = G.findInteraction(); it.actions.find(a => a.n === 'Feneri Al').fn();
        GT.run(1);
        return { near, far, act, has: P.has('lantern'), hand: P.lantern, left: GT.lamps().length };
      });
      t.ok(r.near && !r.far, 'ışığı yalnız çevresine vurur', r);
      t.eq(r.act.slice(0, 3), ['Fener', 'Feneri Al', 'Feneri Söndür'], 'alma ve söndürme eylemleri');
      t.ok(r.has && r.hand && r.left === 0, 'yanan fener yanarak ele gelir', r);
    });

    await t.step('gömme: çukur cesedin yanına kazılır, kişi indirilir, üstü kapanır; sırayla', async () => {
      const r = await p.evaluate(() => {
        GT.clear(); const P = G.player, out = {}; P.items && 0;
        const e = GT.body(); out.no = (G.buryBody(e), !!(P.bury && P.bury.g.dig));
        P.bury = null; for (const g of G.ents) if (g.kind === 'grave') g.remove = true; G.ents = G.ents.filter(q => !q.remove);
        P.addItem('shovel', 1, true);
        const h0 = G.honor; out.acts = (TH.goto(e.x - 14, e.y), P.ang = 0, TH.actions());
        G.buryBody(e); const B = P.bury, g = B && B.g; if (!g) return { ...out, feeds: TH.feeds.slice(-3) };
        out.off = dist(e.x, e.y, g.x, g.y); out.bad = 0;
        let mid = null, sec = 0;
        for (; sec < 40 * 60 && P.bury; sec++) { GT.run(1); if (g.lay > 0 && g.dig < 1) out.bad++; if (g.fill > 0 && g.lay < 1) out.bad++; if (g.lay >= 1 && !mid) mid = dist(e.x, e.y, g.x, g.y); }
        return { ...out, mid, t: sec / 60, dig: g.dig, lay: g.lay, fill: g.fill, done: g.done, gone: e.remove, body: !!g.body, dh: G.honor - h0, idle: !P.bury, after: G.graveActions(g).length, stay: G.ents.includes(g) };
      });
      t.ok(r.no === false, 'küreksiz kazılmaz', r);
      t.ok(r.acts.includes('Göm'), 'aranmış cesette Göm eylemi', r);
      t.ok(r.off > 14 && r.off < 80, 'çukur cesedin altına değil yanına açılır', r);
      t.ok(r.bad === 0 && r.mid < 1, 'önce kazılır, sonra kişi çukura indirilir, sonra kapatılır', r);
      t.ok(r.done && r.gone && !r.body && r.idle && r.stay, 'mezar kapanır, kişi toprağın altında kalır', r);
      t.ok(r.t > 6 && r.t < 16, 'gömme makul sürer', r.t);
      t.ok(r.dh > 0 && r.after === 0, 'küçük bir iyilik sayılır; kapalı mezarla işlem olmaz', r);
    });

    await t.step('yürüyünce yarım kalır, mezara dönünce sürer; ceset götürülürse mezar boş kapatılır', async () => {
      const r = await p.evaluate(() => {
        GT.clear(); const P = G.player, e = GT.body(); P.addItem('shovel', 1, true); G.buryBody(e);
        const g = P.bury.g; GT.run(60 * 12, [], () => g.dig > 0.5); GT.run(30, ['KeyA']);
        const half = { stop: !P.bury, dig: g.dig, fill: g.fill, act: G.graveActions(g).map(a => a.n) };
        G.graveActions(g)[0].fn(); GT.run(60 * 30, [], () => !P.bury);
        const end = { done: g.done, gone: e.remove };
        // çukur açıkken ceset alınır
        GT.clear(); const e2 = GT.body(); G.buryBody(e2); const g2 = P.bury.g; GT.run(60 * 12, [], () => g2.dig >= 1); P.bury = null;
        e2.x += 300; const a2 = G.graveActions(g2).map(a => a.n); G.buryGo(g2); GT.run(60 * 30, [], () => !P.bury);
        return { half, end, empty: { act: a2, done: g2.done, alive: !e2.remove } };
      });
      t.ok(r.half.stop && r.half.dig > 0.4 && r.half.dig < 1 && r.half.fill === 0, 'yürüyünce iş yarıda kalır', r.half);
      t.eq(r.half.act, ['Gömmeye Devam Et'], 'yarım mezarın eylemi');
      t.ok(r.end.done && r.end.gone, 'dönünce kaldığı yerden bitirilir', r.end);
      t.ok(r.empty.done && r.empty.alive, 'ceset uzaktaysa çukur boş kapatılır, ceset kaybolmaz', r.empty);
    });

    await t.step('silahla durdurulan tanık vurulunca da gömülür; başında ceset duran açık çukur boş kapatılmaz', async () => {
      const r = await p.evaluate(() => {
        GT.clear(); const P = G.player, out = {}; P.addItem('shovel', 1, true);
        // tanık haber vermeye koşar; oyuncu silah doğrultunca durur, o hâldeyken vurulur
        const e = new NPC(P.x + 34, P.y, 'town', {}); G.addEnt(e); GT.run(3);
        const R = { type: 'theft', name: 'x', bounty: 5, lvl: 1, x: P.x, y: P.y, t: 0, limit: 60, ws: [e] }; G.reports.push(R); e.witness = R; e.state = 'report'; e.braveT = 0;
        const gun = Object.keys(WEAPONS).find(w => WEAPONS[w].clip > 1 && !WEAPONS[w].melee); P.giveWeapon(gun, true); P.weapon = gun;
        const st = P.update; P.update = () => { P.ang = P.aimAng = 0; P.aiming = true; }; GT.run(6); P.update = st; P.aiming = false;
        out.held = !!e.held; e.hurt(500, 'player', 'gun'); out.clear = !e.held; GT.run(40); e.looted = true;
        G.buryBody(e); const g = P.bury && P.bury.g; out.body = !!g && g.body === e; GT.run(60 * 40, [], () => !P.bury);
        out.done = !!g && g.done; out.gone = !!e.remove; out.who = g && g.who === e.name;
        // çukur açıldı, bağı koptu (ör. eski kayıt): yanındaki ceset yine içine konur
        GT.clear(); const b = GT.body(); G.buryBody(b); const h = P.bury.g; GT.run(60 * 12, [], () => h.dig >= 1); G.buryStop(); G.graveSet(h, null); h.lay = 1;
        out.act = G.graveActions(h).map(q => q.n); G.graveActions(h)[0].fn(); GT.run(60 * 40, [], () => !P.bury); out.done2 = h.done; out.gone2 = !!b.remove;
        return out;
      });
      t.ok(r.held, 'silah doğrultulan tanık durur', r);
      t.ok(r.clear && r.body && r.done && r.gone && r.who, 'vurulan tanık çukura konur ve gömülür', r);
      t.eq(r.act, ['Gömmeye Devam Et'], 'başında ceset varken eylem');
      t.ok(r.done2 && r.gone2, 'çukurun başındaki ceset gömülür', r);
    });

    await t.step('kayıt: yerdeki fener ve mezar yüklenince yerindedir', async () => {
      const r = await p.evaluate(async () => {
        GT.clear(); const P = G.player, l = new GroundLamp(P.x + 12, P.y, true, ''); G.addEnt(l);
        const g = new Grave(P.x + 40, P.y + 30, 0.5); Object.assign(g, { dig: 1, lay: 1, fill: 1, flat: 1, side: 1 }); G.addEnt(g);
        const at = [Math.round(l.x), Math.round(l.y), Math.round(g.x), Math.round(g.y)];
        UI.closeAll(); G.saveGame(true); await G.loadGame(G.slot, 'auto');
        const L = G.ents.find(e => e.kind === 'lamp'), V = G.ents.find(e => e.kind === 'grave');
        return { at, now: L && V && [Math.round(L.x), Math.round(L.y), Math.round(V.x), Math.round(V.y)], lit: L && L.lit, done: V && V.done, ang: V && V.ang };
      });
      t.eq(r.now, r.at, 'yerleri korunur');
      t.ok(r.lit && r.done && Math.abs(r.ang - 0.5) < 0.02, 'fener yanık, mezar kapalı döner', r);
    });
  },
};
