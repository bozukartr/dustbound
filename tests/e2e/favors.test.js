'use strict';
/* Komşu ricaları: kaçan at, ilaç, alacak; karşılığı indirim, bilgi, tanıklık ya da para (js/favors.js) */
module.exports = {
  name: 'Komşu ricaları',
  async run(t) {
    const p = await t.newGame();
    const step = (s) => p.evaluate((s) => { for (let i = 0; i < 60 * s; i++) G.update(1 / 60); }, s);
    await p.evaluate(() => {
      window.FT = TH.town('harlow');
      window.fact = (e, re) => { const a = (G.favActs(e) || []).find(a => re.test(a.n)); if (a) a.fn(); return !!a; };
      /* sevilen bir sakin oyuncunun yanında, sokakta */
      window.near = (f) => { const P = G.player; let r = G.residents(FT).find(r => G.favEnt(r) && !r.ent.hide && !r.ent.isLaw && !r.ent.staffOf && !OCCS[r.occ].kid && r.occ !== 'baby' && !r.temp && (!f || f(r)));
        if (!r) return null; G.resOpinion({ res: r }, 60 - G.opOf(r)); const e = r.ent; e.talk = null; e.hiWait = 0; e.job = null; e.state = 'idle'; P.x = e.x + 22; P.y = e.y; return e; };
      window.closeF = () => { G.fav.cur = null; G.fav.next = 0; G._favE = null; if (G._favH) { G._favH.remove = true; G._favH = null; } if (G.waypoint) G.setWaypoint(null); };
      const b = FT.buildings.find(q => q.type === 'general'); if (G.hour > 9) G.advanceClock((33 - G.hour) * 60); else G.advanceClock((9 - G.hour) * 60); TH.goto(b.door.x, b.door.y + 40);
    });
    await step(6);

    await t.step('seven biri seslenir; sevmeyen, maskeliye bakan ve kısa süre önce rica eden seslenmez', async () => {
      const r = await p.evaluate(() => {
        const e = near(); if (!e) return null; closeF(); const o = { can: G.favCan(e) };
        G.fav.next = G.day + 3; o.soon = G.favCan(e); G.fav.next = 0; const m = G.mem(e.res), op = m.op; m.op = 5; o.cold = G.favCan(e); m.op = op; G.law.level = 1; o.law = G.favCan(e); G.law.level = 0;
        window.FE = e; o.ask = G.favAsk(e, 'horse'); o.acts = G.npcActions(e).map(a => a.n); fact(e, /Dinle/); o.acts2 = G.npcActions(e).map(a => a.n); fact(e, /Şimdi Olmaz/); o.none = !G.fav.cur && !e.favAsk && G.fav.next > G.day; o.op = m.op === op; return o;
      });
      t.ok(r && r.can && !r.soon && !r.cold && !r.law, 'rica edecek kişi yanlış seçiliyor', r);
      t.ok(r.ask && r.acts[0] === 'Dinle' && r.acts2[0] === 'Hallederim' && r.none && r.op, 'rica sorulmuyor ya da geri çevrilemiyor', r);
    });

    await t.step('kaçan at: haritada işaretli, koşana ürker, dizgini tutulunca peşinden gelir, sahibine verilir', async () => {
      const a = await p.evaluate(() => {
        closeF(); G.favAsk(FE, 'horse'); fact(FE, /Dinle/); fact(FE, /Hallederim/); const c = G.fav.cur, W = G.world, T = FT; const d = Math.max(T.x * TS - c.x, c.x - (T.x + T.w) * TS, T.y * TS - c.y, c.y - (T.y + T.h) * TS);
        const o = { d, way: G.waypoint && G.waypoint.fav && G.waypoint.n === c.nm, free: !W.blocked(c.x, c.y, 8), jr: G.favNow().who === c.who && UI.jobsHtml().includes(escapeHtml(c.who)) }; TH.goto(c.x + 70, c.y); G.favTick(); const h = G._favH; o.h = !!h; if (!h) return o;
        G.player.sprinting = true; G.favTick(); o.shy = h.state === 'flee'; G.player.sprinting = false; h.state = 'idle'; h.x = c.x; h.y = c.y; G.player.x = h.x + 18; G.player.y = h.y; G.player.riding = null; const it = G.findInteraction ? G.findInteraction() : null; o.it = it && it.actions.map(a => a.n);
        G.favLead(h); o.st = c.st; o.way2 = G.waypoint && G.waypoint.n === c.who; G.player.x += 260; return o;
      });
      t.ok(a.d > 300 && a.way && a.free && a.jr, 'at uygun yerde değil', a);
      t.ok(a.h && a.shy && a.st === 1 && a.way2 && (!a.it || a.it[0] === 'Dizginini Tut'), 'at tutulamadı', a);
      await step(5);
      const r = await p.evaluate(() => {
        const h = G._favH, P = G.player, o = { d: dist(h.x, h.y, P.x, P.y), sv: G.skipEnt(h) && !G.saveEnts().ents.some(e => e.k === 'horse' && Math.abs(e.x - h.x) < 1 && Math.abs(e.y - h.y) < 1) };
        const s = JSON.parse(JSON.stringify(G.fav)); G.fav = G.favLoad(s); G._favH = null; h.remove = true; G.ents = G.ents.filter(e => e !== h); G.favTick(); const q = G._favH; o.bd = q && Math.round(dist(q.x, q.y, P.x, P.y)); o.back = !!q && q !== h && q.name === h.name && q.look.col === h.look.col && o.bd < 620;
        FE = G.favEnt(G.favRes(G.fav.cur.id)) || FE; P.x = FE.x + 20; P.y = FE.y; G._favH.x = FE.x + 60; G._favH.y = FE.y + 30; const op = G.opOf(FE.res), hon = G.honor, H = G._favH; o.give = fact(FE, /Teslim/); o.up = G.opOf(FE.res) - op; o.hon = G.honor - hon; o.end = !G.fav.cur && !H.fav && G.fav.n === 1 && !G.waypoint;
        o.rum = G.rum.some(R => R.k === 'help' && R.v === FE.res.name); return o;
      });
      t.ok(r.d < 170 && r.sv && r.back, 'at peşinden gelmedi ya da kayıtta kayboldu', r);
      t.ok(r.give && r.up >= 12 && r.hon > 0 && r.end && r.rum, 'at teslim edilemedi', r);
    });

    await t.step('ilaç: doktorun tezgâhından alınır, evin kapısına bırakılır', async () => {
      const r = await p.evaluate(() => {
        const e = near(r => r !== FE.res) || FE; closeF(); const o = {}; o.ask = G.favAsk(e, 'med'); if (!o.ask) return o; fact(e, /Dinle/); fact(e, /Hallederim/); const c = G.fav.cur, b = G.favB(c.b); o.way = G.waypoint.n === b.name; TH.goto(b.door.x, b.door.y + 24);
        TH.inside(b); for (let i = 0; i < 150; i++) G.update(1 / 60); const L = [], add = (x, y, n, a) => L.push(...a), s = b.staffNpc; o.staff = !!s; if (s) { G.player.x = s.x; G.player.y = s.y + 28; } G.insideB = b; G.favScan(add, 0); o.take = L[0] && L[0].n; if (L[0]) L[0].fn(); o.st = c.st;
        G.insideB = null; const h = G.favB(c.h); o.way2 = G.waypoint.x === h.door.x; TH.goto(h.door.x, h.door.y + 14); L.length = 0; G.favScan(add, 0); o.drop = L[0] && L[0].n; const n = G.fav.n; if (L[0]) L[0].fn(); o.done = G.fav.n === n + 1 && !G.fav.cur; return o;
      });
      t.ok(r.ask && r.way && /İlacı Al/.test(r.take || '') && r.st === 1, 'ilaç alınamadı', r);
      t.ok(r.way2 && r.drop === 'İlacı Bırak' && r.done, 'ilaç bırakılamadı', r);
    });

    await t.step('alacak: hatırlatılır, vermezse sıkıştırılır; para sahibine gider, cebine atan küstürür', async () => {
      await step(4);
      const a = await p.evaluate(() => {
        const e = near(); window.DE = e; closeF(); const o = { ask: G.favAsk(e, 'debt') }; if (!o.ask) return o; fact(e, /Dinle/); fact(e, /Hallederim/); const c = G.fav.cur, d = G.favEnt(G.favRes(c.o)); window.DD = d; window.M0 = G.player.money = 50; window.HON = G.honor;
        G.player.x = d.x + 20; G.player.y = d.y; d.state = 'idle'; o.acts = G.favActs(d).map(a => a.n); const old = Math.random; Math.random = () => 0.99; fact(d, /Hatırlat/); Math.random = old; return o;
      });
      t.ok(a.ask && a.acts[0] === 'Borcunu Hatırlat', 'borçlu yok', a);
      await p.waitForTimeout(1800);
      const b = await p.evaluate(() => { const c = G.fav.cur, o = { no: c.no, own: G.favActs(DE).map(a => a.n) }; const op = G.opOf(DD.res); fact(DD, /Sıkıştır/); o.low = G.opOf(DD.res) - op; return o; });
      await p.waitForTimeout(1500);
      const r = await p.evaluate(() => {
        const c = G.fav.cur, o = { got: c && c.got, m: G.player.money - M0, p: c && c.p }; G.player.x = DE.x + 20; G.player.y = DE.y; const F = JSON.stringify(G.fav), n = G.fav.n, w = G.player.money; o.gift = null; const g = G.favGift; G.favGift = () => ({ g: 'cash', v: 3 }); o.pay = fact(DE, /Parayı Ver/); G.favGift = g; o.done = G.fav.n === n + 1; o.net = G.player.money - w;
        // aynı iş, para cebe atılır: süresi dolunca küser
        G.fav = G.favLoad(JSON.parse(F)); G.fav.cur.u = G.clock - 1; const op = G.mem(DE.res).op, h = G.honor; G.favTick(); o.mad = G.mem(DE.res).op - op; o.hon = G.honor - h; return o;
      });
      t.ok(b.no === 1 && b.own.some(n => /Kendi Cebinden/.test(n)) && b.low < 0, 'vermeyen borçlu', b);
      t.ok(r.got && r.m === r.p && r.pay && r.done && Math.abs(r.net - (3 - r.p)) < 0.01, 'para yerini bulmadı', r);
      t.ok(r.mad <= -30 && r.hon < 0, 'parayı cebine atan bedelini ödemedi', r);
    });

    await t.step('karşılıklar: indirim fiyata, tanıklık ödüle işler; kayıtta kalır', async () => {
      const r = await p.evaluate(() => {
        closeF(); for (const k in G.resMem) { delete G.resMem[k].alibi; delete G.resMem[k].disc; }   // önceki ricaların karşılıkları
        const o = {}, b = FT.buildings.find(q => q.type === 'general' && q.staffNpc && q.staffNpc.res) || FT.buildings.find(q => q.staffNpc && q.staffNpc.res && G.tradingHouse(q)); if (!b) return { nob: 1 };
        const k = b.staffNpc.res, was = G.insideB; delete G.mem(k).disc; G.insideB = b; const a = G.priceMul(true); G.mem(k).disc = G.day + 3; o.disc = G.priceMul(true) / a; G.mem(k).disc = G.day - 1; o.over = G.priceMul(true) / a; G.mem(k).disc = G.day + 3; G.insideB = was;
        const q = G.residents(FT).find(r => r !== k && !r.dead && G.favEnt(r)); G.mem(q).op = 50; G.mem(q).alibi = 1; o.jr = G.favJournal(); const c = { bounty: 20, type: 'robbery', x: FT.cx, y: FT.cy, masked: false };
        const m = Object.assign({}, c, { type: 'murder' }); G.favAlibi(m); o.murder = m.bounty; const s = Object.assign({}, c, { masked: true }); G.favAlibi(s); o.mask = s.bounty; G.favAlibi(c); o.half = c.bounty; const c2 = { bounty: 20, type: 'robbery', x: FT.cx, y: FT.cy }; G.favAlibi(c2); o.once = c2.bounty;
        const L = G.favLoad(undefined); o.old = !L.cur && L.next > 0; o.bad = G.favLoad({ cur: { k: 'yok' }, n: 4 }).cur === null; return o;
      });
      t.ok(Math.abs(r.disc - 0.8) < 0.001 && Math.abs(r.over - 1) < 0.001 && /Beşte bir/.test(r.jr) && /tanıklık/.test(r.jr), 'indirim', r);
      t.ok(r.murder === 20 && r.mask === 20 && r.half === 10 && r.once === 20 && r.old && r.bad, 'tanıklık', r);
    });
  },
};
