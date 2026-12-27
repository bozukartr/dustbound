'use strict';
/* Kırdaki karşılaşmalar (js/encounters.js): yerde yatanın 12 hâli, yoldaki 11 kişi, tekrar etmeyen seçim */
module.exports = {
  name: 'Kırdaki karşılaşmalar: çeşit, yardım, sonuçlar', timeout: 110000,
  async run(t) {
    const p = await t.newGame({ gfx: 0 });
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = 1e9; G.wlTick = () => {}; const P = G.player; P.money = 100;
      /* oyuncunun yanında açık yere kurar */
      window.PUT = (k) => { for (const o of G.events) { for (const e of [o.s, o.h, o.pr]) if (e) e.remove = true; o.gone = true; } G.events = []; G.ents = G.ents.filter(e => !e.remove && (e === P || e === G.horse || e.res || dist2(e.x, e.y, P.x, P.y) > 600 * 600)); const W = G.world, t = W.towns[0]; let q = null; for (let r = 60; r < 200 && !q; r += 4) for (let a = 0; a < 6.2 && !q; a += 0.4) { const x = t.cx + Math.cos(a) * r * 16, y = t.cy + Math.sin(a) * r * 16; if (!W.townAt(x, y, 8) && !W.isWaterPx(x, y)) q = G.findSpawnPos(x, y, 0, 40); } P.x = q[0] - 20; P.y = q[1]; const ev = { x: q[0], y: q[1], done: false }; if (!G.encMake(ev, k, q[0], q[1])) return null; G.events.push(ev); return ev; };
      window.ACT = (e, re) => { const a = G.encActs(e).find(q => re.test(q.n)); if (!a) return false; a.fn(); return true; };
    });
    await t.step('yirmi üç karşılaşma da kurulur; kişi, söz ve eylem başka başka', async () => {
      const r = await p.evaluate(() => { const K = [...Object.keys(FALLEN).map(k => 'f:' + k), ...Object.keys(MEET).map(k => 'm:' + k)], L = new Set(), A = new Set(), bad = [], looks = new Set(); for (const k of K) { const ev = PUT(k); if (!ev) { bad.push(k); continue; } L.add(ev.line); const a = G.encActs(ev.s); if (!a.length) bad.push(k + ' eylem'); A.add(a[0].n); looks.add(JSON.stringify(ev.s.look)); G.encTick(ev); } return { n: K.length, lines: L.size, acts: A.size, looks: looks.size, bad }; });
      t.eq(r.bad, []); t.eq([r.n, r.lines, r.looks], [23, 23, 23]); t.ok(r.acts >= 18, 'eylem çeşidi', r);
    });
    await t.step('seçim tekrar etmez: art arda yedi olayın türü ayrı; yere göre süzülür; kayıtta kalır', async () => {
      const r = await p.evaluate(async () => { const T = ['robbery', 'ambush', 'wagon', 'peddler', 'duel', 'hunt']; G.evLast = []; let rep = 0; const all = new Set(), H = []; for (let i = 0; i < 400; i++) { const k = G.evPick(T); if (H.slice(-ENC.KEEP).includes(k)) rep++; H.push(k); all.add(k); G.evNote(k); } let talky = 0; for (let i = 0; i < 1000; i++) { const k = G.evPick(T); if (k[1] === ':') talky++; G.evNote(k); } const cl = G.world.climateAt; G.world.climateAt = () => 0.9; const hot = new Set(); for (let i = 0; i < 400; i++) { const k = G.evPick(T); hot.add(k); G.evNote(k); } G.world.climateAt = cl; const L = JSON.stringify(G.evLast); G.saveGame(true); await G.loadGame(G.slot); UI.closeAll(); G.eventT = 1e9; return { rep, talky: talky / 1000, all: all.size, cold: hot.has('f:cold'), thirst: hot.has('f:thirst'), kept: JSON.stringify(G.evLast) === L }; });
      t.eq([r.rep, r.cold, r.thirst, r.kept], [0, false, true, true]); t.ok(r.all >= 20, 'tür sayısı', r); t.ok(r.talky > 0.3 && r.talky < 0.62, 'yol hep konuşkanlarla dolmaz', r);
    });
    await t.step('yerdekine yardım: eşya yoksa ister, varsa harcanır; kişi kalkar, minnetini gösterir', async () => {
      const r = await p.evaluate(() => { const P = G.player, o = {}; P.money = 100; const go = (k, id) => { const ev = PUT('f:' + k); if (id) { delete P.inv[id]; G.encHelp(ev); const no = !ev.done; P.addItem(id, 1, true); const h = G.honor; G.encHelp(ev); return [no, ev.done, P.count(id) === 0, ev.s.state === 'idle', G.honor > h]; } const h = G.honor; G.encHelp(ev); return [ev.done, ev.s.state === 'idle' && !ev.s.bound, G.honor > h]; };
        for (const id of ['health_cure', 'herbal_tonic', 'snake_oil', 'whiskey', 'coffee', 'fine_coffee', 'matches', 'lighter']) delete P.inv[id]; o.shot = go('shot', 'bandage'); o.snake = go('snake', 'antidote'); o.fall = go('fall', 'liniment'); o.trap = go('trap'); o.tied = go('tied'); o.drunk = go('drunk');
        if (!P.has('canteen')) P.addItem('canteen', 1, true); P.canteen = 0; let ev = PUT('f:thirst'); G.encHelp(ev); const dry = !ev.done; P.canteen = 3; G.encHelp(ev); o.thirst = [dry, ev.done, P.canteen]; return o; });
      const Y = [true, true, true, true, true]; t.eq([r.shot, r.snake, r.fall], [Y, Y, Y]); t.eq([r.trap, r.tied, r.drunk], [[true, true, true], [true, true, true], [true, true, true]]); t.eq(r.thirst, [true, true, 2]);
    });
    await t.step('numara yapan tuzak kurar; silah doğrultunca kaçar', async () => {
      const r = await p.evaluate(() => { let ev = PUT('f:faker'); G.encHelp(ev); const a = [ev.s.hostile, G.ents.filter(e => e.role === 'bandit' && e.hostile && dist2(e.x, e.y, ev.x, ev.y) < 200 * 200).length >= 2]; ev = PUT('f:faker'); const P = G.player; P.weapons = P.weapons || {}; Object.defineProperty(P, 'isArmed', { value: true, configurable: true }); P.aiming = true; const b = ACT(ev.s, /Kalk Ayağa/); P.aiming = false; delete P.isArmed; return { a, b: [b, ev.s.state] }; });
      t.eq(r, { a: [true, true], b: [true, 'flee'] });
    });
    await t.step('yoldakiler: yön tarifi, yazı tura, kaçan at, mahkûmun zulası, avcı takası', async () => {
      const r = await p.evaluate(() => { const o = {}, P = G.player; P.money = 100; let ev = PUT('m:lost'); const t0 = G.nearestTown(ev.s.x, ev.s.y), w = dirWord(t0.cx - ev.s.x, t0.cy - ev.s.y); o.acts = G.encActs(ev.s).length; const h = G.honor; o.lost = [ACT(ev.s, new RegExp(w + '$')), G.honor > h, ev.s.role]; ev = PUT('m:coin'); let n = 0; while (!ev.done && n < 12) { ACT(ev.s, /^Yazı/); n++; } o.coin = [n, Math.abs(P.money - 100) <= 5];
        ev = PUT('m:stray'); ACT(ev.s, /Bulurum/); const hr = ev.h; o.way = !!G.waypoint; P.x = hr.x - 10; P.y = hr.y; G.encHorseActs(hr)[0].fn(); o.led = hr.state; hr.x = ev.s.x + 30; hr.y = ev.s.y; const m = P.money; G.encTick(ev); o.back = [ev.done, P.money > m]; P.addItem('bread', 1, true); ev = PUT('m:convict'); const L = G.lostItems.length; ACT(ev.s, /Yiyecek/); o.con = G.lostItems.length - L; ev = PUT('m:hunter'); ACT(ev.s, /Alışveriş/); o.shop = !!UI.top(); UI.closeAll(); return o; });
      t.eq(r.acts, 3); t.eq(r.lost, [true, true, 'traveler']); t.eq(r.coin, [5, true]); t.eq([r.way, r.led, r.back, r.con], [true, 'come', [true, true], 1]); t.ok(r.shop, 'dükkân açılır');
    });
    await t.step('yarış: üçten sayar, bitişe ilk varan alır', async () => {
      const r = await p.evaluate(async () => { const P = G.player, h = G.horse; const ev = PUT('m:racer'); h.x = P.x; h.y = P.y; h.hp = h.maxHp || 100; if (!P.riding) { P.mount(h); P.mountAnim = null; P.riding = h; } P.money = 100; const s = ev.s; let k = 0; while (ev.st !== 'race' && k++ < 6) G.encRace(ev); const a = [ev.st, P.money, !!ev.goal]; const T = G.t; ev.go = T - 1; const x0 = dist(s.x, s.y, ev.goal[0], ev.goal[1]); for (let i = 0; i < 40; i++) s.update(1 / 30); const x1 = dist(s.x, s.y, ev.goal[0], ev.goal[1]); P.x = h.x = ev.goal[0]; P.y = h.y = ev.goal[1]; s.update(1 / 30); return { a, run: x0 - x1, won: [ev.done, P.money] }; });
      t.eq(r.a, ['race', 98, true]); t.ok(r.run > 35, 'rakip koşar (ters yöne bakıyorsa önce döner)', r); t.eq(r.won, [true, 102]);
    });
  },
};
